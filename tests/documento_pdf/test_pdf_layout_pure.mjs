import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarPdfLayoutPure() {
    const entry = path.join(ROOT, 'web', 'src', 'engines', 'pdf', 'pdfLayoutPure.ts');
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

const modPromise = cargarPdfLayoutPure();

test('proyectarPdfACanvas / proyectarCanvasAPdf / proyectarBBoxPdfACanvas manejan zoom y recorte', async () => {
    const m = await modPromise;
    const ctx = { escala: 1.5, nivelZoom: 2.0, originX: 24, originY: 12 };
    const bboxOriginal = [10, 20, 110, 70];

    const rect = m.proyectarPdfACanvas(bboxOriginal, ctx);
    assert.deepEqual(rect, { x: 54, y: 72, w: 300, h: 150 });

    const vuelta = m.proyectarCanvasAPdf(rect, ctx);
    assert.deepEqual(vuelta, bboxOriginal);

    const bboxCanvas = m.proyectarBBoxPdfACanvas(bboxOriginal, ctx);
    assert.deepEqual(bboxCanvas, [54, 72, 354, 222]);
});

test('tieneLimitesHActivos detecta márgenes superior e inferior mayores a 5 pts', async () => {
    const m = await modPromise;
    assert.equal(m.tieneLimitesHActivos(null, 800), false);
    assert.equal(m.tieneLimitesHActivos({}, 800), false);
    assert.equal(m.tieneLimitesHActivos({ '0': [0, 800] }, 800), false);
    assert.equal(m.tieneLimitesHActivos({ '0': [4, 796] }, 800), false);
    assert.equal(m.tieneLimitesHActivos({ '0': [12, 800] }, 800), true);
    assert.equal(m.tieneLimitesHActivos({ '0': [0, 780] }, 800), true);
});

test('clonarLayoutIA / clonarLimitesH / clonarZonasExcluidas producen aislamiento profundo con structuredClone', async () => {
    const m = await modPromise;
    const origen = {
        exito: true,
        cortesV: [{ x: 300, yMin: 0, yMax: 800 }],
        limitesH: { '0': [40, 760], '1': [50, 750] },
        zonasExcluidas: [[10, 20, 80, 90]],
    };
    const clon = m.clonarLayoutIA(origen);
    clon.cortesV[0].x = 450;
    clon.limitesH['0'][0] = 99;
    clon.zonasExcluidas[0][2] = 199;

    assert.equal(origen.cortesV[0].x, 300);
    assert.equal(origen.limitesH['0'][0], 40);
    assert.equal(origen.zonasExcluidas[0][2], 80);

    const limClon = m.clonarLimitesH(origen.limitesH);
    limClon['1'][1] = 500;
    assert.equal(origen.limitesH['1'][1], 750);

    const zonasClon = m.clonarZonasExcluidas(origen.zonasExcluidas);
    zonasClon[0][0] = 1;
    assert.equal(origen.zonasExcluidas[0][0], 10);
});

test('buscarPaginaReferenciaParidad, heredarLimitesHDesdeReferencia y normalizarLimitesHConAltoPagina', async () => {
    const m = await modPromise;
    const memoria = {
        '0': { height: 800, limitesH: { '0': [60, 740] } },
        '1': { height: 800, limitesH: { '0': [30, 770] } },
        '2': { height: 800, limitesH: { '0': [80, 720] } },
    };

    const refPar = m.buscarPaginaReferenciaParidad(4, memoria, (l) => Boolean(l?.limitesH));
    assert.equal(refPar, 2);

    const refImpar = m.buscarPaginaReferenciaParidad(3, memoria, (l) => Boolean(l?.limitesH));
    assert.equal(refImpar, 1);

    const heredado = m.heredarLimitesHDesdeReferencia(4, memoria, [{ x: 300, yMin: 0, yMax: 900 }], 900);
    assert.deepEqual(heredado, { '0': [80, 820], '1': [80, 820] });

    const normalizado = m.normalizarLimitesHConAltoPagina({ '0': [-10, 999] }, [{ x: 300, yMin: 0, yMax: 700 }], 700);
    assert.deepEqual(normalizado, { '0': [0, 700], '1': [0, 700] });
});
