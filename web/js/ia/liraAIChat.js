// ==========================================================================
// 💬 LIRAAI - CHAT, HISTORIAL Y FORMATEO MARKDOWN
// ==========================================================================

function _obtenerNombreDocumentoActivoIA(docIdParam = null, fallback = "Documento actual") {
    let nombreDoc = docIdParam;
    if (!nombreDoc && typeof rutaPDFActual !== 'undefined' && rutaPDFActual) {
        nombreDoc = rutaPDFActual.split('\\').pop().split('/').pop();
    }
    return (nombreDoc && nombreDoc.trim()) ? nombreDoc : fallback;
}

function _renderizarMensajesHistorialIA(historial, mensajes) {
    historial.innerHTML = '';
    for (const msg of mensajes) {
        if (msg.role === 'user') agregarMensajeUsuarioChat(msg.texto);
        else agregarMensajeAIChat(msg.texto, msg.fuentes || []);
    }
}

// --- CARGAR Y RESTAURAR HISTORIAL DE CHAT POR DOCUMENTO ---
async function cargarHistorialChatDocumento(docIdParam = null) {
    const lblDoc = document.getElementById('ia-chat-doc-nombre');
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;

    const nombreDoc = _obtenerNombreDocumentoActivoIA(docIdParam, "Documento actual");
    if (lblDoc) {
        lblDoc.innerText = `📄 ${nombreDoc}`;
        lblDoc.title = nombreDoc;
    }

    try {
        if (typeof eel !== 'undefined' && eel.rag_obtener_historial_chat) {
            console.log(`🤖 [LiraAI] Solicitando historial para documento: ${nombreDoc}`);
            const res = await eel.rag_obtener_historial_chat(nombreDoc)();
            console.log(`🤖 [LiraAI] Respuesta historial:`, res);
            if (res && res.exito && Array.isArray(res.historial) && res.historial.length > 0) {
                _renderizarMensajesHistorialIA(historial, res.historial);
                return;
            }
        }
    } catch (e) {
        console.warn("⚠️ [LiraAI] No se pudo cargar historial de chat:", e);
    }

    mostrarSaludoInicialChat(nombreDoc);
}

function _txtIA(key, fallback, params) {
    return (typeof window.t === 'function') ? window.t(key, fallback, params) : fallback;
}

function _construirHtmlCargandoIA(claveI18n, fallback) {
    const msg = _txtIA(claveI18n, fallback);
    return `
        <div class="ia-loading-respuesta" role="status" aria-live="polite">
            <span class="ia-spinner ia-spinner-respuesta" aria-hidden="true"></span>
            <span class="ia-loading-texto" data-i18n="${claveI18n}">${escaparHTML(msg)}</span>
            <span class="ia-loading-dots" aria-hidden="true"><span></span><span></span><span></span></span>
        </div>
    `;
}
window._construirHtmlCargandoIA = _construirHtmlCargandoIA;

function _obtenerIdiomaUIActivoIA() {
    if (typeof currentLanguage === 'string' && currentLanguage) return currentLanguage;
    const radio = document.querySelector('input[name="radio-idioma"]:checked');
    if (radio && radio.value) return radio.value;
    try {
        if (typeof localStorage !== 'undefined') {
            return localStorage.getItem('liraloud_idioma_ui') || 'es';
        }
    } catch (e) {}
    return 'es';
}
window._obtenerIdiomaUIActivoIA = _obtenerIdiomaUIActivoIA;

const _CHIPS_SUGERENCIA_IA = {
    trata: ['prompt-ia-chip-trata', '¿De qué trata este documento?'],
    puntos: ['prompt-ia-chip-puntos', '¿Cuáles son los puntos o resultados más importantes?'],
    metodo: ['prompt-ia-chip-metodo', '¿Qué metodología o enfoque se utilizó?'],
};

function enviarSugerenciaChipIA(clave) {
    const entrada = _CHIPS_SUGERENCIA_IA[clave];
    const texto = entrada ? _txtIA(entrada[0], entrada[1]) : String(clave || '');
    return enviarMensajeChatIA(texto);
}
window.enviarSugerenciaChipIA = enviarSugerenciaChipIA;

