// ============================================================================
// 🧭 TUTORIAL MOTOR - AVANCE, RETROCESO Y LIMPIEZA DE LISTENERS
// ============================================================================

function _restaurarSelectorSiVacio(selId, inpId, prevVal, prevTxt) {
    const sel = document.getElementById(selId);
    const inp = document.getElementById(inpId);
    if (sel && sel.selectedIndex < 0 && prevVal) sel.value = prevVal;
    if (inp && !inp.value && prevTxt) inp.value = prevTxt;
}

function _avanzarPaso1Y2Tour() {
    if (window.tutorialPasoActual === 1 && subEtapaPaso2 < 3) {
        if (subEtapaPaso2 === 1) _restaurarSelectorSiVacio('filtro-idioma', 'busqueda-idioma-live', window._tourPrevIdiomaVal, window._tourPrevIdiomaTxt);
        else if (subEtapaPaso2 === 2) _restaurarSelectorSiVacio('selector-voz-live', 'busqueda-voz-live', window._tourPrevVozVal, window._tourPrevVozTxt);
        subEtapaPaso2++;
        return true;
    }
    if (window.tutorialPasoActual === 1) _ocultarPanelZenTour('zen-panel-voz');
    if (window.tutorialPasoActual === 2 && subEtapaPaso3 === 0) { subEtapaPaso3 = 1; return true; }
    if (window.tutorialPasoActual === 2 && subEtapaPaso3 === 2) {
        _setDetailsOpenTour('zen-details-filtros', false);
        _ocultarPanelZenTour('zen-panel-menu');
        document.body.classList.remove('tour-activo-zen-menu');
    }
    return false;
}

function _avanzarPasoPorIndiceTour() {
    if (_avanzarPaso1Y2Tour()) return true;
    if (window.tutorialPasoActual === 3) {
        if (_esModoMinimalistaTour() && subEtapaPaso4a === 0 && subEtapaZenLimites < 2) { subEtapaZenLimites++; return true; }
        if (subEtapaPaso4a < 4) { subEtapaPaso4a++; return true; }
    }
    if (window.tutorialPasoActual === 6 && _esModoMinimalistaTour() && subEtapaZenDicc < 1) {
        subEtapaZenDicc++;
        return true;
    }
    return false;
}

function _avanzarPaso8bDesactivarAbrev() {
    if (subEtapaPaso8b === 0) {
        if (_esModoMinimalistaTour() && subEtapaZenDicc < 1) {
            subEtapaZenDicc = 1;
            return true;
        }
        const modalDicc = document.getElementById('modal-diccionario');
        if (modalDicc && modalDicc.style.display !== 'flex') {
            if (typeof abrirDiccionario === 'function') abrirDiccionario();
            else modalDicc.style.display = 'flex';
        }
        subEtapaPaso8b = 1;
        return true;
    }
    if (subEtapaPaso8b === 1) {
        asegurarEstadoDiccionarioTutorial(false, false);
        subEtapaPaso8b = 2;
        return true;
    }
    asegurarEstadoDiccionarioTutorial(false, false);
    const modalDicc = document.getElementById('modal-diccionario');
    if (modalDicc) modalDicc.style.display = 'none';
    return false;
}

function _avanzarPasoDiccionarioYTeatro(pasoId) {
    if (pasoId === 'paso_7b_campo_significado') {
        asegurarEstadoDiccionarioTutorial(true, false);
        if (subEtapaPaso7c === 0) { subEtapaPaso7c = 1; return true; }
        const modalDicc = document.getElementById('modal-diccionario');
        if (modalDicc) modalDicc.style.display = 'none';
    } else if (pasoId === 'paso_8b_desactivar_abreviatura') {
        return _avanzarPaso8bDesactivarAbrev();
    } else if (pasoId === 'paso_9a_abrir_teatro') {
        if (_esModoMinimalistaTour() && subEtapaZenTeatro < 1) { subEtapaZenTeatro = 1; return true; }
    } else if (pasoId === 'paso_9c_asignar_voz_teatro') {
        asegurarEstadoTeatroTutorial(true, false);
        if (subEtapaPaso9c === 0) { subEtapaPaso9c = 1; return true; }
        const modalTeatro = document.getElementById('modal-teatro');
        if (modalTeatro) modalTeatro.style.display = 'none';
    }
    return false;
}

