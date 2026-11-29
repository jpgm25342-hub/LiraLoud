// ==========================================================================
// 📄 PDF - CARGA DE PÁGINA, VISTA RÁPIDA, LAYOUT IA Y PRE-RENDER
// ==========================================================================

let tokenCargaActual = 0;

function bloquearControlesNavegacion(bloqueado) {
    bloqueoCambioPagina = bloqueado;
    const selectores = '.btn-nav, #btn-prev, #btn-next, .zen-btn-nav, #btn-pagina-ant, #btn-pagina-sig, #input-pagina-actual';
    const btns = document.querySelectorAll(selectores);
    btns.forEach(b => {
        if (bloqueado) {
            b.classList.add('nav-bloqueado-cargando');
            b.style.pointerEvents = 'none';
            b.style.opacity = '0.5';
        } else {
            b.classList.remove('nav-bloqueado-cargando');
            b.style.pointerEvents = '';
            b.style.opacity = '';
        }
    });
}

function _clonarLayoutIA(layoutIA) {
    return {
        cortesV: Array.isArray(layoutIA.cortesV) ? [...layoutIA.cortesV] : [],
        limitesH: (layoutIA.limitesH && typeof layoutIA.limitesH === 'object')
            ? JSON.parse(JSON.stringify(layoutIA.limitesH))
            : {},
        zonasExcluidas: (Array.isArray(layoutIA.zonasExcluidas) && layoutIA.zonasExcluidas.length > 0)
            ? JSON.parse(JSON.stringify(layoutIA.zonasExcluidas))
            : [],
    };
}

function _buscarPaginaReferenciaParidad(num, filtroFn) {
    let bestEven = null, minEvenDist = Infinity;
    let bestOdd = null, minOddDist = Infinity;
    const savedPages = Object.keys(memoriaLayout).map(Number).filter(n => n !== num && filtroFn(memoriaLayout[n.toString()]));

    for (const p of savedPages) {
        const dist = Math.abs(num - p);
        if (dist % 2 === 0) {
            if (dist < minEvenDist || (dist === minEvenDist && p < num)) { minEvenDist = dist; bestEven = p; }
        } else if (dist < minOddDist || (dist === minOddDist && p < num)) {
            minOddDist = dist; bestOdd = p;
        }
    }
    return bestEven !== null ? bestEven : bestOdd;
}

function _animarFadeInLayout(miToken) {
    if (typeof dibujar !== 'function') return;
    const tInicio = performance.now();
    const step = (ahora) => {
        if (miToken !== tokenCargaActual) return;
        const prog = Math.min(1, (ahora - tInicio) / 180);
        window._alphaLayoutIA = prog;
        dibujar();
        if (prog < 1) requestAnimationFrame(step);
        else delete window._alphaLayoutIA;
    };
    requestAnimationFrame(step);
}

function _aplicarImagenVistaRapida(vistaRapida, miToken, ctxCarga) {
    const imgRapida = new Image();
    imgRapida.onload = () => {
        if (miToken !== tokenCargaActual) return;
        if (canvas.width !== vistaRapida.ancho_img) canvas.width = vistaRapida.ancho_img;
        if (canvas.height !== vistaRapida.alto_img) canvas.height = vistaRapida.alto_img;
        canvas.style.width = (vistaRapida.ancho_img * nivelZoomPDF) + "px";
        canvas.style.height = (vistaRapida.alto_img * nivelZoomPDF) + "px";
        window.imagenCacheadaCanvas = imgRapida;
        window.imagenCacheadaSrc = vistaRapida.imagen;
        ctxCarga.imagenNuevaLista = true;
        canvas.classList.remove('canvas-sin-imagen');
        if (ctxCarga.layoutPendiente) {
            cortesV = ctxCarga.layoutPendiente.cortesV;
            limitesH = ctxCarga.layoutPendiente.limitesH;
            zonasExcluidas = ctxCarga.layoutPendiente.zonasExcluidas;
            ctxCarga.layoutPendiente = null;
            canvas.classList.remove('canvas-procesando-layout');
        } else if (ctxCarga.esperaAutoLayout) {
            canvas.classList.add('canvas-procesando-layout');
        }
        ctx.drawImage(imgRapida, 0, 0);
        if (typeof dibujar === 'function') dibujar();
    };
    imgRapida.src = vistaRapida.imagen;
}

