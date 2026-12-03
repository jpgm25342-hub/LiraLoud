// ==========================================================================
// 📚 MÓDULO DE GESTIÓN Y EXTRACCIÓN DE FUENTES (PDF, SUBRAYADOS, APUNTES)
// ==========================================================================

function toggleOpcionesSubrayadosUI(mostrar) {
    const box = document.getElementById('ia-sub-opciones-subrayados');
    if (box) box.style.display = mostrar ? 'block' : 'none';
}

function toggleOpcionesNotasUI(mostrar) {
    const box = document.getElementById('ia-sub-opciones-notas');
    if (box) box.style.display = mostrar ? 'block' : 'none';
}

function seleccionarTodosColoresSubrayados(seleccionar = true) {
    ['chk-ia-sub-amarillo', 'chk-ia-sub-verde', 'chk-ia-sub-cian', 'chk-ia-sub-magenta', 'chk-ia-sub-dorado', 'chk-ia-sub-rojo'].forEach(id => {
        const chk = document.getElementById(id);
        if (chk) chk.checked = seleccionar;
    });
    actualizarEstadoFuentesUI();
    if (typeof guardarTodosAjustes === 'function') guardarTodosAjustes(false);
}

function parsearRangoPaginas(strRango) {
    if (!strRango || !strRango.trim()) return null;
    const paginas = new Set();
    const partes = strRango.split(/[,;\s]+/);
    for (const p of partes) {
        if (!p) continue;
        if (p.includes('-')) {
            const [ini, fin] = p.split('-').map(n => parseInt(n.trim()));
            if (!isNaN(ini) && !isNaN(fin)) {
                for (let i = Math.min(ini, fin); i <= Math.max(ini, fin); i++) {
                    paginas.add(i);
                }
            }
        } else {
            const num = parseInt(p.trim());
            if (!isNaN(num)) paginas.add(num);
        }
    }
    return paginas.size > 0 ? paginas : null;
}

const _MAPA_COLORES_EXACTOS_IA = {
    '#ffff00': 'amarillo', '#ffff33': 'amarillo', '#ffeaa7': 'amarillo', '#ffd32a': 'amarillo',
    '#00ff00': 'verde', '#55efc4': 'verde', '#2ed573': 'verde', '#27ae60': 'verde',
    '#00ffff': 'cian', '#74b9ff': 'cian', '#1e90ff': 'cian', '#0984e3': 'cian', '#00ced1': 'cian',
    '#ff00ff': 'magenta', '#fd79a8': 'magenta', '#e84393': 'magenta', '#ff69b4': 'magenta',
    '#f1c40f': 'dorado', '#f39c12': 'dorado', '#e67e22': 'dorado', '#d4ac0d': 'dorado',
    '#e74c3c': 'rojo', '#ff0000': 'rojo', '#ff7675': 'rojo', '#ff4757': 'rojo', '#c0392b': 'rojo'
};

const _PALETA_MARCATEXTOS_IA = [
    { name: 'amarillo', r: 255, g: 255, b: 0 },
    { name: 'verde',    r: 0,   g: 255, b: 0 },
    { name: 'cian',     r: 0,   g: 255, b: 255 },
    { name: 'magenta',  r: 255, g: 0,   b: 255 },
    { name: 'dorado',   r: 241, g: 196, b: 15 },
    { name: 'rojo',     r: 231, g: 76,  b: 60 }
];

function clasificarColorHex(hex) {
    if (!hex) return 'amarillo';
    const norm = hex.toLowerCase().trim();
    if (_MAPA_COLORES_EXACTOS_IA[norm]) return _MAPA_COLORES_EXACTOS_IA[norm];
    if (!norm.startsWith('#') || norm.length !== 7) return 'amarillo';

    const r = parseInt(norm.substring(1, 3), 16);
    const g = parseInt(norm.substring(3, 5), 16);
    const b = parseInt(norm.substring(5, 7), 16);

    let minD = Infinity;
    let mejor = 'amarillo';
    for (const p of _PALETA_MARCATEXTOS_IA) {
        const d = (r - p.r) ** 2 + (g - p.g) ** 2 + (b - p.b) ** 2;
        if (d < minD) {
            minD = d;
            mejor = p.name;
        }
    }
    return mejor;
}

