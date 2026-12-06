/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

// ============================================================================
// TUTORIAL — MOTOR DE NAVEGACIÓN, SPOTLIGHT Y PERSISTENCIA
// ============================================================================

if (typeof window.tutorialCompletado === 'undefined') {
    window.tutorialCompletado = false;
}
window.tutorialActivo = false;
window.tutorialPasoActual = 0;
let listenerCondicionalActivo = null;
let listenerMouseDownActivo = null;
let targetCondicionalActivo = null;
let observerLanzadorPaso1 = null;
let subEtapaPaso2 = 0;
let subEtapaPaso3 = 0;
let subEtapaPaso4a = 0;
let subEtapaZenLimites = 0;
let subEtapaZenDicc = 0;
let subEtapaPaso7c = 0;
let subEtapaPaso8b = 0;
let subEtapaZenTeatro = 0;
let subEtapaPaso9c = 0;
let subEtapaZenIA = 0;
let subEtapaZenTraductor = 0;
let subEtapaZenNotaRapida = 0;
let subEtapaZenCuaderno = 0;
let subEtapaZenOCR = 0;
let subEtapaZenDescarga = 0;
let subEtapaEdicionAzul = 0;
let subEtapaEdicionRosa = 0;
let subEtapaEdicionRecorte = 0;
let subEtapaEdicionGestor = 0;
let intervalPaso2 = null;
let intervalPaso3 = null;
let timer5sPaso3 = null;
let intervalPaso4 = null;
let intervalPaso5 = null;
let intervalPaso6 = null;
let intervalPasoTraductor = null;
let timeoutMouseHintPaso3 = null;
let _ultimoHintMouse = null;
let _ultimoHintKbd = null;
let _timerResizeTour = null;
let timeoutSubEtapaPaso3 = null;
let listenerResizePaso3 = null;
let listenerMouseMovePaso3 = null;
let listenerContextMenuPaso3 = null;
let listenerDocClickPaso3 = null;
let listenerKeydownPaso4 = null;

let timeoutsTutorial = [];
function setTimeoutTutorial(fn, ms) {
    const id = setTimeout(() => {
        timeoutsTutorial = timeoutsTutorial.filter(t => t !== id);
        fn();
    }, ms);
    timeoutsTutorial.push(id);
    return id;
}
function limpiarTimeoutsTutorial() {
    timeoutsTutorial.forEach(id => clearTimeout(id));
    timeoutsTutorial = [];
}

// ---------------------------------------------------------------------------
// GESTIÓN DE AUDIO Y SÍNTESIS NARRADA DEL TUTORIAL (CON TOKENS DE CANCELACIÓN)

function _esModoMinimalistaTour() {
    return document.body.classList.contains('modo-minimalista');
}

function _setDetailsOpenTour(id, abierto) {
    const el = document.getElementById(id);
    if (el) el.open = abierto;
}

function _ocultarPanelZenTour(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('zen-active');
    el.style.display = 'none';
}

function _cerrarModalDescargaTour() {
    if (typeof cerrarModalDescarga === 'function') cerrarModalDescarga();
    const modalDescarga = document.getElementById('modal-descarga');
    if (modalDescarga) modalDescarga.style.display = 'none';
}

function _cerrarMenuOcrTour() {
    _setDetailsOpenTour('zen-details-ocr', false);
    const ocrDropdown = document.getElementById('dropdown-ocr-menu');
    if (ocrDropdown) ocrDropdown.classList.remove('show');
}

function _desactivarTraduccionYSubtitulosTour() {
    if (typeof configurarTraduccionTutorial === 'function') configurarTraduccionTutorial(false);
    if (typeof window.limpiarSubtitulosTraduccion === 'function') window.limpiarSubtitulosTraduccion();
}

function _obtenerElementosSpotlightPaso1() {
    return {
        btnPdf: document.getElementById('btn-pdf'),
        cardModalPdf: document.getElementById('modal-lanzador-card-pdf')
            || document.querySelector('#lira-lanzador-overlay .lanzador-card:first-child'),
        cardBienvenidaPdf: document.getElementById('card-bienvenida-pdf')
            || document.querySelector('#lira-bienvenida .lanzador-card:first-child')
    };
}