function _avanzarPasoIAYTraductor(pasoId) {
    if (pasoId === 'paso_10a_abrir_ia') {
        if (_esModoMinimalistaTour() && subEtapaZenIA < 1) { subEtapaZenIA = 1; return true; }
    } else if (pasoId === 'paso_10e_modelos_ia') {
        if (typeof cerrarModalIA === 'function') cerrarModalIA();
        else {
            const modalIA = document.getElementById('modal-ia');
            if (modalIA) modalIA.style.display = 'none';
        }
        document.body.classList.remove('tour-ia-abierto');
    } else if (pasoId === 'paso_10f_abrir_traductor') {
        if (_esModoMinimalistaTour() && subEtapaZenTraductor < 1) { subEtapaZenTraductor = 1; return true; }
        _setDetailsOpenTour('details-traduccion-main', true);
        _setDetailsOpenTour('zen-details-traduccion', true);
        document.body.classList.add('tour-traductor-abierto');
    } else if (pasoId === 'paso_10j_trad_modos') {
        _setDetailsOpenTour('details-traduccion-main', false);
        _setDetailsOpenTour('zen-details-traduccion', false);
        document.body.classList.remove('tour-traductor-abierto');
    } else if (pasoId === 'paso_10k_probar_traductor') {
        _desactivarTraduccionYSubtitulosTour();
    }
    return false;
}

function _avanzarSubrayadoDemoTour(subActual, setSub, hexColor, demoHecho, nombreColor) {
    if (subActual === 0) {
        setSub(1);
        _setDetailsOpenTour('zen-details-edicion-bar', true);
        return true;
    }
    if (subActual === 1) {
        setSub(2);
        if (typeof setSubrayadoColor === 'function') setSubrayadoColor(hexColor);
        _setDetailsOpenTour('zen-details-edicion-bar', false);
        return true;
    }
    if (!demoHecho) simularSubrayadoDemo(nombreColor);
    _setDetailsOpenTour('zen-details-edicion-bar', false);
    return false;
}

function _avanzarPaso10nRecorte() {
    if (_esModoMinimalistaTour() && subEtapaEdicionRecorte === 0) {
        subEtapaEdicionRecorte = 1;
        _setDetailsOpenTour('zen-details-edicion-bar', true);
        return true;
    }
    if (subEtapaEdicionRecorte <= 1) {
        subEtapaEdicionRecorte = 2;
        _setDetailsOpenTour('zen-details-edicion-bar', false);
        if (typeof toggleModoRecorteExtraccion === 'function' && !window.modoRecorteActivo) toggleModoRecorteExtraccion();
        return true;
    }
    if (!demoCapturaHecha) simularCapturaDemo();
    if (window.modoRecorteActivo && typeof toggleModoRecorteExtraccion === 'function') toggleModoRecorteExtraccion(false);
    _setDetailsOpenTour('zen-details-edicion-bar', false);
    return false;
}

function _avanzarPasoRecorteYGestor(pasoId) {
    if (pasoId === 'paso_10n_capturar_recorte') return _avanzarPaso10nRecorte();
    if (pasoId === 'paso_10o_abrir_gestor') {
        const detZen = document.getElementById('zen-details-edicion-bar');
        if (_esModoMinimalistaTour() && subEtapaEdicionGestor < 1 && !detZen?.open) {
            subEtapaEdicionGestor = 1;
            _setDetailsOpenTour('zen-details-edicion-bar', true);
            return true;
        }
        _setDetailsOpenTour('zen-details-edicion-bar', false);
    } else if (pasoId === 'paso_10p_explorar_gestor') {
        document.body.classList.remove('tour-gestor-abierto');
        if (typeof cerrarPanelSubrayados === 'function') cerrarPanelSubrayados();
    }
    return false;
}

function _esPanelNotaAbiertoTour(id, aceptarBlock = false) {
    const el = document.getElementById(id);
    if (!el) return false;
    if (el.style.display === 'flex') return true;
    if (aceptarBlock) return el.style.display === 'block';
    return window.getComputedStyle(el).display === 'flex';
}