const _CLAVES_COLOR_SUBRAYADO_IA = ['amarillo', 'verde', 'cian', 'magenta', 'dorado', 'rojo'];

function _leerCheckIA(id, defVal) {
    const el = document.getElementById(id);
    return el ? el.checked : defVal;
}

function _leerValorIA(id, defVal) {
    const el = document.getElementById(id);
    return (el && el.value) ? el.value : defVal;
}

function obtenerConfigFuentesIA() {
    const coloresSubrayados = {};
    _CLAVES_COLOR_SUBRAYADO_IA.forEach(c => {
        coloresSubrayados[c] = _leerCheckIA(`chk-ia-sub-${c}`, true);
    });

    return {
        pdf: _leerCheckIA('chk-ia-fuente-pdf', true),
        subrayados: _leerCheckIA('chk-ia-fuente-subrayados', false),
        notas: _leerCheckIA('chk-ia-fuente-notas', false),
        subAlcance: _leerValorIA('sel-ia-sub-alcance', 'libro_actual'),
        notasAlcance: _leerValorIA('sel-ia-notas-alcance', 'libro_actual'),
        coloresSubrayados,
        paginasSubrayados: parsearRangoPaginas(_leerValorIA('txt-ia-sub-paginas', '')),
        paginasNotas: parsearRangoPaginas(_leerValorIA('txt-ia-notas-paginas', '')),
        clasifNotas: _leerValorIA('txt-ia-notas-clasif', '').trim()
    };
}

function _construirTextoResumenFuentesIA(config) {
    const partes = [];
    if (config.pdf) partes.push("PDF");
    if (config.subrayados) {
        partes.push(`Subrayados${config.subAlcance === 'todos_libros' ? ' (Todos libros)' : ''}`);
    }
    if (config.notas) {
        partes.push(`Apuntes${config.notasAlcance === 'todos_libros' ? ' (Todos libros)' : ''}`);
    }
    const base = partes.length > 0 ? partes.join(" + ") : "Ninguna (Se usará PDF)";
    return (!config.pdf && (config.subrayados || config.notas)) ? `${base} (Sin PDF)` : base;
}

function actualizarEstadoFuentesUI() {
    const config = obtenerConfigFuentesIA();
    const textoResumen = _construirTextoResumenFuentesIA(config);
    const bannerTexto = document.getElementById('ia-fuentes-resumen-texto');
    const badgeChat = document.getElementById('ia-badge-fuentes-activas');

    if (bannerTexto) bannerTexto.innerText = textoResumen;
    if (!badgeChat) return;

    badgeChat.innerHTML = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle; margin-right:2px;"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg> Fuentes: ${textoResumen}`;
    badgeChat.style.background = !config.pdf ? '#fef3c7' : '#e0e7ff';
    badgeChat.style.color = !config.pdf ? '#92400e' : '#3730a3';
    badgeChat.style.borderColor = !config.pdf ? '#fde68a' : '#c7d2fe';
}

function _formatearSubrayadosParaContextoIA(lista, subAlcance) {
    const textoSubs = lista.map((s, idx) => {
        const pagNum = (s.pagina ?? 0) + 1;
        const infoLibro = s.libro ? ` | Libro: ${s.libro}` : '';
        return `[Subrayado ${idx + 1}${infoLibro} | Pág. ${pagNum}]: "${s.texto}"`;
    }).join("\n\n");
    const etiquetaAlcance = subAlcance === 'todos_libros' ? 'TODOS LOS LIBROS' : 'ESTE LIBRO';
    return `=== 🖍️ TEXTOS SUBRAYADOS POR EL USUARIO (${etiquetaAlcance}: ${lista.length} resaltados) ===\n${textoSubs}`;
}

