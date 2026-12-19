import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarSubrayadorPure() {
    const entry = path.join(ROOT, 'web', 'src', 'engines', 'subrayador', 'subrayadorPure.ts');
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

const modPromise = cargarSubrayadorPure();

test('sanitizarColorHexSubrayado valida hex estricto y neutraliza XSS', async () => {
    const m = await modPromise;
    assert.equal(m.sanitizarColorHexSubrayado('#00FFFF'), '#00FFFF');
    assert.equal(m.sanitizarColorHexSubrayado('  #f1c40f  '), '#f1c40f');
    assert.equal(m.sanitizarColorHexSubrayado('#FF0000" onclick="alert(1)'), '#FFFF00');
    assert.equal(m.sanitizarColorHexSubrayado('#FFF'), '#FFFF00');
    assert.equal(m.sanitizarColorHexSubrayado('red'), '#FFFF00');
    assert.equal(m.sanitizarColorHexSubrayado('#12345G'), '#FFFF00');
    assert.equal(m.sanitizarColorHexSubrayado(null), '#FFFF00');
    assert.equal(m.sanitizarColorHexSubrayado(123), '#FFFF00');
});

test('obtenerCursorSubrayadorSvg interpola solo color sanitizado en data:image/svg+xml', async () => {
    const m = await modPromise;
    const cursorValido = m.obtenerCursorSubrayadorSvg('#00FF00');
    assert.ok(cursorValido.startsWith('url("data:image/svg+xml;utf8,'));
    assert.ok(cursorValido.includes("fill='%2300FF00'"));

    const cursorXss = m.obtenerCursorSubrayadorSvg('#112233" onload="alert(1)');
    assert.ok(cursorXss.includes("fill='%23FFFF00'"));
    assert.ok(!cursorXss.includes('onload'));
});

test('ordenarPalabrasPorLectura ordena por línea (deltaY <= 5) y luego por X sin mutar', async () => {
    const m = await modPromise;
    const entrada = [
        { texto: 'abajo', bbox: [10, 120, 50, 135] },
        { texto: 'derecha', bbox: [120, 53, 180, 68] },
        { texto: 'izquierda', bbox: [20, 50, 80, 65] },
    ];
    const ordenadas = m.ordenarPalabrasPorLectura(entrada);
    assert.deepEqual(ordenadas.map((p) => p.texto), ['izquierda', 'derecha', 'abajo']);
    assert.deepEqual(entrada.map((p) => p.texto), ['abajo', 'derecha', 'izquierda']);
});

test('calcularRectOverlaySubrayado aplica offsets, zoom y domScale correctamente', async () => {
    const m = await modPromise;
    const rect = m.calcularRectOverlaySubrayado({
        x0: 100,
        y0: 200,
        x1: 160,
        y1: 220,
        factorZoom: 1.5,
        wrapperLeft: 20,
        wrapperTop: 10,
        canvasLeft: 5,
        canvasTop: 15,
        canvasWidth: 600,
        canvasHeight: 800,
        clientWidth: 300,
        clientHeight: 400,
    });
    // domScale = 0.5, z = 1.5 -> factor 0.75
    assert.deepEqual(rect, {
        left: 25 + 100 * 0.75,
        top: 25 + 200 * 0.75,
        width: 60 * 0.75,
        height: 20 * 0.75,
    });

    const rectFallback = m.calcularRectOverlaySubrayado({
        x0: 10, y0: 20, x1: 30, y1: 40,
        factorZoom: 0,
        wrapperLeft: 0, wrapperTop: 0, canvasLeft: 0, canvasTop: 0,
        canvasWidth: 0, canvasHeight: 0, clientWidth: 0, clientHeight: 0,
    });
    assert.deepEqual(rectFallback, { left: 10, top: 20, width: 20, height: 20 });
});

test('coincideTarjetaExtraccionFiltros filtra por pestaña, color y página', async () => {
    const m = await modPromise;
    assert.deepEqual(
        m.coincideTarjetaExtraccionFiltros({
            esCaptura: false,
            colorDataset: '#00FFFF',
            pageDataset: '3',
            tabActiva: 'textos',
            colorFilter: '#00ffff',
            pageFilter: '3',
        }),
        { visible: true, esCaptura: false }
    );
    assert.deepEqual(
        m.coincideTarjetaExtraccionFiltros({
            esCaptura: true,
            colorDataset: '',
            pageDataset: '3',
            tabActiva: 'textos',
            colorFilter: '#00FFFF',
            pageFilter: '3',
        }),
        { visible: false, esCaptura: true }
    );
    assert.deepEqual(
        m.coincideTarjetaExtraccionFiltros({
            esCaptura: true,
            colorDataset: '',
            pageDataset: '3',
            tabActiva: 'capturas',
            colorFilter: '#00FFFF',
            pageFilter: '3',
        }),
        { visible: true, esCaptura: true }
    );
    assert.deepEqual(
        m.coincideTarjetaExtraccionFiltros({
            esCaptura: false,
            colorDataset: '#FFFF00',
            pageDataset: '2',
            tabActiva: 'todas',
            colorFilter: '#FF00FF',
            pageFilter: '',
        }),
        { visible: false, esCaptura: false }
    );
});