function mostrarSaludoInicialChat(nombreDoc = "este documento") {
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;
    const svgAvatarIA = `<div class="ia-avatar"><svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" class="ia-avatar-svg" aria-hidden="true" role="img"><path fill="#FFAC33" d="M34.347 16.893l-8.899-3.294l-3.323-10.891a1 1 0 0 0-1.912 0l-3.322 10.891l-8.9 3.294a1 1 0 0 0 0 1.876l8.895 3.293l3.324 11.223a1 1 0 0 0 1.918-.001l3.324-11.223l8.896-3.293a.998.998 0 0 0-.001-1.875z"></path><path fill="#FFCC4D" d="M14.347 27.894l-2.314-.856l-.9-3.3a.998.998 0 0 0-1.929-.001l-.9 3.3l-2.313.856a1 1 0 0 0 0 1.876l2.301.853l.907 3.622a1 1 0 0 0 1.94-.001l.907-3.622l2.301-.853a.997.997 0 0 0 0-1.874zM10.009 6.231l-2.364-.875l-.876-2.365a.999.999 0 0 0-1.876 0l-.875 2.365l-2.365.875a1 1 0 0 0 0 1.876l2.365.875l.875 2.365a1 1 0 0 0 1.876 0l.875-2.365l2.365-.875a1 1 0 0 0 0-1.876z"></path></svg></div>`;
    const saludo1 = _txtIA('lbl-ia-saludo-1', '¡Hola! Soy <b>LiraAI</b>, tu asistente offline para este documento.');
    const saludo2 = _txtIA('lbl-ia-saludo-2', 'Puedo responder preguntas específicas, analizar datos o resumir conceptos basados en el contenido del PDF indexado.');
    historial.innerHTML = `
        <div class="ia-mensaje ai">
            ${svgAvatarIA}
            <div class="ia-burbuja">
                <p data-i18n="lbl-ia-saludo-1">${saludo1}</p>
                <p data-i18n="lbl-ia-saludo-2">${saludo2}</p>
            </div>
        </div>
    `;
}

async function reiniciarChatIA() {
    let nombreDoc = (typeof rutaPDFActual !== 'undefined' && rutaPDFActual) ? rutaPDFActual.split('\\').pop().split('/').pop() : "documento_actual";
    try {
        if (typeof eel !== 'undefined' && eel.rag_limpiar_historial_chat) {
            await eel.rag_limpiar_historial_chat(nombreDoc)();
        }
    } catch (e) {
        console.warn("⚠️ [LiraAI] Error limpiando historial en backend:", e);
    }

    mostrarSaludoInicialChat(nombreDoc);
    mostrarToastLira(_txtIA('msg-ia-chat-reiniciado', 'Conversación reiniciada para este documento.'), 'reiniciar');
}


function _obtenerModoSalidaActivoIA() {
    return window.modoSalidaIA || document.getElementById('sel-ia-modo-salida')?.value || 'trazabilidad';
}

async function _consultarChatBackendIA(pregunta, loadingId) {
    if (typeof eel === 'undefined' || !eel.rag_preguntar) {
        removerMensajeChat(loadingId);
        agregarMensajeAIChat(`⚠️ ${_txtIA('msg-ia-sin-conexion-eel', 'El backend de LiraAI no está conectado.')}`);
        return;
    }
    const docId = _obtenerNombreDocumentoActivoIA(null, null);
    const fuentesCtx = await construirContextoFuentesParaIA();
    const res = await eel.rag_preguntar(
        pregunta,
        docId,
        10,
        _obtenerModoSalidaActivoIA(),
        fuentesCtx.contextoExtra,
        fuentesCtx.ignorarPdf,
        _obtenerIdiomaUIActivoIA()
    )();
    removerMensajeChat(loadingId);
    if (res && res.exito) agregarMensajeAIChat(res.respuesta, res.fuentes);
    else agregarMensajeAIChat(`⚠️ **${_txtIA('lbl-ia-nota-aviso', 'Nota de LiraAI:')}** ${res?.error || _txtIA('msg-ia-error-generar', 'No se pudo generar el resultado.')}`);
}

// --- CHAT CON EL DOCUMENTO ---
async function enviarMensajeChatIA(preguntaDirecta = null) {
    const input = document.getElementById('ia-chat-input');
    const btnEnviar = document.getElementById('btn-ia-chat-enviar');
    const pregunta = (preguntaDirecta || (input ? input.value : '')).trim();
    if (!pregunta || estadoIA.enProceso) return;

    if (input && !preguntaDirecta) {
        input.value = '';
        autoAjustarTextarea(input);
    }

    agregarMensajeUsuarioChat(pregunta);
    const loadingId = 'ia-loading-' + Date.now();
    agregarMensajeLoadingChat(loadingId);

    estadoIA.enProceso = true;
    if (btnEnviar) btnEnviar.disabled = true;

    try {
        await _consultarChatBackendIA(pregunta, loadingId);
    } catch (e) {
        removerMensajeChat(loadingId);
        agregarMensajeAIChat(`❌ **Error en la consulta:** ${e.message}`);
    } finally {
        estadoIA.enProceso = false;
        if (btnEnviar) btnEnviar.disabled = false;
        if (typeof actualizarGaugeTokensUI === 'function') actualizarGaugeTokensUI(false);
    }
}