function _iniciarVistaRapidaPagina(num, miToken, ctxCarga) {
    if (typeof eel === 'undefined' || typeof eel.obtener_vista_rapida_pagina !== 'function') {
        return Promise.resolve(null);
    }
    return eel.obtener_vista_rapida_pagina(num)().then(vistaRapida => {
        if (miToken !== tokenCargaActual) return null;
        if (vistaRapida?.imagen) {
            ctxCarga.imagenVistaRapida = vistaRapida.imagen;
            _aplicarImagenVistaRapida(vistaRapida, miToken, ctxCarga);
        }
        return vistaRapida;
    }).catch(e => {
        console.warn("[PDF] No se pudo cargar vista previa rápida:", e);
        return null;
    });
}

function _iniciarLayoutIAPagina(num, clave, miToken, ctxCarga) {
    if (!ctxCarga.esperaAutoLayout || typeof eel === 'undefined' || typeof eel.autodetectar_layout_pagina !== 'function') {
        return Promise.resolve(null);
    }
    return eel.autodetectar_layout_pagina(num)().then(layoutIA => {
        if (miToken !== tokenCargaActual || !layoutIA?.exito) return layoutIA || null;
        const clon = _clonarLayoutIA(layoutIA);
        memoriaLayout[clave] = { ...(memoriaLayout[clave] || {}), ..._clonarLayoutIA(layoutIA), _autoDetectado: true };
        if (ctxCarga.imagenNuevaLista) {
            cortesV = clon.cortesV;
            limitesH = clon.limitesH;
            zonasExcluidas = clon.zonasExcluidas;
            canvas.classList.remove('canvas-procesando-layout');
            if (layoutIA.desde_cache) { if (typeof dibujar === 'function') dibujar(); }
            else _animarFadeInLayout(miToken);
        } else {
            ctxCarga.layoutPendiente = clon;
        }
        return layoutIA;
    }).catch(errLayout => {
        console.warn("[PDF] No se pudo auto-detectar layout en navegación:", errLayout);
        return null;
    });
}

function _resolverCortesVDesdeMemoria(num, clave, yaConfigurado, usarAutoLayout) {
    if (yaConfigurado) {
        return Array.isArray(memoriaLayout[clave]?.cortesV) ? [...memoriaLayout[clave].cortesV] : [];
    }
    if (usarAutoLayout) return [];
    const target = _buscarPaginaReferenciaParidad(num, l => l && Array.isArray(l.cortesV) && l.cortesV.length > 0);
    return (target !== null && Array.isArray(memoriaLayout[target.toString()]?.cortesV))
        ? [...memoriaLayout[target.toString()].cortesV]
        : [];
}

function _calcularColumnaHeredada(sourceCol, sourceAlto, curAlto) {
    if (!Array.isArray(sourceCol) || sourceCol.length !== 2) return null;
    const topCut = sourceCol[0];
    const bottomMargin = sourceAlto > 0 ? Math.max(0, sourceAlto - sourceCol[1]) : 0;
    const bottomCut = curAlto > 0 ? Math.max(topCut + 15, curAlto - bottomMargin) : sourceCol[1];
    return [topCut, bottomCut];
}

function _heredarLimitesHDesdeReferencia(num, layoutActual) {
    const targetH = _buscarPaginaReferenciaParidad(num, l => l?.limitesH && tieneLimitesHActivos(l.limitesH, l.height));
    const sourceLayout = targetH !== null ? memoriaLayout[targetH.toString()] : null;
    if (!sourceLayout?.limitesH) return {};

    const sourceH = sourceLayout.limitesH;
    const sourceAlto = sourceLayout.height || datosPagina?.alto_pagina_pdf || 0;
    const curAlto = layoutActual?.height || datosPagina?.alto_pagina_pdf || sourceAlto;
    const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
    const res = {};
    for (let i = 0; i < numCols; i++) {
        const colKey = i.toString();
        const calc = _calcularColumnaHeredada(sourceH[colKey] || sourceH["0"], sourceAlto, curAlto);
        if (calc) res[colKey] = calc;
    }
    return res;
}

function _resolverLimitesHDesdeMemoria(num, clave, usarAutoLayout) {
    const layoutActual = memoriaLayout[clave];
    const yaTienePropios = layoutActual && (
        layoutActual.limitesHManual || layoutActual._autoDetectado ||
        (layoutActual.limitesH && tieneLimitesHActivos(layoutActual.limitesH, layoutActual.height))
    );
    if (yaTienePropios && layoutActual.limitesH && Object.keys(layoutActual.limitesH).length > 0) {
        return JSON.parse(JSON.stringify(layoutActual.limitesH));
    }
    if (num === 0 || usarAutoLayout) {
        return layoutActual?.limitesH ? JSON.parse(JSON.stringify(layoutActual.limitesH)) : {};
    }
    return _heredarLimitesHDesdeReferencia(num, layoutActual);
}

