import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

function prepararEntornoSubrayador(apiOverrides = {}) {
    const llamadas = { guardarAjustes: 0, lotes: [], borrados: [] };
    const env = crearEntornoJS({
        api: {
            agregar_subrayados_lote: async (...args) => {
                llamadas.lotes.push(args);
                return { success: true };
            },
            eliminar_subrayado_punto: async (...args) => {
                llamadas.borrados.push(args);
                return { success: true, id_borrado: 'rag_123' };
            },
            obtener_vista_rapida_pagina: async () => ({ imagen: 'data:image/jpeg;base64,AAA' }),
            ...apiOverrides,
        },
        globals: {
            rutaPDFActual: 'C:/docs/libro.pdf',
            paginaActual: 2,
            datosPagina: {
                factor_zoom: 1.5,
                palabras: [
                    { texto: 'Uno', bbox: [10, 20, 40, 35] },
                    { texto: 'Dos', bbox: [45, 20, 80, 35] },
                    { texto: 'Tres', bbox: [10, 50, 55, 65] },
                ],
            },
            dibujar: () => {},
            guardarTodosAjustes: () => { llamadas.guardarAjustes += 1; },
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/navegacion/subrayador.js');

    env.document.registrarElemento('div', 'group-highlight');
    env.document.registrarElemento('div', 'group-erase');
    env.document.registrarElemento('div', 'color-palette', { style: { display: 'block' } });
    env.document.registrarElemento('svg', 'ico-ink-1', { className: 'dynamic-ink' });
    env.document.registrarElemento('div', 'visor-container');
    env.document.registrarElemento('div', 'pdf-crop-wrapper', { offsetLeft: 0, offsetTop: 0 });
    env.document.registrarElemento('canvas', 'lienzo-pdf', {
        offsetLeft: 0, offsetTop: 0, width: 800, height: 1000, clientWidth: 800, clientHeight: 1000,
    });
    env.document.registrarElemento('div', 'extracted-texts');
    return { env, llamadas };
}

test('subrayador: setSubrayadoColor cambia entre #FFFF00, #00FF00 y #e74c3c y actualiza SVG/cursor', () => {
    const { env, llamadas } = prepararEntornoSubrayador();
    const ink = env.document.getElementById('ico-ink-1');
    const canvas = env.document.getElementById('lienzo-pdf');

    for (const color of ['#FFFF00', '#00FF00', '#e74c3c']) {
        env.window.setSubrayadoColor(color, true);
        assert.equal(env.window.colorSubrayadorActual, color);
        assert.equal(env.window.modoSubrayadorActivo, true);
        assert.equal(ink.getAttribute('fill'), color);
        assert.match(canvas.style.cursor, new RegExp(color.replace('#', ''), 'i'));
    }
    assert.equal(llamadas.guardarAjustes, 3);
    assert.equal(env.document.getElementById('color-palette').style.display, 'none');
});

test('subrayador: trazo con 0 palabras no envía lote; con N palabras dibuja sin duplicar y limpia overlays', async () => {
    const { env, llamadas } = prepararEntornoSubrayador();

    // Trazo vacío (0 palabras)
    env.window.iniciarTrazoSubrayado();
    env.window.finalizarTrazoSubrayado();
    await new Promise(r => setTimeout(r, 15));
    assert.equal(llamadas.lotes.length, 0);

    // Trazo con 3 palabras (re-arrastrando sobre el mismo rango no debe duplicar overlays)
    env.window.iniciarTrazoSubrayado();
    env.window.startIndexSubrayado = 0;
    env.window.currentIndexSubrayado = 2;
    env.window.procesarPalabraSubrayado();
    env.window.procesarPalabraSubrayado();
    assert.equal(env.document.querySelectorAll('.subrayado-visual').length, 3);

    env.window.finalizarTrazoSubrayado();
    await new Promise(r => setTimeout(r, 25));

    assert.equal(llamadas.lotes.length, 1);
    const [ruta, pag, coords, color, , texto] = llamadas.lotes[0];
    assert.equal(ruta, 'C:/docs/libro.pdf');
    assert.equal(pag, 2);
    assert.equal(coords.length, 3);
    assert.equal(color, '#FFFF00');
    assert.equal(texto, 'Uno Dos Tres');
    assert.equal(env.document.querySelectorAll('.subrayado-visual').length, 0);
    assert.equal(env.document.getElementById('extracted-texts').children.length, 1);
});

test('subrayador: borrarSubrayadoPuntual elimina tarjeta por id_borrado y tolera punto sin intersección', async () => {
    const { env, llamadas } = prepararEntornoSubrayador();
    const extracted = env.document.getElementById('extracted-texts');
    const card = env.document.createElement('div');
    card.id = 'rag_123';
    extracted.appendChild(card);

    env.window.borrarSubrayadoPuntual(50, 30);
    await new Promise(r => setTimeout(r, 25));
    assert.equal(llamadas.borrados.length, 1);
    assert.equal(env.document.getElementById('rag_123'), null);

    // Punto sin intersección no lanza error
    const { env: envSinMatch } = prepararEntornoSubrayador({
        eliminar_subrayado_punto: async () => ({ success: false }),
    });
    envSinMatch.window.borrarSubrayadoPuntual(999, 999);
    await new Promise(r => setTimeout(r, 20));
});
