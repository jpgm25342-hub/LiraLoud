import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('webview_bridge: resuelve llamada exitosa con ()(), thenable y callback', async () => {
    const env = crearEntornoJS({
        api: {
            sumar_backend: async (a, b) => ({ ok: true, total: a + b }),
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    const resDoble = await env.window.eel.sumar_backend(3, 4)();
    assert.deepEqual(resDoble, { ok: true, total: 7 });

    const resThenable = await env.window.eel.sumar_backend(10, 5);
    assert.deepEqual(resThenable, { ok: true, total: 15 });

    let recibidoCb = null;
    await env.window.eel.sumar_backend(2, 8)((res) => { recibidoCb = res; });
    assert.deepEqual(recibidoCb, { ok: true, total: 10 });
});

test('webview_bridge: rechaza limpiamente ante error del backend sin promesas huérfanas', async () => {
    const env = crearEntornoJS({
        api: {
            fallar_backend: async () => { throw new Error('boom_backend'); },
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    await assert.rejects(
        () => env.window.eel.fallar_backend()(),
        /boom_backend/
    );
});

test('webview_bridge: método faltante retorna undefined y dispara callback sin lanzar', async () => {
    const env = crearEntornoJS({
        api: { metodo_existente: () => 42 },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    let cbVal = 'no_llamado';
    const res = await env.window.eel.metodo_inexistente(1, 2)((v) => { cbVal = v; });
    assert.equal(res, undefined);
    assert.equal(cbVal, undefined);
});

test('webview_bridge: sin pywebview inicial encola la llamada hasta pywebviewready', async () => {
    const env = crearEntornoJS({ api: null });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    const promesa = env.window.eel.ping_tardio('hola')();
    await new Promise(r => setTimeout(r, 15));

    env.window.pywebview = {
        api: { ping_tardio: (msg) => `eco:${msg}` },
        _returnValuesCallbacks: {},
    };
    env.window.dispatchEvent({ type: 'pywebviewready' });

    const res = await promesa;
    assert.equal(res, 'eco:hola');
});

test('webview_bridge: eel.expose registra función en window y _exposed_functions', () => {
    const env = crearEntornoJS({ api: {} });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');

    function miCallbackUI(x) { return x * 2; }
    env.window.eel.expose(miCallbackUI);
    assert.equal(env.window.miCallbackUI, miCallbackUI);
    assert.equal(env.window.eel._exposed_functions.miCallbackUI, miCallbackUI);
});

test('bootstrap: guardarTodosAjustes se ignora mientras el sistema arranca y serializa cuando está listo', async () => {
    const guardados = [];
    const env = crearEntornoJS({
        api: {
            guardar_ajustes_lectura: async (cfg) => { guardados.push(cfg); return true; },
            guardar_api_keys_json: async () => true,
        },
        globals: {
            ajustesInicialesCargados: false,
            velocidadLectura: 1.25,
            pitchLectura: 0.95,
            pausaPunto: 350,
            volumenPorcentaje: 80,
            obraActualTeatro: 'ObraDemo',
            vocesFavoritas: [],
            colorSubrayadorActual: '#00FF00',
            ocrAltaPrecisionActivo: true,
            ocrIdiomaActual: 'latin',
            autoOCRActivo: true,
            autoLayoutActivo: false,
            modoSoloLecturaActivo: true,
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/motorAudio/bootstrap.js');

    env.document.registrarElemento('input', 'chk-modo-privacidad', { checked: true });
    env.document.registrarElemento('input', 'chk-urls', { checked: true });
    env.document.registrarElemento('input', 'rng-zoom-pdf', { value: '120' });
    env.localStorage.setItem('liraloud_tutorial_completado', 'true');

    // 1. Arrancando -> no debe grabar
    await env.window.guardarTodosAjustes(false);
    assert.equal(guardados.length, 0);

    // 2. Sistema listo -> serializa y envía paquete completo
    env.window.ajustesInicialesCargados = true;
    await env.window.guardarTodosAjustes(false);
    assert.equal(guardados.length, 1);
    const cfg = guardados[0];
    assert.equal(cfg.velocidad, 1.25);
    assert.equal(cfg.volumen, 80);
    assert.equal(cfg.zoomPDF, 120);
    assert.equal(cfg.modo_privacidad, true);
    assert.equal(cfg.ocr_alta_precision, true);
    assert.equal(cfg.color_subrayador, '#00FF00');
    assert.equal(cfg.obra_actual, 'ObraDemo');
    assert.equal(cfg.tutorial_completado, true);
});
