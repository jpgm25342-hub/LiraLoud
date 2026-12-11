import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crearEntornoJS, cargarScript, REPO_ROOT } from './harness.mjs';

test('Área 1 (webview_bridge): _returnValuesCallbacks protegido contra callbacks obsoletos', () => {
    const env = crearEntornoJS({ api: { ok: () => 1 } });
    env.window.pywebview._returnValuesCallbacks = { fnA: {} };
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    // Callback inexistente en _returnValuesCallbacks no debe lanzar TypeError
    const cb = env.window.pywebview._returnValuesCallbacks.fnA.cb_obsoleto_99;
    assert.equal(typeof cb, 'function');
    assert.doesNotThrow(() => cb('ignorado'));
});

test('Área 1 (bootstrap): no retira prematuramente #pantalla-carga a nivel superior antes de window.onload', () => {
    const env = crearEntornoJS({ api: {}, usarFakeTimers: true });
    const pantalla = env.document.registrarElemento('div', 'pantalla-carga', {
        style: { opacity: '1', display: 'flex' },
    });

    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/motorAudio/bootstrap.js');

    assert.equal(pantalla.style.opacity, '1');
    env.reloj.avanzar(600);
    assert.equal(pantalla.style.display, 'flex');
});

test('Área 1 (bootstrap): restablecerEstiloBase y restablecerAudioBase restauran defaults y guardan', async () => {
    const guardados = [];
    const env = crearEntornoJS({
        api: {
            cargar_ajustes_lectura: async () => ({ color: '#ff0000', velocidad: 2.0, volumen: 40, extra: 'keep' }),
            guardar_ajustes_lectura: async (cfg) => { guardados.push(cfg); return true; },
        },
        globals: {
            liraConfirm: async () => true,
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/motorAudio/bootstrap.js');

    await env.window.restablecerEstiloBase();
    assert.equal(guardados.length, 1);
    assert.equal(guardados[0].color, '#ffff00');
    assert.equal(guardados[0].llenado, false);
    assert.equal(guardados[0].extra, 'keep');

    await env.window.restablecerAudioBase();
    assert.equal(guardados.length, 2);
    assert.equal(guardados[1].velocidad, 1.0);
    assert.equal(guardados[1].tono, 1.0);
    assert.equal(guardados[1].volumen, 100);
    assert.equal(env.window.location._reloaded, 2);
});

test('Área 2 y 3 (pdfEditorUtils): proyección bidireccional Canvas <-> PDF y redimensionado con/sin Shift', () => {
    const env = crearEntornoJS({
        globals: {
            paginaActual: 0,
            datosPagina: {
                factor_zoom: 1.5,
                ancho_pagina_pdf: 600,
                alto_pagina_pdf: 800,
            },
            nivelZoomPDF: 1.0,
            memoriaLayout: {},
        },
    });
    env.document.registrarElemento('div', 'visor-container');
    env.document.registrarElemento('div', 'pdf-crop-wrapper', { offsetLeft: 20, offsetTop: 30 });
    env.document.registrarElemento('canvas', 'lienzo-pdf', {
        offsetLeft: 0, offsetTop: 0, width: 900, height: 1200, clientWidth: 900, clientHeight: 1200,
    });

    cargarScript(env.context, 'web/js/navegacion/pdfEditorUtils.js');
    const u = env.window.LiraPdfEditorUtils;
    assert.ok(u);

    // Proyección PDF -> Canvas -> PDF (ida y vuelta)
    const bboxOriginal = [100, 200, 220, 280];
    const rectCanvas = u.proyectarPdfACanvas(bboxOriginal);
    assert.ok(rectCanvas && rectCanvas.w > 0 && rectCanvas.h > 0);

    const bboxVuelta = u.proyectarCanvasAPdf(rectCanvas);
    assert.ok(Math.abs(bboxVuelta[0] - bboxOriginal[0]) < 1.0);
    assert.ok(Math.abs(bboxVuelta[1] - bboxOriginal[1]) < 1.0);
    assert.ok(Math.abs(bboxVuelta[2] - bboxOriginal[2]) < 1.0);
    assert.ok(Math.abs(bboxVuelta[3] - bboxOriginal[3]) < 1.0);

    // Redimensionado con Shift mantiene proporción, sin Shift permite libre
    const bounds = { minX: 0, minY: 0, maxX: 900, maxY: 1200 };
    const orig = { x: 100, y: 100, w: 200, h: 100 };
    const op = { origRect: orig, bounds, handle: 'se', startClientX: 0, startClientY: 0 };
    const rShift = u.calcularRectRedimensionado(op, 100, 20, true, 16);
    assert.ok(Math.abs((rShift.w / rShift.h) - 2.0) < 0.05);

    const rLibre = u.calcularRectRedimensionado(op, 100, 20, false, 16);
    assert.equal(rLibre.w, 300);
    assert.equal(rLibre.h, 120);
});

test('Área 3 (exclusividad herramientas): activar subrayador desactiva borrador y editor de texto', () => {
    const env = crearEntornoJS({
        api: {
            listar_fuentes_editor: async () => ({ success: true, fuentes: [] }),
            obtener_bloques_texto_pagina: async () => ({ success: true, bloques: [] }),
        },
        globals: {
            rutaPDFActual: 'C:/docs/a.pdf',
            paginaActual: 0,
            datosPagina: { factor_zoom: 1.5 },
            cerrarEditorTexto: () => {},
        },
    });
    env.document.registrarElemento('canvas', 'lienzo-pdf');
    env.document.registrarElemento('div', 'group-highlight');
    env.document.registrarElemento('div', 'group-erase');
    env.document.registrarElemento('div', 'group-text-editor');
    env.document.registrarElemento('div', 'lira-pdf-text-editor-layer');

    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/navegacion/subrayador.js');
    cargarScript(env.context, 'web/js/navegacion/editorTexto.js');

    env.window.toggleModoEditorTexto(true);
    assert.equal(env.window.modoEditorTextoActivo, true);

    env.window.toggleModoSubrayador(true);
    assert.equal(env.window.modoSubrayadorActivo, true);
    assert.equal(env.window.modoEditorTextoActivo, false);
    assert.equal(env.window.modoBorradorActivo, false);

    env.window.toggleModoBorrador(true);
    assert.equal(env.window.modoBorradorActivo, true);
    assert.equal(env.window.modoSubrayadorActivo, false);
});

test('Área 1 (componentes.js): index.html ya no declara data-componente huérfanos y cualquier fragmento declarado existe en disco', () => {
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'web/index.html'), 'utf-8');
    const matches = [...indexHtml.matchAll(/data-componente="([^"]+)"/g)].map(m => m[1]);
    for (const rel of matches) {
        const ruta = path.join(REPO_ROOT, 'web', rel);
        assert.equal(fs.existsSync(ruta), true, `Falta componente HTML referenciado: ${rel}`);
    }
    assert.equal(matches.length, 0, `Tras Fase 3.6 no deben quedar data-componente en web/index.html: ${matches.join(', ')}`);
});
