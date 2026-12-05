import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { crearEntornoJS, cargarScript, REPO_ROOT } from './harness.mjs';

test('Área 6 (Regresión crítica #1 - diccionario.js): agregarTermino lee inSig.value y limpia ambos campos', async () => {
    let guardado = false;
    let hotSwap = false;
    const env = crearEntornoJS({
        api: {
            guardar_diccionario: async () => { guardado = true; return true; },
        },
        globals: {
            seccionActual: 'General',
            dbDiccionario: { General: { active: true, terms: {} } },
            renderizarTerminos: () => {},
            actualizarFiltrosSnapshot: async () => { hotSwap = true; },
            liraAlert: async () => {},
            liraConfirm: async () => true,
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/modulos/diccionario.js');

    const inSigla = env.document.registrarElemento('input', 'input-sigla', { value: '  ONU  ' });
    const inSig = env.document.registrarElemento('input', 'input-significado', { value: '  Organización de las Naciones Unidas  ' });

    await env.window.agregarTermino();

    assert.equal(env.window.dbDiccionario.General.terms.ONU.val, 'Organización de las Naciones Unidas');
    assert.equal(env.window.dbDiccionario.General.terms.ONU.on, true);
    assert.equal(inSigla.value, '');
    assert.equal(inSig.value, '');
    assert.equal(guardado, true);
    assert.equal(hotSwap, true);
});

test('Área 6 (Regresión crítica #2 - notas.js vs lira-ai.html): enviarNotaRapidaAIA rellena #ia-chat-input', async () => {
    const htmlIA = fs.readFileSync(path.join(REPO_ROOT, 'web/componentes/modales/lira-ai.html'), 'utf-8');
    const notasJs = fs.readFileSync(path.join(REPO_ROOT, 'web/js/modulos/notas.js'), 'utf-8');

    assert.equal(htmlIA.includes('id="ia-chat-input"'), true);
    assert.equal(notasJs.includes("getElementById('ia-chat-input')"), true);
    assert.equal(notasJs.includes("getElementById('ia-input-chat')"), false);

    let modalAbierto = false;
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            abrirModalIA: () => { modalAbierto = true; },
            liraAlert: async () => {},
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/modulos/notas.js');

    env.document.registrarElemento('input', 'nota-rapida-titulo-input', { value: 'Resumen' });
    env.document.registrarElemento('input', 'nota-rapida-clasif-input', { value: 'Historia' });
    env.document.registrarElemento('input', 'nota-rapida-pagina', { value: '3' });
    env.document.registrarElemento('div', 'nota-rapida-editor-content', { innerText: 'Idea clave del capítulo' });
    const chatInput = env.document.registrarElemento('textarea', 'ia-chat-input', { value: '' });

    await env.window.enviarNotaRapidaAIA();
    assert.equal(modalAbierto, true);
    env.reloj.avanzar(200);
    assert.match(chatInput.value, /Idea clave del capítulo/);
    assert.equal(chatInput._focused, true);
});

test('Área 6 (ocrManager.js + relojería): HUD scanner OCR abre, rota mensajes y cierra limpiamente', () => {
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: { paginaActual: 3 },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/modulos/ocrManager.js');

    const overlay = env.document.registrarElemento('div', 'ocr-scanner-overlay', { style: { display: 'none', opacity: '0' } });
    const titulo = env.document.registrarElemento('h3', 'ocr-hud-titulo');
    const txt = env.document.registrarElemento('span', 'ocr-hud-texto');

    assert.equal(typeof env.window.notificar_inicio_ocr_pagina, 'function');
    assert.equal(typeof env.window.notificar_fin_ocr_pagina, 'function');

    env.window.notificar_inicio_ocr_pagina(4);
    assert.equal(overlay.style.display, 'flex');
    assert.equal(overlay.style.opacity, '1');
    assert.equal(titulo.innerText, 'Procesando Página 5');
    const msgInicial = txt.innerText;

    env.reloj.avanzar(3300);
    assert.notEqual(txt.innerText, msgInicial);

    env.window.notificar_fin_ocr_pagina(4);
    assert.equal(overlay.style.opacity, '0');
    env.reloj.avanzar(350);
    assert.equal(overlay.style.display, 'none');
});

test('Área 5 (traduccionUI + voiceLab): modos de traducción y MediaRecorder/FileReader disponibles en harness', () => {
    const env = crearEntornoJS({ api: {} });
    const mr = new env.window.MediaRecorder({});
    let grabbed = false;
    mr.ondataavailable = (e) => { grabbed = e.data.length > 0; };
    mr.start();
    assert.equal(mr.state, 'recording');
    mr.stop();
    assert.equal(mr.state, 'inactive');
    assert.equal(grabbed, true);

    const fr = new env.window.FileReader();
    fr.readAsDataURL(new Uint8Array([1, 2]));
    assert.match(fr.result, /^data:audio\/wav;base64,/);
});
