// ============================================================================
// 🖱️ TUTORIAL MOTOR - HINTS VISUALES DE RATÓN Y TECLADO
// ============================================================================

const _PASOS_MOUSE_HINT_COORD = new Set([
    'paso_3_leer_y_pausar', 'paso_4a_limites_columnas', 'paso_4b_limites_horizontales',
    'paso_4c_excluir_texto', 'paso_7a_campo_sigla', 'paso_8_leer_abreviatura',
    'paso_8c_comprobar_desactivado', 'paso_9b_explicar_dos_puntos', 'paso_9d_probar_teatro',
    'paso_10k_probar_traductor', 'paso_10l_subrayar_azul', 'paso_10m_subrayar_rosa',
    'paso_10n_capturar_recorte', 'paso_10o_abrir_gestor'
]);

const _PASOS_MOUSE_HINT_PASO3 = new Set([
    'paso_3_leer_y_pausar', 'paso_10k_probar_traductor',
    'paso_10l_subrayar_azul', 'paso_10m_subrayar_rosa', 'paso_10n_capturar_recorte'
]);

function _asegurarMouseHintDOM(textoBadge, tipoClick) {
    let hint = document.getElementById('tour-mouse-hint');
    if (!hint) {
        hint = document.createElement('div');
        hint.id = 'tour-mouse-hint';
        hint.innerHTML = `
            <div class="tour-mouse-box">
                <div class="tour-mouse-icon">
                    <div class="tour-click-ripple"></div>
                    <div class="tour-mouse-left-btn"></div>
                    <div class="tour-mouse-right-btn"></div>
                    <div class="tour-mouse-divider"></div>
                    <div class="tour-mouse-wheel"></div>
                    <div class="tour-mouse-arrow-down"></div>
                </div>
                <div class="tour-mouse-badge">
                    <span id="tour-mouse-badge-text"></span>
                </div>
            </div>
        `;
        document.body.appendChild(hint);
    }
    const mouseIcon = hint.querySelector('.tour-mouse-icon');
    if (mouseIcon) {
        mouseIcon.classList.remove('click-izquierdo', 'click-derecho');
        mouseIcon.classList.add(tipoClick === 'derecho' ? 'click-derecho' : 'click-izquierdo');
    }
    const badgeTxtEl = document.getElementById('tour-mouse-badge-text');
    if (badgeTxtEl) {
        _renderizarTourHintBadge(badgeTxtEl, textoBadge, 'cursor');
    }
    return hint;
}

function _estaLecturaActivaTour() {
    return (typeof leyendo !== 'undefined' && leyendo) ||
        (typeof isPlayingPiper !== 'undefined' && isPlayingPiper) ||
        (typeof window.palabraKaraoke !== 'undefined' && window.palabraKaraoke !== null);
}

function _puedeMostrarMouseHintEnCoordenadas() {
    const menuCtx = document.getElementById('menu-contextual');
    if (menuCtx && menuCtx.style.display === 'block') return false;
    const pasoActual = PASOS_TOUR_GUI[window.tutorialPasoActual];
    if (!pasoActual || !_PASOS_MOUSE_HINT_COORD.has(pasoActual.id)) return false;
    if (pasoActual.id === 'paso_4a_limites_columnas' && (subEtapaPaso4a === 0 || subEtapaPaso4a === 2)) return false;
    return !_estaLecturaActivaTour();
}

function posicionarMouseHintEnElemento(el, textoBadge = null, tipoClick = 'izquierdo') {
    if (!el || !window.tutorialActivo) return;
    _ultimoHintMouse = { tipo: 'elemento', el, textoBadge, tipoClick };
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;

    const hint = _asegurarMouseHintDOM(textoBadge || "Haz clic aquí", tipoClick);
    const screenX = r.left + r.width / 2;
    const screenY = r.bottom + 8;
    hint.style.left = `${Math.max(10, Math.round(screenX - 14))}px`;
    hint.style.top = `${Math.max(10, Math.round(screenY))}px`;
    hint.style.display = 'block';
}

function posicionarMouseHintEnCoordenadas(pdfX, pdfY, textoBadge = null, tipoClick = 'izquierdo') {
    if (!window.tutorialActivo) {
        removerMouseHintPaso3();
        return;
    }
    _ultimoHintMouse = { tipo: 'coordenadas', pdfX, pdfY, textoBadge, tipoClick };
    if (!_puedeMostrarMouseHintEnCoordenadas()) {
        removerMouseHintPaso3();
        return;
    }

    const textoMouse = textoBadge || (tipoClick === 'derecho'
        ? getTourText("tour-paso3-badge-mouse-salto", "Clic derecho para leer")
        : getTourText("tour-paso3-badge-mouse", "Clic izquierdo para leer"));
    const hint = _asegurarMouseHintDOM(textoMouse, tipoClick);

    const canvas = document.getElementById('lienzo-pdf');
    if (!canvas || !datosPagina) return;

    const canvasRect = canvas.getBoundingClientRect();
    const scaleX = canvasRect.width / (datosPagina.ancho_pagina_pdf || 800);
    const scaleY = canvasRect.height / (datosPagina.alto_pagina_pdf || 1100);
    const screenX = canvasRect.left + (pdfX * scaleX);
    const screenY = canvasRect.top + (pdfY * scaleY);

    hint.style.left = `${Math.max(10, Math.round(screenX - 14))}px`;
    hint.style.top = `${Math.max(10, Math.round(screenY - 56))}px`;
    hint.style.display = 'block';
}

function _buscarPalabraSecuencialHint(palabras, palabraLimpia, limpiar) {
    for (let i = 0; i < palabras.length; i++) {
        let acc = '';
        for (let j = i; j < Math.min(palabras.length, i + 4); j++) {
            acc += limpiar(palabras[j].texto);
            if (acc.includes(palabraLimpia)) return palabras[i];
        }
    }
    return null;
}