function _avanzarPasoNotasTour(pasoId) {
    if (pasoId === 'paso_10q_nota_rapida') {
        if (_esModoMinimalistaTour() && subEtapaZenNotaRapida < 1 && !_esPanelNotaAbiertoTour('panel-nota-rapida', false)) {
            subEtapaZenNotaRapida = 1;
            return true;
        }
        document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
        if (typeof cerrarPanelNotaRapida === 'function') cerrarPanelNotaRapida();
    } else if (pasoId === 'paso_10r_cuaderno_apuntes') {
        if (_esModoMinimalistaTour() && subEtapaZenCuaderno < 1 && !_esPanelNotaAbiertoTour('modal-notas', true)) {
            subEtapaZenCuaderno = 1;
            return true;
        }
        document.body.classList.remove('tour-notas-abierto', 'tour-activo-zen-menu');
        if (typeof cerrarModalNotas === 'function') cerrarModalNotas();
    }
    return false;
}

function _avanzarPasoOCRYDescargaTour(pasoId) {
    if (pasoId === 'paso_10s_reconocimiento_ocr') {
        if (subEtapaZenOCR < 2) {
            subEtapaZenOCR = _esModoMinimalistaTour() ? (subEtapaZenOCR + 1) : 2;
            return true;
        }
        _cerrarMenuOcrTour();
    } else if (pasoId === 'paso_10t_descargar_audio') {
        const pm = document.getElementById('zen-panel-menu');
        const abierto = pm && (pm.classList.contains('zen-active') || pm.style.display === 'flex' || pm.style.display === 'block');
        if (_esModoMinimalistaTour() && subEtapaZenDescarga < 1 && !abierto) { subEtapaZenDescarga = 1; return true; }
        document.body.classList.remove('tour-activo-zen-menu');
        _ocultarPanelZenTour('zen-panel-menu');
        _cerrarModalDescargaTour();
    }
    return false;
}

function _avanzarPasoNotasOCRYDescarga(pasoId) {
    return _avanzarPasoNotasTour(pasoId) || _avanzarPasoOCRYDescargaTour(pasoId);
}

function _avanzarPasoPorIdTour(pasoId) {
    if (pasoId === 'paso_10l_subrayar_azul') {
        return _avanzarSubrayadoDemoTour(subEtapaEdicionAzul, v => { subEtapaEdicionAzul = v; }, '#00FFFF', demoSubrayadoAzulHecho, 'azul');
    }
    if (pasoId === 'paso_10m_subrayar_rosa') {
        return _avanzarSubrayadoDemoTour(subEtapaEdicionRosa, v => { subEtapaEdicionRosa = v; }, '#FF00FF', demoSubrayadoRosaHecho, 'rosa');
    }
    return _avanzarPasoDiccionarioYTeatro(pasoId)
        || _avanzarPasoIAYTraductor(pasoId)
        || _avanzarPasoRecorteYGestor(pasoId)
        || _avanzarPasoNotasOCRYDescarga(pasoId);
}

window.avanzarPasoTutorial = function () {
    detenerAudioTutorial();
    const pasoIdActual = PASOS_TOUR_GUI[window.tutorialPasoActual]?.id;
    if (_avanzarPasoPorIndiceTour() || _avanzarPasoPorIdTour(pasoIdActual)) {
        renderizarPasoTour();
        return;
    }

    limpiarListenersCondicionales();
    subEtapaPaso3 = 0;
    if (window.tutorialPasoActual < PASOS_TOUR_GUI.length - 1) {
        window.tutorialPasoActual++;
        if (PASOS_TOUR_GUI[window.tutorialPasoActual]?.id === 'paso_10t_descargar_audio' && _esModoMinimalistaTour()) {
            subEtapaZenDescarga = 1;
            const pMenu = document.getElementById('zen-panel-menu');
            if (pMenu) {
                pMenu.classList.add('zen-active');
                pMenu.style.display = 'flex';
            }
            document.body.classList.add('tour-activo-zen-menu');
        }
        renderizarPasoTour();
    } else {
        window.cerrarTutorial(true);
    }
};

