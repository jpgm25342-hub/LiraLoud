import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarBuscadorPdfPure() {
    const entry = path.join(ROOT, 'web', 'src', 'components', 'buscadorPdf', 'buscadorPdfPure.ts');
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

const modPromise = cargarBuscadorPdfPure();

test('extraerRectPrincipalBusqueda maneja bbox plano, lista de rects y objeto {rects}', async () => {
    const m = await modPromise;
    assert.equal(m.extraerRectPrincipalBusqueda(null), null);
    assert.deepEqual(m.extraerRectPrincipalBusqueda([10, 20, 50, 35]), [10, 20, 50, 35]);
    assert.deepEqual(m.extraerRectPrincipalBusqueda([[5, 10, 15, 20], [25, 30, 35, 40]]), [5, 10, 15, 20]);
    assert.deepEqual(m.extraerRectPrincipalBusqueda({ rects: [[1, 2, 3, 4]] }), [1, 2, 3, 4]);
    assert.equal(m.extraerRectPrincipalBusqueda([1, 2]), null);
});

test('normalizarRespuestaBusqueda normaliza arrays legados, objetos paginados y valores inválidos', async () => {
    const m = await modPromise;
    assert.deepEqual(m.normalizarRespuestaBusqueda([{ pagina: 1, frase: 'abc' }]), {
        resultados: [{ pagina: 1, frase: 'abc' }],
        hayMas: false,
        siguientePagina: null,
        siguienteOffset: 0,
    });
    assert.deepEqual(
        m.normalizarRespuestaBusqueda({
            resultados: [{ pagina: 2, frase: 'xyz' }],
            hay_mas: true,
            siguiente_pagina: 4,
            siguiente_offset: 3,
        }),
        { resultados: [{ pagina: 2, frase: 'xyz' }], hayMas: true, siguientePagina: 4, siguienteOffset: 3 }
    );
    assert.deepEqual(m.normalizarRespuestaBusqueda(null), {
        resultados: [], hayMas: false, siguientePagina: null, siguienteOffset: 0,
    });
});

test('claveCoincidenciaBusqueda genera clave determinista por página, coords y frase truncada', async () => {
    const m = await modPromise;
    const k1 = m.claveCoincidenciaBusqueda({ pagina: 2, coords: [10.12, 20.48, 40, 30], frase: 'hola mundo' });
    const k2 = m.claveCoincidenciaBusqueda({ pagina: 2, coords: [10.14, 20.51, 40, 30], frase: 'hola mundo' });
    assert.equal(k1, '2|101,205,400,300|hola mundo');
    assert.equal(k2, '2|101,205,400,300|hola mundo');
});

test('calcularScrollVisorARect escala coordenadas PDF al canvas y centra con margen 0.35', async () => {
    const m = await modPromise;
    const pos = m.calcularScrollVisorARect([100, 200, 150, 220], {
        altoPdf: 800,
        anchoPdf: 600,
        offsetHeight: 1600,
        offsetWidth: 1200,
        offsetTop: 20,
        offsetLeft: 10,
        clientHeight: 600,
        clientWidth: 800,
    });
    // scaleY=2, y=200 -> 400 + 20 - 210 = 210; scaleX=2, x=100 -> 200 + 10 - 280 = -70 -> 0
    assert.deepEqual(pos, { top: 210, left: 0 });
});

test('calcularIndiceNavegacionBusqueda cicla con wrap-around y tolera lista vacía', async () => {
    const m = await modPromise;
    assert.equal(m.calcularIndiceNavegacionBusqueda(0, 0, 1), -1);
    assert.equal(m.calcularIndiceNavegacionBusqueda(0, 3, 1), 1);
    assert.equal(m.calcularIndiceNavegacionBusqueda(2, 3, 1), 0);
    assert.equal(m.calcularIndiceNavegacionBusqueda(0, 3, -1), 2);
});

test('extraerRectsResaltadoBuscador soporta bbox plano, array de rects y objeto {rects, bbox}', async () => {
    const m = await modPromise;
    assert.deepEqual(m.extraerRectsResaltadoBuscador([1, 2, 3, 4], null), {
        rects: [[1, 2, 3, 4]],
        bbox: null,
    });
    assert.deepEqual(
        m.extraerRectsResaltadoBuscador({ rects: [[1, 2, 3, 4], [5, 6, 7, 8]], bbox: [1, 2, 7, 8] }, null),
        { rects: [[1, 2, 3, 4], [5, 6, 7, 8]], bbox: [1, 2, 7, 8] }
    );
    assert.deepEqual(
        m.extraerRectsResaltadoBuscador({ rects: [[1, 2, 3, 4]], bbox: [1, 2, 3, 4] }, [10, 20, 30, 40]),
        { rects: [[1, 2, 3, 4]], bbox: [10, 20, 30, 40] }
    );
});
