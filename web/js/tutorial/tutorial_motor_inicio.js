// ============================================================================
// SELECTOR DE IDIOMA INICIAL (PRE-TUTORIAL — SOLO PRIMERA APERTURA)
// ============================================================================

const _IDIOMAS_DISPONIBLES_TOUR = [
    { code: 'es', label: 'Español (América Latina)' },
    { code: 'en', label: 'English (United States)' },
    { code: 'fr', label: 'Français (France)' },
    { code: 'de', label: 'Deutsch (Deutschland)' },
    { code: 'pt', label: 'Português (Brasil)' },
    { code: 'zh', label: '中文 (China)' },
    { code: 'ru', label: 'Русский (Россия)' },
    { code: 'ar', label: 'العربية (Arabic)' },
    { code: 'hi', label: 'हिन्दी (Hindi)' },
    { code: 'bn', label: 'বাংলা (Bengali)' }
];

function _obtenerListaIdiomasSelectorInicial() {
    const radiosMenu = Array.from(document.querySelectorAll('#tab-idioma input[name="radio-idioma"]'));
    if (radiosMenu.length === 0) return _IDIOMAS_DISPONIBLES_TOUR;
    return radiosMenu.map(r => ({
        code: r.value,
        label: (r.parentElement ? r.parentElement.textContent : r.value).trim()
    }));
}

function _inyectarEstilosSelectorIdiomaInicial() {
    if (document.getElementById('lira-idioma-inicial-styles')) return;
    const st = document.createElement('style');
    st.id = 'lira-idioma-inicial-styles';
    st.textContent = `
        #lira-modal-idioma-inicial {
            position: fixed; inset: 0; z-index: 98000; display: flex;
            align-items: center; justify-content: center;
            background: rgba(15, 23, 42, 0.62); backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px); animation: liraFadeInIdioma 0.22s ease-out;
        }
        @keyframes liraFadeInIdioma {
            from { opacity: 0; transform: scale(0.97); }
            to { opacity: 1; transform: scale(1); }
        }
        .lira-idioma-card {
            width: 500px; max-width: calc(100vw - 32px); background: #ffffff; color: #1e293b;
            border-radius: 14px; border: 1px solid #e2e8f0; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
            padding: 24px; display: flex; flex-direction: column; gap: 16px;
        }
        .lira-idioma-header { display: flex; align-items: center; gap: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
        .lira-idioma-icon { width: 40px; height: 40px; border-radius: 10px; background: #f1f5f9; color: #334155; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .lira-idioma-title { margin: 0; font-size: 17px; font-weight: 700; color: #0f172a; }
        .lira-idioma-desc { margin: 3px 0 0 0; font-size: 12px; color: #64748b; line-height: 1.4; }
        .lira-idioma-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-height: 310px; overflow-y: auto; padding-right: 2px; }
        .lira-idioma-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #1e293b; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.16s ease; user-select: none; }
        .lira-idioma-item:hover { background: #f1f5f9; border-color: #94a3b8; }
        .lira-idioma-item.activo { background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.25); }
        .lira-idioma-radio-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #94a3b8; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .lira-idioma-item.activo .lira-idioma-radio-dot { border-color: #2563eb; }
        .lira-idioma-item.activo .lira-idioma-radio-dot::after { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #2563eb; }
        .lira-idioma-footer { display: flex; justify-content: flex-end; padding-top: 8px; border-top: 1px solid #e2e8f0; }
        .lira-idioma-btn-continuar { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 22px; border-radius: 8px; border: 1px solid transparent; background: #2563eb; color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer; transition: all 0.18s ease; }
        .lira-idioma-btn-continuar:hover { background: #1d4ed8; transform: translateY(-1px); }
        body.ui-dark-mode .lira-idioma-card { background: #161b22; color: #e6edf3; border-color: #30363d; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7); }
        body.ui-dark-mode .lira-idioma-header, body.ui-dark-mode .lira-idioma-footer { border-color: #30363d; }
        body.ui-dark-mode .lira-idioma-icon { background: #21262d; color: #e6edf3; border: 1px solid #30363d; }
        body.ui-dark-mode .lira-idioma-title { color: #f0f6fc; }
        body.ui-dark-mode .lira-idioma-desc { color: #8b949e; }
        body.ui-dark-mode .lira-idioma-item { background: #0d1117; border-color: #30363d; color: #c9d1d9; }
        body.ui-dark-mode .lira-idioma-item:hover { background: #21262d; border-color: #484f58; color: #f0f6fc; }
        body.ui-dark-mode .lira-idioma-item.activo { background: #21262d; border-color: #58a6ff; color: #ffffff; box-shadow: 0 0 0 1px rgba(88, 166, 255, 0.3); }
        body.ui-dark-mode .lira-idioma-item.activo .lira-idioma-radio-dot { border-color: #58a6ff; }
        body.ui-dark-mode .lira-idioma-item.activo .lira-idioma-radio-dot::after { background: #58a6ff; }
        body.ui-dark-mode .lira-idioma-btn-continuar { background: #21262d; color: #f0f6fc; border-color: #484f58; }
        body.ui-dark-mode .lira-idioma-btn-continuar:hover { background: #30363d; border-color: #8b949e; color: #ffffff; }
    `;
    document.head.appendChild(st);
}

