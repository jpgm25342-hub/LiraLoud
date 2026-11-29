// ==========================================================================
// 📐 PDF - NAVEGACIÓN, CORTES VERTICALES/HORIZONTALES Y AUTO-LAYOUT
// ==========================================================================

function irAPaginaDirecta() {
    if (bloqueoCambioPagina) {
        console.warn("[PDF] La página actual se está procesando. Por favor espera...");
        return;
    }
    let valor = parseInt(document.getElementById('input-pagina-actual').value);
    if (valor >= 1 && valor <= totalPaginas) {
        cargarPagina(valor - 1);
    } else {
        document.getElementById('input-pagina-actual').value = paginaActual + 1;
    }
}

function cambiarPagina(delta) {
    // Escudo físico universal: evita carreras y cascadas de peticiones
    if (bloqueoCambioPagina) {
        console.warn("[PDF] La página actual se está procesando. Por favor espera...");
        return;
    }

    let nuevaPag = paginaActual + delta;
    if (nuevaPag >= 0 && nuevaPag < totalPaginas) {
        cargarPagina(nuevaPag);
    }
}

function _aplicarResultadoRecalculoLayout(num, data, imagenPrevia) {
    if (!data.imagen && imagenPrevia) data.imagen = imagenPrevia;
    datosPagina = data;
    guardarEstadoPaginaActual();
    if (typeof window.compilarLibroTeatroPagina === 'function' && data?.oraciones) {
        window.compilarLibroTeatroPagina(num, data.oraciones);
    }
    if (typeof dibujar === 'function') dibujar();
}

async function recalcularLayoutPaginaActual() {
    if (!datosPagina) return;
    if (typeof dibujar === 'function') dibujar();

    const pagKey = paginaActual.toString();
    memoriaLayout[pagKey] = memoriaLayout[pagKey] || {};
    memoriaLayout[pagKey].cortesV = [...cortesV];
    memoriaLayout[pagKey].limitesH = JSON.parse(JSON.stringify(limitesH));
    guardarEstadoPaginaActual();

    if (window.tutorialActivo || window.modoSoloLecturaActivo) return;
    if (typeof eel === 'undefined' || typeof eel.obtener_pagina_data !== 'function') return;

    const miToken = ++tokenCargaActual;
    const num = paginaActual;
    const imagenPrevia = datosPagina.imagen;
    const esTextoEscrito = (window.tipoDocumento === 'texto_escrito');
    const recorteActual = parseInt(document.getElementById('rng-recorte-pdf')?.value || 0);

    try {
        const data = await eel.obtener_pagina_data(
            num, cortesV.length > 0 ? cortesV : null, limitesH, obtenerDiccionarioConsolidado(),
            false, esTextoEscrito ? false : window.autoOCRActivo, zonasExcluidas, recorteActual, false
        )();
        if (miToken === tokenCargaActual && data) _aplicarResultadoRecalculoLayout(num, data, imagenPrevia);
    } catch (e) {
        console.warn('[PDF] Error recalculando layout de página actual:', e);
    }
}
window.recalcularLayoutPaginaActual = recalcularLayoutPaginaActual;

function _aplicarMutacionCortesV() {
    if (window.modoMoverElementosActivo && typeof toggleModoMoverElementos === 'function') {
        toggleModoMoverElementos(false);
    }
    let pagKey = paginaActual.toString();
    if (!memoriaLayout[pagKey]) memoriaLayout[pagKey] = {};
    memoriaLayout[pagKey].configuradaManualmente = true;
    inicializarLimitesH();
    recalcularLayoutPaginaActual();
}

function agregarCorteV() {
    if (!datosPagina) return;
    cortesV.push({
        x: (datosPagina.ancho_pagina_pdf / 2) + (cortesV.length * 20),
        yMin: 0,
        yMax: datosPagina.alto_pagina_pdf
    });
    window.corteVSeleccionado = cortesV.length - 1;
    _aplicarMutacionCortesV();
}

function eliminarCorteVPorIndice(index) {
    if (typeof index !== 'number' || index < 0 || index >= cortesV.length) return false;
    cortesV.splice(index, 1);
    window.corteVSeleccionado = -1;
    _aplicarMutacionCortesV();
    return true;
}
window.eliminarCorteVPorIndice = eliminarCorteVPorIndice;

function quitarCorteV() {
    if (cortesV.length > 0) {
        eliminarCorteVPorIndice(cortesV.length - 1);
    }
}

function limpiarCortesV() {
    cortesV = [];
    window.corteVSeleccionado = -1;
    _aplicarMutacionCortesV();
}

