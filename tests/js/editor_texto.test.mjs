import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

function prepararEntornoEditor(respBloques) {
    const env = crearEntornoJS({
        api: {
            listar_fuentes_editor: async () => ({
                success: true,
                fuentes: [{ familia: 'Helvetica', clave: 'helvetica', instalada: true, descargable: false }],
            }),
            obtener_bloques_texto_pagina: async () => respBloques,
        },
        globals: {
            rutaPDFActual: 'C:/docs/demo.pdf',
            paginaActual: 0,
            datosPagina: { factor_zoom: 1.5 },
            nivelZoomPDF: 1.0,
            memoriaLayout: {},
            cerrarEditorTexto: () => {},
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/navegacion/editorTexto.js');

    env.document.registrarElemento('div', 'group-text-editor');
    env.document.registrarElemento('button', 'btn-text-editor');
    env.document.registrarElemento('div', 'lira-pdf-text-editor-layer');
    env.document.registrarElemento('div', 'visor-container');
    env.document.registrarElemento('div', 'pdf-crop-wrapper', { offsetLeft: 10, offsetTop: 20 });
    env.document.registrarElemento('canvas', 'lienzo-pdf', {
        offsetLeft: 0,
        offsetTop: 0,
        width: 800,
        height: 1000,
        clientWidth: 800,
        clientHeight: 1000,
    });
    return env;
}

test('editorTexto: toggleModoEditorTexto(true/false) renderiza bloques y limpia estado al cerrar', async () => {
    const env = prepararEntornoEditor({
        success: true,
        bloques: [
            { id: 'b1', texto: 'Título', bbox: [10, 20, 120, 40] },
            { id: 'b2', texto: 'Párrafo', bbox: [10, 50, 200, 80] },
        ],
    });

    env.window.toggleModoEditorTexto(true);
    await new Promise(r => setTimeout(r, 25));

    const capa = env.document.getElementById('lira-pdf-text-editor-layer');
    assert.equal(env.window.modoEditorTextoActivo, true);
    assert.equal(capa.classList.contains('activo'), true);
    assert.equal(capa.children.length, 2);
    assert.equal(capa.children[0].className, 'bbox-overlay');
    assert.equal(env.window._winListeners.get('resize')?.size, 1);

    env.window.toggleModoEditorTexto(false);
    assert.equal(env.window.modoEditorTextoActivo, false);
    assert.equal(capa.classList.contains('activo'), false);
    assert.equal(capa.children.length, 0);
    assert.equal(env.window._winListeners.get('resize')?.size || 0, 0);
});

test('editorTexto: respuesta {success: false} o bloques vacíos no rompe estado ni deja overlays', async () => {
    for (const respuesta of [
        { success: false, error: 'Error simulado al extraer bloques' },
        { success: true, bloques: [] },
    ]) {
        const env = prepararEntornoEditor(respuesta);
        env.window.modoEditorTextoActivo = true;
        await env.window.renderizarBloquesEditor();

        const capa = env.document.getElementById('lira-pdf-text-editor-layer');
        assert.equal(env.window.modoEditorTextoActivo, true);
        assert.equal(capa.children.length, 0);
    }
});
