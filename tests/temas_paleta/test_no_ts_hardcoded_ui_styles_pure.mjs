/**
 * Guard de diseno TS/TSX: impide fugas de colores hardcodeados en estilos UI
 * dentro de `web/src/**.{ts,tsx}` (HTML inline `style="..."`, JSX `style={{...}}`,
 * asignaciones `.style.* = ...` / `Object.assign(*.style, ...)` y `<style>`
 * inyectados en tiempo de ejecucion).
 *
 * - Ignora dibujo en Canvas 2D (`ctx.fillStyle` / `ctx.strokeStyle`) y paletas
 *   de datos de usuario (colores del resaltador, muestras de temas, marcas).
 * - Aplica un ratchet por archivo para los restos legados del tutorial:
 *   cualquier fuga nueva en cualquier archivo rompe el test de inmediato.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const SRC_DIR = path.join(ROOT, 'web', 'src');

const COLOR_RE = /(#[0-9a-fA-F]{3,8}\b|rgba?\s*\(\s*\d+)/;

/**
 * Archivos con muestras de color de usuario legitimas (resaltador de texto)
 * cuyo `style` inline muestra el color real del marcador elegido por el usuario.
 */
const ALLOWED_USER_SWATCH_FILES = new Set([
  'web/src/components/notas/NotaRapidaToolbar.tsx',
]);

/**
 * Ratchet estricto para fugas legadas pendientes de migracion a CSS `--ui-*`.
 * Todos los demas archivos de `web/src/` tienen presupuesto 0.
 */
const TS_UI_COLOR_BUDGET_BY_FILE = Object.freeze({
  'web/src/engines/tutorial/demosExtraccion.ts': 10,
  'web/src/engines/tutorial/pasos/pasosHerrNotas.ts': 4,
  'web/src/engines/tutorial/pasos/pasosHerrEdicion.ts': 1,
  'web/src/engines/tutorial/pasos/pasosHerrExtraccion.ts': 3,
  'web/src/engines/tutorial/pasos/pasosLecturaDiccionario.ts': 3,
  'web/src/engines/tutorial/pasos/pasosLecturaDiccionarioExt.ts': 3,
  'web/src/engines/tutorial/pasos/pasosHerrOcrConfig.ts': 2,
  'web/src/engines/tutorial/pasos/pasosLecturaReproduccionAcciones.ts': 2,
  'web/src/engines/tutorial/pasos/pasosLecturaTeatro.ts': 2,
  'web/src/engines/tutorial/pasos/pasosLecturaInicio.ts': 1,
});

function walkTsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function findUiStyleColorLeaks(content) {
  const lines = content.split(/\r?\n/);
  const hits = [];
  let inStyleAssignBlock = false;
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

    if (/Object\.assign\s*\([^,]*\.style\s*,/.test(line)) {
      inStyleAssignBlock = true;
      braceDepth = 0;
    }

    const isInlineHtmlStyle = /\bstyle\s*=\s*["'`][^>\n]*(#[0-9a-fA-F]{3,8}\b|rgba?\s*\(\s*\d+)/i.test(line);
    const isJsxStyle = /\bstyle\s*=\s*\{\{[^}]*(#[0-9a-fA-F]{3,8}\b|rgba?\s*\(\s*\d+)/i.test(line);
    const isDomStyleProp = /\.style\.[a-zA-Z]+\s*=/.test(line) && COLOR_RE.test(line);
    const isStyleTagInject = /createElement\s*\(\s*['"]style['"]\s*\)/.test(line)
      && !/font-face|@font-face/i.test(content);
    const isInStyleAssignColor = inStyleAssignBlock && COLOR_RE.test(line);

    if (isInlineHtmlStyle || isJsxStyle || isDomStyleProp || isStyleTagInject || isInStyleAssignColor) {
      hits.push({ line: i + 1, snippet: trimmed.slice(0, 110) });
    }

    if (inStyleAssignBlock) {
      for (const ch of line) {
        if (ch === '{') braceDepth += 1;
        else if (ch === '}') braceDepth -= 1;
      }
      if (braceDepth <= 0 && line.includes('}')) {
        inStyleAssignBlock = false;
      }
    }
  }

  return hits;
}

test('No TS/TSX file introduces new hardcoded colors in UI styles (inline/JSX/DOM/injected <style>)', () => {
  const files = walkTsFiles(SRC_DIR);
  const violations = [];

  for (const absPath of files) {
    const rel = path.relative(ROOT, absPath).replace(/\\/g, '/');
    if (ALLOWED_USER_SWATCH_FILES.has(rel)) continue;

    const content = fs.readFileSync(absPath, 'utf8');
    const hits = findUiStyleColorLeaks(content);
    const budget = TS_UI_COLOR_BUDGET_BY_FILE[rel] ?? 0;

    if (hits.length > budget) {
      violations.push({
        rel,
        found: hits.length,
        budget,
        samples: hits.slice(0, 3).map((h) => `L${h.line}: ${h.snippet}`),
      });
    }
  }

  assert.equal(
    violations.length,
    0,
    `Hardcoded UI style color leak(s) in TS/TSX exceeding budget:\n${violations
      .map((v) => `  - ${v.rel}: found ${v.found} > budget ${v.budget}\n      ${v.samples.join('\n      ')}`)
      .join('\n')}`
  );
});

test('Every TS/TSX file in TS_UI_COLOR_BUDGET_BY_FILE exists and still needs its budget', () => {
  for (const [rel, budget] of Object.entries(TS_UI_COLOR_BUDGET_BY_FILE)) {
    const absPath = path.join(ROOT, rel);
    assert.ok(fs.existsSync(absPath), `Stale budget entry (file missing): ${rel}`);
    const hits = findUiStyleColorLeaks(fs.readFileSync(absPath, 'utf8'));
    assert.ok(
      hits.length > 0,
      `${rel} now has 0 leaks — remove it from TS_UI_COLOR_BUDGET_BY_FILE to lock in the gain!`
    );
    assert.ok(
      hits.length <= budget,
      `${rel} has ${hits.length} leaks > budget ${budget}`
    );
  }
});