function _actualizarTextosModalIdiomaInicial(overlay) {
    const tFn = (typeof window.t === 'function') ? window.t : ((k, fb) => fb);
    const limpiarEmoji = (txt) => String(txt || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '').trim();
    const elTitulo = overlay.querySelector('#lira-idioma-inicial-titulo');
    const elDesc = overlay.querySelector('#lira-idioma-inicial-desc');
    const elBtnTxt = overlay.querySelector('#lira-idioma-btn-texto');
    if (elTitulo) elTitulo.textContent = limpiarEmoji(tFn('lbl-idioma-titulo', 'Idioma de la Interfaz')) || 'Idioma de la Interfaz';
    if (elDesc) elDesc.textContent = tFn('lbl-idioma-desc', 'Selecciona el idioma con el que deseas utilizar la aplicación.');
    if (elBtnTxt) elBtnTxt.textContent = tFn('btn-listo', 'Listo');
}

function _aplicarIdiomaEnSelectorInicial(overlay, code) {
    const radio = document.querySelector(`input[name="radio-idioma"][value="${code}"]`);
    if (radio) radio.checked = true;
    if (typeof toggleIdiomaDrop === 'function') toggleIdiomaDrop(code);
    if (typeof window.sincronizarVozConIdiomaUI === 'function') window.sincronizarVozConIdiomaUI(code);
    overlay.querySelectorAll('.lira-idioma-item').forEach(btn => {
        btn.classList.toggle('activo', btn.dataset.lang === code);
    });
    _actualizarTextosModalIdiomaInicial(overlay);
}