function sincronizarSpotlightPaso1() {
    const overlay = document.getElementById('tour-guia-overlay');
    const tourVisible = overlay && overlay.style.display !== 'none';
    if (!window.tutorialActivo || !tourVisible || window.tutorialPasoActual !== 0) {
        quitarResaltadoTour();
        return;
    }

    const overlayLanzador = document.getElementById('lira-lanzador-overlay');
    const lanzadorAbierto = Boolean(overlayLanzador && overlayLanzador.classList.contains('activo'));
    const bienvenida = document.getElementById('lira-bienvenida');
    const bienvenidaVisible = Boolean(bienvenida && bienvenida.style.display !== 'none' && document.body.contains(bienvenida));

    const { btnPdf, cardModalPdf, cardBienvenidaPdf } = _obtenerElementosSpotlightPaso1();
    [btnPdf, cardModalPdf, cardBienvenidaPdf].forEach(el => el?.classList.remove('tour-spotlight-active'));

    if (lanzadorAbierto) {
        cardModalPdf?.classList.add('tour-spotlight-active');
        document.body.classList.remove('tour-activo-lanzador');
    } else if (bienvenidaVisible) {
        cardBienvenidaPdf?.classList.add('tour-spotlight-active');
        btnPdf?.classList.add('tour-spotlight-active');
        document.body.classList.add('tour-activo-lanzador');
    } else {
        btnPdf?.classList.add('tour-spotlight-active');
        document.body.classList.remove('tour-activo-lanzador');
    }
}

function _activarTabLegacyTour(tabId) {
    document.querySelectorAll('#modalConfig .tab-content').forEach(t => {
        t.style.display = 'none';
        t.classList.remove('active');
    });
    document.querySelectorAll('#modalConfig .tab-btn').forEach(b => b.classList.remove('active'));
    const panel = document.getElementById(tabId);
    if (panel) {
        panel.style.display = 'block';
        panel.classList.add('active');
    }
    const btn = document.querySelector(`#modalConfig button[data-tab-target="${tabId}"], #modalConfig button[onclick*="'${tabId}'"]`);
    if (btn) btn.classList.add('active');
}

function asegurarModalConfigAbiertoEnTab(tabId) {
    if (typeof abrirConfiguracionEnTab === 'function' && tabId) {
        abrirConfiguracionEnTab(tabId);
        document.body.classList.add('tour-config-abierto');
        return;
    }
    const modal = document.getElementById('modalConfig');
    if (modal && modal.style.display !== 'flex') {
        if (typeof abrirConfiguracion === 'function') {
            abrirConfiguracion();
        } else {
            modal.style.display = 'flex';
        }
    }
    document.body.classList.add('tour-config-abierto');
    if (tabId) _activarTabLegacyTour(tabId);
}


const _CLASES_MODAL_DERECHO_TOUR = [
    'tour-diccionario-abierto',
    'tour-teatro-abierto',
    'tour-ia-abierto',
    'tour-gestor-abierto',
    'tour-config-abierto'
];

const _PASOS_IA_MODAL_TOUR = new Set(['paso_10b_chat_ia', 'paso_10c_solicitudes_ia', 'paso_10d_fuentes_ia', 'paso_10e_modelos_ia']);
const _PASOS_CONFIG_MODAL_TOUR = new Set(['paso_11b_tab_teclado', 'paso_11c_tab_audio', 'paso_11d_tab_estilo', 'paso_11e_tab_rendimiento', 'paso_11f_tab_idioma']);
const _PASOS_TEATRO_MODAL_TOUR = new Set(['paso_9b_explicar_dos_puntos', 'paso_9c_asignar_voz_teatro']);

function _aplicarPosicionCardMovilBottom(card) {
    card.style.left = "12px";
    card.style.right = "12px";
    card.style.top = "auto";
    card.style.bottom = "16px";
}

function _aplicarPosicionCardFija(card, top, left) {
    card.style.bottom = "auto";
    card.style.transform = "none";
    card.style.top = `${top}px`;
    card.style.left = `${left}px`;
}

function _esPosicionTopLeftTour(paso, posEfectiva) {
    if (posEfectiva === "top-left" || paso.id === "paso_10q_nota_rapida") return true;
    if (paso.id === "paso_3_leer_y_pausar" && typeof subEtapaPaso3 !== 'undefined' && subEtapaPaso3 === 2) return true;
    if (paso.id === "paso_10r_cuaderno_apuntes") {
        const modal = document.getElementById('modal-notas');
        return !modal || (modal.style.display !== 'flex' && modal.style.display !== 'block');
    }
    return false;
}

function _posicionarCardTopLeft(card) {
    card.style.bottom = "auto";
    card.style.transform = "none";
    if (window.innerWidth >= 760) {
        card.style.right = "auto";
        card.style.left = "28px";
        card.style.top = "90px";
    } else {
        _aplicarPosicionCardMovilBottom(card);
    }
}

