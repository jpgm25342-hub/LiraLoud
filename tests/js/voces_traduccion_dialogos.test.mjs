import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('traduccionUI: toggleMenuTraduccion, actualizarVisibilidadBtnTraduccion y mostrarSubtituloTraduccion', () => {
    let espaciadoAplicado = 0;
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            aplicarSubtituloEspaciado: () => { espaciadoAplicado += 1; },
        },
    });
    cargarScript(env.context, 'web/js/modulos/traduccionUI.js');

    const panel = env.document.registrarElemento('div', 'panel-ajustes-traduccion', { style: { display: 'none' } });
    const btn = env.document.registrarElemento('button', 'btn-traduccion');
    const chk = env.document.registrarElemento('input', 'chk-traduccion-activa', { checked: true });
    const flotante = env.document.registrarElemento('div', 'subtitulo-traduccion-flotante', { style: { display: 'none' } });
    const txtCuerpo = env.document.registrarElemento('div', 'subtitulo-texto-traducido');
    const tag = env.document.registrarElemento('span', 'subtitulo-idiomas-tag');

    env.window.toggleMenuTraduccion(true);
    assert.equal(panel.style.display, 'block');
    env.window.toggleMenuTraduccion(false);
    assert.equal(panel.style.display, 'none');

    env.window.actualizarVisibilidadBtnTraduccion();
    assert.equal(btn.style.background, '#e67e22');
    assert.equal(btn.style.color, 'white');
    chk.checked = false;
    env.window.actualizarVisibilidadBtnTraduccion();
    assert.equal(btn.style.background, '');

    // Texto vacío muestra '...'
    env.window.mostrarSubtituloTraduccion('   ', 'en', 'es');
    assert.equal(txtCuerpo.innerText, '...');
    assert.equal(env.window.subtituloPalabrasActuales.length, 0);

    // Texto normal genera spans .sub-palabra y etiqueta de idioma
    env.window.mostrarSubtituloTraduccion('Hola mundo libre', 'en', 'es');
    assert.equal(flotante.style.display, 'block');
    assert.equal(env.window.subtituloPalabrasActuales.length, 3);
    assert.equal(txtCuerpo.children.length, 3);
    assert.equal(txtCuerpo.children[1].innerText, 'mundo');
    assert.equal(tag.innerText, 'EN ➔ ES');
});

test('dialogos: obtenerIconoDialogoSVG resuelve claves, alias, fallback y sanitiza extraClass', () => {
    const env = crearEntornoJS({ api: {} });
    cargarScript(env.context, 'web/js/core/dialogos.js');

    assert.equal(typeof env.window.obtenerIconoDialogoSVG, 'function');
    const svgExito = env.window.obtenerIconoDialogoSVG('success', 'mi-clase');
    assert.match(svgExito, /<svg class="lira-svg-icon mi-clase"/);
    assert.match(svgExito, /polyline points="9 12 11\.5 14\.5 15\.5 9\.5"/);

    // Sanitización de caracteres peligrosos en extraClass
    const svgSan = env.window.obtenerIconoDialogoSVG('error', 'ok" onclick="evil()');
    assert.doesNotMatch(svgSan, /onclick=/);
    assert.match(svgSan, /<svg class="lira-svg-icon /);
});

test('ui: toggleDarkMode alterna tema oscuro en body y guardar=false no dispara persistencia', () => {
    let guardados = 0;
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            guardarTodosAjustes: () => { guardados += 1; },
        },
    });
    cargarScript(env.context, 'web/js/modulos/ui.js');

    const canvas = env.document.registrarElemento('canvas', 'lienzo-pdf');

    env.window.toggleDarkMode(true, false);
    assert.equal(env.document.body.classList.contains('ui-dark-mode'), true);
    assert.equal(canvas.classList.contains('canvas-dark-mode'), true);
    assert.equal(guardados, 0);

    env.window.toggleDarkMode(false, true);
    assert.equal(env.document.body.classList.contains('ui-dark-mode'), false);
    assert.equal(canvas.classList.contains('canvas-dark-mode'), false);
    assert.equal(guardados, 1);
});

test('gestorVoces + combosLive + exportadorMP3 + teatro: helpers compartidos respetan modoPrivacidadEstricta', () => {
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            vocesPython: [
                { id: 'es-MX-DaliaNeural', nombre: 'Dalia (Edge)', tipo: 'nube' },
                { id: 'es_ES-davefx-medium.onnx', nombre: 'DaveFX (Piper)', tipo: 'local' },
            ],
            vocesSistema: [
                { name: 'Microsoft Sabina Online (Natural)', lang: 'es-MX' },
                { name: 'Microsoft Helena Desktop', lang: 'es-ES' },
            ],
            vocesFavoritas: [],
            cambiarVozLive: () => {},
        },
    });
    env.document.registrarElemento('select', 'selector-voz-live');
    env.document.registrarElemento('select', 'modal-filtro-idioma', { value: 'es' });
    env.document.registrarElemento('select', 'modal-voz');
    env.document.registrarElemento('select', 'select-idioma-teatro', { value: 'es' });
    env.document.registrarElemento('select', 'select-voz-teatro');

    cargarScript(env.context, 'web/js/audio/gestorVoces.js');
    cargarScript(env.context, 'web/js/modulos/combosLive.js');
    cargarScript(env.context, 'web/js/modulos/exportadorMP3.js');
    cargarScript(env.context, 'web/js/modulos/teatro.js');

    // Modo normal: incluye nube + piper + navegador (4 voces)
    env.window.modoPrivacidadEstricta = false;
    const normales = env.window.recolectarVocesDisponibles('es');
    assert.equal(normales.length, 4);

    // Modo 100% Offline: excluye Edge y Online (Natural), conserva solo Piper + Desktop (2 voces)
    env.window.modoPrivacidadEstricta = true;
    const offline = env.window.recolectarVocesDisponibles('es');
    assert.equal(offline.length, 2);
    assert.ok(offline.every(v => v.origen !== 'nube' && !v.nombre.includes('Online')));

    // MP3 y Teatro reutilizan el mismo filtrado
    env.window.filtrarVocesPorIdiomaMp3();
    assert.equal(env.document.getElementById('modal-voz').children.length, 2);

    env.window.filtrarVocesTeatroClon();
    assert.equal(env.document.getElementById('select-voz-teatro').children.length, 2);
});
