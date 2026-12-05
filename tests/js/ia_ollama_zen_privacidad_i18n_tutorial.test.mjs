import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crearEntornoJS, cargarScript, REPO_ROOT } from './harness.mjs';

test('Área 7 (tiendaOllama.js): actualizarProgresoOllama descarta eventos rezagados tras pausar/cancelar', () => {
    const env = crearEntornoJS({ api: {} });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/ia/tiendaOllama.js');

    const prog = env.document.registrarElemento('div', 'ollama-prog-gemma3_4b', { textContent: 'Pausado (40%)' });
    env.window._ollamaUltimoPct = { 'gemma3:4b': 40 };
    env.window._ollamaEstadoDescarga = { 'gemma3:4b': 'pausado' };

    // Evento rezagado (no completado y no error) debe ignorarse mientras está pausado
    env.window.actualizarProgresoOllama('gemma3:4b', 55, 'Descargando...', false, false);
    assert.equal(prog.textContent, 'Pausado (40%)');
    assert.equal(env.window._ollamaUltimoPct['gemma3:4b'], 40);

    // Lo mismo cuando está cancelado
    env.window._ollamaEstadoDescarga['gemma3:4b'] = 'cancelado';
    env.window.actualizarProgresoOllama('gemma3:4b', 70, 'Descargando...', false, false);
    assert.equal(prog.textContent, 'Pausado (40%)');
    assert.equal(env.window._ollamaUltimoPct['gemma3:4b'], 40);
});