function agregarMensajeUsuarioChat(texto) {
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;

    const div = document.createElement('div');
    div.className = 'ia-mensaje user';
    div.innerHTML = `
        <div class="ia-avatar">👤</div>
        <div class="ia-burbuja"><p>${escaparHTML(texto)}</p></div>
    `;
    historial.appendChild(div);
    historial.scrollTop = historial.scrollHeight;
}

function agregarMensajeAIChat(textoMarkdown, fuentes = []) {
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;

    const msgId = 'ia-msg-' + Date.now() + '-' + Math.floor(Math.random() * 100000);
    window._liraTextosMap = window._liraTextosMap || {};
    window._liraTextosMap[msgId] = textoMarkdown;

    const div = document.createElement('div');
    div.className = 'ia-mensaje ai';
    div.id = msgId;

    let fuentesHTML = '';
    if (fuentes && fuentes.length > 0) {
        const fuentesItems = fuentes.map((f, i) => {
            const numPag = f.pagina || f.pagina_inicio || 1;
            const tagPag = f.pags_tag || `Pág. ${numPag}`;
            const snipKey = _registrarSnippetCitaIA(f.texto_puro || f.texto || '');
            const relev = Math.max(0, Math.round((1 - (f.distancia || 0)) * 100));

            return `
            <div class="ia-fuente-item">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <span style="font-weight:700; color:#4338ca;">📑 [F${i + 1} | ${tagPag}]</span>
                    <span style="font-size:10px; color:#747d8c; font-weight:600;">${escaparHTML(_txtIA('lbl-ia-relevancia', `Relevancia: ${relev}%`, { pct: relev }))}</span>
                </div>
                <div style="color:#2f3542; font-size:11.5px; line-height:1.4; margin-bottom:6px;">
                    ${escaparHTML(f.texto || '')}
                </div>
                <button class="ia-btn-ir-fuente" onclick="liraNavegarYResaltarFuente(${numPag}, '${snipKey}')">
                    🎯 ${escaparHTML(_txtIA('btn-ia-saltar-fuente', `Saltar a ${tagPag} y resaltar en PDF`, { pag: tagPag }))}
                </button>
            </div>
            `;
        }).join('');

        fuentesHTML = `
            <div class="ia-fuentes-box">
                <button class="ia-fuentes-toggle" onclick="toggleFuentesIA('${msgId}-fuentes')">
                    🔍 <span>${escaparHTML(_txtIA('btn-ia-ver-fuentes', `Ver ${fuentes.length} fuentes consultadas (con acceso directo a páginas)`, { n: fuentes.length }))}</span> ▼
                </button>
                <div id="${msgId}-fuentes" class="ia-fuentes-lista" style="display:none;">
                    ${fuentesItems}
                </div>
            </div>
        `;
    }

    const svgAvatarIA = `<div class="ia-avatar"><svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" class="ia-avatar-svg" aria-hidden="true" role="img"><path fill="#FFAC33" d="M34.347 16.893l-8.899-3.294l-3.323-10.891a1 1 0 0 0-1.912 0l-3.322 10.891l-8.9 3.294a1 1 0 0 0 0 1.876l8.895 3.293l3.324 11.223a1 1 0 0 0 1.918-.001l3.324-11.223l8.896-3.293a.998.998 0 0 0-.001-1.875z"></path><path fill="#FFCC4D" d="M14.347 27.894l-2.314-.856l-.9-3.3a.998.998 0 0 0-1.929-.001l-.9 3.3l-2.313.856a1 1 0 0 0 0 1.876l2.301.853l.907 3.622a1 1 0 0 0 1.94-.001l.907-3.622l2.301-.853a.997.997 0 0 0 0-1.874zM10.009 6.231l-2.364-.875l-.876-2.365a.999.999 0 0 0-1.876 0l-.875 2.365l-2.365.875a1 1 0 0 0 0 1.876l2.365.875l.875 2.365a1 1 0 0 0 1.876 0l.875-2.365l2.365-.875a1 1 0 0 0 0-1.876z"></path></svg></div>`;

    div.innerHTML = `
        ${svgAvatarIA}
        <div class="ia-burbuja">
            <div>${formatearMarkdown(textoMarkdown, fuentes)}</div>
            ${fuentesHTML}
            <div class="ia-msg-acciones">
                <button class="ia-btn-accion-msg" id="btn-escuchar-${msgId}" onclick="liraToggleLecturaMensaje('${msgId}')" title="${escaparAttr(_txtIA('ttl-ia-escuchar', 'Escuchar respuesta con la voz activa'))}">
                    <span class="ia-btn-icon">🔊</span> <span class="ia-btn-texto" data-i18n="btn-ia-escuchar">${escaparHTML(_txtIA('btn-ia-escuchar', 'Escuchar'))}</span>
                </button>
                <button class="ia-btn-accion-msg" onclick="liraCopiarTextoMensaje('${msgId}')" title="${escaparAttr(_txtIA('ttl-copiar-texto', 'Copiar texto al portapapeles'))}">
                    <span class="ia-btn-icon">📋</span> <span data-i18n="btn-copiar">${escaparHTML(_txtIA('btn-copiar', 'Copiar'))}</span>
                </button>
                <button class="ia-btn-accion-msg" onclick="liraImportarMensajeANotas('${msgId}')" title="${escaparAttr(_txtIA('ttl-ia-a-notas', 'Guardar respuesta como nota del documento'))}">
                    <span class="ia-btn-icon"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-1px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg></span> <span data-i18n="btn-ia-a-notas">${escaparHTML(_txtIA('btn-ia-a-notas', 'A Notas'))}</span>
                </button>
            </div>
        </div>
    `;

    historial.appendChild(div);
    historial.scrollTop = historial.scrollHeight;
}