async function _consultarSubrayadosBackendIA(subAlcance) {
    if (subAlcance === 'todos_libros' && eel.obtener_todos_subrayados_biblioteca) {
        return eel.obtener_todos_subrayados_biblioteca()();
    }
    if (eel.obtener_todos_subrayados && typeof rutaPDFActual !== 'undefined' && rutaPDFActual) {
        return eel.obtener_todos_subrayados(rutaPDFActual)();
    }
    return null;
}

async function _obtenerBloqueSubrayadosIA(config) {
    if (!config.subrayados || typeof eel === 'undefined') return null;
    try {
        const resSubs = await _consultarSubrayadosBackendIA(config.subAlcance);
        if (!resSubs || !resSubs.success || !Array.isArray(resSubs.subrayados)) return null;

        let lista = resSubs.subrayados;
        if (config.paginasSubrayados) lista = lista.filter(s => config.paginasSubrayados.has((s.pagina ?? 0) + 1));
        lista = lista.filter(s => config.coloresSubrayados[clasificarColorHex(s.color)] !== false);
        return lista.length > 0 ? _formatearSubrayadosParaContextoIA(lista, config.subAlcance) : null;
    } catch (e) {
        console.warn("⚠️ [LiraAI Fuentes] Error obteniendo subrayados:", e);
        return null;
    }
}

function _filtrarNotasParaContextoIA(notas, config) {
    let lista = notas;
    if (config.paginasNotas) {
        lista = lista.filter(n => config.paginasNotas.has(parseInt(n.pagina || 1)));
    }
    if (config.clasifNotas && config.clasifNotas.toLowerCase() !== "todas") {
        const qClasif = config.clasifNotas.toLowerCase().trim();
        lista = lista.filter(n => (n.clasificacion || '').toLowerCase().includes(qClasif));
    }
    return lista;
}

function _formatearNotasParaContextoIA(lista, notasAlcance) {
    const textoNotas = lista.map((n, idx) => {
        const pagNum = n.pagina || 1;
        const titulo = n.titulo || `Nota ${idx + 1}`;
        const area = n.clasificacion ? ` | Área: ${n.clasificacion}` : '';
        const infoLibro = n.libro ? ` | Libro: ${n.libro}` : '';
        return `--- NOTA: "${titulo}" (Pág. ${pagNum}${infoLibro}${area}) ---\n${n.contenido || ''}`;
    }).join("\n\n");
    const etiquetaAlcance = notasAlcance === 'todos_libros' ? 'TODOS LOS LIBROS' : 'ESTE LIBRO';
    return `=== 📝 APUNTES Y NOTAS DEL USUARIO (${etiquetaAlcance}: ${lista.length} notas) ===\n${textoNotas}`;
}

async function _obtenerBloqueNotasIA(config) {
    if (!config.notas || typeof eel === 'undefined' || !eel.notas_listar) return null;
    try {
        const libroFiltro = config.notasAlcance === 'todos_libros'
            ? null
            : (typeof obtenerNombreLibroActivo === 'function' ? obtenerNombreLibroActivo() : null);
        const resNotas = await eel.notas_listar(window.rutaNotasPersonalizada || "", libroFiltro)();
        if (!resNotas || !resNotas.exito || !Array.isArray(resNotas.notas)) return null;

        const lista = _filtrarNotasParaContextoIA(resNotas.notas, config);
        return lista.length > 0 ? _formatearNotasParaContextoIA(lista, config.notasAlcance) : null;
    } catch (e) {
        console.warn("⚠️ [LiraAI Fuentes] Error obteniendo notas:", e);
        return null;
    }
}

async function construirContextoFuentesParaIA() {
    const config = obtenerConfigFuentesIA();
    const ignorarPdf = (!config.pdf) && (config.subrayados || config.notas);
    const bloques = [
        await _obtenerBloqueSubrayadosIA(config),
        await _obtenerBloqueNotasIA(config)
    ].filter(Boolean);

    return {
        contextoExtra: bloques.join("\n\n"),
        ignorarPdf
    };
}


function _registrarSnippetCitaIA(texto) {
    window._liraSnippetsMap = window._liraSnippetsMap || {};
    window._liraSnippetSeq = (window._liraSnippetSeq || 0) + 1;
    const key = 'lira_snip_' + window._liraSnippetSeq;
    window._liraSnippetsMap[key] = String(texto || '');
    return key;
}