function _posicionarCardAdaptable(card) {
    card.style.bottom = "auto";
    card.style.transform = "none";
    const pMenu = document.getElementById('zen-panel-menu');
    const menuVisible = pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'flex' || pMenu.style.display === 'block');
    const pMenuRect = menuVisible ? pMenu.getBoundingClientRect() : null;

    if (window.innerWidth >= 1050) {
        card.style.left = "auto";
        card.style.right = "28px";
        card.style.top = "90px";
    } else if (window.innerWidth >= 760 && pMenuRect && (window.innerWidth - pMenuRect.right) >= 440) {
        card.style.left = `${Math.round(pMenuRect.right + 20)}px`;
        card.style.right = "auto";
        card.style.top = "85px";
    } else if (window.innerWidth >= 720 && !pMenuRect) {
        card.style.left = "auto";
        card.style.right = "16px";
        card.style.top = "85px";
    } else {
        _aplicarPosicionCardMovilBottom(card);
    }
}

function _resolverClaseModalDerechoTour(pasoId) {
    if (!pasoId) return null;
    if (pasoId.startsWith("paso_7") || pasoId === "paso_8b_desactivar_abreviatura") return 'tour-diccionario-abierto';
    if (_PASOS_TEATRO_MODAL_TOUR.has(pasoId)) return 'tour-teatro-abierto';
    if (_PASOS_IA_MODAL_TOUR.has(pasoId)) return 'tour-ia-abierto';
    if (pasoId === "paso_10p_explorar_gestor") return 'tour-gestor-abierto';
    if (_PASOS_CONFIG_MODAL_TOUR.has(pasoId)) return 'tour-config-abierto';
    return null;
}

function _posicionarCardModalDerechoTour(card, claseModal, cardHeight) {
    _CLASES_MODAL_DERECHO_TOUR.forEach(c => document.body.classList.toggle(c, c === claseModal));
    card.style.bottom = "auto";
    card.style.transform = "none";
    if (window.innerWidth < 720) {
        _aplicarPosicionCardMovilBottom(card);
        return;
    }
    card.style.right = "auto";
    card.style.left = "24px";
    let top;
    if (claseModal === 'tour-config-abierto') {
        const modalBox = document.querySelector('#modalConfig .modal-content');
        const mRect = modalBox ? modalBox.getBoundingClientRect() : null;
        top = mRect && mRect.top > 0
            ? Math.max(80, Math.min(window.innerHeight - cardHeight - 24, Math.round(mRect.top + 20)))
            : Math.max(120, Math.min(window.innerHeight - cardHeight - 24, Math.round(window.innerHeight * 0.25)));
    } else {
        top = Math.max(250, Math.min(window.innerHeight - cardHeight - 24, Math.round(window.innerHeight * 0.36)));
    }
    card.style.top = `${top}px`;
}

function _posicionarCardRightPanel(card, paso, targetEl, cardWidth, cardHeight) {
    const claseModal = _resolverClaseModalDerechoTour(paso.id);
    if (claseModal) {
        _posicionarCardModalDerechoTour(card, claseModal, cardHeight);
        return;
    }
    _CLASES_MODAL_DERECHO_TOUR.forEach(c => document.body.classList.remove(c));
    const panelContenedor = targetEl.closest('#panel-diccionario, #panel-teatro, #panel-ia') || targetEl;
    const pRect = panelContenedor.getBoundingClientRect();
    card.style.right = "auto";
    const top = Math.max(20, Math.min(window.innerHeight - cardHeight - 20, pRect.top));
    let left = Math.min(window.innerWidth - cardWidth - 20, pRect.right + 20);
    if (left + cardWidth > window.innerWidth - 10) {
        left = Math.max(10, pRect.left - cardWidth - 20);
    }
    _aplicarPosicionCardFija(card, top, left);
}

function _posicionarCardRelativa(card, posicion, rect, cardWidth, cardHeight) {
    let top;
    let left;
    if (posicion === "below-offset") {
        top = Math.min(window.innerHeight - cardHeight - 16, rect.bottom + 15);
        left = Math.max(16, Math.min(window.innerWidth - cardWidth - 25, rect.left + 80));
    } else if (posicion === "left-panel") {
        top = Math.max(30, Math.min(window.innerHeight - cardHeight - 20, rect.top));
        left = Math.max(16, rect.left - cardWidth - 25);
    } else if (posicion === "top-right") {
        top = 70;
        left = Math.max(16, window.innerWidth - cardWidth - 30);
    } else if (posicion === "above-right") {
        top = Math.max(16, rect.top - cardHeight - 15);
        left = Math.max(16, Math.min(rect.right + 10, window.innerWidth - cardWidth - 20));
    } else if (posicion === "below-left") {
        top = Math.min(window.innerHeight - cardHeight - 16, rect.bottom + 15);
        left = Math.max(16, Math.min(rect.left, window.innerWidth - cardWidth - 20));
    } else {
        top = rect.bottom + 12;
        left = Math.max(16, Math.min(rect.left, window.innerWidth - cardWidth - 20));
        if (top + cardHeight > window.innerHeight - 20) {
            top = Math.max(16, rect.top - cardHeight - 12);
        }
    }
    _aplicarPosicionCardFija(card, top, left);
}