function agregarMensajeLoadingChat(id) {
    const historial = document.getElementById('ia-chat-historial');
    if (!historial) return;

    const div = document.createElement('div');
    div.className = 'ia-mensaje ai';
    div.id = id;
    const svgAvatarIA = `<div class="ia-avatar"><svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg" class="ia-avatar-svg" aria-hidden="true" role="img"><path fill="#FFAC33" d="M34.347 16.893l-8.899-3.294l-3.323-10.891a1 1 0 0 0-1.912 0l-3.322 10.891l-8.9 3.294a1 1 0 0 0 0 1.876l8.895 3.293l3.324 11.223a1 1 0 0 0 1.918-.001l3.324-11.223l8.896-3.293a.998.998 0 0 0-.001-1.875z"></path><path fill="#FFCC4D" d="M14.347 27.894l-2.314-.856l-.9-3.3a.998.998 0 0 0-1.929-.001l-.9 3.3l-2.313.856a1 1 0 0 0 0 1.876l2.301.853l.907 3.622a1 1 0 0 0 1.94-.001l.907-3.622l2.301-.853a.997.997 0 0 0 0-1.874zM10.009 6.231l-2.364-.875l-.876-2.365a.999.999 0 0 0-1.876 0l-.875 2.365l-2.365.875a1 1 0 0 0 0 1.876l2.365.875l.875 2.365a1 1 0 0 0 1.876 0l.875-2.365l2.365-.875a1 1 0 0 0 0-1.876z"></path></svg></div>`;
    div.innerHTML = `
        ${svgAvatarIA}
        <div class="ia-burbuja">
            ${_construirHtmlCargandoIA('msg-ia-analizando-respuesta', 'Analizando documento y generando respuesta exhaustiva...')}
        </div>
    `;
    historial.appendChild(div);
    historial.scrollTop = historial.scrollHeight;
}

function removerMensajeChat(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

function toggleFuentesIA(id) {
    const lista = document.getElementById(id);
    if (lista) {
        lista.style.display = (lista.style.display === 'none') ? 'flex' : 'none';
    }
}


// --- UTILIDADES ---
function autoAjustarTextarea(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';
}

function manejarKeydownChat(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        enviarMensajeChatIA();
    }
}

function escaparHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, function (m) {
        return {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        }[m];
    });
}

