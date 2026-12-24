import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarModuloTS(relPath) {
  const entry = path.join(ROOT, relPath);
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

const zenPureMod = cargarModuloTS('web/src/engines/herramientas/zenModePure.ts');

test('zenModePure: resolverIdSelectTraduccionZen mapea tipos válidos y retorna null en otros', async () => {
  const m = await zenPureMod;
  assert.equal(m.resolverIdSelectTraduccionZen('origen'), 'sel-traduccion-origen');
  assert.equal(m.resolverIdSelectTraduccionZen('destino'), 'sel-traduccion-destino');
  assert.equal(m.resolverIdSelectTraduccionZen('modo'), 'sel-traduccion-modo');
  assert.equal(m.resolverIdSelectTraduccionZen('desconocido'), null);
  assert.equal(m.resolverIdSelectTraduccionZen(''), null);
});

test('zenModePure: REGLAS_CIERRE_ZEN y obtenerReglasCierreParaExcepto excluyen correctamente', async () => {
  const m = await zenPureMod;
  assert.equal(m.REGLAS_CIERRE_ZEN.length, 11);

  const todas = m.obtenerReglasCierreParaExcepto('');
  assert.equal(todas.length, 11);

  const sinOcr = m.obtenerReglasCierreParaExcepto('ocr');
  assert.equal(sinOcr.length, 10);
  assert.equal(sinOcr.some((r) => r.claves.includes('ocr')), false);

  const sinBiblioteca = m.obtenerReglasCierreParaExcepto('biblioteca');
  assert.equal(sinBiblioteca.length, 10);
  assert.equal(sinBiblioteca.some((r) => r.claves.includes('biblioteca')), false);

  const sinOrganizarPdf = m.obtenerReglasCierreParaExcepto('organizar_pdf');
  assert.equal(sinOrganizarPdf.length, 10);
  assert.equal(sinOrganizarPdf.some((r) => r.claves.includes('organizar_pdf')), false);

  const sinNotas = m.obtenerReglasCierreParaExcepto('notas');
  assert.equal(sinNotas.length, 10);
  assert.equal(sinNotas.some((r) => r.claves.includes('notas')), false);

  const sinNotaRapida = m.obtenerReglasCierreParaExcepto('nota_rapida');
  assert.equal(sinNotaRapida.length, 10);
  assert.equal(sinNotaRapida.some((r) => r.claves.includes('nota_rapida')), false);

  const sinTraduccion = m.obtenerReglasCierreParaExcepto('traduccion');
  assert.equal(sinTraduccion.some((r) => r.details?.includes('zen-details-traduccion')), false);
});

test('zenModePure: calcularNuevoZoomZen calcula porcentaje y acota entre 50 y 250', async () => {
  const m = await zenPureMod;
  assert.equal(m.calcularNuevoZoomZen(1, 15), 115);
  assert.equal(m.calcularNuevoZoomZen(1, -15), 85);
  assert.equal(m.calcularNuevoZoomZen(undefined, 15), 115);
  assert.equal(m.calcularNuevoZoomZen(Number.NaN, -15), 85);
  assert.equal(m.calcularNuevoZoomZen(0.5, -15), 50);
  assert.equal(m.calcularNuevoZoomZen(0.55, -15), 50);
  assert.equal(m.calcularNuevoZoomZen(2.5, 15), 250);
  assert.equal(m.calcularNuevoZoomZen(2.45, 15), 250);
});

test('zenRuntime y zenTypes fueron retirados', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'web/src/core/runtime/zenRuntime.ts')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'web/src/core/runtime/zenTypes.ts')), false);
});