window.mostrarSelectorIdiomaInicial = function () {
    if (window.tutorialCompletado || window.tutorialActivo) return;
    if (document.getElementById('lira-modal-idioma-inicial')) return;

    const listaIdiomas = _obtenerListaIdiomasSelectorInicial();
    let idiomaSeleccionado = (typeof currentLanguage !== 'undefined' && currentLanguage)
        ? currentLanguage
        : (document.querySelector('input[name="radio-idioma"]:checked')?.value || 'es');

    _inyectarEstilosSelectorIdiomaInicial();

    const overlay = document.createElement('div');
    overlay.id = 'lira-modal-idioma-inicial';
    overlay.innerHTML = `
        <div class="lira-idioma-card" role="dialog" aria-modal="true">
            <div class="lira-idioma-header">
                <div class="lira-idioma-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="2" y1="12" x2="22" y2="12"></line>
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                    </svg>
                </div>
                <div>
                    <h3 id="lira-idioma-inicial-titulo" class="lira-idioma-title">Idioma de la Interfaz</h3>
                    <p id="lira-idioma-inicial-desc" class="lira-idioma-desc">Selecciona el idioma con el que deseas utilizar la aplicación.</p>
                </div>
            </div>
            <div id="lira-idioma-inicial-grid" class="lira-idioma-grid"></div>
            <div class="lira-idioma-footer">
                <button type="button" id="lira-idioma-btn-confirmar" class="lira-idioma-btn-continuar">
                    <span id="lira-idioma-btn-texto">Listo</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                        <polyline points="12 5 19 12 12 19"></polyline>
                    </svg>
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    const grid = overlay.querySelector('#lira-idioma-inicial-grid');
    listaIdiomas.forEach(item => {
        const btn = document.createElement('div');
        btn.className = 'lira-idioma-item' + (item.code === idiomaSeleccionado ? ' activo' : '');
        btn.dataset.lang = item.code;
        btn.innerHTML = `<span class="lira-idioma-radio-dot"></span><span>${item.label}</span>`;
        btn.addEventListener('click', () => {
            idiomaSeleccionado = item.code;
            _aplicarIdiomaEnSelectorInicial(overlay, item.code);
        });
        grid.appendChild(btn);
    });

    _actualizarTextosModalIdiomaInicial(overlay);

    const btnConfirmar = overlay.querySelector('#lira-idioma-btn-confirmar');
    if (btnConfirmar) {
        btnConfirmar.addEventListener('click', () => {
            _aplicarIdiomaEnSelectorInicial(overlay, idiomaSeleccionado);
            overlay.remove();
            window.abrirTutorial(0, { auto: true, desdeSelectorIdioma: true });
        });
    }
};

// ============================================================================
// FUNCIONES DE CONTROL DEL TOUR
// ============================================================================

window.abrirTutorial = function (pasoInicial = 0, { auto = false, desdeSelectorIdioma = false } = {}) {
    if (auto && window.tutorialCompletado) return;
    if (auto && !desdeSelectorIdioma) {
        window.mostrarSelectorIdiomaInicial();
        return;
    }
    const overlay = document.getElementById('tour-guia-overlay');
    const card = document.getElementById('tour-card');
    if (!overlay) return;

    window.tutorialActivo = true;
    document.body.classList.add('tour-guia-activo');
    // Pausar temporalmente Solo Lectura durante el tutorial para que la lectura y el resaltado karaoke funcionen
    window._soloLecturaPrevioTutorial = !!window.modoSoloLecturaActivo;
    if (window.modoSoloLecturaActivo) {
        if (typeof toggleModoSoloLectura === 'function') {
            toggleModoSoloLectura(false, true);
        } else {
            window.modoSoloLecturaActivo = false;
        }
    }
    window.tutorialPasoActual = Math.max(0, Math.min(pasoInicial, PASOS_TOUR_GUI.length - 1));
    overlay.style.display = 'block';
    if (card) card.style.display = 'block';

    renderizarPasoTour();
};

function _cerrarPanelesYModalesAlSalirTutorial() {
    document.body.classList.remove('tour-guia-activo', 'tour-traductor-abierto', 'tour-gestor-abierto', 'tour-notas-abierto', 'tour-activo-zen-menu', 'tour-config-abierto');
    _setDetailsOpenTour('zen-details-edicion-bar', false);
    _cerrarMenuOcrTour();
    _cerrarModalDescargaTour();
    const modalCfg = document.getElementById('modalConfig');
    if (modalCfg) modalCfg.style.display = 'none';
    if (typeof cerrarPanelSubrayados === 'function') cerrarPanelSubrayados();
    if (typeof cerrarModalNotas === 'function') cerrarModalNotas();
    if (typeof cerrarPanelNotaRapida === 'function') cerrarPanelNotaRapida();
    desactivarMocksTutorialExtraccion();
    try {
        const chkTeatro = document.getElementById('chk-teatro-global');
        if (chkTeatro && chkTeatro.checked) {
            chkTeatro.checked = false;
            if (typeof toggleModoTeatroGlobal === 'function') toggleModoTeatroGlobal(false);
        }
        window.modoTeatroActivo = false;
    } catch (eTeatro) {}
    _desactivarTraduccionYSubtitulosTour();
    const overlay = document.getElementById('tour-guia-overlay');
    const card = document.getElementById('tour-card');
    if (overlay) overlay.style.display = 'none';
    if (card) card.style.display = 'none';
}

async function _limpiarDiccionarioDemoTutorial(langIso) {
    const cfgAbrev = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
    if (typeof dbDiccionario === 'undefined' || !dbDiccionario) return;
    const objetivos = [cfgAbrev.siglaEjemplo, cfgAbrev.siglaExtra].filter(Boolean).map(s => s.toLowerCase());
    for (const sec in dbDiccionario) {
        const termsObj = dbDiccionario[sec]?.terms;
        if (!termsObj) continue;
        Object.keys(termsObj).forEach(k => {
            if (objetivos.includes(k.toLowerCase())) delete termsObj[k];
        });
    }
    if (typeof eel !== 'undefined' && typeof eel.guardar_diccionario === 'function') {
        await eel.guardar_diccionario(dbDiccionario)();
    }
}

async function _limpiarTeatroDemoTutorial(langIso) {
    const cfgTeatro = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
    if (typeof dbTeatro === 'undefined' || !dbTeatro) return;
    const norm = (s) => String(s || '').replace(/[:.,;]/g, '').trim().toLowerCase();
    const preNorm = norm(cfgTeatro.actorPreRegistrado);
    const ejNorm = norm(cfgTeatro.actorEjemplo);
    for (const obra in dbTeatro) {
        const actorsObj = dbTeatro[obra]?.actors;
        if (!actorsObj) continue;
        Object.keys(actorsObj).forEach(k => {
            const kNorm = norm(k);
            if (kNorm === preNorm || kNorm === ejNorm) delete actorsObj[k];
        });
    }
    if (typeof eel !== 'undefined' && typeof eel.guardar_diccionario_teatro === 'function') {
        await eel.guardar_diccionario_teatro(dbTeatro)();
    }
}

async function _persistirCierreTutorialCompletado() {
    if (typeof window.sincronizarVozConIdiomaUI === 'function') {
        window.sincronizarVozConIdiomaUI(typeof currentLanguage !== 'undefined' ? currentLanguage : 'es');
    }
    window.tutorialCompletado = true;
    try { localStorage.setItem('liraloud_tutorial_completado', 'true'); } catch (e) {}

    if (typeof eel !== 'undefined' && typeof eel.guardar_estado_tutorial === 'function') {
        try { await eel.guardar_estado_tutorial(true)(); }
        catch (err) { console.warn("⚠️ No se pudo guardar tutorial_estado.json:", err); }
    }

    if (window._soloLecturaPrevioTutorial) {
        if (typeof toggleModoSoloLectura === 'function') toggleModoSoloLectura(true, true);
        else window.modoSoloLecturaActivo = true;
        window._soloLecturaPrevioTutorial = false;
    }

    if (typeof guardarTodosAjustes === 'function') {
        try { await guardarTodosAjustes(false); }
        catch (err) { console.warn("⚠️ No se pudo ejecutar guardarTodosAjustes:", err); }
    }
}

window.cerrarTutorial = async function (completado = true) {
    detenerAudioTutorial();
    window.tutorialActivo = false;
    _cerrarPanelesYModalesAlSalirTutorial();
    limpiarListenersCondicionales();
    quitarResaltadoTour();

    try {
        const langIso = detectarIdiomaTutorialActivo();
        await _limpiarDiccionarioDemoTutorial(langIso);
        await _limpiarTeatroDemoTutorial(langIso);
    } catch (e) {
        console.warn("⚠️ Error limpiando datos de prueba del tutorial:", e);
    }

    if (completado) {
        await _persistirCierreTutorialCompletado();
    }

    setTimeout(() => { window.location.reload(); }, 120);
};

window.saltarTutorial = async function () {
    detenerAudioTutorial();
    if (typeof liraConfirm === 'function') {
        const confirmar = await liraConfirm(getTourText("tour-msg-confirmar-salir", "¿Deseas salir del tour guiado? Podrás volver a consultarlo en cualquier momento desde Configuración."), "graduacion");
        if (!confirmar) return;
    }
    await window.cerrarTutorial(true);
};

// ============================================================================
// RENDERIZADO Y POSICIONAMIENTO INTELIGENTE DEL SPOTLIGHT GUI
// ============================================================================

function _limpiarEmojisTourHtml(textoHtml) {
    let s = String(textoHtml ?? '');
    // Eliminar parentesis que solo contienen emojis/simbolos (ej. (⚡), (⚙️), (☰))
    s = s.replace(/\s*\(\s*[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2139\u2195\u25B6\u25C0\u2630\u2714\u2715\u2794\uFE0F\u200D]+\s*\)/gu, '');
    // Reemplazar referencias textuales al boton '✕' por 'X'
    s = s.replace(/(['"‘“「『]?)\u2715(['"’”」』]?)/g, '$1X$2');
    // Eliminar flechas/checks finales y cualquier emoji residual
    s = s.replace(/\s*[\u2794\u2714]\s*/g, '');
    s = s.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2139\u2195\u25B6\u25C0\u2630\uFE0F\u200D]+/gu, '');
    s = s.replace(/(<br\s*\/?>)\s+/gi, '$1').replace(/<b>\s+/gi, '<b>').replace(/ {2,}/g, ' ').trim();
    return s;
}

function _claveIconoPasoTour(pasoId) {
    const id = String(pasoId || '');
    if (id.includes('lanzador')) return 'archivo';
    if (id.includes('idioma_y_voz')) return 'audio';
    if (id.includes('leer')) return 'reproducir';
    if (id.includes('limite') || id.includes('corte') || id.includes('exclusion')) return 'objetivo';
    if (id.includes('diccionario') || id.includes('abreviatura')) return 'diccionario';
    if (id.includes('teatro')) return 'teatro';
    if (id.includes('ia')) return 'ia';
    if (id.includes('traduc')) return 'traduccion';
    if (id.includes('subray') || id.includes('nota') || id.includes('cuaderno')) return 'editar';
    if (id.includes('captura') || id.includes('recorte')) return 'imagen';
    if (id.includes('ocr')) return 'buscar';
    if (id.includes('descarga')) return 'descarga';
    if (id.includes('config')) return 'configuracion';
    return 'graduacion';
}

function _renderizarTituloTour(titleEl, tituloRaw, defaultClave = 'graduacion') {
    if (!titleEl) return;
    const raw = String(tituloRaw || '');
    const resEmoji = (typeof window.limpiarTextoEmoji === 'function')
        ? window.limpiarTextoEmoji(raw)
        : { clave: null, texto: raw };
    const clave = resEmoji.clave || defaultClave;
    const textoLimpio = _limpiarEmojisTourHtml(resEmoji.texto || raw);
    const esc = (typeof window.escapeHtml === 'function')
        ? window.escapeHtml
        : (s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
    let svgHtml = (typeof window.obtenerIconoDialogoSVG === 'function')
        ? window.obtenerIconoDialogoSVG(clave, 'lira-svg-icon')
        : '';
    if (svgHtml) {
        svgHtml = svgHtml.replace(/width="22"\s+height="22"/, 'width="18" height="18"');
    } else {
        svgHtml = '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.91 5.09L19 10l-5.09 1.91L12 17l-1.91-5.09L5 10l5.09-1.91L12 3z"></path></svg>';
    }
    titleEl.innerHTML = `${svgHtml}<span id="tour-card-title-texto">${esc(textoLimpio)}</span>`;
}
window._renderizarTituloTour = _renderizarTituloTour;

function _actualizarBotonAudioTour(btnAudio) {
    if (!btnAudio) return;
    const muteado = Boolean(window.tutorialAudioMuteado);
    const txtRaw = muteado
        ? getTourText("tour-btn-voz-mute", "Voz")
        : getTourText("tour-btn-voz-on", "Voz");
    const txtLimpio = _limpiarEmojisTourHtml(txtRaw) || 'Voz';
    const esc = (typeof window.escapeHtml === 'function')
        ? window.escapeHtml
        : (s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
    const svgIcon = muteado
        ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
        : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    btnAudio.innerHTML = `${svgIcon}<span id="tour-btn-voz-texto" data-i18n="tour-btn-voz">${esc(txtLimpio)}</span>`;
    btnAudio.title = muteado
        ? _limpiarEmojisTourHtml(getTourText("tour-btn-voz-mute-title", "Voz del tutorial silenciada (haz clic para activar)"))
        : _limpiarEmojisTourHtml(getTourText("tour-btn-voz-on-title", "Voz del tutorial activa (haz clic para silenciar)"));
}
window._actualizarBotonAudioTour = _actualizarBotonAudioTour;

function _escaparHtmlTour(s) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _sincronizarSubEtapasEdicionEnRender(pasoId) {
    const esMinimalista = _esModoMinimalistaTour();
    const detZenAbierto = Boolean(document.getElementById('zen-details-edicion-bar')?.open);
    if (pasoId === 'paso_10l_subrayar_azul' && esMinimalista && detZenAbierto && subEtapaEdicionAzul === 0) {
        subEtapaEdicionAzul = 1;
    } else if (pasoId === 'paso_10m_subrayar_rosa' && esMinimalista && detZenAbierto && subEtapaEdicionRosa === 0) {
        subEtapaEdicionRosa = 1;
    } else if (pasoId === 'paso_10n_capturar_recorte' && subEtapaEdicionRecorte === 0 && (!esMinimalista || detZenAbierto)) {
        subEtapaEdicionRecorte = 1;
    } else if (pasoId === 'paso_10o_abrir_gestor' && subEtapaEdicionGestor === 0 && (!esMinimalista || detZenAbierto)) {
        subEtapaEdicionGestor = 1;
    }
}

function _renderizarCuerpoPasoTour(bodyEl, paso, instruccion, detalleExtra) {
    if (!bodyEl) return;
    let demoBtnHtml = '';
    if (paso.botonDemoExtra) {
        const txtDemoRaw = typeof paso.botonDemoExtra.getTexto === 'function' ? paso.botonDemoExtra.getTexto() : paso.botonDemoExtra.texto;
        const txtDemo = _limpiarEmojisTourHtml(txtDemoRaw);
        const demoSvg = '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
        demoBtnHtml = `
            <div style="margin-top:12px; text-align:center;">
                <button id="btn-tour-demo-action" class="tour-btn tour-btn-demo" style="width:100%; justify-content:center; padding:7px 14px; font-size:0.83rem;">
                    ${demoSvg}<span>${_escaparHtmlTour(txtDemo)}</span>
                </button>
            </div>
        `;
    }

    bodyEl.innerHTML = `
        <div style="font-size:0.9rem; color:#ffffff; line-height:1.45; margin-bottom:8px;">
            ${instruccion}
        </div>
        ${detalleExtra ? `
            <div class="tutorial-speech-bubble" style="font-size:0.84rem; margin:8px 0 0 0;">
                ${detalleExtra}
            </div>
        ` : ''}
        ${demoBtnHtml}
    `;

    if (paso.botonDemoExtra) {
        const btnDemo = document.getElementById('btn-tour-demo-action');
        if (btnDemo && typeof paso.botonDemoExtra.accion === 'function') {
            btnDemo.onclick = paso.botonDemoExtra.accion;
        }
    }
}

function _renderizarBotonesNavPasoTour(btnPrev, btnNext) {
    if (btnPrev) btnPrev.style.display = window.tutorialPasoActual === 0 ? 'none' : 'inline-flex';
    if (!btnNext) return;
    const esUltimoPaso = window.tutorialPasoActual === PASOS_TOUR_GUI.length - 1;
    const txtNext = _limpiarEmojisTourHtml(
        esUltimoPaso ? getTourText("tour-btn-finalizar", "Finalizar") : getTourText("tour-btn-siguiente", "Siguiente")
    );
    const nextSvg = esUltimoPaso
        ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'
        : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>';
    btnNext.innerHTML = `<span id="btn-tour-next-texto" data-i18n="${esUltimoPaso ? 'tour-btn-finalizar' : 'btn-tut-siguiente'}">${_escaparHtmlTour(txtNext)}</span>${nextSvg}`;
}

function _resolverTargetYAplicarSpotlightTour(paso) {
    quitarResaltadoTour();
    let targets = [];
    if (typeof paso.getTargets === 'function') targets = paso.getTargets();
    else if (paso.targetSelector) targets = Array.from(document.querySelectorAll(paso.targetSelector));

    let targetEl = targets.find(t => t && (t.offsetParent !== null || t.getBoundingClientRect().width > 0)) || targets[0];
    if (!targetEl || (targetEl.offsetParent === null && targetEl.getBoundingClientRect().width === 0)) {
        targetEl = document.getElementById('banner-container') || document.body;
    }

    const evitarSpotlight = typeof paso.sinSpotlightAnim === 'function' ? paso.sinSpotlightAnim() : Boolean(paso.sinSpotlightAnim);
    if (!evitarSpotlight) {
        targets.forEach(el => {
            if (el && el !== document.body && el.id !== 'visor-container' && el.id !== 'lienzo-pdf') {
                el.classList.add('tour-spotlight-active');
            }
        });
    }
    if (paso.id === "paso_1_lanzador") document.body.classList.add('tour-activo-lanzador');
    return targetEl;
}

function _montarAccionCondicionalPasoTour(paso) {
    _desvincularListenerCondicionalActivo();
    if (typeof paso.accionCondicional !== 'function') return;

    window.tutorialRenderToken = (window.tutorialRenderToken || 0) + 1;
    const tokenRender = window.tutorialRenderToken;
    const pasoRender = window.tutorialPasoActual;
    let yaAvanzoRender = false;
    paso.accionCondicional(() => {
        if (yaAvanzoRender) return;
        if (tokenRender !== window.tutorialRenderToken || pasoRender !== window.tutorialPasoActual) return;
        yaAvanzoRender = true;
        window.avanzarPasoTutorial();
    });
}

function renderizarPasoTour() {
    const paso = PASOS_TOUR_GUI[window.tutorialPasoActual];
    if (!paso) return;
    if (paso.id !== 'paso_3_leer_y_pausar') removerMouseHintPaso3();

    _sincronizarSubEtapasEdicionEnRender(paso.id);

    const badge = document.getElementById('tour-step-badge');
    if (badge) {
        badge.innerText = getTourText("tour-progreso-paso", "Paso {actual} de {total}")
            .replace("{actual}", window.tutorialPasoActual + 1)
            .replace("{total}", PASOS_TOUR_GUI.length);
    }

    const titulo = typeof paso.getTitulo === 'function' ? paso.getTitulo() : paso.titulo;
    const instruccion = _limpiarEmojisTourHtml(typeof paso.getInstruccion === 'function' ? paso.getInstruccion() : paso.instruccion);
    const detalleExtraRaw = typeof paso.getDetalleExtra === 'function' ? paso.getDetalleExtra() : paso.detalleExtra;
    const detalleExtra = detalleExtraRaw ? _limpiarEmojisTourHtml(detalleExtraRaw) : '';

    _renderizarTituloTour(document.getElementById('tour-card-title'), titulo, _claveIconoPasoTour(paso.id));
    _renderizarCuerpoPasoTour(document.getElementById('tour-card-body'), paso, instruccion, detalleExtra);
    _renderizarBotonesNavPasoTour(document.getElementById('btn-tour-prev'), document.getElementById('btn-tour-next'));

    const btnAudio = document.getElementById('btn-tour-audio-toggle');
    if (btnAudio) _actualizarBotonAudioTour(btnAudio);

    const bienvenidaEl = document.getElementById('lira-bienvenida');
    if (paso.id === "paso_1_lanzador") {
        if (bienvenidaEl) bienvenidaEl.style.display = 'flex';
    } else if (bienvenidaEl && bienvenidaEl.style.display !== 'none') {
        bienvenidaEl.style.display = 'none';
    }

    const targetEl = _resolverTargetYAplicarSpotlightTour(paso);
    _posicionarCardTour(document.getElementById('tour-card'), paso, targetEl);
    _montarAccionCondicionalPasoTour(paso);

    const textoParaNarrar = typeof paso.getLocucion === 'function' ? paso.getLocucion() : (paso.locucion || instruccion || "");
    const autoAvanzarEfectivo = typeof paso.autoAvanzarTrasLectura === 'function'
        ? paso.autoAvanzarTrasLectura()
        : Boolean(paso.autoAvanzarTrasLectura);
    narrarPasoTutorial(textoParaNarrar, autoAvanzarEfectivo);
}


window.finalizarTutorial = window.cerrarTutorial;
window.renderizarPasoTour = renderizarPasoTour;