function escaparAttr(str) {
    if (!str) return '';
    return str.replace(/['"\\]/g, ' ').replace(/\s+/g, ' ').trim();
}

function _normalizarSnippetFuenteMarkdown(mapaPag, paginaKey, snipFull) {
    if (mapaPag && mapaPag[String(paginaKey)]) {
        return String(mapaPag[String(paginaKey)]).replace(/\s+/g, ' ').trim();
    }
    return snipFull;
}

function _registrarPaginasFuenteMarkdown(fuentesPorPagina, pIni, pFin, mapaPag, snipFull) {
    for (let p = pIni; p <= pFin; p++) {
        if (!fuentesPorPagina[p]) fuentesPorPagina[p] = [];
        const snipP = _normalizarSnippetFuenteMarkdown(mapaPag, p, snipFull);
        if (snipP) fuentesPorPagina[p].push(snipP);
    }
}

function _construirMapasFuentesMarkdown(fuentes) {
    const fuentesPorPagina = {};
    const fuentesPorIdx = {};
    if (!Array.isArray(fuentes)) return { fuentesPorPagina, fuentesPorIdx };

    fuentes.forEach((f, i) => {
        const pIni = parseInt(f.pagina_inicio || f.pagina || 1);
        const pFin = parseInt(f.pagina_fin || pIni);
        const mapaPag = (f.texto_por_pagina && typeof f.texto_por_pagina === 'object') ? f.texto_por_pagina : null;
        const snipFull = (f.texto_puro || f.texto || '').replace(/\s+/g, ' ').trim();
        const snipPagIni = _normalizarSnippetFuenteMarkdown(mapaPag, pIni, snipFull);

        _registrarPaginasFuenteMarkdown(fuentesPorPagina, pIni, pFin, mapaPag, snipFull);

        const fNum = parseInt(f.fragmento_num || (i + 1));
        const entry = { pagina: pIni, pagina_fin: pFin, texto: snipPagIni || snipFull };
        fuentesPorIdx[fNum] = entry;
        if (!fuentesPorIdx[i + 1]) fuentesPorIdx[i + 1] = entry;
    });

    return { fuentesPorPagina, fuentesPorIdx };
}

function _renderizarCitaPaginaMarkdown(parte, fuentesPorPagina) {
    const mRango = parte.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!mRango) return parte;
    const p1 = mRango[1];
    const p2 = mRango[2];
    const pag = parseInt(p1);
    const pagFinArg = p2 ? parseInt(p2) : 'null';
    const label = p2 ? `📄 Págs. ${p1}-${p2}` : `📄 Pág. ${p1}`;
    const textosPag = fuentesPorPagina[pag];
    const snipKey = (textosPag && textosPag.length) ? _registrarSnippetCitaIA(textosPag.join('\n')) : '';
    return `<button class="ia-cite-badge" onclick="liraNavegarYResaltarFuente(${pag}, '${snipKey}', this, ${pagFinArg})" title="Saltar a página ${p1} y resaltar fragmento en el PDF">${label}</button>`;
}

function _agregarIndiceUnicoMarkdown(indices, n) {
    if (!indices.includes(n)) indices.push(n);
}

function _parsearIndicesFragmentoMarkdown(cuerpo) {
    const partes = String(cuerpo).split(/[,;/]+/).map(s => s.trim()).filter(Boolean);
    const indices = [];
    partes.forEach(parte => {
        const mRango = parte.match(/^F?\s*(\d+)\s*-\s*F?\s*(\d+)$/i);
        if (mRango) {
            const a = parseInt(mRango[1]);
            const b = parseInt(mRango[2]);
            if (a <= b && (b - a) <= 20) {
                for (let n = a; n <= b; n++) _agregarIndiceUnicoMarkdown(indices, n);
            } else {
                _agregarIndiceUnicoMarkdown(indices, a);
                _agregarIndiceUnicoMarkdown(indices, b);
            }
            return;
        }
        const mNum = parte.match(/^F?\s*(\d+)$/i);
        if (mNum) _agregarIndiceUnicoMarkdown(indices, parseInt(mNum[1]));
    });
    return indices;
}

function _renderizarBadgeFragmentoMarkdown(fData, label, title, fallbackTexto) {
    if (fData) {
        const snipKey = _registrarSnippetCitaIA(fData.texto);
        const pagFinArg = fData.pagina_fin ? fData.pagina_fin : 'null';
        return `<button class="ia-cite-badge" onclick="liraNavegarYResaltarFuente(${fData.pagina}, '${snipKey}', this, ${pagFinArg})" title="${title}">${label}</button>`;
    }
    return `<span style="display:inline-flex; align-items:center; background:#eef2ff; color:#4338ca; border-radius:4px; padding:0 5px; font-size:11px; font-weight:600;">${fallbackTexto}</span>`;
}

function _reemplazarCitasMarkdown(html, fuentesPorPagina, fuentesPorIdx) {
    let out = html.replace(/\[(?:P&aacute;g\.|P&aacute;gina|P&aacute;gs\.|P&Aacute;G\.|P&Aacute;GINA|P&Aacute;GS\.|Pag\.|Pagina|Pags\.|Pág\.|Página|Págs\.)\s*([0-9,\s\-]+)\]/gi, (match, listaRaw) => {
        const partes = String(listaRaw).split(',').map(s => s.trim()).filter(Boolean);
        return partes.length ? partes.map(p => _renderizarCitaPaginaMarkdown(p, fuentesPorPagina)).join(' ') : match;
    });

    out = out.replace(/\[\s*F\s*(\d+(?:\s*(?:[-,;/])\s*F?\s*\d+)*)\s*\]/gi, (match, cuerpo) => {
        const indices = _parsearIndicesFragmentoMarkdown(cuerpo);
        if (!indices.length) return match;
        return indices.map(idx => {
            const fData = fuentesPorIdx[idx];
            const pag = fData ? fData.pagina : '';
            return _renderizarBadgeFragmentoMarkdown(
                fData,
                `📄 Pág. ${pag}`,
                `Saltar a fragmento F${idx} en Pág. ${pag} y resaltar en el PDF`,
                `[F${idx}]`
            );
        }).join(' ');
    });

    return out.replace(/\[(?:Fragmento|Secci&oacute;n|Sección)\s*(\d+)(?:\s*\|\s*[^\]]*)?\]/gi, (match, p1) => {
        const idx = parseInt(p1);
        const fData = fuentesPorIdx[idx];
        const pag = fData ? fData.pagina : '';
        return _renderizarBadgeFragmentoMarkdown(
            fData,
            `📑 Ref. ${idx} (Pág. ${pag})`,
            `Saltar a fragmento ${idx} en Pág. ${pag}`,
            `[Ref. ${p1}]`
        );
    });
}

