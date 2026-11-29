/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

// ==========================================
// 3. NAVEGACIÓN, MEMORIA Y GESTIÓN DE PÁGINAS
// ==========================================

async function abrirBuscador() {
    detenerLectura();
    if (rutaPDFActual) guardarEstadoPaginaActual();

    let ruta = await eel.seleccionar_archivo()();
    if (ruta && typeof ruta === 'string') {
        if (typeof _destruirBienvenida === 'function') _destruirBienvenida();
        if (typeof cerrarLanzador === 'function') cerrarLanzador();
        await abrirDocumentoDesdeRuta(ruta);
        return true;
    } else {
        // Si el usuario cancela la selección y no hay ningún documento abierto en el visor,
        // mantener o restaurar el menú habitual (pantalla de bienvenida o lanzador)
        if (!rutaPDFActual) {
            const bienvenida = document.getElementById('lira-bienvenida');
            if (bienvenida && typeof _mostrarBienvenida === 'function') {
                _mostrarBienvenida();
            } else if (typeof abrirLanzador === 'function') {
                abrirLanzador();
            }
        }
        return false;
    }
}

/**
 * Carga un documento PDF desde una ruta ya conocida (local o temporal).
 * Usado por abrirBuscador() y por webReader.js para cargar PDFs generados.
 * @param {string} ruta - Ruta absoluta al archivo PDF
 * @param {boolean} esTemporal - Si true, no se guarda en la biblioteca de recientes
 */
async function abrirDocumentoDesdeRuta(ruta, esTemporal = false, esCaptura = false, opciones = {}) {
    window.tipoDocumento = opciones?.tipoDocumento || (esCaptura ? 'captura' : 'pdf');

    // Limpiar resaltados de chunks / búsqueda y editor al cambiar de PDF
    if (typeof window.limpiarResaltadoBusqueda === 'function') {
        window.limpiarResaltadoBusqueda(false);
    } else {
        window.resaltadoBusqueda = null;
        window.resaltadoBBox = null;
    }
    if (window._liraSnippetsMap) window._liraSnippetsMap = {};
    if (typeof cerrarEditorTexto === 'function') cerrarEditorTexto();
    const capaEditor = document.getElementById('lira-pdf-text-editor-layer');
    if (capaEditor) capaEditor.innerHTML = '';
    if (typeof window.limpiarEstadoMoverElementos === 'function') window.limpiarEstadoMoverElementos();

    // 1. Cargar el documento en la memoria de Python (fitz.open)
    if (typeof eel.cargar_documento === 'function') {
        const cargadoOk = await eel.cargar_documento(ruta, window.tipoDocumento)();
        if (!cargadoOk) {
            console.error("[PDF] Error cargando documento en Python:", ruta);
            if (typeof liraAlert === 'function') liraAlert("No se pudo cargar el documento.", 'error');
            return;
        }
    }

    rutaPDFActual = ruta;
    paginaActual = 0;
    datosPagina = null;
    if (typeof oracionActiva !== 'undefined') oracionActiva = null;
    memoriaLayout = {};
    cortesV = [];
    limitesH = {};
    zonasExcluidas = [];
    const _wrapperCrop = document.getElementById('pdf-crop-wrapper');
    if (_wrapperCrop) {
        _wrapperCrop.style.width = '';
        _wrapperCrop.style.height = '';
    }
    const _canvasCrop = document.getElementById('lienzo-pdf');
    if (_canvasCrop) {
        _canvasCrop.style.left = '';
        _canvasCrop.style.top = '';
    }
    if (typeof window.reiniciarLibroTeatro === 'function') {
        window.reiniciarLibroTeatro(ruta);
    }

    if (!esTemporal) {
        let progreso = await eel.cargar_progreso_libro(rutaPDFActual)();
        if (progreso) {
            paginaActual = progreso.ultima_pagina || 0;
            memoriaLayout = progreso.layouts || {};

            let clave = paginaActual.toString();
            if (memoriaLayout[clave]) {
                cortesV = memoriaLayout[clave].cortesV || [];
                limitesH = memoriaLayout[clave].limitesH || {};
                zonasExcluidas = memoriaLayout[clave].zonasExcluidas || [];
            }
            if (progreso.segmentacion) {
                const seg = progreso.segmentacion;
                let chkBloques = document.getElementById('chk-usar-bloques');
                if (chkBloques) chkBloques.checked = seg.usarBloquesNativos;

                let rngSalto = document.getElementById('rng-sensibilidad-salto');
                if (rngSalto) rngSalto.value = seg.sensibilidadSalto;
                let rngSaltoMain = document.getElementById('rng-sensibilidad-salto-main');
                if (rngSaltoMain) rngSaltoMain.value = seg.sensibilidadSalto;
                let lblSalto = document.getElementById('lbl-sensibilidad');
                if (lblSalto) lblSalto.innerText = seg.sensibilidadSalto;
                let lblSaltoMain = document.getElementById('lbl-sensibilidad-main');
                if (lblSaltoMain) lblSaltoMain.innerText = seg.sensibilidadSalto;

                let chkSangria = document.getElementById('chk-detectar-sangria');
                if (chkSangria) chkSangria.checked = seg.detectarSangria;
                let chkSangriaMain = document.getElementById('chk-detectar-sangria-main');
                if (chkSangriaMain) chkSangriaMain.checked = seg.detectarSangria;

                if (typeof toggleOpcionesSegmentacion === 'function') toggleOpcionesSegmentacion();
                if (typeof guardarTodosAjustes === 'function') guardarTodosAjustes(false);
            }
        }
    }

    if (vozPredeterminada) {
        let sel = document.getElementById('selector-voz-live');
        let existe = [...sel.options].some(o => o.value === vozPredeterminada);
        if (existe) {
            sel.value = vozPredeterminada;
        }
    }

    if (typeof cargarHistorialChatDocumento === 'function') {
        cargarHistorialChatDocumento();
    }

    // --- DETECCIÓN DE DOCUMENTO ESCANEADO (OCR) ---
    if (window.tipoDocumento !== 'texto_escrito' && typeof eel !== 'undefined' && typeof eel.detectar_si_documento_es_escaneado === 'function') {
        try {
            let docInfo = await eel.detectar_si_documento_es_escaneado()();
            if (docInfo) {
                if (docInfo.total_paginas && docInfo.total_paginas > 0) {
                    totalPaginas = docInfo.total_paginas;
                    const totEl = document.getElementById('total-paginas-texto');
                    if (totEl) totEl.innerText = `/ ${totalPaginas}`;
                }
                if (docInfo.es_escaneado && !docInfo.completamente_cacheado) {
                    if (esCaptura) {
                        // Es una captura de pantalla: mostrar vista rápida de inmediato y ejecutar OCR de esa página.
                        cargarPagina(paginaActual);
                        return;
                    }

                    let pref = localStorage.getItem('lira_preferencia_ocr');
                    if (pref === 'batch') {
                        iniciarBatchOCR(0, totalPaginas || null);
                        return;
                    } else if (pref === 'demanda' || pref === 'ignorar') {
                        cargarPagina(paginaActual);
                        return;
                    } else {
                        abrirModalOCRDecision();
                        return;
                    }
                }
            }
        } catch (e) {
            console.warn("[PDF] Error comprobando si es documento escaneado:", e);
        }
    }

    cargarPagina(paginaActual);
}