function _retrocederPaso3Y6Tour() {
    if (window.tutorialPasoActual === 3) {
        if (_esModoMinimalistaTour() && subEtapaPaso4a === 0 && subEtapaZenLimites > 0) { subEtapaZenLimites--; return true; }
        if (subEtapaPaso4a > 0) { subEtapaPaso4a--; return true; }
    }
    if (window.tutorialPasoActual === 6 && _esModoMinimalistaTour() && subEtapaZenDicc > 0) { subEtapaZenDicc--; return true; }
    return false;
}

function _retrocederPasoPorIndiceTour() {
    if (window.tutorialPasoActual === 1 && subEtapaPaso2 > 0 && (_esModoMinimalistaTour() || subEtapaPaso2 > 1)) {
        subEtapaPaso2--;
        return true;
    }
    if (window.tutorialPasoActual === 2 && subEtapaPaso3 > 0) { subEtapaPaso3--; return true; }
    return _retrocederPaso3Y6Tour();
}

function _retrocederPasoTeatroIAYDescarga(pasoId) {
    if (pasoId === 'paso_9a_abrir_teatro' && _esModoMinimalistaTour() && subEtapaZenTeatro > 0) { subEtapaZenTeatro--; return true; }
    if (pasoId === 'paso_9c_asignar_voz_teatro' && subEtapaPaso9c > 0) { subEtapaPaso9c--; return true; }
    if (pasoId === 'paso_10a_abrir_ia' && _esModoMinimalistaTour() && subEtapaZenIA > 0) { subEtapaZenIA--; return true; }
    if (pasoId === 'paso_11a_abrir_config') {
        if (typeof cerrarModalDescarga === 'function') cerrarModalDescarga();
    } else if (pasoId === 'paso_10t_descargar_audio') {
        if (_esModoMinimalistaTour() && subEtapaZenDescarga > 0) { subEtapaZenDescarga--; return true; }
        _cerrarModalDescargaTour();
    }
    return false;
}

function _retrocederPaso10rY10qNotas(pasoId) {
    if (pasoId === 'paso_10r_cuaderno_apuntes') {
        if (_esModoMinimalistaTour() && subEtapaZenCuaderno > 0) { subEtapaZenCuaderno--; return true; }
        document.body.classList.remove('tour-notas-abierto', 'tour-activo-zen-menu');
        if (typeof cerrarModalNotas === 'function') cerrarModalNotas();
        document.body.classList.add('tour-nota-rapida-abierta');
        if (typeof abrirPanelNotaRapida === 'function') abrirPanelNotaRapida();
    } else if (pasoId === 'paso_10q_nota_rapida') {
        if (_esModoMinimalistaTour() && subEtapaZenNotaRapida > 0) { subEtapaZenNotaRapida--; return true; }
        document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
        if (typeof cerrarPanelNotaRapida === 'function') cerrarPanelNotaRapida();
        document.body.classList.add('tour-gestor-abierto');
        if (typeof mostrarPanelSubrayados === 'function') mostrarPanelSubrayados();
    }
    return false;
}

function _retrocederPasoOCRYNotas(pasoId) {
    if (pasoId === 'paso_10s_reconocimiento_ocr') {
        if (_esModoMinimalistaTour() && subEtapaZenOCR > 0) { subEtapaZenOCR--; return true; }
        _cerrarMenuOcrTour();
        document.body.classList.add('tour-notas-abierto');
        if (typeof abrirModalNotas === 'function') abrirModalNotas();
        return false;
    }
    return _retrocederPaso10rY10qNotas(pasoId);
}

function _retrocederPasoEdicionYTraductor(pasoId) {
    if (pasoId === 'paso_10p_explorar_gestor') {
        document.body.classList.remove('tour-gestor-abierto');
        if (typeof cerrarPanelSubrayados === 'function') cerrarPanelSubrayados();
        if (_esModoMinimalistaTour()) _setDetailsOpenTour('zen-details-edicion-bar', true);
    } else if (pasoId === 'paso_10o_abrir_gestor' && _esModoMinimalistaTour() && subEtapaEdicionGestor > 0) {
        subEtapaEdicionGestor = 0;
        _setDetailsOpenTour('zen-details-edicion-bar', false);
        return true;
    } else if (pasoId === 'paso_10l_subrayar_azul') {
        _setDetailsOpenTour('zen-details-edicion-bar', false);
    } else if (pasoId === 'paso_10k_probar_traductor') {
        _setDetailsOpenTour('details-traduccion-main', true);
        _setDetailsOpenTour('zen-details-traduccion', true);
        document.body.classList.add('tour-traductor-abierto');
    } else if (pasoId === 'paso_10g_trad_activar') {
        document.body.classList.remove('tour-traductor-abierto');
    } else if (pasoId === 'paso_10f_abrir_traductor' && _esModoMinimalistaTour() && subEtapaZenTraductor > 0) {
        subEtapaZenTraductor--;
        return true;
    }
    return false;
}

