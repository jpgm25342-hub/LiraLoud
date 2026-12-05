import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('filtrosLectura: aplicarMascaraParentesis maneja entrada nula/vacía y filtra paréntesis, URLs y superíndices', () => {
    const env = crearEntornoJS({ api: {} });
    cargarScript(env.context, 'web/js/motorAudio/filtrosLectura.js');

    env.document.registrarElemento('input', 'chk-urls', { checked: true });
    env.document.registrarElemento('input', 'chk-paren', { checked: true });
    env.document.registrarElemento('input', 'chk-corch', { checked: false });
    env.document.registrarElemento('input', 'chk-llaves', { checked: false });
    env.document.registrarElemento('input', 'chk-barras', { checked: false });
    env.document.registrarElemento('input', 'chk-superindices', { checked: true });
    env.document.registrarElemento('input', 'chk-subindices', { checked: false });

    const resNull = env.window.aplicarMascaraParentesis(null);
    assert.equal(resNull.listaVisual.length, 0);
    assert.equal(resNull.textoClean, '');
    const resEmpty = env.window.aplicarMascaraParentesis([]);
    assert.equal(resEmpty.listaVisual.length, 0);
    assert.equal(resEmpty.textoClean, '');

    const palabras = [
        { texto: 'Hola²', yaLeida: false },
        { texto: '(nota', yaLeida: false },
        { texto: 'oculta)', yaLeida: false },
        { texto: 'https://ejemplo.org', yaLeida: false },
        { texto: 'mundo', yaLeida: false },
    ];
    const res = env.window.aplicarMascaraParentesis(palabras);
    assert.equal(res.textoClean, 'Hola mundo');
    assert.equal(res.listaVisual.length, 2);
    assert.equal(palabras[1].yaLeida, true);
    assert.equal(palabras[2].yaLeida, true);
    assert.equal(palabras[3].yaLeida, true);

    const estados = env.window.obtenerEstadosFiltros();
    assert.equal(estados['chk-urls'], true);
    assert.equal(estados['chk-paren'], true);
    assert.equal(estados['chk-superindices'], true);
});

test('karaoke: resolverPalabraKaraoke con entrada vacía y detenerLectura(true vs false)', async () => {
    let stopAudioCalls = 0;
    let backendDetenerCalls = 0;
    let dibujarCalls = 0;
    let unduckCalls = 0;

    const env = crearEntornoJS({
        api: {
            detener_streaming_backend: async () => { backendDetenerCalls += 1; return true; },
            backend_trigger_unduck: async () => { unduckCalls += 1; return true; },
        },
        globals: {
            leyendo: true,
            isPlayingPiper: true,
            piperQueueTimer: null,
            oracionActiva: { texto: 'Prueba' },
            palabraKaraoke: { texto: 'Prueba' },
            audioCtx: { state: 'running', suspend() {} },
            activeAudioSources: [{ stop() { stopAudioCalls += 1; } }],
            dibujar: () => { dibujarCalls += 1; },
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/graficos/karaoke.js');

    assert.equal(env.window.resolverPalabraKaraoke('', []), null);
    assert.equal(env.window.resolverPalabraKaraoke('hola', null), null);

    // Transición interna (resetUI = false) mantiene leyendo = true y no mata audio
    env.window.detenerLectura(false);
    assert.equal(env.window.leyendo, true);
    assert.equal(stopAudioCalls, 0);

    // Parada total (resetUI = true) detiene audio, limpia estado y avisa al backend
    env.window.detenerLectura(true);
    await new Promise(r => setTimeout(r, 20));
    assert.equal(env.window.leyendo, false);
    assert.equal(env.window.oracionActiva, null);
    assert.equal(env.window.palabraKaraoke, null);
    assert.equal(stopAudioCalls, 1);
    assert.equal(backendDetenerCalls, 1);
    assert.equal(unduckCalls, 1);
    assert.equal(dibujarCalls, 1);
});

test('teatro: seleccionarObraTeatro persiste cambios y sincronizarIndicadorTeatroZen actualiza clase body', () => {
    let ajustesGuardados = 0;
    const env = crearEntornoJS({
        api: {},
        globals: {
            obraActualTeatro: 'General',
            dbTeatro: { General: { active: true, actors: {} }, Hamlet: { active: true, actors: {} } },
            guardarTodosAjustes: () => { ajustesGuardados += 1; },
        },
    });
    cargarScript(env.context, 'web/js/modulos/teatro.js');

    env.document.registrarElemento('div', 'lista-obras-teatro');
    env.document.registrarElemento('div', 'lista-actores-teatro');
    const chk = env.document.registrarElemento('input', 'chk-teatro-global', { checked: true });

    env.window.seleccionarObraTeatro('Hamlet');
    assert.equal(env.window.obraActualTeatro, 'Hamlet');
    assert.equal(ajustesGuardados, 1);

    env.window.sincronizarIndicadorTeatroZen();
    assert.equal(env.document.body.classList.contains('teatro-activo'), true);

    chk.checked = false;
    env.window.sincronizarIndicadorTeatroZen();
    assert.equal(env.document.body.classList.contains('teatro-activo'), false);
});