function _esPosicionAdaptableTour(paso, posEfectiva) {
    return posEfectiva === "adaptable-paso-1" || posEfectiva === "adaptable-paso-2" || paso.id === "paso_10a_abrir_ia";
}

function _posicionarCardBottomCenter(card) {
    card.style.top = "auto";
    card.style.bottom = "28px";
    card.style.left = "50%";
    card.style.transform = "translateX(-50%)";
}

function _posicionarCardCenter(card) {
    card.style.bottom = "auto";
    card.style.top = "50%";
    card.style.left = "50%";
    card.style.transform = "translate(-50%, -50%)";
}

function _posicionarCardTour(card, paso, targetEl) {
    if (!card || !paso) return;
    const rect = (targetEl || document.body).getBoundingClientRect();
    const cardWidth = Math.min(420, Math.max(280, window.innerWidth - 24));
    const cardHeight = card.offsetHeight || 260;

    card.style.right = "auto";
    card.style.bottom = "auto";
    const posEfectiva = typeof paso.posicion === 'function' ? paso.posicion() : paso.posicion;

    if (_esPosicionTopLeftTour(paso, posEfectiva)) {
        _posicionarCardTopLeft(card);
    } else if (_esPosicionAdaptableTour(paso, posEfectiva)) {
        _posicionarCardAdaptable(card);
    } else if (posEfectiva === "bottom-center" || paso.posicion === "bottom-center") {
        _posicionarCardBottomCenter(card);
    } else if (paso.posicion === "center" || targetEl === document.body) {
        _posicionarCardCenter(card);
    } else if (paso.posicion === "right-panel") {
        _posicionarCardRightPanel(card, paso, targetEl, cardWidth, cardHeight);
    } else {
        _posicionarCardRelativa(card, paso.posicion, rect, cardWidth, cardHeight);
    }
}

function _reposicionarHintsEnResize() {
    if (_ultimoHintMouse && document.getElementById('tour-mouse-hint')) {
        const m = _ultimoHintMouse;
        if (m.tipo === 'elemento' && m.el && document.body.contains(m.el)) {
            posicionarMouseHintEnElemento(m.el, m.textoBadge, m.tipoClick);
        } else if (m.tipo === 'coordenadas') {
            posicionarMouseHintEnCoordenadas(m.pdfX, m.pdfY, m.textoBadge, m.tipoClick);
        }
    }
    if (_ultimoHintKbd && document.getElementById('tour-keyboard-hint')) {
        const k = _ultimoHintKbd;
        posicionarKeyboardHint(k.pdfX, k.pdfY, k.textoBadge, k.onClickCallback);
    }
}

function _reposicionarTutorialEnResize() {
    if (!window.tutorialActivo) return;
    const paso = PASOS_TOUR_GUI[window.tutorialPasoActual];
    const card = document.getElementById('tour-card');
    if (paso && card) {
        let targets = [];
        if (typeof paso.getTargets === 'function') {
            targets = paso.getTargets().filter(Boolean);
        } else if (paso.targetSelector) {
            const el = document.querySelector(paso.targetSelector);
            if (el) targets = [el];
        }
        _posicionarCardTour(card, paso, targets[0] || document.body);
    }
    _reposicionarHintsEnResize();
}

window.addEventListener('resize', () => {
    if (!window.tutorialActivo) return;
    if (_timerResizeTour) clearTimeout(_timerResizeTour);
    _timerResizeTour = setTimeout(_reposicionarTutorialEnResize, 75);
});

function quitarResaltadoTour() {
    document.querySelectorAll('.tour-spotlight-active').forEach(el => {
        el.classList.remove('tour-spotlight-active');
    });
    document.body.classList.remove('tour-activo-lanzador');
    document.body.classList.remove('tour-activo-zen-voz');
    document.body.classList.remove('tour-activo-zen-menu');
    document.body.classList.remove('tour-paso-lectura');
    document.body.classList.remove('tour-diccionario-abierto');
    document.body.classList.remove('tour-teatro-abierto');
    document.body.classList.remove('tour-ia-abierto');
    removerMouseHintPaso3();
    removerKeyboardHint();
    const cardModal = document.getElementById('modal-lanzador-card-pdf');
    if (cardModal) cardModal.classList.remove('tour-spotlight-active');
}


window.setTimeoutTutorial = setTimeoutTutorial;
window.limpiarTimeoutsTutorial = limpiarTimeoutsTutorial;
window.sincronizarSpotlightPaso1 = sincronizarSpotlightPaso1;
window.asegurarModalConfigAbiertoEnTab = asegurarModalConfigAbiertoEnTab;
window.quitarResaltadoTour = quitarResaltadoTour;