function posicionarMouseHintPaso3(palabraBuscar = 'interactivo', textoBadge = null, tipoClick = 'izquierdo') {
    const pasoActualId = PASOS_TOUR_GUI[window.tutorialPasoActual]?.id;
    const menuCtx = document.getElementById('menu-contextual');
    if (!window.tutorialActivo || !pasoActualId || !_PASOS_MOUSE_HINT_PASO3.has(pasoActualId) || (menuCtx && menuCtx.style.display === 'block')) {
        removerMouseHintPaso3();
        return;
    }
    const palabras = datosPagina?.palabras;
    if (!palabras || palabras.length === 0) return;

    const limpiar = (s) => String(s || '').toLowerCase().replace(/[¡!.,;。！？।]/g, '');
    const palabraLimpia = limpiar(palabraBuscar);
    let targetWord = palabras.find(p => limpiar(p.texto).includes(palabraLimpia));
    if (!targetWord && palabraLimpia.length > 1) {
        targetWord = _buscarPalabraSecuencialHint(palabras, palabraLimpia, limpiar);
    }
    targetWord = targetWord || palabras[0];
    if (!targetWord || !targetWord.bbox) return;

    const wordMidX = (targetWord.bbox[0] + targetWord.bbox[2]) / 2;
    posicionarMouseHintEnCoordenadas(wordMidX, targetWord.bbox[1], textoBadge, tipoClick);
}

function posicionarKeyboardHint(pdfX = 390, pdfY = 220, textoBadge = null, onClickCallback = null) {
    if (!window.tutorialActivo) {
        removerKeyboardHint();
        return;
    }
    _ultimoHintKbd = { pdfX, pdfY, textoBadge, onClickCallback };

    const keysHtml = teclasDelAtajo()
        .map(k => `<span class="tour-kbd-btn">${k}</span>`)
        .join('<span class="tour-kbd-plus">+</span>');

    let kbdHint = document.getElementById('tour-keyboard-hint');
    if (!kbdHint) {
        kbdHint = document.createElement('div');
        kbdHint.id = 'tour-keyboard-hint';
        kbdHint.innerHTML = `
            <div class="tour-keyboard-box">
                <div class="tour-keycaps-row">${keysHtml}</div>
                <div class="tour-keyboard-badge">
                    <span id="tour-keyboard-badge-text"></span>
                </div>
            </div>
        `;
        document.body.appendChild(kbdHint);
    } else {
        const row = kbdHint.querySelector('.tour-keycaps-row');
        if (row) row.innerHTML = keysHtml;
    }

    const badgeTxt = document.getElementById('tour-keyboard-badge-text');
    if (badgeTxt) {
        _renderizarTourHintBadge(badgeTxt, textoBadge || `${atajoLegibleAgregarLimite()} (o clic aquí)`, 'teclado');
    }

    if (typeof onClickCallback === 'function') {
        kbdHint.onclick = (e) => {
            e.stopPropagation();
            onClickCallback();
        };
    } else {
        kbdHint.onclick = null;
    }

    const canvas = document.getElementById('lienzo-pdf');
    if (canvas && datosPagina) {
        const canvasRect = canvas.getBoundingClientRect();
        const anchoPag = datosPagina.ancho_pagina_pdf || 800;
        const altoPag = datosPagina.alto_pagina_pdf || 1100;
        const scaleX = canvasRect.width / anchoPag;
        const scaleY = canvasRect.height / altoPag;

        const screenX = canvasRect.left + (pdfX * scaleX);
        const screenY = canvasRect.top + (pdfY * scaleY);

        kbdHint.style.left = `${Math.max(15, Math.round(screenX - 160))}px`;
        kbdHint.style.top = `${Math.max(15, Math.round(screenY - 55))}px`;
    } else {
        kbdHint.style.left = '50%';
        kbdHint.style.top = '30%';
        kbdHint.style.transform = 'translate(-50%, -50%)';
    }
    kbdHint.style.display = 'block';
}

function _renderizarTourHintBadge(el, textoRaw, claveIcono) {
    if (!el) return;
    const limpio = (typeof window.limpiarTextoEmoji === 'function')
        ? window.limpiarTextoEmoji(textoRaw).texto
        : String(textoRaw || '');
    const svg = (typeof window.obtenerIconoDialogoSVG === 'function')
        ? window.obtenerIconoDialogoSVG(claveIcono, 'lira-inline-svg')
        : '';
    if (svg) {
        const textoSeguro = (typeof window.escapeHtml === 'function')
            ? window.escapeHtml(limpio)
            : limpio.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        el.innerHTML = `${svg} <span>${textoSeguro}</span>`;
        el.style.display = 'inline-flex';
        el.style.alignItems = 'center';
        el.style.gap = '6px';
    } else {
        el.textContent = limpio;
    }
}

function removerKeyboardHint() {
    _ultimoHintKbd = null;
    document.querySelectorAll('#tour-keyboard-hint, .tour-keyboard-box').forEach(el => el.remove());
}

function removerMouseHintPaso3() {
    _ultimoHintMouse = null;
    document.querySelectorAll('#tour-mouse-hint, .tour-mouse-box').forEach(el => el.remove());
}


window.posicionarMouseHintEnElemento = posicionarMouseHintEnElemento;
window.posicionarMouseHintEnCoordenadas = posicionarMouseHintEnCoordenadas;
window.posicionarMouseHintPaso3 = posicionarMouseHintPaso3;
window.posicionarKeyboardHint = posicionarKeyboardHint;
window.removerKeyboardHint = removerKeyboardHint;
window.removerMouseHintPaso3 = removerMouseHintPaso3;