const _PREFIJOS_BLOQUE_HTML_MD = ['<h', '<li', '<div', '<blockquote', '<hr'];

function _envolverParrafosMarkdown(html) {
    return html.split(/\n\n+/).map(p => {
        const pTrim = p.trim();
        if (!pTrim) return '';
        const esBloque = _PREFIJOS_BLOQUE_HTML_MD.some(pref => pTrim.startsWith(pref));
        const contenido = pTrim.replace(/\n/g, '<br>');
        return esBloque ? contenido : `<p class="ia-bloque-texto" title="🖱️ Clic para escuchar este párrafo">${contenido}</p>`;
    }).join('\n');
}

function formatearMarkdown(texto, fuentes = []) {
    if (!texto) return '';
    const { fuentesPorPagina, fuentesPorIdx } = _construirMapasFuentesMarkdown(fuentes);
    let html = escaparHTML(texto);

    html = html.replace(/^### (.*$)/gim, '<h4 class="ia-bloque-texto" title="🖱️ Clic para escuchar este encabezado" style="color:#2c3e50; margin:14px 0 6px 0; font-size:14px; font-weight:700; border-bottom:1px solid #dfe4ea; padding-bottom:3px;">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 class="ia-bloque-texto" title="🖱️ Clic para escuchar este encabezado" style="color:#2c3e50; margin:16px 0 8px 0; font-size:15px; font-weight:700;">$1</h3>');
    html = html.replace(/^# (.*$)/gim, '<h2 class="ia-bloque-texto" title="🖱️ Clic para escuchar este título" style="color:#2c3e50; margin:18px 0 10px 0; font-size:16px; font-weight:800;">$1</h2>');
    html = html.replace(/^\s*---+\s*$/gm, '<hr class="ia-hr">');
    html = html.replace(/^&gt;\s?(.*)$/gm, '<blockquote class="ia-blockquote">$1</blockquote>');
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    html = _reemplazarCitasMarkdown(html, fuentesPorPagina, fuentesPorIdx);
    html = html.replace(/^\s*[\-\*]\s+(.*)$/gm, '<li class="ia-bloque-texto" title="🖱️ Clic para escuchar este punto" style="margin-bottom:4px; margin-left: 15px;">$1</li>');

    return `<div style="line-height:1.6; font-size:13.5px; color:#2c3e50;">${_envolverParrafosMarkdown(html)}</div>`;
}

window.cargarHistorialChatDocumento = cargarHistorialChatDocumento;
window.reiniciarChatIA = reiniciarChatIA;
window.enviarMensajeChatIA = enviarMensajeChatIA;