function inicializarLimitesH() {
    let prevLimits0 = (limitesH && limitesH["0"]) ? [...limitesH["0"]] : null;
    limitesH = {};
    if (!datosPagina) return;
    let numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
    for (let i = 0; i < numCols; i++) {
        if (prevLimits0) {
            limitesH[i.toString()] = [...prevLimits0];
        } else {
            limitesH[i.toString()] = [0, datosPagina.alto_pagina_pdf];
        }
    }
}

function restablecerLimitesHorizontales() {
    if (!datosPagina) return;
    if (window.modoMoverElementosActivo && typeof toggleModoMoverElementos === 'function') {
        toggleModoMoverElementos(false);
    }
    limitesH = {};
    let numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
    for (let i = 0; i < numCols; i++) {
        limitesH[i.toString()] = [0, datosPagina.alto_pagina_pdf];
    }
    if (window.tutorialActivo) {
        if (typeof dibujar === 'function') dibujar();
        return;
    }
    let pagKey = paginaActual.toString();
    if (!memoriaLayout[pagKey]) {
        memoriaLayout[pagKey] = {};
    }
    memoriaLayout[pagKey].limitesHManual = true;
    memoriaLayout[pagKey].limitesH = JSON.parse(JSON.stringify(limitesH));
    guardarEstadoPaginaActual();
    cargarPagina(paginaActual);
    if (typeof mostrarToastLira === 'function') {
        mostrarToastLira("Límites horizontales restablecidos", 'reiniciar');
    }
}
window.restablecerLimitesHorizontales = restablecerLimitesHorizontales;

function limpiarZonasExcluidas() {
    if (!datosPagina) return;
    zonasExcluidas = [];
    if (window.tutorialActivo) {
        if (typeof dibujar === 'function') dibujar();
        return;
    }
    guardarEstadoPaginaActual();
    cargarPagina(paginaActual);
    if (typeof mostrarToastLira === 'function') {
        mostrarToastLira("Zonas de exclusión eliminadas", 'borrar');
    }
}
window.limpiarZonasExcluidas = limpiarZonasExcluidas;

function _toastSeguroPdf(msg) {
    if (typeof mostrarToastLira === 'function') mostrarToastLira(msg);
}

async function _aplicarLayoutAutodetectadoManual(res) {
    const clon = _clonarLayoutIA(res);
    cortesV = clon.cortesV;
    if (res.limitesH && typeof res.limitesH === 'object') limitesH = clon.limitesH;
    zonasExcluidas = clon.zonasExcluidas;

    const clave = paginaActual.toString();
    memoriaLayout[clave] = {
        ...(memoriaLayout[clave] || {}),
        cortesV: [...cortesV],
        limitesH: JSON.parse(JSON.stringify(limitesH)),
        zonasExcluidas: JSON.parse(JSON.stringify(zonasExcluidas)),
        _autoDetectado: true,
    };
    guardarEstadoPaginaActual();
    if (typeof dibujar === 'function') dibujar();
    await cargarPagina(paginaActual);

    const colsTxt = cortesV.length > 0 ? `${cortesV.length + 1} columnas` : "1 columna";
    const zonasTxt = zonasExcluidas.length > 0 ? ` (${zonasExcluidas.length} zonas excluidas)` : "";
    _toastSeguroPdf(`Diseño detectado: ${colsTxt}${zonasTxt}`);
}

async function autoDetectarLayoutActual() {
    if (!datosPagina || !rutaPDFActual) { _toastSeguroPdf("Abre un documento para auto-detectar el diseño"); return; }
    if (window.modoMoverElementosActivo && typeof toggleModoMoverElementos === 'function') toggleModoMoverElementos(false);
    if (window.tipoDocumento === 'texto_escrito') { _toastSeguroPdf("El modo texto libre no requiere detección de diseño"); return; }

    const btnAuto = document.getElementById('btn-auto-layout');
    if (btnAuto) { btnAuto.classList.add('rotando-icono'); btnAuto.disabled = true; }
    _toastSeguroPdf("Analizando diseño y columnas con IA...");

    try {
        const res = await eel.autodetectar_layout_pagina(paginaActual)();
        if (res?.exito) await _aplicarLayoutAutodetectadoManual(res);
        else _toastSeguroPdf("No se pudo detectar el diseño: " + (res?.error || "Error desconocido"));
    } catch (err) {
        console.error("Error auto-detectando layout:", err);
        _toastSeguroPdf("Error en auto-detección de diseño");
    } finally {
        if (btnAuto) {
            btnAuto.classList.remove('rotando-icono');
            btnAuto.disabled = false;
        }
    }
}
window.autoDetectarLayoutActual = autoDetectarLayoutActual;