window.retrocederPasoTutorial = function () {
    detenerAudioTutorial();
    const pasoIdRetro = PASOS_TOUR_GUI[window.tutorialPasoActual]?.id;
    if (_retrocederPasoPorIndiceTour()
        || _retrocederPasoTeatroIAYDescarga(pasoIdRetro)
        || _retrocederPasoOCRYNotas(pasoIdRetro)
        || _retrocederPasoEdicionYTraductor(pasoIdRetro)) {
        renderizarPasoTour();
        return;
    }
    limpiarListenersCondicionales();
    if (window.tutorialPasoActual > 0) {
        window.tutorialPasoActual--;
        renderizarPasoTour();
    }
};

function _limpiarTimersEIntervalosTutorial() {
    if (observerLanzadorPaso1) { observerLanzadorPaso1.disconnect(); observerLanzadorPaso1 = null; }
    [intervalPaso2, intervalPaso3, timer5sPaso3, intervalPaso4, intervalPaso5, intervalPaso6, intervalPasoTraductor]
        .forEach(id => { if (id) clearInterval(id); });
    intervalPaso2 = intervalPaso3 = timer5sPaso3 = intervalPaso4 = intervalPaso5 = intervalPaso6 = intervalPasoTraductor = null;
    if (timeoutMouseHintPaso3) { clearTimeout(timeoutMouseHintPaso3); timeoutMouseHintPaso3 = null; }
    if (timeoutSubEtapaPaso3) { clearTimeout(timeoutSubEtapaPaso3); timeoutSubEtapaPaso3 = null; }
}

function _limpiarListenersPaso3Y4Tutorial() {
    if (listenerResizePaso3) { window.removeEventListener('resize', listenerResizePaso3); listenerResizePaso3 = null; }
    if (listenerMouseMovePaso3) { document.removeEventListener('mousemove', listenerMouseMovePaso3); listenerMouseMovePaso3 = null; }
    if (listenerContextMenuPaso3) { document.removeEventListener('contextmenu', listenerContextMenuPaso3); listenerContextMenuPaso3 = null; }
    if (listenerDocClickPaso3) { document.removeEventListener('click', listenerDocClickPaso3, true); listenerDocClickPaso3 = null; }
    if (listenerKeydownPaso4) { document.removeEventListener('keydown', listenerKeydownPaso4, true); listenerKeydownPaso4 = null; }
    window.removeEventListener('resize', posicionarMouseHintPaso3);
}

function _desvincularListenerCondicionalActivo() {
    if (listenerMouseDownActivo) {
        document.removeEventListener('mousedown', listenerMouseDownActivo);
        listenerMouseDownActivo = null;
    }
    if (targetCondicionalActivo && listenerCondicionalActivo) {
        targetCondicionalActivo.removeEventListener('click', listenerCondicionalActivo);
        targetCondicionalActivo.removeEventListener('change', listenerCondicionalActivo);
        targetCondicionalActivo.removeEventListener('input', listenerCondicionalActivo);
    }
    targetCondicionalActivo = null;
    listenerCondicionalActivo = null;
}

function _resetearSubEtapasTutorial() {
    subEtapaPaso2 = 0;
    if (window.tutorialPasoActual !== 2) subEtapaPaso3 = 0;
    subEtapaPaso4a = 0;
    subEtapaZenLimites = 0;
    subEtapaZenDicc = 0;
    subEtapaZenTeatro = 0;
    subEtapaZenIA = 0;
    subEtapaZenNotaRapida = 0;
    subEtapaZenCuaderno = 0;
    subEtapaZenOCR = 0;
    subEtapaZenDescarga = 0;
    subEtapaEdicionAzul = 0;
    subEtapaEdicionRosa = 0;
    subEtapaEdicionRecorte = 0;
    subEtapaEdicionGestor = 0;
    subEtapaPaso7c = 0;
    subEtapaPaso8b = 0;
    subEtapaPaso9c = 0;
}