function _acumularTextoPrevioNodoCitaIA(blk, btnEl) {
    let textoPrevio = '';
    const walker = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null);
    let nodo = walker.nextNode();
    while (nodo && nodo !== btnEl) {
        if (nodo.nodeType === Node.ELEMENT_NODE) {
            if (nodo.matches && nodo.matches('.ia-cite-badge, button')) {
                nodo = walker.nextSibling() || walker.nextNode();
                continue;
            }
            if (nodo.tagName === 'BR') textoPrevio += '\n';
        } else if (nodo.nodeType === Node.TEXT_NODE && !nodo.parentElement?.closest('.ia-cite-badge, button')) {
            textoPrevio += nodo.nodeValue || '';
        }
        nodo = walker.nextNode();
    }
    return textoPrevio;
}

function _extraerTextoPrevioBadgeCitaIA(btnEl) {
    if (!btnEl || typeof btnEl.closest !== 'function') return '';
    const blk = btnEl.closest('li, p, blockquote, div');
    if (!blk) return '';

    let textoPrevio = '';
    try {
        textoPrevio = _acumularTextoPrevioNodoCitaIA(blk, btnEl);
    } catch (_) {
        return '';
    }

    const limpioPrev = textoPrevio.replace(/[ \t]+/g, ' ').trim();
    if (!limpioPrev || /^(?:📍|❓|Fuentes verificadas|Fragmentos consultados|Pregunta:)/i.test(limpioPrev)) return '';
    const partes = limpioPrev.split(/(?:[\.\?!]\s+|\n+)/);
    const ultima = (partes[partes.length - 1] || limpioPrev).trim();
    return ultima.length >= 15 ? ultima : limpioPrev;
}

async function _navegarAPaginaPdfIA(numPag, pagObjetivo) {
    if (typeof paginaActual !== 'undefined' && paginaActual === pagObjetivo) return false;
    if (typeof cargarPagina === 'function') {
        await cargarPagina(pagObjetivo);
    } else {
        const inputPag = document.getElementById('input-pagina-actual');
        if (inputPag) inputPag.value = numPag;
        if (typeof irAPaginaDirecta === 'function') irAPaginaDirecta();
    }
    await new Promise(r => setTimeout(r, 120));
    return true;
}

function _desplazarVisorHaciaFuenteIA(res, pagObjetivoReal) {
    if (typeof paginaActual !== 'undefined' && paginaActual !== pagObjetivoReal) return;
    const factorZoom = (typeof datosPagina !== 'undefined' && datosPagina?.factor_zoom) ? datosPagina.factor_zoom : 1.0;
    const cssZoom = (typeof nivelZoomPDF === 'number') ? nivelZoomPDF : 1.0;
    const targetY = res.bbox ? res.bbox[1] : (res.rects ? res.rects[0][1] : res.coords[1]);
    const visor = document.getElementById('visor-container') || document.querySelector('.contenedor-visor') || document.getElementById('contenedor-canvas');
    if (visor) visor.scrollTo({ top: Math.max(0, targetY * factorZoom * cssZoom - 120), behavior: 'smooth' });
}

function _aplicarResaltadoYScrollFuenteIA(res, pagObjetivoReal) {
    const rectsToUse = res.rects || [res.coords];
    window.resaltadoBusqueda = rectsToUse;
    window.resaltadoBBox = res.bbox || null;
    window.resaltadoPagina = pagObjetivoReal;
    if (typeof resaltadoBusqueda !== 'undefined') resaltadoBusqueda = rectsToUse;
    if (typeof dibujar === 'function') dibujar();
    setTimeout(() => _desplazarVisorHaciaFuenteIA(res, pagObjetivoReal), 100);
}

function _iaFuenteAunVigente(docObjetivo) {
    const modalIA = document.getElementById('modal-ia');
    const iaCerrado = modalIA && modalIA.style.display === 'none';
    return !iaCerrado && (typeof rutaPDFActual === 'undefined' || rutaPDFActual === docObjetivo);
}