test('Área 8 (privacidad.js): modoPrivacidadEstricta fuerza traducción offline, apaga pre-traducción y fuerza Ollama', async () => {
    const llamadasPriv = [];
    const env = crearEntornoJS({
        api: {
            establecer_modo_privacidad: async (v) => { llamadasPriv.push(v); return true; },
        },
        globals: {
            configProveedores: { proveedorActivo: 'gemini', keys: {}, modelos: {} },
            actualizarListaVocesUI: () => {},
            actualizarVisibilidadPrecargaHojas: () => {},
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/modulos/privacidad.js');

    const selTrad = env.document.registrarElemento('select', 'sel-traduccion-motor', { value: 'online' });
    const chkPre = env.document.registrarElemento('input', 'chk-pretraducir-paginas', { checked: true });
    const selIa = env.document.registrarElemento('select', 'sel-ia-proveedor', { value: 'gemini' });

    env.window.toggleModoPrivacidad(true);
    await new Promise(r => setTimeout(r, 15));

    assert.equal(env.window.modoPrivacidadEstricta, true);
    assert.equal(selTrad.value, 'offline');
    assert.equal(chkPre.checked, false);
    assert.equal(selIa.value, 'ollama');
    assert.equal(env.window.configProveedores.proveedorActivo, 'ollama');
    assert.deepEqual(llamadasPriv, [true]);
});

test('Área 8 (i18n.js + es.js + en.js): resuelve claves en español/inglés, interpola parámetros y aplica fallback', () => {
    const env = crearEntornoJS({ api: {} });
    cargarScript(env.context, 'web/js/core/i18n.js');
    cargarScript(env.context, 'web/js/i18n/es.js');
    cargarScript(env.context, 'web/js/i18n/en.js');

    assert.ok(env.window.LIRA_I18N.es && env.window.LIRA_I18N.en);
    const claveEjemplo = Object.keys(env.window.LIRA_I18N.en).find(
        (k) => env.window.LIRA_I18N.en[k] && env.window.LIRA_I18N.es[k] && env.window.LIRA_I18N.en[k] !== env.window.LIRA_I18N.es[k]
    );
    assert.ok(claveEjemplo);

    assert.equal(env.window.t(claveEjemplo), env.window.LIRA_I18N.es[claveEjemplo]);
    env.window.toggleIdiomaDrop('en');
    assert.equal(env.window.t(claveEjemplo), env.window.LIRA_I18N.en[claveEjemplo]);

    // Fallback explícito para clave inexistente con interpolación
    assert.equal(env.window.t('clave_inexistente_xyz', 'Página {n}', { n: 7 }), 'Página 7');
});

test('Área 8 (Regresión crítica #4 - tutorial_motor.js): _posicionarCardTour tiene definición única y posiciona correctamente', () => {
    const src = fs.readFileSync(path.join(REPO_ROOT, 'web/js/tutorial/tutorial_motor.js'), 'utf-8');
    const defs = [...src.matchAll(/^function _posicionarCardTour\(/gm)];
    assert.equal(defs.length, 1, '_posicionarCardTour debe tener una única definición en tutorial_motor.js');

    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
    });
    cargarScript(env.context, 'web/js/tutorial/tutorial_motor.js');

    const card = env.document.registrarElemento('div', 'lira-tour-card', { offsetHeight: 240 });
    const target = env.document.registrarElemento('button', 'btn-demo', { offsetLeft: 200, offsetTop: 150, clientWidth: 100, clientHeight: 40 });

    env.window._posicionarCardTour(card, { id: 'paso_demo', posicion: 'top-left' }, target);
    assert.equal(card.style.left, '28px');
    assert.equal(card.style.top, '90px');
});

test('Área 8 (i18n completo LiraAI + Modo Teatro): los 10 idiomas cubren saludo, solicitudes y aviso de Modo Teatro', async () => {
    const idiomas = ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'pt', 'ru', 'zh'];
    const clavesRequeridas = [
        'lbl-ia-saludo-1',
        'lbl-ia-saludo-2',
        'ttl-teatro-activo-aviso',
        'msg-teatro-activo-aviso',
        'btn-apagar-teatro',
        'btn-entendido',
        'lbl-ia-res-resumen',
        'lbl-ia-res-conclusiones',
        'lbl-ia-res-conceptos',
        'lbl-ia-res-flashcards',
        'msg-ia-generando-analisis',
        'msg-ia-analizando-respuesta',
        'msg-ia-indexando-doc',
        'btn-ia-ver-fuentes',
        'lbl-ia-relevancia',
        'btn-ia-saltar-fuente',
        'prompt-ia-chip-trata',
        'prompt-ia-chip-puntos',
        'prompt-ia-chip-metodo',
    ];

    let solicitudArgs = null;
    const env = crearEntornoJS({
        api: {
            rag_ejecutar_solicitud: async (...args) => {
                solicitudArgs = args;
                return { exito: true, respuesta: 'Summary in English', fuentes: [] };
            },
        },
        globals: {
            construirContextoFuentesParaIA: async () => ({ contextoExtra: '', ignorarPdf: false }),
            formatearMarkdown: (s) => s,
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/core/i18n.js');
    for (const lang of idiomas) {
        cargarScript(env.context, `web/js/i18n/${lang}.js`);
        for (const k of clavesRequeridas) {
            assert.ok(env.window.LIRA_I18N[lang][k], `Falta clave ${k} en ${lang}.js`);
        }
    }

    cargarScript(env.context, 'web/js/ia/liraAIChat.js');
    cargarScript(env.context, 'web/js/ia/liraAIFuentes.js');
    cargarScript(env.context, 'web/js/modulos/teatro.js');

    env.window.toggleIdiomaDrop('en');

    // 1. Saludo inicial de LiraAI usa idioma activo y conserva data-i18n
    const historial = env.document.registrarElemento('div', 'ia-chat-historial');
    env.window.mostrarSaludoInicialChat('demo.pdf');
    assert.match(historial.innerHTML, /Hello! I'm <b>LiraAI<\/b>/);
    assert.match(historial.innerHTML, /data-i18n="lbl-ia-saludo-1"/);

    // 1b. Indicador de carga en chat muestra animación y texto traducido al inglés
    env.window.agregarMensajeLoadingChat('loading-test-1');
    const loadingEl = historial.children.find((el) => el.id === 'loading-test-1');
    assert.ok(loadingEl);
    assert.match(loadingEl.innerHTML, /ia-spinner-respuesta/);
    assert.match(loadingEl.innerHTML, /ia-loading-dots/);
    assert.match(loadingEl.innerHTML, /Analyzing document and generating comprehensive response/);

    // 2. Solicitud rápida (Glosario) traduce título y envía idiomaUi='en' al backend
    env.document.registrarElemento('div', 'ia-resultado-box');
    const tituloRes = env.document.registrarElemento('span', 'ia-resultado-titulo');
    env.document.registrarElemento('div', 'ia-resultado-cuerpo');
    await env.window.ejecutarSolicitudIA('conceptos');
    assert.equal(tituloRes.innerText, 'Glossary & Abbreviations');
    assert.equal(solicitudArgs[6], 'en');

    // 3. Aviso de Modo Teatro activo muestra textos traducidos al inglés
    env.window.mostrarAvisoModoTeatro();
    const modalTeatro = env.document.body.children.find((el) => el.id === 'modal-aviso-teatro-zen');
    assert.ok(modalTeatro);
    assert.match(modalTeatro.innerHTML, /Theater Mode Active/);
    assert.match(modalTeatro.innerHTML, /Turn Off Theater Mode/);
    assert.match(modalTeatro.innerHTML, /Got it/);
});