const _PASOS_EDICION_TOUR = new Set(['paso_10l_subrayar_azul', 'paso_10m_subrayar_rosa', 'paso_10n_capturar_recorte', 'paso_10o_abrir_gestor']);
const _PASOS_CONFIG_TOUR = new Set(['paso_11b_tab_teclado', 'paso_11c_tab_audio', 'paso_11d_tab_estilo', 'paso_11e_tab_rendimiento', 'paso_11f_tab_idioma']);

function _cerrarPanelesNotasYGestorAjenos(pasoActualId) {
    if (pasoActualId !== 'paso_10p_explorar_gestor') {
        document.body.classList.remove('tour-gestor-abierto');
        if (typeof cerrarPanelSubrayados === 'function') cerrarPanelSubrayados();
    }
    if (pasoActualId !== 'paso_10q_nota_rapida') {
        document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
        if (typeof cerrarPanelNotaRapida === 'function') cerrarPanelNotaRapida();
    }
    if (pasoActualId !== 'paso_10r_cuaderno_apuntes') {
        document.body.classList.remove('tour-notas-abierto');
        if (typeof cerrarModalNotas === 'function') cerrarModalNotas();
    }
}

function _cerrarPanelesAjenosAlPasoTutorial(pasoActualId) {
    const estaEnTraductor = Boolean(pasoActualId && (pasoActualId.includes("trad") || pasoActualId === "paso_10k_probar_traductor"));
    if (!estaEnTraductor) {
        document.body.classList.remove('tour-traductor-abierto');
        subEtapaZenTraductor = 0;
        _desactivarTraduccionYSubtitulosTour();
    }
    _cerrarPanelesNotasYGestorAjenos(pasoActualId);
    if (pasoActualId !== 'paso_10s_reconocimiento_ocr') _cerrarMenuOcrTour();
    if (pasoActualId !== 'paso_10t_descargar_audio') _cerrarModalDescargaTour();
    if (!_PASOS_EDICION_TOUR.has(pasoActualId)) _setDetailsOpenTour('zen-details-edicion-bar', false);
    if (!_PASOS_CONFIG_TOUR.has(pasoActualId)) {
        document.body.classList.remove('tour-config-abierto');
        const modalCfg = document.getElementById('modalConfig');
        if (modalCfg) modalCfg.style.display = 'none';
    }
}

function limpiarListenersCondicionales() {
    detenerAudioTutorial();
    limpiarTimeoutsTutorial();
    _limpiarTimersEIntervalosTutorial();
    _limpiarListenersPaso3Y4Tutorial();
    removerMouseHintPaso3();
    removerKeyboardHint();
    window.tutorialGuiaCorteV = null;
    window.tutorialGuiaLimiteH = null;
    window.tutorialGuiaZonaExcluida = null;
    document.getElementById('opcion-leer')?.classList.remove('tour-spotlight-active');
    const btnSig = document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente');
    if (btnSig) {
        btnSig.style.opacity = '1';
        btnSig.style.pointerEvents = 'auto';
    }
    window.tutorialBloquearEspacio = false;
    document.body.classList.remove('tour-paso-lectura', 'tour-activo-zen-menu', 'tour-diccionario-abierto', 'tour-teatro-abierto', 'tour-ia-abierto');
    _resetearSubEtapasTutorial();
    _cerrarPanelesAjenosAlPasoTutorial(PASOS_TOUR_GUI[window.tutorialPasoActual]?.id);
    window.onTrazoSubrayadoTutorial = null;
    window.onColorSubrayadorCambiado = null;
    window.onRecorteVisualTutorial = null;
    if (!window.tutorialActivo) _ocultarPanelZenTour('zen-panel-menu');
    _desvincularListenerCondicionalActivo();
}


window.limpiarListenersCondicionales = limpiarListenersCondicionales;
