import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarOcrPure() {
  const entry = path.join(ROOT, 'web', 'src', 'components', 'ocr', 'ocrPure.ts');
  const res = buildSync({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    target: 'es2022',
  });
  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const modPromise = cargarOcrPure();

test('catálogos OCR conservan 7 mensajes rotativos y 9 idiomas', async () => {
  const m = await modPromise;
  assert.equal(m.MENSAJES_ROTATIVOS_OCR.length, 7);
  assert.equal(m.IDIOMAS_OCR_CATALOGO.length, 9);
  assert.equal(m.IDIOMAS_OCR_CATALOGO[0].id, 'latin');
});

test('normalizarIdiomaOcr valida códigos del catálogo y usa latin como fallback', async () => {
  const m = await modPromise;
  assert.equal(m.normalizarIdiomaOcr('chinese'), 'chinese');
  assert.equal(m.normalizarIdiomaOcr('korean'), 'korean');
  assert.equal(m.normalizarIdiomaOcr('desconocido'), 'latin');
  assert.equal(m.normalizarIdiomaOcr(''), 'latin');
  assert.equal(m.normalizarIdiomaOcr(null), 'latin');
});

test('calcularPasoRangoOcr acota entre 1 y totalPaginas', async () => {
  const m = await modPromise;
  assert.equal(m.calcularPasoRangoOcr(1, -1, 10), 1);
  assert.equal(m.calcularPasoRangoOcr(10, 1, 10), 10);
  assert.equal(m.calcularPasoRangoOcr(3, 2, 10), 5);
  assert.equal(m.calcularPasoRangoOcr(NaN, 1, 5), 2);
  assert.equal(m.calcularPasoRangoOcr(4, 1, 0), 1);
});

test('normalizarRangoOcr y formatearResumenRangoOcr validan límites y pluralización', async () => {
  const m = await modPromise;
  assert.deepEqual(m.normalizarRangoOcr(0, 99, 8), { desde: 1, hasta: 8 });
  assert.deepEqual(m.normalizarRangoOcr(6, 3, 8), { desde: 6, hasta: 6 });
  assert.deepEqual(m.normalizarRangoOcr(2, 5, 8), { desde: 2, hasta: 5 });

  assert.equal(m.formatearResumenRangoOcr(3, 3), 'Total a procesar: 1 página (Págs. 3 a 3)');
  assert.equal(m.formatearResumenRangoOcr(2, 5), 'Total a procesar: 4 páginas (Págs. 2 a 5)');
});

test('resolverTipoDocExtension clasifica web, texto_escrito y pdf', async () => {
  const m = await modPromise;
  assert.deepEqual(m.resolverTipoDocExtension('web'), { esTemporal: true, tipoDoc: 'web' });
  assert.deepEqual(m.resolverTipoDocExtension('texto_escrito'), { esTemporal: true, tipoDoc: 'texto_escrito' });
  assert.deepEqual(m.resolverTipoDocExtension('pdf'), { esTemporal: false, tipoDoc: 'pdf' });
  assert.deepEqual(m.resolverTipoDocExtension(undefined), { esTemporal: false, tipoDoc: 'pdf' });
});
