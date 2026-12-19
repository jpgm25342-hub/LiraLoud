import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarVisorGeometriaPure() {
    const entry = path.join(ROOT, 'web', 'src', 'engines', 'visor', 'visorGeometriaPure.ts');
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

const modPromise = cargarVisorGeometriaPure();

test('hexToRGBA y calcularAnchoKaraoke calculan color RGBA y progreso fluido', async () => {
    const m = await modPromise;
    assert.equal(m.hexToRGBA('#00b4ff', 0.15), 'rgba(0, 180, 255, 0.15)');
    assert.equal(m.hexToRGBA('#ffff00', 0.75), 'rgba(255, 255, 0, 0.75)');

    assert.equal(m.calcularAnchoKaraoke(120, false, 1, 3, 0.5), 120);
    assert.equal(m.calcularAnchoKaraoke(120, true, 1, 3, 0.5), 60);
    assert.equal(m.calcularAnchoKaraoke(100, true, 0, 0, 0.25), 25);
});

test('detectarHitCorteV detecta cuerpo V, manija V_TOP y manija V_BOTTOM', async () => {
    const m = await modPromise;
    const vis = { minX: 0, maxX: 900, minY: 0, maxY: 1200 };
    const cortes = [{ x: 300, yMin: 50, yMax: 700 }];
    const z = 1.5; // x=450, y0=75, y1=1050

    assert.deepEqual(m.detectarHitCorteV(452, 76, z, vis, cortes, 800), {
        tipo: 'V_TOP', index: 0, cursor: 'row-resize',
    });
    assert.deepEqual(m.detectarHitCorteV(450, 1048, z, vis, cortes, 800), {
        tipo: 'V_BOTTOM', index: 0, cursor: 'row-resize',
    });
    assert.deepEqual(m.detectarHitCorteV(455, 400, z, vis, cortes, 800), {
        tipo: 'V', index: 0, cursor: 'col-resize',
    });
    assert.equal(m.detectarHitCorteV(500, 400, z, vis, cortes, 800), null);
});

test('detectarHitLimiteH detecta borde superior e inferior por columna', async () => {
    const m = await modPromise;
    const vis = { minX: 0, maxX: 900, minY: 0, maxY: 1200 };
    const cortes = [{ x: 300, yMin: 0, yMax: 800 }];
    const limites = { '0': [40, 760], '1': [80, 720] };
    const z = 1.5;

    assert.deepEqual(m.detectarHitLimiteH(150, 62, z, vis, cortes, limites, 600), {
        tipo: 'H', colKey: '0', cual: 0,
    });
    assert.deepEqual(m.detectarHitLimiteH(600, 1082, z, vis, cortes, limites, 600), {
        tipo: 'H', colKey: '1', cual: 1,
    });
    assert.equal(m.detectarHitLimiteH(150, 500, z, vis, cortes, limites, 600), null);
});

test('evaluarInteraccionZonaExcluida y calcularNuevaCajaArrastreZona operan delete, resize y move', async () => {
    const m = await modPromise;
    const zonas = [[100, 100, 200, 200]];
    const z = 1.0;

    assert.deepEqual(m.evaluarInteraccionZonaExcluida(189, 111, z, zonas), {
        index: 0, tipo: 'delete', cursor: 'pointer',
    });
    assert.deepEqual(m.evaluarInteraccionZonaExcluida(200, 200, z, zonas), {
        index: 0, tipo: 'resize', handle: 'se', cursor: 'nwse-resize',
    });
    assert.deepEqual(m.evaluarInteraccionZonaExcluida(150, 150, z, zonas), {
        index: 0, tipo: 'move', handle: 'move', cursor: 'move',
    });
    assert.equal(m.evaluarInteraccionZonaExcluida(50, 50, z, zonas), null);

    const movida = m.calcularNuevaCajaArrastreZona([100, 100, 200, 200], 'move', 'move', 550, 50, 600, 800);
    assert.deepEqual(movida, [500, 150, 600, 250]);

    const redim = m.calcularNuevaCajaArrastreZona([100, 100, 200, 200], 'resize', 'nw', -30, 40, 600, 800);
    assert.deepEqual(redim, [70, 140, 200, 200]);
});

test('buscarPalabraHoverEnPunto selecciona palabra cuya bbox contiene el punto dentro de tolerancia', async () => {
    const m = await modPromise;
    const palabras = [
        { texto: 'Hola', bbox: [10, 10, 50, 30] },
        { texto: 'Mundo', bbox: [60, 10, 110, 30] },
    ];
    const z = 1.5; // Mundo -> [90, 15, 165, 45]
    const hit = m.buscarPalabraHoverEnPunto(125, 30, z, palabras);
    assert.equal(hit?.texto, 'Mundo');
    assert.equal(m.buscarPalabraHoverEnPunto(400, 400, z, palabras), null);
});
