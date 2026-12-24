import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const WEB_DIR = path.join(ROOT, 'web');

test('SPA v3: web/js/ y web/componentes/ han sido eliminados del árbol', () => {
  assert.equal(
    fs.existsSync(path.join(WEB_DIR, 'js')),
    false,
    'El directorio legado web/js/ no debe existir tras Fase 3.7'
  );
  assert.equal(
    fs.existsSync(path.join(WEB_DIR, 'componentes')),
    false,
    'El directorio legado web/componentes/ no debe existir tras Fase 3.7'
  );
  assert.equal(
    fs.existsSync(path.join(WEB_DIR, 'src', 'core', 'componentesLoader.ts')),
    false,
    'El cargador XHR legado componentesLoader.ts no debe existir tras Fase 3.7'
  );
  assert.equal(
    fs.existsSync(path.join(WEB_DIR, 'src', 'compat')),
    false,
    'El directorio legado web/src/compat/ no debe existir tras Fase 3.7'
  );
  assert.equal(
    fs.existsSync(path.join(WEB_DIR, 'src', 'bootstrapPuentes.ts')),
    false,
    'El puente legado bootstrapPuentes.ts no debe existir tras Fase 3.7'
  );
});

test('index.html: carga únicamente el bundle SPA existente en disco, sin scripts js/, data-componente ni handlers inline', () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
  const srcs = [...indexHtml.matchAll(/<script\s+[^>]*src=["']([^"']+)["']/gi)].map((m) => m[1]);
  assert.equal(srcs.length, 1, `index.html debe declarar exactamente 1 script SPA, hallados ${srcs.length}`);
  assert.ok(srcs[0].includes('v3-main.js'), `El script de index.html debe ser v3-main.js, hallado: ${srcs[0]}`);
  assert.equal(srcs.some((s) => s.startsWith('js/')), false, 'index.html no debe cargar scripts de js/');

  const absBundle = path.join(WEB_DIR, srcs[0].split('?')[0]);
  assert.equal(fs.existsSync(absBundle), true, `Bundle SPA no existe en disco: ${srcs[0]}`);

  const dataComp = [...indexHtml.matchAll(/\bdata-componente\s*=/gi)];
  assert.equal(dataComp.length, 0, 'index.html no debe contener atributos data-componente');

  const inlineHandlers = [...indexHtml.matchAll(/\b(?:onclick|onchange|oninput|onsubmit)\s*=/gi)];
  assert.equal(inlineHandlers.length, 0, 'index.html no debe contener handlers inline (onclick/onchange/oninput/onsubmit)');
});