function tieneLimitesHActivos(limH, altoPag) {
    if (!limH || typeof limH !== 'object') return false;
    let keys = Object.keys(limH);
    if (keys.length === 0) return false;
    for (let k of keys) {
        let pair = limH[k];
        if (Array.isArray(pair) && pair.length === 2) {
            let [yMin, yMax] = pair;
            if (yMin > 5) return true;
            if (altoPag && altoPag > 0 && (altoPag - yMax) > 5) return true;
        }
    }
    return false;
}
window.tieneLimitesHActivos = tieneLimitesHActivos;

function guardarEstadoPaginaActual() {
    if (!rutaPDFActual || !datosPagina || window.modoSoloLecturaActivo || datosPagina._esSoloLectura) return;
    let pagKey = paginaActual.toString();
    let prevManual = memoriaLayout[pagKey]?.limitesHManual;
    let tieneCortesActivos = tieneLimitesHActivos(limitesH, datosPagina.alto_pagina_pdf);

    memoriaLayout[pagKey] = {
        ...(memoriaLayout[pagKey] || {}),
        cortesV: [...cortesV],
        limitesH: JSON.parse(JSON.stringify(limitesH)),
        zonasExcluidas: JSON.parse(JSON.stringify(zonasExcluidas)),
        width: datosPagina.ancho_pagina_pdf,
        height: datosPagina.alto_pagina_pdf,
        escala: datosPagina.factor_zoom,
        canvasWidth: datosPagina.ancho_img,
        canvasHeight: datosPagina.alto_img,
        limitesHManual: (prevManual !== undefined) ? prevManual : tieneCortesActivos
    };
    let segmentacion = {
        usarBloquesNativos: document.getElementById('chk-usar-bloques')?.checked ?? true,
        sensibilidadSalto: parseFloat(document.getElementById('rng-sensibilidad-salto-main')?.value || 0.5),
        detectarSangria: document.getElementById('chk-detectar-sangria-main')?.checked ?? true
    };
    eel.guardar_progreso_libro(rutaPDFActual, paginaActual, memoriaLayout, segmentacion);
}
