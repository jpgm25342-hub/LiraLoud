import test from 'node:test';
import assert from 'node:assert/strict';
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

const utilsPureMod = cargarModuloTS('web/src/engines/herramientas/pdfEditorUtilsPure.ts');
const moverPureMod = cargarModuloTS('web/src/engines/herramientas/moverElementosPure.ts');
const figurasPureMod = cargarModuloTS('web/src/engines/herramientas/figurasPdfPure.ts');

test('pdfEditorUtilsPure: clamp, normalizarDeltaAngulo, resize libre/proporcional y snap rotación', async () => {
  const m = await utilsPureMod;
  assert.equal(m.clampEditor(15, 0, 10), 10);
  assert.equal(m.clampEditor(-5, 0, 10), 0);
  assert.equal(m.normalizarDeltaAngulo(270), -90);
  assert.equal(m.normalizarDeltaAngulo(-270), 90);

  const bounds = { minX: 0, minY: 0, maxX: 500, maxY: 500 };
  const origRect = { x: 100, y: 100, w: 100, h: 50 };
  const libre = m.calcularRectRedimensionado(
    { handle: 'se', startClientX: 200, startClientY: 150, origRect, bounds },
    260, 180, false, 10
  );
  assert.deepEqual(libre, { x: 100, y: 100, w: 160, h: 80 });

  const prop = m.calcularRectRedimensionado(
    { handle: 'se', startClientX: 200, startClientY: 150, origRect, bounds },
    250, 160, true, 10
  );
  assert.equal(Math.round(prop.w / prop.h), 2);
  assert.equal(prop.w, 150);
  assert.equal(prop.h, 75);

  const snapShift = m.aplicarImanRotacion(14, 0, { shiftKey: true });
  assert.deepEqual(snapShift, { delta: 15, total: 15, snapped: true });

  const snapCardinal = m.aplicarImanRotacion(88, 0);
  assert.deepEqual(snapCardinal, { delta: 90, total: 90, snapped: true });

  const libreRot = m.aplicarImanRotacion(22.34, 10);
  assert.deepEqual(libreRot, { delta: 22.3, total: 32.3, snapped: false });
});

test('moverElementosPure: validación, candidato óptimo, delta, badge y atajo Ctrl+Z', async () => {
  const m = await moverPureMod;
  assert.equal(m.esTipoElementoMoverValido({ tipo: 'imagen' }), true);
  assert.equal(m.esTipoElementoMoverValido({ tipo: 'figura' }), true);
  assert.equal(m.esTipoElementoMoverValido({ tipo: 'freetext' }), true);
  assert.equal(m.esTipoElementoMoverValido({ tipo: 'otro' }), false);

  const elementos = [
    { id: 'img-1', tipo: 'imagen', xref: 10, bbox: [10, 10, 50, 50] },
    { id: 'img-2', tipo: 'imagen', xref: 20, bbox: [100, 100, 180, 180] },
  ];
  assert.equal(
    m.resolverMejorCandidatoSeleccion(elementos, { tipo: 'imagen', xref: 20, bbox: [102, 99, 181, 179] }, null),
    'img-2'
  );
  assert.equal(m.resolverMejorCandidatoSeleccion(elementos, null, 'img-1'), 'img-1');
  assert.equal(m.resolverMejorCandidatoSeleccion(elementos, null, 'inexistente'), null);

  assert.equal(m.calcularDeltaMaximoRect({ x: 10, y: 20, w: 30, h: 40 }, { x: 12, y: 20, w: 35, h: 40 }), 5);

  assert.deepEqual(m.calcularPosicionBadgeAngulo(990, 5, null, 1000, 800), { left: 930, top: 8 });
  assert.deepEqual(m.calcularPosicionBadgeAngulo(undefined, undefined, { left: 100, top: 100, width: 80 }, 1000, 800), {
    left: 120,
    top: 68,
  });

  assert.equal(m.esAtajoDeshacerMover({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, key: 'z' }), true);
  assert.equal(m.esAtajoDeshacerMover({ ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, key: 'z' }), false);
});

test('figurasPdfPure: snap flecha, rect preview, posicionamiento popover, nombres y estilo', async () => {
  const m = await figurasPureMod;
  const sinSnap = m.calcularPuntoSnapFlecha(10, 10, 50, 22, false);
  assert.deepEqual(sinSnap, { x: 50, y: 22 });

  const conSnap = m.calcularPuntoSnapFlecha(0, 0, 100, 5, true);
  assert.equal(Math.round(conSnap.y), 0);
  assert.ok(conSnap.x > 99);

  assert.deepEqual(m.calcularRectPreviewForma(100, 100, 60, 150, 'rect', false), { x: 60, y: 100, w: 40, h: 50 });
  assert.deepEqual(m.calcularRectPreviewForma(100, 100, 140, 120, 'rect', true), { x: 100, y: 100, w: 40, h: 40 });
  assert.deepEqual(m.calcularRectPreviewForma(100, 100, 140, 120, 'crop_img', true), { x: 100, y: 100, w: 40, h: 20 });

  assert.deepEqual(m.calcularPosicionPopoverEstilo(null, 230, 220, 1280, 720), { left: 0, top: 100, centered: true });
  assert.deepEqual(
    m.calcularPosicionPopoverEstilo({ left: 100, top: 100, right: 200 }, 230, 220, 1280, 720),
    { left: 212, top: 100, centered: false }
  );
  assert.deepEqual(
    m.calcularPosicionPopoverEstilo({ left: 1000, top: 600, right: 1100 }, 230, 220, 1280, 720),
    { left: 758, top: 488, centered: false }
  );

  const txt = (_k, fb) => fb;
  assert.equal(m.obtenerNombreTipoFigura('arrow', txt), 'Flecha');
  assert.equal(m.obtenerNombreTipoFigura('circle', txt), 'Círculo / Óvalo');
  assert.equal(m.obtenerNombreTipoFigura('rect', txt), 'Rectángulo');

  assert.deepEqual(
    m.resolverEstiloFiguraCambios(
      { tipoFigura: 'arrow', colorBordeActual: '#111111', colorRellenoActual: '#ffffff', sinRellenoActual: true, grosorActual: 2 },
      { color_borde: '#ff0000' }
    ),
    { colorBorde: '#ff0000', rellenoParam: '#ff0000', grosor: 2 }
  );
  assert.deepEqual(
    m.resolverEstiloFiguraCambios(
      { tipoFigura: 'rect', colorBordeActual: '#111111', colorRellenoActual: '#3498db', sinRellenoActual: true, grosorActual: 3 },
      { grosor: 4 }
    ),
    { colorBorde: '#111111', rellenoParam: 'none', grosor: 4 }
  );
});
