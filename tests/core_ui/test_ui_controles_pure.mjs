import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarModuloPure(relPath) {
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

const purePromise = cargarModuloPure('web/src/engines/audio/lecturaManualPure.ts');

test('centroBBox y puntoDentroDeRectsOracion calculan centro y tolerancia ignorando [0,0,0,0]', async () => {
  const { centroBBox, puntoDentroDeRectsOracion } = await purePromise;

  assert.deepEqual(centroBBox([10, 20, 50, 60]), [30, 40]);
  assert.equal(puntoDentroDeRectsOracion(15, 25, null, 2), false);
  assert.equal(puntoDentroDeRectsOracion(0, 0, [[0, 0, 0, 0]], 2), false);
  assert.equal(puntoDentroDeRectsOracion(8, 25, [[10, 20, 50, 60]], 2), true);
  assert.equal(puntoDentroDeRectsOracion(7, 25, [[10, 20, 50, 60]], 2), false);
});

test('buscarOracionPorGeometriaPure resuelve por rects y respaldo por palabras cercanas', async () => {
  const { buscarOracionPorGeometriaPure } = await purePromise;

  const oraciones = [
    { texto: 'Primera', rects: [[10, 10, 100, 30]], palabras: [] },
    { texto: 'Segunda', rects: [], palabras: [{ texto: 'clave', bbox: [200, 50, 240, 70] }] },
  ];

  assert.equal(buscarOracionPorGeometriaPure(null, { texto: 'x', bbox: [10, 10, 20, 20] }), -1);
  assert.equal(buscarOracionPorGeometriaPure(oraciones, { texto: 'x' }), -1);
  assert.equal(buscarOracionPorGeometriaPure(oraciones, { texto: 'a', bbox: [20, 15, 40, 25] }), 0);
  assert.equal(buscarOracionPorGeometriaPure(oraciones, { texto: 'clave', bbox: [202, 52, 242, 72] }), 1);
  assert.equal(buscarOracionPorGeometriaPure(oraciones, { texto: 'lejos', bbox: [400, 400, 430, 420] }), -1);
});

test('obtenerPalabrasDeOracionPure prioriza _palabrasOriginales, palabras y fallback geometrico', async () => {
  const { obtenerPalabrasDeOracionPure } = await purePromise;

  const orig = [{ texto: 'orig', bbox: [1, 1, 5, 5] }];
  const pal = [{ texto: 'pal', bbox: [10, 10, 20, 20] }];
  const todasDoc = [
    { texto: 'dentro', bbox: [15, 15, 35, 35] },
    { texto: 'fuera', bbox: [300, 300, 320, 320] },
  ];

  assert.deepEqual(obtenerPalabrasDeOracionPure(null, todasDoc), []);
  assert.deepEqual(obtenerPalabrasDeOracionPure({ _palabrasOriginales: orig, palabras: pal }, todasDoc), orig);
  assert.deepEqual(obtenerPalabrasDeOracionPure({ palabras: pal }, todasDoc), pal);
  assert.deepEqual(
    obtenerPalabrasDeOracionPure({ palabras: [], rects: [[10, 10, 50, 50]] }, todasDoc),
    [{ texto: 'dentro', bbox: [15, 15, 35, 35] }]
  );
});

test('buscarIndicePalabraEnOracionPure encuentra referencia exacta, por bbox cercano o menor distancia', async () => {
  const { buscarIndicePalabraEnOracionPure } = await purePromise;

  const p0 = { texto: 'uno', bbox: [10, 10, 30, 30] };
  const p1 = { texto: 'dos', bbox: [40, 10, 70, 30] };
  const p2 = { texto: 'tres', bbox: [80, 50, 120, 70] };
  const lista = [p0, p1, p2];

  assert.equal(buscarIndicePalabraEnOracionPure(lista, null), 0);
  assert.equal(buscarIndicePalabraEnOracionPure(lista, p1), 1);
  assert.equal(buscarIndicePalabraEnOracionPure(lista, { texto: 'copia', bbox: [42, 12, 72, 32] }), 1);
  assert.equal(buscarIndicePalabraEnOracionPure(lista, { texto: 'cerca3', bbox: [95, 52, 115, 68] }), 2);
});

test('acotarValorInput y calcularDeltaValorInput aplican limites y redondeo a 1 decimal', async () => {
  const { acotarValorInput, calcularDeltaValorInput } = await purePromise;

  assert.equal(acotarValorInput(0.2, 0.5, 3.0), 0.5);
  assert.equal(acotarValorInput(4.5, 0.5, 3.0), 3.0);
  assert.equal(acotarValorInput(1.7, 0.5, 3.0), 1.7);

  assert.equal(calcularDeltaValorInput(1.0, 0.1, 0.5, 3.0), 1.1);
  assert.equal(calcularDeltaValorInput(1.2, -0.1, 0.5, 3.0), 1.1);
  assert.equal(calcularDeltaValorInput(3.0, 0.1, 0.5, 3.0), null);
  assert.equal(calcularDeltaValorInput(0.5, -0.1, 0.5, 3.0), null);
});