function _resolverSnippetYAfirmacionFuenteIA(textoSnippet, btnEl) {
    const map = window._liraSnippetsMap;
    const snippetReal = (textoSnippet && map && Object.prototype.hasOwnProperty.call(map, textoSnippet))
        ? map[textoSnippet]
        : (textoSnippet || '');
    const textoAfirmacion = snippetReal ? '' : _extraerTextoPrevioBadgeCitaIA(btnEl);
    return { snippetReal, textoAfirmacion };
}

async function _buscarYResaltarCoordenadasFuenteIA(numPag, numPagFin, snippetReal, textoAfirmacion, docObjetivo) {
    if (typeof eel === 'undefined' || !eel.rag_buscar_coordenadas_fuente) return;
    const res = await eel.rag_buscar_coordenadas_fuente(numPag, snippetReal, numPagFin, textoAfirmacion)();
    if (!_iaFuenteAunVigente(docObjetivo)) return;

    console.log("🔍 [LiraAI] Coordenadas recibidas:", res);
    if (!res || !res.exito || !(res.rects || res.coords)) {
        console.warn("⚠️ [LiraAI] No se encontraron rects:", res);
        return;
    }

    const pagReal = (res.pagina && !isNaN(res.pagina)) ? parseInt(res.pagina) : numPag;
    const pagObjetivoReal = pagReal - 1;
    await _navegarAPaginaPdfIA(pagReal, pagObjetivoReal);
    if (typeof paginaActual !== 'undefined' && paginaActual !== pagObjetivoReal) return;

    _aplicarResaltadoYScrollFuenteIA(res, pagObjetivoReal);
}

// --- NAVEGACIÓN Y RESALTADO INTERACTIVO DE FUENTES EN EL PDF ---
window.liraNavegarYResaltarFuente = async function (pagina, textoSnippet, btnEl = null, paginaFin = null) {
    if (!pagina || isNaN(pagina)) {
        console.warn("⚠️ [LiraAI] Página inválida:", pagina);
        return;
    }
    const numPag = parseInt(pagina);
    const numPagFin = (paginaFin !== null && paginaFin !== undefined && !isNaN(paginaFin)) ? parseInt(paginaFin) : null;
    const docObjetivo = (typeof rutaPDFActual !== 'undefined') ? rutaPDFActual : '';
    const { snippetReal, textoAfirmacion } = _resolverSnippetYAfirmacionFuenteIA(textoSnippet, btnEl);

    console.log(`🎯 [LiraAI] Navegando a página ${numPag} y resaltando fragmento...`);
    mostrarToastLira(`Saltando a Página ${numPag} del PDF...`, 'objetivo');

    const cambioPag = await _navegarAPaginaPdfIA(numPag, numPag - 1);
    if (!cambioPag && typeof window.limpiarResaltadoBusqueda === 'function') {
        window.limpiarResaltadoBusqueda(true);
    }

    try {
        await _buscarYResaltarCoordenadasFuenteIA(numPag, numPagFin, snippetReal, textoAfirmacion, docObjetivo);
    } catch (err) {
        console.warn("⚠️ [LiraAI] No se pudieron obtener coordenadas del fragmento:", err);
    }
};

function mostrarToastLira(mensaje, icono) {
    if (typeof window.mostrarToast === 'function') {
        window.mostrarToast(mensaje, icono);
        return;
    }
    let toast = document.getElementById('ia-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'ia-toast';
        document.body.appendChild(toast);
    }
    toast.textContent = (typeof window.limpiarTextoEmoji === 'function')
        ? window.limpiarTextoEmoji(mensaje).texto
        : String(mensaje || '');
    toast.classList.add('visible');

    if (window._iaToastTimer) clearTimeout(window._iaToastTimer);
    window._iaToastTimer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 2800);
}
window.mostrarToastLira = mostrarToastLira;

