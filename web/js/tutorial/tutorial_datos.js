/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

// ============================================================================
// TUTORIAL — DATOS MULTILENGUAJE Y HELPERS DE ATAJOS
// ============================================================================

function obtenerAtajoAgregarLimite() {
    try {
        if (typeof misAtajos !== 'undefined' && misAtajos && misAtajos.add_limit) return misAtajos.add_limit;
    } catch (e) { }
    return 'control+ ';
}

// Convierte "control+alt+ " en [{mod}, ..., tecla]
function teclasDelAtajo(combo) {
    combo = combo || obtenerAtajoAgregarLimite();
    const nombres = { control: 'Ctrl', alt: 'Alt', shift: 'Shift' };
    const teclas = [];
    let resto = combo;
    let hubo = true;
    while (hubo) {
        hubo = false;
        for (const m of ['control', 'alt', 'shift']) {
            if (resto.startsWith(m + '+')) {
                teclas.push(nombres[m]);
                resto = resto.slice(m.length + 1);
                hubo = true;
            }
        }
    }
    const especiales = {
        ' ': getTourText('key-space', 'Espacio'),
        'arrowup': '↑', 'arrowdown': '↓', 'arrowleft': '←', 'arrowright': '→',
        'enter': 'Enter', 'escape': 'Esc', 'tab': 'Tab', 'backspace': '⌫', 'delete': 'Supr'
    };
    if (resto !== '') {
        const k = resto.toLowerCase();
        teclas.push(especiales[k] !== undefined ? especiales[k] : (resto.length === 1 ? resto.toUpperCase() : resto));
    }
    return teclas;
}

function atajoLegibleAgregarLimite() {
    return teclasDelAtajo().join(' + ');
}

// Sustituye en un texto traducido los atajos fijos (Ctrl/Alt + Espacio) por el configurado
function aplicarAtajoEnTexto(txt) {
    const atajo = atajoLegibleAgregarLimite();
    let out = txt.replace(/<b>[^<]*(?:Ctrl|Control)[^<]*<\/b>\s*\([^<]*<b>[^<]*<\/b>\)/i, `<b>${atajo}</b>`);
    out = out.replace(/\((?:Ctrl|Control)[^)]*\)/i, `(${atajo})`);
    return out;
}

function comboDesdeEvento(e) {
    const combo = [];
    if (e.ctrlKey) combo.push('control');
    if (e.altKey) combo.push('alt');
    if (e.shiftKey) combo.push('shift');
    if (e.key !== 'Control' && e.key !== 'Alt' && e.key !== 'Shift') {
        const keyNorm = (e.code === 'Space' || e.key === ' ' || e.key === '\u00a0') ? ' ' : e.key.toLowerCase();
        combo.push(keyNorm);
    }
    return combo.join('+');
}

// Sincroniza dinámicamente el brillo en el Paso 1: si se abre el lanzador, 
// el brillo pasa exclusivamente a la tarjeta 'Abrir PDF' dentro del modal.
// Si se cierra sin abrir nada, el brillo regresa al botón 'PDF' de la barra.

function _obtenerIdiomaUINormalizadoTour() {
    return (typeof currentLanguage !== 'undefined' && currentLanguage)
        ? currentLanguage.toLowerCase().trim().slice(0, 2)
        : 'es';
}

function _extraerIdiomaDesdeSelectVozTour() {
    const selVoz = document.getElementById('selector-voz-live') || document.getElementById('modal-voz');
    if (!selVoz || !selVoz.value) return null;
    const vozLimpia = selVoz.value.toLowerCase().replace(/^(local-|edge-)/, '');
    const match = vozLimpia.match(/^([a-z]{2})[-_]/);
    return (match && CALIBRACION_POR_IDIOMA[match[1]]) ? match[1] : null;
}

function detectarIdiomaTutorialActivo() {
    const langUI = _obtenerIdiomaUINormalizadoTour();
    if (langUI !== 'es' && CALIBRACION_POR_IDIOMA[langUI]) return langUI;

    const langVoz = _extraerIdiomaDesdeSelectVozTour();
    if (langVoz) return langVoz;

    const elFiltro = document.getElementById('filtro-idioma') || document.getElementById('modal-filtro-idioma');
    const isoFiltro = elFiltro?.value ? elFiltro.value.toLowerCase().trim().slice(0, 2) : '';
    if (isoFiltro && isoFiltro !== 'es' && CALIBRACION_POR_IDIOMA[isoFiltro]) return isoFiltro;

    return CALIBRACION_POR_IDIOMA[langUI] ? langUI : 'es';
}

function _resolverTextoBaseTour(key, defaultEs, langIso) {
    if (typeof window.t === 'function') {
        const txt = window.t(key, defaultEs);
        return (langIso === 'es' || (txt && txt !== key)) ? txt : defaultEs;
    }
    if (langIso !== 'es' && typeof translateDynamicText === 'function') {
        try {
            const txt = translateDynamicText(key);
            if (txt && txt !== key) return txt;
        } catch (e) {}
    }
    return defaultEs;
}

function _interpolarPlantillaTour(resolved, langIso, vars) {
    const abrevCfg = (typeof DEMO_ABREVIATURAS_POR_IDIOMA !== 'undefined')
        ? (DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es || {})
        : {};
    const teatroCfg = (typeof DEMO_TEATRO_POR_IDIOMA !== 'undefined')
        ? (DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es || {})
        : {};
    const ctxVars = Object.assign({}, abrevCfg, teatroCfg, (vars && typeof vars === 'object') ? vars : {});
    const replacer = (m, k) => (ctxVars[k] !== undefined && ctxVars[k] !== null) ? String(ctxVars[k]) : m;

    return resolved
        .replace(/\$\{cfg\.([a-zA-Z0-9_]+)\}/g, replacer)
        .replace(/\{([a-zA-Z0-9_]+)\}/g, replacer);
}

// Helper de internacionalización dinámica para el tutorial
function getTourText(key, defaultEs, vars = null) {
    const langUI = _obtenerIdiomaUINormalizadoTour();
    const langIso = (langUI !== 'es') ? langUI : detectarIdiomaTutorialActivo();
    const resolved = _resolverTextoBaseTour(key, defaultEs, langIso);
    if (typeof resolved !== 'string') return resolved;
    return _interpolarPlantillaTour(resolved, langIso, vars);
}

window.CALIBRACION_POR_IDIOMA = CALIBRACION_POR_IDIOMA;
window.DEMO_PASO4_POR_IDIOMA = DEMO_PASO4_POR_IDIOMA;
window.DEMO_ABREVIATURAS_POR_IDIOMA = DEMO_ABREVIATURAS_POR_IDIOMA;
window.DEMO_TEATRO_POR_IDIOMA = DEMO_TEATRO_POR_IDIOMA;
window.DEMO_IA_POR_IDIOMA = DEMO_IA_POR_IDIOMA;
window.DEMO_TRADUCCION_POR_IDIOMA = DEMO_TRADUCCION_POR_IDIOMA;
window.DEMO_EXTRACCION_POR_IDIOMA = DEMO_EXTRACCION_POR_IDIOMA;
window.obtenerAtajoAgregarLimite = obtenerAtajoAgregarLimite;
window.teclasDelAtajo = teclasDelAtajo;
window.atajoLegibleAgregarLimite = atajoLegibleAgregarLimite;
window.aplicarAtajoEnTexto = aplicarAtajoEnTexto;
window.comboDesdeEvento = comboDesdeEvento;
window.detectarIdiomaTutorialActivo = detectarIdiomaTutorialActivo;
window.getTourText = getTourText;