function _resolverLayoutEfectivoPagina(num, clave, layoutIA, ctxCarga) {
    if (ctxCarga.esTextoEscrito) {
        cortesV = []; limitesH = {}; zonasExcluidas = [];
        return;
    }
    if (layoutIA?.exito) {
        const clon = _clonarLayoutIA(layoutIA);
        cortesV = clon.cortesV;
        limitesH = clon.limitesH;
        zonasExcluidas = clon.zonasExcluidas;
        memoriaLayout[clave] = { ...(memoriaLayout[clave] || {}), ..._clonarLayoutIA(layoutIA), _autoDetectado: true };
        return;
    }
    cortesV = _resolverCortesVDesdeMemoria(num, clave, ctxCarga.yaConfigurado, ctxCarga.usarAutoLayout);
    limitesH = _resolverLimitesHDesdeMemoria(num, clave, ctxCarga.usarAutoLayout);
    zonasExcluidas = Array.isArray(memoriaLayout[clave]?.zonasExcluidas)
        ? JSON.parse(JSON.stringify(memoriaLayout[clave].zonasExcluidas))
        : [];
}

function _normalizarLimitesHConAltoPagina(altoPagina) {
    const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
    for (let i = 0; i < numCols; i++) {
        const colKey = i.toString();
        if (!Array.isArray(limitesH[colKey])) {
            limitesH[colKey] = [0, altoPagina];
        } else {
            const yMin = Math.max(0, Math.min(altoPagina - 15, limitesH[colKey][0]));
            const yMax = Math.max(yMin + 15, Math.min(altoPagina, limitesH[colKey][1]));
            limitesH[colKey] = [yMin, yMax];
        }
    }
}

function _construirLayoutsBloquePreRender(paginasAProcesar, esTextoEscrito) {
    const layoutsPorPagina = {};
    if (esTextoEscrito) return layoutsPorPagina;
    for (const pIdx of paginasAProcesar) {
        const lPag = memoriaLayout[pIdx.toString()];
        if (!lPag) continue;
        layoutsPorPagina[pIdx.toString()] = {
            cortesV: Array.isArray(lPag.cortesV) ? lPag.cortesV : [],
            limitesH: (lPag.limitesH && typeof lPag.limitesH === 'object') ? lPag.limitesH : {},
            zonasExcluidas: Array.isArray(lPag.zonasExcluidas) ? lPag.zonasExcluidas : [],
        };
    }
    return layoutsPorPagina;
}

function _obtenerConfigTraduccionPreRender() {
    if (!(document.getElementById('chk-traduccion-activa')?.checked ?? false)) return null;
    return {
        activa: true,
        origen: document.getElementById('sel-traduccion-origen')?.value || 'auto',
        destino: document.getElementById('sel-traduccion-destino')?.value || 'es',
        motor: document.getElementById('sel-traduccion-motor')?.value || 'online',
        modo: document.getElementById('sel-traduccion-modo')?.value || 'subtitulos',
    };
}

function _programarBloquePreRender(num, esTextoEscrito, usarAutoLayout, dictActivo, bufferExtendido) {
    if (window.timerRendimiento) clearTimeout(window.timerRendimiento);
    window.timerRendimiento = setTimeout(() => {
        const paginasAProcesar = [num];
        if (bufferExtendido && num > 0) paginasAProcesar.push(num - 1);
        if (bufferExtendido && num < totalPaginas - 1) paginasAProcesar.push(num + 1);
        const layoutsPorPagina = _construirLayoutsBloquePreRender(paginasAProcesar, esTextoEscrito);
        const vozAPre = window.vozActivaSnapshot || document.getElementById('selector-voz-live')?.value || vozPredeterminada || "";
        const tradConfig = _obtenerConfigTraduccionPreRender();
        if (typeof eel !== 'undefined' && typeof eel.pre_renderizar_bloque_paginas === 'function') {
            eel.pre_renderizar_bloque_paginas(paginasAProcesar, vozAPre, velocidadLectura, dictActivo, tradConfig, layoutsPorPagina, usarAutoLayout)();
        }
    }, 250);
}

