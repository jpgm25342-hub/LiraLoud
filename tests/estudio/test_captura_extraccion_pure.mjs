import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarCapturaPure() {
  const entry = path.join(ROOT, 'web', 'src', 'components', 'capturaExtraccion', 'capturaExtraccionPure.ts');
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

const modPromise = cargarCapturaPure();

test('calcularInterseccionRecorteCanvas devuelve null si intersección < 5px o dimensiones inválidas', async () => {
  const m = await modPromise;
  const canvasRect = { left: 100, top: 100, right: 500, bottom: 700, width: 400, height: 600 };
  assert.equal(m.calcularInterseccionRecorteCanvas({ left: 10, top: 10, right: 50, bottom: 50 }, canvasRect, 800, 1200), null);
  assert.equal(m.calcularInterseccionRecorteCanvas({ left: 100, top: 100, right: 104, bottom: 200 }, canvasRect, 800, 1200), null);
  assert.equal(m.calcularInterseccionRecorteCanvas({ left: 100, top: 100, right: 200, bottom: 103 }, canvasRect, 800, 1200), null);
  assert.equal(m.calcularInterseccionRecorteCanvas({ left: 110, top: 110, right: 200, bottom: 200 }, { ...canvasRect, width: 0 }, 800, 1200), null);
});

test('calcularInterseccionRecorteCanvas escala correctamente al tamaño real del canvas', async () => {
  const m = await modPromise;
  const canvasRect = { left: 100, top: 50, right: 500, bottom: 650, width: 400, height: 600 };
  const res = m.calcularInterseccionRecorteCanvas(
    { left: 50, top: 150, right: 300, bottom: 350 },
    canvasRect,
    800,
    1200
  );
  assert.deepEqual(res, { x: 0, y: 200, w: 400, h: 400 });
});

test('generarSvgFallbackMiniatura y resolverSrcImagenCapturaPure resuelven data_url, img_src y fallback', async () => {
  const m = await modPromise;
  const fallback = m.generarSvgFallbackMiniatura();
  assert.ok(fallback.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.equal(m.resolverSrcImagenCapturaPure({ data_url: 'data:image/png;base64,AAA' }), 'data:image/png;base64,AAA');
  assert.equal(m.resolverSrcImagenCapturaPure({ img_src: 'data:image/jpeg;base64,BBB' }), 'data:image/jpeg;base64,BBB');
  assert.equal(m.resolverSrcImagenCapturaPure({ data_url: 'https://invalid.example' }), fallback);
  assert.equal(m.resolverSrcImagenCapturaPure(null), fallback);
});

test('clasificarVisibilidadTarjetaPorTab y filtrarListaPorTabPure filtran todas, textos y capturas', async () => {
  const m = await modPromise;
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(true, 'todas'), 'flex');
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(false, 'todas'), 'block');
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(true, 'textos'), 'none');
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(false, 'textos'), 'block');
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(true, 'capturas'), 'flex');
  assert.equal(m.clasificarVisibilidadTarjetaPorTab(false, 'capturas'), 'none');

  const items = [{ id: 1, esCaptura: false }, { id: 2, esCaptura: true }, { id: 3, esCaptura: false }];
  assert.equal(m.filtrarListaPorTabPure(items, 'todas').length, 3);
  assert.deepEqual(m.filtrarListaPorTabPure(items, 'textos').map((i) => i.id), [1, 3]);
  assert.deepEqual(m.filtrarListaPorTabPure(items, 'capturas').map((i) => i.id), [2]);
});

test('formatearEtiquetaPaginaCaptura, normalizarTituloCaptura y calcularContadoresExtraccionPure', async () => {
  const m = await modPromise;
  assert.equal(m.formatearEtiquetaPaginaCaptura(0, 'Página'), 'Página 1');
  assert.equal(m.formatearEtiquetaPaginaCaptura(4, 'Pág.'), 'Pág. 5');
  assert.equal(m.formatearEtiquetaPaginaCaptura(undefined, 'Pág.'), '');
  assert.equal(m.normalizarTituloCaptura('  Dijkstra  ', 'Fallback'), 'Dijkstra');
  assert.equal(m.normalizarTituloCaptura('   ', 'Fallback'), 'Fallback');
  assert.deepEqual(m.calcularContadoresExtraccionPure(3, 2), { todas: 5, textos: 3, capturas: 2 });
  assert.deepEqual(m.calcularContadoresExtraccionPure(-2, NaN), { todas: 0, textos: 0, capturas: 0 });
});