const _META_TITULO_SOLICITUD_IA = {
    academico: { key: 'lbl-ia-res-academico', fallback: 'Síntesis Académica y Metodológica' },
    resumen: { key: 'lbl-ia-res-resumen', fallback: 'Resumen Estructurado' },
    conclusiones: { key: 'lbl-ia-res-conclusiones', fallback: 'Conclusiones y Hallazgos Estadísticos' },
    conceptos: { key: 'lbl-ia-res-conceptos', fallback: 'Glosario y Abreviaturas' },
    flashcards: { key: 'lbl-ia-res-flashcards', fallback: 'Flashcards y Preguntas de Estudio' },
    personalizado: { key: 'lbl-ia-res-personalizado', fallback: 'Análisis Personalizado' }
};

function _resolverTituloSolicitudIA(tipo) {
    const meta = _META_TITULO_SOLICITUD_IA[tipo] || { key: 'lbl-ia-resultado-titulo', fallback: 'Resultado de Solicitud' };
    const texto = (typeof window.t === 'function') ? window.t(meta.key, meta.fallback) : meta.fallback;
    return { key: meta.key, texto };
}

function _renderizarRespuestaSolicitudIA(cuerpoResultado, res) {
    const txt = (k, fb) => (typeof window.t === 'function' ? window.t(k, fb) : fb);
    if (res && res.exito) {
        const txtRes = res.respuesta || res.resumen || '';
        cuerpoResultado.innerHTML = formatearMarkdown(txtRes, res.fuentes || []);
        cuerpoResultado.setAttribute('data-texto-plano', txtRes);
        return;
    }
    const msgErr = res?.error || txt('msg-ia-error-generar', 'No se pudo generar el resultado.');
    cuerpoResultado.innerHTML = `⚠️ <span style="color:#e74c3c;"><b>Error:</b> ${msgErr}</span>`;
}

// --- SOLICITUDES RÁPIDAS (PROMPTS TEMPLATE) ---
async function ejecutarSolicitudIA(tipo, promptCustom = null) {
    const box = document.getElementById('ia-resultado-box');
    const titulo = document.getElementById('ia-resultado-titulo');
    const cuerpoResultado = document.getElementById('ia-resultado-cuerpo');
    if (!box || !cuerpoResultado) return;

    box.style.display = 'flex';
    if (titulo) {
        const infoTit = _resolverTituloSolicitudIA(tipo);
        titulo.setAttribute('data-i18n', infoTit.key);
        titulo.innerText = infoTit.texto;
    }
    cuerpoResultado.innerHTML = (typeof window._construirHtmlCargandoIA === 'function')
        ? window._construirHtmlCargandoIA('msg-ia-generando-analisis', 'Generando análisis exhaustivo con IA...')
        : `<div class="ia-loading-respuesta"><span class="ia-spinner ia-spinner-respuesta"></span><span class="ia-loading-texto">${(typeof window.t === 'function') ? window.t('msg-ia-generando-analisis', 'Generando análisis exhaustivo con IA...') : 'Generando análisis exhaustivo con IA...'}</span></div>`;

    try {
        if (typeof eel !== 'undefined' && eel.rag_ejecutar_solicitud) {
            const fuentesCtx = await construirContextoFuentesParaIA();
            const idiomaUi = (typeof window._obtenerIdiomaUIActivoIA === 'function') ? window._obtenerIdiomaUIActivoIA() : 'es';
            const res = await eel.rag_ejecutar_solicitud(
                tipo,
                null,
                promptCustom,
                _obtenerModoSalidaActivoIA(),
                fuentesCtx.contextoExtra,
                fuentesCtx.ignorarPdf,
                idiomaUi
            )();
            _renderizarRespuestaSolicitudIA(cuerpoResultado, res);
        }
    } catch (e) {
        console.error("❌ [LiraAI] Error ejecutando solicitud:", e);
        cuerpoResultado.innerHTML = `❌ <span style="color:#e74c3c;">${e.message}</span>`;
    } finally {
        if (typeof actualizarGaugeTokensUI === 'function') actualizarGaugeTokensUI(false);
    }
}

function ejecutarSolicitudPersonalizada() {
    const input = document.getElementById('ia-input-solicitud-custom');
    if (!input || !input.value.trim()) return;
    ejecutarSolicitudIA('personalizado', input.value.trim());
}