function _programarPreRenderizadoYPreTraduccion(num, data, esTextoEscrito, usarAutoLayout, dictActivo) {
    const modoPotenciado = document.getElementById('chk-alto-rendimiento')?.checked;
    const bufferExtendido = document.getElementById('chk-buffer-extendido')?.checked;
    if (modoPotenciado && data.oraciones) {
        _programarBloquePreRender(num, esTextoEscrito, usarAutoLayout, dictActivo, bufferExtendido);
    }

    const pretraducirActivo = document.getElementById('chk-pretraducir-paginas')?.checked ?? true;
    const tradActiva = document.getElementById('chk-traduccion-activa')?.checked ?? false;
    if (pretraducirActivo && tradActiva && typeof eel !== 'undefined' && typeof eel.pretraducir_bloque_paginas === 'function') {
        eel.pretraducir_bloque_paginas(
            num,
            document.getElementById('sel-traduccion-origen')?.value || 'auto',
            document.getElementById('sel-traduccion-destino')?.value || 'es',
            document.getElementById('sel-traduccion-motor')?.value || 'online',
            true
        )();
    }
}

function _finalizarCargaPagina(miToken, resolverCargaPagina) {
    if (typeof resolverCargaPagina === 'function') resolverCargaPagina();
    if (miToken !== tokenCargaActual) return;
    if (typeof canvas !== 'undefined' && canvas) canvas.classList.remove('canvas-procesando-layout');
    ocultarHUDScannerOCR();
    bloquearControlesNavegacion(false);
    if (window.autoContinuarLectura) {
        window.autoContinuarLectura = false;
        setTimeout(() => { if (typeof iniciarLectura === 'function') iniciarLectura(); }, 100);
    }
}

function _prepararTransicionPagina(num) {
    detenerLectura();
    if (window._preservarResaltadoEnSalto && window.resaltadoPagina === num) {
        window._preservarResaltadoEnSalto = false;
    } else if (typeof window.limpiarResaltadoBusqueda === 'function') {
        window.limpiarResaltadoBusqueda(false);
    }
    if (datosPagina) guardarEstadoPaginaActual();

    bloquearControlesNavegacion(true);
    const estadoHerramientas = {
        editorEstabaActivo: window.modoEditorTextoActivo === true,
        moverEstabaActivo: window.modoMoverElementosActivo === true,
    };
    if (typeof cerrarEditorTexto === 'function') cerrarEditorTexto();
    const capaEditor = document.getElementById('lira-pdf-text-editor-layer');
    if (capaEditor) capaEditor.innerHTML = '';
    if (typeof window.limpiarCapaMoverElementos === 'function') window.limpiarCapaMoverElementos();

    indiceOracion = -1;
    window.corteVSeleccionado = -1;
    paginaActual = num;
    const inputPag = document.getElementById('input-pagina-actual');
    if (inputPag) inputPag.value = num + 1;
    return estadoHerramientas;
}

function _restaurarHerramientasYLookaheadOCR(num, estadoHerramientas, esTextoEscrito) {
    if (estadoHerramientas.editorEstabaActivo && typeof renderizarBloquesEditor === 'function') renderizarBloquesEditor();
    if ((estadoHerramientas.moverEstabaActivo || window.modoMoverElementosActivo) && typeof window.cargarYRenderizarElementosMover === 'function') {
        window.cargarYRenderizarElementosMover();
    }
    if (!esTextoEscrito && num < totalPaginas - 1 && typeof eel !== 'undefined' && typeof eel.pre_cache_ocr_pagina === 'function') {
        eel.pre_cache_ocr_pagina(num + 1)();
    }
}

function _aplicarDatosPaginaRenderizados(num, clave, data, estadoHerramientas, esTextoEscrito) {
    datosPagina = data;
    totalPaginas = data.total_paginas;
    _normalizarLimitesHConAltoPagina(data.alto_pagina_pdf);

    memoriaLayout[clave] = {
        ...(memoriaLayout[clave] || {}),
        width: data.ancho_pagina_pdf,
        height: data.alto_pagina_pdf,
        escala: data.factor_zoom,
        canvasWidth: data.ancho_img,
        canvasHeight: data.alto_img,
        cortesV: [...cortesV],
        limitesH: JSON.parse(JSON.stringify(limitesH)),
        limitesHManual: memoriaLayout[clave]?.limitesHManual || false,
    };

    guardarEstadoPaginaActual();
    if (typeof window.compilarLibroTeatroPagina === 'function' && data?.oraciones) {
        window.compilarLibroTeatroPagina(num, data.oraciones);
    }

    document.getElementById('input-pagina-actual').value = num + 1;
    document.getElementById('total-paginas-texto').innerText = `/ ${totalPaginas}`;
    if (canvas.width !== data.ancho_img) canvas.width = data.ancho_img;
    if (canvas.height !== data.alto_img) canvas.height = data.alto_img;
    dibujar();
    _restaurarHerramientasYLookaheadOCR(num, estadoHerramientas, esTextoEscrito);
}

