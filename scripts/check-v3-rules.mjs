import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const WEB_SRC_DIR = path.join(REPO_ROOT, 'web', 'src');
const ENGINES_DIR = path.join(WEB_SRC_DIR, 'engines');
const ALLOWED_WINDOW_BRIDGES = new Set([
  path.join(WEB_SRC_DIR, 'core', 'webviewBridge.ts').toLowerCase(),
]);

/** @type {Array<{ file: string; line: number; rule: string; message: string }>} */
const violations = [];

function toRepoRelative(absPath) {
  return path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
}

function walkFiles(dir, extensions) {
  if (!fs.existsSync(dir)) return [];
  /** @type {string[]} */
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Elimina comentarios `//` y `/* ... *\/` preservando los saltos de línea
 * para mantener exactos los números de línea, sin alterar cadenas literales.
 */
function stripCommentsPreservingLines(source) {
  let out = '';
  let i = 0;
  const len = source.length;
  let state = 'code'; // 'code' | 'single' | 'double' | 'template' | 'lineComment' | 'blockComment'

  while (i < len) {
    const ch = source[i];
    const next = i + 1 < len ? source[i + 1] : '';

    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'lineComment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === '/' && next === '*') {
        state = 'blockComment';
        out += '  ';
        i += 2;
        continue;
      }
      if (ch === "'") state = 'single';
      else if (ch === '"') state = 'double';
      else if (ch === '`') state = 'template';
      out += ch;
      i += 1;
      continue;
    }

    if (state === 'lineComment') {
      if (ch === '\n' || ch === '\r') {
        state = 'code';
        out += ch;
      } else {
        out += ' ';
      }
      i += 1;
      continue;
    }

    if (state === 'blockComment') {
      if (ch === '*' && next === '/') {
        state = 'code';
        out += '  ';
        i += 2;
        continue;
      }
      out += ch === '\n' || ch === '\r' ? ch : ' ';
      i += 1;
      continue;
    }

    // String / template states
    if (ch === '\\' && i + 1 < len) {
      out += ch + next;
      i += 2;
      continue;
    }
    if (
      (state === 'single' && ch === "'") ||
      (state === 'double' && ch === '"') ||
      (state === 'template' && ch === '`')
    ) {
      state = 'code';
    }
    out += ch;
    i += 1;
  }

  return out;
}

// ============================================================================
// Regla 1: Backend congelado (`backend/` y `app_principal.pyw`) vía git status
// ============================================================================
const ALLOWED_EXTENSION_BACKEND_FILES = new Set([
  'backend/estudio/servidor_extension.py',
  'backend/estudio/extension_mirror.py',
]);

function checkFrozenBackend() {
  try {
    const stdout = execFileSync(
      'git',
      ['status', '--porcelain', '--', 'backend', 'app_principal.pyw'],
      {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );
    const lines = stdout
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);

    for (const line of lines) {
      const status = line.slice(0, 2).trim();
      const filePart = line.slice(3).trim();
      const normalizedPath = filePart.replace(/\\/g, '/').replace(/^"|"$/g, '');
      if (ALLOWED_EXTENSION_BACKEND_FILES.has(normalizedPath)) {
        continue;
      }
      violations.push({
        file: filePart,
        line: 1,
        rule: 'FROZEN_BACKEND',
        message: `Backend congelado modificado o sin seguimiento (${status}): prohibido tocar backend/ o app_principal.pyw`,
      });
    }
  } catch (err) {
    violations.push({
      file: 'scripts/check-v3-rules.mjs',
      line: 1,
      rule: 'GIT_CHECK_FAILED',
      message: `No se pudo ejecutar git status para verificar backend congelado: ${
        err instanceof Error ? err.message : String(err)
      }`,
    });
  }
}

// ============================================================================
// Reglas 2, 3 y 4 sobre `web/src/`
// ============================================================================
function checkWebSrcRules() {
  const tsFiles = walkFiles(WEB_SRC_DIR, ['.ts', '.tsx', '.mts', '.cts', '.d.ts']);

  const anyPattern = /:\s*any\b|\bas\s+any\b|<\s*any\s*>|\bany\s*\[\s*\]/;
  const preactImportPattern =
    /(?:\bfrom\s*|import\s*\(\s*|require\s*\(\s*)['"](?:preact(?:\/[^'"]*)?|@preact\/[^'"]*)['"]/;
  const windowAssignPattern =
    /\bwindow(?:\.[A-Za-z_$][A-Za-z0-9_$]*|\[[^\]]+\])\s*=(?!=)/;

  for (const absPath of tsFiles) {
    const relPath = toRepoRelative(absPath);
    const raw = fs.readFileSync(absPath, 'utf8');
    const clean = stripCommentsPreservingLines(raw);
    const lines = clean.split(/\r?\n/);

    const isInEngines = absPath
      .toLowerCase()
      .startsWith((ENGINES_DIR + path.sep).toLowerCase());
    const isAllowedWindowBridge = ALLOWED_WINDOW_BRIDGES.has(absPath.toLowerCase());
    const isDeclarationFile = absPath.endsWith('.d.ts');

    for (let idx = 0; idx < lines.length; idx++) {
      const lineText = lines[idx];
      const lineNum = idx + 1;

      if (anyPattern.test(lineText)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'NO_ANY',
          message: 'Uso prohibido de `any` (`: any`, `as any`, `<any>` o `any[]`) en web/src/',
        });
      }

      if (isInEngines && preactImportPattern.test(lineText)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'NO_PREACT_IN_ENGINES',
          message: 'Import de `preact` o `@preact/*` prohibido dentro de web/src/engines/',
        });
      }

      if (!isDeclarationFile && !isAllowedWindowBridge && windowAssignPattern.test(lineText)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'NO_WINDOW_ASSIGNMENT',
          message:
            'Asignación a `window.<prop> =` prohibida en web/src/ fuera de web/src/core/webviewBridge.ts',
        });
      }
    }
  }
}

function checkNoLegacyCompatDir() {
  const compatDir = path.join(WEB_SRC_DIR, 'compat');
  if (fs.existsSync(compatDir)) {
    violations.push({
      file: 'web/src/compat',
      line: 1,
      rule: 'NO_LEGACY_COMPAT_DIR',
      message: 'El directorio legado web/src/compat/ debe permanecer eliminado tras Fase 3.7',
    });
  }
}

checkFrozenBackend();
checkNoLegacyCompatDir();
checkWebSrcRules();

if (violations.length > 0) {
  console.error(`\n[check-v3-rules] Se detectaron ${violations.length} violación(es):\n`);
  for (const v of violations) {
    console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.message}`);
  }
  console.error('');
  process.exit(1);
}

console.log('[check-v3-rules] OK — Sin violaciones de reglas v3.');