function _crearContextoCargaPagina(clave) {
    const esTextoEscrito = (window.tipoDocumento === 'texto_escrito');
    const esCapturaDoc = (window.tipoDocumento === 'captura');
    const usarAutoLayout = Boolean(window.autoLayoutActivo && !esTextoEscrito && !esCapturaDoc);
    const mem = memoriaLayout[clave];
    const yaConfigurado = !esTextoEscrito && Boolean(mem && (mem.configuradaManualmente || mem.limitesHManual || mem._autoDetectado));
    return {
        esTextoEscrito, esCapturaDoc, usarAutoLayout, yaConfigurado,
        esperaAutoLayout: usarAutoLayout && !yaConfigurado,
        imagenVistaRapida: null, imagenNuevaLista: false, layoutPendiente: null,
    };
}

async function _solicitarDatosPaginaBackend(num, dictActivo, ctxCarga) {
    const recorteActual = parseInt(document.getElementById('rng-recorte-pdf')?.value || 0);
    const autoOcrFlag = ctxCarga.esTextoEscrito ? false : (ctxCarga.esCapturaDoc ? true : window.autoOCRActivo);
    try {
        return await eel.obtener_pagina_data(
            num, cortesV.length > 0 ? cortesV : null, limitesH, dictActivo, false,
            autoOcrFlag, zonasExcluidas, recorteActual, !ctxCarga.imagenVistaRapida
        )();
    } finally {
        ocultarHUDScannerOCR();
    }
}

async function _intentarCargaSoloLectura(num) {
    if (!window.modoSoloLecturaActivo || typeof window.cargarPaginaSoloLecturaRapida !== 'function') return false;
    paginaActual = num;
    const inpPag = document.getElementById('input-pagina-actual');
    if (inpPag) inpPag.value = num + 1;
    return Boolean(await window.cargarPaginaSoloLecturaRapida(num));
}

async function cargarPagina(num) {
    if (typeof rutaPDFActual !== 'string' || !rutaPDFActual) return;
    if (await _intentarCargaSoloLectura(num)) return;

    const estadoHerramientas = _prepararTransicionPagina(num);
    const miToken = ++tokenCargaActual;
    let resolverCargaPagina = null;
    window._promesaCargaPaginaActual = new Promise(resolve => { resolverCargaPagina = resolve; });

    try {
        const clave = num.toString();
        const ctxCarga = _crearContextoCargaPagina(clave);
        const [, layoutIA] = await Promise.all([
            _iniciarVistaRapidaPagina(num, miToken, ctxCarga),
            _iniciarLayoutIAPagina(num, clave, miToken, ctxCarga),
        ]);
        if (miToken !== tokenCargaActual) return;

        _resolverLayoutEfectivoPagina(num, clave, layoutIA, ctxCarga);
        if (ctxCarga.usarAutoLayout && typeof eel !== 'undefined' && typeof eel.iniciar_lookahead_layout === 'function') {
            eel.iniciar_lookahead_layout(num, totalPaginas, true)();
        }

        const dictActivo = obtenerDiccionarioConsolidado();
        const data = await _solicitarDatosPaginaBackend(num, dictActivo, ctxCarga);
        if (miToken !== tokenCargaActual || !data) return;

        if (!data.imagen && ctxCarga.imagenVistaRapida) data.imagen = ctxCarga.imagenVistaRapida;
        _aplicarDatosPaginaRenderizados(num, clave, data, estadoHerramientas, ctxCarga.esTextoEscrito);
        _programarPreRenderizadoYPreTraduccion(num, data, ctxCarga.esTextoEscrito, ctxCarga.usarAutoLayout, dictActivo);
    } catch (err) {
        console.error("[PDF] Error en cargarPagina:", err);
    } finally {
        _finalizarCargaPagina(miToken, resolverCargaPagina);
    }
}
