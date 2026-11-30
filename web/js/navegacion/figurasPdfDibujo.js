/* LiraLoud
 * Submódulo de dibujo interactivo y popover de estilo para Añadir figuras
 */

(function () {
    const TOOLBAR_ID = 'toolbar-figuras-pdf';
    const PREVIEW_ID = 'figura-preview-overlay';
    const POPOVER_ID = 'popover-estilo-figura';
    const MARCO_TEMPORAL_ID = 'figura-recien-creada-box';
    const MIN_PX = 10;

    let dibujoActivo = null;
    let listenersInicializados = false;
    let figuraEditandoActual = null;

    const {
        clamp,
        txt,
        obtenerPaginaIdx,
        obtenerRutaPdf,
        proyectarPdfACanvas,
        proyectarCanvasAPdf,
        obtenerLimitesPaginaCanvas
    } = window.LiraPdfEditorUtils;

    const interno = () => window._LiraFigurasInterno || {};
    const limpiarSeleccionFiguraRecienCreada = () => interno().limpiarSeleccionFiguraRecienCreada?.();
    const mostrarMarcoFiguraRecienCreada = (f) => interno().mostrarMarcoFiguraRecienCreada?.(f);
    const esContextoEditable = (e) => interno().esContextoEditable ? interno().esContextoEditable(e) : false;
    const proyectarPuntoCanvasAPdf = (x, y) => interno().proyectarPuntoCanvasAPdf(x, y);

    function asegurarPreview() {
        let prev = document.getElementById(PREVIEW_ID);
        if (!prev) {
            prev = document.createElement('div');
            prev.id = PREVIEW_ID;
            prev.className = 'figura-preview-overlay';
            const container = document.getElementById('visor-container');
            if (container) container.appendChild(prev);
        }
        return prev;
    }

    function removerPreview() {
        const prev = document.getElementById(PREVIEW_ID);
        if (prev) prev.remove();
    }

    function _calcularPuntoSnapFlecha(startX, startY, curX, curY, shiftKey) {
        if (!shiftKey) return { x: curX, y: curY };
        const dx = curX - startX;
        const dy = curY - startY;
        const dist = Math.hypot(dx, dy);
        const snap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        return {
            x: startX + dist * Math.cos(snap),
            y: startY + dist * Math.sin(snap)
        };
    }

    function actualizarPreview(startX, startY, currentX, currentY, tipo, shiftKey) {
        const prev = asegurarPreview();

        if (tipo === 'arrow') {
            const snapped = _calcularPuntoSnapFlecha(startX, startY, currentX, currentY, shiftKey);

            prev.style.border = 'none';
            prev.style.backgroundColor = 'transparent';
            prev.style.borderRadius = '0';
            prev.style.left = '0px';
            prev.style.top = '0px';
            prev.style.width = '100%';
            prev.style.height = '100%';
            prev.style.display = 'block';

            const markerId = 'arrow-marker-preview-live';
            prev.innerHTML = `
                <svg style="width:100%;height:100%;overflow:visible;pointer-events:none;">
                    <defs>
                        <marker id="${markerId}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${window.colorBordeFigura}"/>
                        </marker>
                    </defs>
                    <line x1="${startX}" y1="${startY}" x2="${snapped.x}" y2="${snapped.y}" stroke="${window.colorBordeFigura}" stroke-width="${window.grosorBordeFigura}" marker-end="url(#${markerId})" stroke-linecap="round"/>
                </svg>
            `;
            return { startX, startY, currentX: snapped.x, currentY: snapped.y };
        }

        prev.innerHTML = '';
        let w = currentX - startX;
        let h = currentY - startY;

        if (shiftKey && tipo !== 'crop_img') {
            const lado = Math.max(Math.abs(w), Math.abs(h));
            w = (w >= 0 ? 1 : -1) * lado;
            h = (h >= 0 ? 1 : -1) * lado;
        }

        const left = w >= 0 ? startX : startX + w;
        const top = h >= 0 ? startY : startY + h;
        const width = Math.abs(w);
        const height = Math.abs(h);

        prev.style.left = left + 'px';
        prev.style.top = top + 'px';
        prev.style.width = width + 'px';
        prev.style.height = height + 'px';
        if (tipo === 'crop_img') {
            prev.style.border = '2px dashed #2563eb';
            prev.style.backgroundColor = 'rgba(37, 99, 235, 0.12)';
            prev.style.borderRadius = '2px';
        } else {
            prev.style.border = `${window.grosorBordeFigura}px solid ${window.colorBordeFigura}`;
            prev.style.backgroundColor = window.colorRellenoFigura === 'none' ? 'transparent' : window.colorRellenoFigura;
            prev.style.borderRadius = tipo === 'circle' ? '50%' : '2px';
        }
        prev.style.display = 'block';

        return { x: left, y: top, w: width, h: height };
    }

    async function _finalizarCreacionFiguraPdf(res, pagIdx, tipo, colorBorde, colorRelleno, grosor) {
        if (!res || !res.success) {
            if (tipo !== 'arrow') console.error('[FigurasPdf] Error al crear figura:', res?.error);
            return;
        }
        if (typeof cargarPagina === 'function') await cargarPagina(pagIdx);
        const figuraCreada = {
            id: `figura-${res.xref}`,
            tipo: 'figura',
            tipo_figura: res.tipo_figura || tipo,
            xref: res.xref,
            bbox: res.bbox,
            color_borde: res.color_borde || colorBorde,
            color_relleno: tipo === 'arrow' ? (res.color_borde || colorBorde) : (res.color_relleno || colorRelleno),
            grosor: res.grosor || grosor
        };
        if (res.vertices) figuraCreada.vertices = res.vertices;
        mostrarMarcoFiguraRecienCreada(figuraCreada);
    }

    async function _crearFlechaEnPdf(finalDibujo, shiftKey, ruta, pagIdx) {
        const pt = _calcularPuntoSnapFlecha(finalDibujo.startX, finalDibujo.startY, finalDibujo.currentX, finalDibujo.currentY, shiftKey);
        const dist = Math.hypot(pt.x - finalDibujo.startX, pt.y - finalDibujo.startY);
        removerPreview();
        if (dist < 8) return;

        const p1 = proyectarPuntoCanvasAPdf(finalDibujo.startX, finalDibujo.startY);
        const p2 = proyectarPuntoCanvasAPdf(pt.x, pt.y);
        try {
            const res = await eel.crear_figura_pdf_rpc(
                ruta, pagIdx, p1[0], p1[1], p2[0], p2[1],
                'arrow', window.colorBordeFigura, window.colorBordeFigura, window.grosorBordeFigura, 1.0
            )();
            await _finalizarCreacionFiguraPdf(res, pagIdx, 'arrow', window.colorBordeFigura, window.colorBordeFigura, window.grosorBordeFigura);
        } catch (err) {
            console.error('[FigurasPdf] Error al crear flecha:', err);
        }
    }

    async function _recortarZonaComoImagenPdf(finalDibujo, shiftKey, ruta, pagIdx) {
        const w = finalDibujo.currentX - finalDibujo.startX;
        const h = finalDibujo.currentY - finalDibujo.startY;
        const left = w >= 0 ? finalDibujo.startX : finalDibujo.startX + w;
        const top = h >= 0 ? finalDibujo.startY : finalDibujo.startY + h;
        const width = Math.abs(w);
        const height = Math.abs(h);
        removerPreview();
        if (width < 10 || height < 10 || typeof eel.recortar_zona_como_imagen_rpc !== 'function') return;

        const p1 = proyectarPuntoCanvasAPdf(left, top);
        const p2 = proyectarPuntoCanvasAPdf(left + width, top + height);
        try {
            const res = await eel.recortar_zona_como_imagen_rpc(ruta, pagIdx, p1[0], p1[1], p2[0], p2[1], Boolean(shiftKey))();
            if (res && res.success) {
                await interno().notificarImagenCreadaParaMover?.(res, pagIdx);
            } else if (res && res.error) {
                mostrarAvisoToast(res.error, 'error');
            }
        } catch (err) {
            console.error('[FigurasPdf] Error recortando zona como imagen:', err);
        }
    }

    async function _crearFormaRectOCirculoPdf(finalDibujo, shiftKey, ruta, pagIdx) {
        const rawW = finalDibujo.currentX - finalDibujo.startX;
        const rawH = finalDibujo.currentY - finalDibujo.startY;
        let w = Math.abs(rawW);
        let h = Math.abs(rawH);
        if (shiftKey) {
            const lado = Math.max(w, h);
            w = lado;
            h = lado;
        }
        const left = rawW >= 0 ? finalDibujo.startX : finalDibujo.startX - w;
        const top = rawH >= 0 ? finalDibujo.startY : finalDibujo.startY - h;
        removerPreview();
        if (w < 6 || h < 6) return;

        const rectPdf = proyectarCanvasAPdf({ x: left, y: top, w, h });
        const rellenoParam = window.colorRellenoFigura === 'none' ? null : window.colorRellenoFigura;
        try {
            const res = await eel.crear_figura_pdf_rpc(
                ruta, pagIdx, rectPdf[0], rectPdf[1], rectPdf[2], rectPdf[3],
                finalDibujo.tipo, window.colorBordeFigura, rellenoParam, window.grosorBordeFigura, 1.0
            )();
            await _finalizarCreacionFiguraPdf(res, pagIdx, finalDibujo.tipo, window.colorBordeFigura, rellenoParam, window.grosorBordeFigura);
        } catch (err) {
            console.error('[FigurasPdf] Excepción al crear figura:', err);
        }
    }

    function _onContainerMouseDownFiguras(e, container) {
        if (!window.modoFigurasActivo || e.button !== 0) return;
        if (e.target.closest('#' + TOOLBAR_ID) || e.target.closest('#' + POPOVER_ID) || e.target.closest('#' + MARCO_TEMPORAL_ID)) {
            return;
        }
        if (interno().getFiguraRecienCreada?.()) {
            limpiarSeleccionFiguraRecienCreada();
        } else {
            cerrarPopoverEstiloFigura();
        }
        const rectContainer = container.getBoundingClientRect();
        const startX = e.clientX - rectContainer.left + container.scrollLeft;
        const startY = e.clientY - rectContainer.top + container.scrollTop;
        dibujoActivo = { startX, startY, currentX: startX, currentY: startY, tipo: window.tipoFiguraSeleccionada };
        actualizarPreview(startX, startY, startX, startY, dibujoActivo.tipo, e.shiftKey);
        e.preventDefault();
    }

    function _onWindowMouseMoveFiguras(e) {
        if (!window.modoFigurasActivo || !dibujoActivo) return;
        const containerEl = document.getElementById('visor-container');
        if (!containerEl) return;
        const rectContainer = containerEl.getBoundingClientRect();
        dibujoActivo.currentX = e.clientX - rectContainer.left + containerEl.scrollLeft;
        dibujoActivo.currentY = e.clientY - rectContainer.top + containerEl.scrollTop;
        actualizarPreview(
            dibujoActivo.startX, dibujoActivo.startY,
            dibujoActivo.currentX, dibujoActivo.currentY,
            dibujoActivo.tipo, e.shiftKey
        );
    }

    async function _onWindowMouseUpFiguras(e) {
        if (!window.modoFigurasActivo || !dibujoActivo) return;
        const finalDibujo = dibujoActivo;
        dibujoActivo = null;

        const containerEl = document.getElementById('visor-container');
        const ruta = obtenerRutaPdf();
        if (!containerEl || !ruta || typeof eel === 'undefined' || typeof eel.crear_figura_pdf_rpc !== 'function') {
            removerPreview();
            return;
        }

        const pagIdx = obtenerPaginaIdx();
        if (finalDibujo.tipo === 'arrow') {
            await _crearFlechaEnPdf(finalDibujo, e.shiftKey, ruta, pagIdx);
        } else if (finalDibujo.tipo === 'crop_img') {
            await _recortarZonaComoImagenPdf(finalDibujo, e.shiftKey, ruta, pagIdx);
        } else {
            await _crearFormaRectOCirculoPdf(finalDibujo, e.shiftKey, ruta, pagIdx);
        }
    }

    function registrarListenersDibujo() {
        if (listenersInicializados) return;
        listenersInicializados = true;

        const container = document.getElementById('visor-container');
        if (!container) return;

        container.addEventListener('mousedown', (e) => _onContainerMouseDownFiguras(e, container));
        window.addEventListener('mousemove', _onWindowMouseMoveFiguras);
        window.addEventListener('mouseup', _onWindowMouseUpFiguras);
    }

    // ==========================================
    // POPOVER DE ESTILO DE FIGURA (EDICIÓN RÁPIDA)
    // ==========================================
    async function _eliminarFiguraActivaPdf(el, usarFallbackMover = false) {
        if (!el) return;
        limpiarSeleccionFiguraRecienCreada();
        const ruta = obtenerRutaPdf();
        const pagIdx = obtenerPaginaIdx();
        if (ruta && typeof eel !== 'undefined' && typeof eel.eliminar_elemento_pdf === 'function') {
            try {
                const res = await eel.eliminar_elemento_pdf(ruta, pagIdx, el)();
                if (res && res.success && typeof cargarPagina === 'function') {
                    await cargarPagina(pagIdx);
                }
            } catch (err) {
                console.error('[FigurasPdf] Error al eliminar figura:', err);
            }
        } else if (usarFallbackMover && typeof window.eliminarElementoMover === 'function') {
            window.eliminarElementoMover(el);
        }
    }

    function _habilitarArrastrePopoverFigura(p) {
        const header = p.querySelector('.popover-fig-header');
        if (!header) return;
        header.addEventListener('mousedown', (e) => {
            if (e.target.closest('.btn-cerrar-popover-fig') || e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            p.classList.add('arrastrando');
            const startX = e.clientX;
            const startY = e.clientY;
            const initialLeft = p.offsetLeft;
            const initialTop = p.offsetTop;

            const onMouseMove = (ev) => {
                p.style.transform = 'none';
                p.style.left = Math.round(initialLeft + (ev.clientX - startX)) + 'px';
                p.style.top = Math.round(initialTop + (ev.clientY - startY)) + 'px';
            };
            const onMouseUp = () => {
                p.classList.remove('arrastrando');
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
            };
            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        });
    }

    function _vincularEventosPopoverFigura(p) {
        p.querySelector('.btn-cerrar-popover-fig').addEventListener('click', cerrarPopoverEstiloFigura);
        p.querySelector('#pop-btn-aplicar-fig').addEventListener('click', cerrarPopoverEstiloFigura);
        p.querySelector('#pop-color-borde-fig').addEventListener('change', (e) => {
            aplicarCambioEstiloFigura({ color_borde: e.target.value });
        });

        const popInputRelleno = p.querySelector('#pop-color-relleno-fig');
        const popBtnSinRelleno = p.querySelector('#pop-btn-sin-relleno');
        popInputRelleno.addEventListener('change', (e) => {
            popBtnSinRelleno.classList.remove('activo');
            aplicarCambioEstiloFigura({ color_relleno: e.target.value });
        });
        popBtnSinRelleno.addEventListener('click', () => {
            const esTransparente = popBtnSinRelleno.classList.toggle('activo');
            aplicarCambioEstiloFigura({ color_relleno: esTransparente ? 'none' : (popInputRelleno.value || '#3498db') });
        });

        p.querySelector('#pop-select-grosor-fig').addEventListener('change', (e) => {
            aplicarCambioEstiloFigura({ grosor: parseFloat(e.target.value) || 2 });
        });
        p.querySelector('#pop-btn-eliminar-fig').addEventListener('click', () => {
            _eliminarFiguraActivaPdf(figuraEditandoActual, true);
        });
    }

    function obtenerOCrearPopoverEstilo() {
        let p = document.getElementById(POPOVER_ID);
        if (p) return p;

        p = document.createElement('div');
        p.id = POPOVER_ID;
        p.className = 'popover-estilo-figura';
        p.innerHTML = `
            <div class="popover-fig-header">
                <span class="popover-fig-titulo" id="popover-fig-tipo-titulo">${txt('lbl-estilo-figura', 'Estilo de Figura')}</span>
                <button type="button" class="btn-cerrar-popover-fig" title="${txt('ttl-cerrar', 'Cerrar')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
            </div>
            <div class="popover-fig-body">
                <div class="popover-fig-fila">
                    <label id="pop-label-borde">${txt('lbl-figura-borde', 'Color de borde')}</label>
                    <input type="color" id="pop-color-borde-fig" value="#000000">
                </div>
                <div class="popover-fig-fila" id="pop-fila-relleno">
                    <label>${txt('lbl-figura-relleno', 'Color de relleno')}</label>
                    <div style="display:flex;align-items:center;gap:6px;">
                        <input type="color" id="pop-color-relleno-fig" value="#ffffff">
                        <button type="button" id="pop-btn-sin-relleno" class="btn-sin-relleno" title="${txt('ttl-figura-transparente', 'Sin relleno / Transparente')}">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                        </button>
                    </div>
                </div>
                <div class="popover-fig-fila">
                    <label>${txt('lbl-figura-grosor', 'Grosor de borde')}</label>
                    <select id="pop-select-grosor-fig">
                        <option value="1">1 pt</option>
                        <option value="2">2 pt</option>
                        <option value="3">3 pt</option>
                        <option value="4">4 pt</option>
                        <option value="6">6 pt</option>
                        <option value="8">8 pt</option>
                    </select>
                </div>
            </div>
            <div class="popover-fig-footer">
                <button type="button" id="pop-btn-eliminar-fig" class="btn-popover-peligro" title="${txt('ctx-mover-eliminar', 'Eliminar')}">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    <span>${txt('ctx-mover-eliminar', 'Eliminar')}</span>
                </button>
                <button type="button" id="pop-btn-aplicar-fig" class="btn-popover-primario">
                    ${txt('btn-aplicar', 'Listo')}
                </button>
            </div>
        `;

        document.body.appendChild(p);
        _habilitarArrastrePopoverFigura(p);
        _vincularEventosPopoverFigura(p);
        return p;
    }

    function _resolverEstiloFiguraParaRPC(p, cambios) {
        const colorBorde = cambios.color_borde !== undefined ? cambios.color_borde : p.querySelector('#pop-color-borde-fig').value;
        const esArrow = figuraEditandoActual.tipo_figura === 'arrow';
        let colorRelleno = colorBorde;
        if (!esArrow) {
            colorRelleno = cambios.color_relleno !== undefined
                ? cambios.color_relleno
                : (p.querySelector('#pop-btn-sin-relleno').classList.contains('activo') ? 'none' : p.querySelector('#pop-color-relleno-fig').value);
        }
        const grosor = cambios.grosor !== undefined ? cambios.grosor : parseFloat(p.querySelector('#pop-select-grosor-fig').value) || 2;
        return { colorBorde, rellenoParam: colorRelleno, grosor };
    }

    function _sincronizarFiguraEditadaConRes(target, res, colorBorde, rellenoParam, grosor) {
        if (!target) return;
        target.color_borde = res.color_borde || colorBorde;
        target.color_relleno = res.color_relleno || (rellenoParam === 'none' ? null : rellenoParam);
        target.grosor = res.grosor || grosor;
        if (res.xref) target.xref = res.xref;
        if (res.bbox) target.bbox = res.bbox;
    }

    async function aplicarCambioEstiloFigura(cambios) {
        if (!figuraEditandoActual) return;
        const ruta = obtenerRutaPdf();
        const pagIdx = obtenerPaginaIdx();
        if (!ruta || typeof eel === 'undefined' || typeof eel.editar_figura_pdf_rpc !== 'function') return;

        const { colorBorde, rellenoParam, grosor } = _resolverEstiloFiguraParaRPC(obtenerOCrearPopoverEstilo(), cambios);
        try {
            const res = await eel.editar_figura_pdf_rpc(ruta, pagIdx, figuraEditandoActual, colorBorde, rellenoParam, grosor)();
            if (res && res.success) {
                _sincronizarFiguraEditadaConRes(figuraEditandoActual, res, colorBorde, rellenoParam, grosor);
                _sincronizarFiguraEditadaConRes(interno().getFiguraRecienCreada?.(), res, colorBorde, rellenoParam, grosor);
                if (typeof cargarPagina === 'function') await cargarPagina(pagIdx);
                window.reposicionarMarcoFiguraRecienCreada?.();
            }
        } catch (err) {
            console.error('[FigurasPdf] Error actualizando figura:', err);
        }
    }

    function proyectarBboxPdfAPantalla(bboxPdf) {
        if (!Array.isArray(bboxPdf) || bboxPdf.length < 4) return null;
        const canvas = document.getElementById('lienzo-pdf');
        if (!canvas) return null;
        const memPag = (typeof memoriaLayout !== 'undefined' && memoriaLayout) ? memoriaLayout[obtenerPaginaIdx().toString()] : null;
        const baseEscala = memPag?.escala || (typeof datosPagina !== 'undefined' && datosPagina?.factor_zoom) || 1.5;
        const sc = baseEscala * (typeof nivelZoomPDF !== 'undefined' ? nivelZoomPDF : 1.0);
        const cRect = canvas.getBoundingClientRect();
        return {
            left: cRect.left + bboxPdf[0] * sc,
            top: cRect.top + bboxPdf[1] * sc,
            right: cRect.left + bboxPdf[2] * sc,
            bottom: cRect.top + bboxPdf[3] * sc
        };
    }

    function _obtenerNombreTipoFigura(tipoFigura) {
        if (tipoFigura === 'arrow') return txt('ttl-figura-flecha', 'Flecha');
        if (tipoFigura === 'circle') return txt('ttl-figura-circulo', 'Círculo / Óvalo');
        return txt('ttl-figura-rect', 'Rectángulo');
    }

    function _obtenerRectAnclaPopover(elemento, anchorEl) {
        if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
            return anchorEl.getBoundingClientRect();
        }
        const marco = document.getElementById(MARCO_TEMPORAL_ID);
        if (marco) return marco.getBoundingClientRect();
        if (!Array.isArray(elemento.bbox)) return null;
        const boxEl = document.querySelector(`.mover-el-box[data-el-id="${elemento.id}"]`);
        return boxEl ? boxEl.getBoundingClientRect() : proyectarBboxPdfAPantalla(elemento.bbox);
    }

    function _posicionarPopoverEstilo(p, targetRect) {
        if (!targetRect) {
            p.style.left = '50%';
            p.style.top = '100px';
            p.style.transform = 'translateX(-50%)';
            return;
        }
        const popW = p.offsetWidth || 230;
        const popH = p.offsetHeight || 220;
        let left = targetRect.right + 12;
        let top = targetRect.top;
        if (left + popW > window.innerWidth - 12) left = Math.max(12, targetRect.left - popW - 12);
        if (top + popH > window.innerHeight - 12) top = Math.max(12, window.innerHeight - popH - 12);
        p.style.transform = 'none';
        p.style.left = Math.round(left) + 'px';
        p.style.top = Math.round(top) + 'px';
    }

    function _sincronizarControlesColorPopover(p, elemento) {
        const inputBorde = p.querySelector('#pop-color-borde-fig');
        if (inputBorde) inputBorde.value = elemento.color_borde || '#000000';

        const inputRelleno = p.querySelector('#pop-color-relleno-fig');
        const btnSinRelleno = p.querySelector('#pop-btn-sin-relleno');
        if (inputRelleno && btnSinRelleno) {
            const sinRelleno = !elemento.color_relleno || elemento.color_relleno === 'none';
            btnSinRelleno.classList.toggle('activo', sinRelleno);
            if (!sinRelleno) inputRelleno.value = elemento.color_relleno;
        }
    }

    function _sincronizarControlesPopover(p, elemento) {
        const esArrow = elemento.tipo_figura === 'arrow';
        const titulo = p.querySelector('#popover-fig-tipo-titulo');
        if (titulo) titulo.textContent = `${txt('lbl-estilo-figura', 'Estilo:')} ${_obtenerNombreTipoFigura(elemento.tipo_figura)}`;

        const labelBorde = p.querySelector('#pop-label-borde');
        if (labelBorde) labelBorde.textContent = esArrow ? txt('ttl-figura-color-flecha', 'Color de flecha') : txt('lbl-figura-borde', 'Color de borde');

        const filaRelleno = p.querySelector('#pop-fila-relleno');
        if (filaRelleno) filaRelleno.style.display = esArrow ? 'none' : 'flex';

        _sincronizarControlesColorPopover(p, elemento);

        const selGrosor = p.querySelector('#pop-select-grosor-fig');
        if (selGrosor) {
            selGrosor.value = String(Math.round(elemento.grosor || 2));
            if (!selGrosor.value) selGrosor.value = '2';
        }
    }

    function abrirPopoverEstiloFigura(elemento, anchorEl) {
        if (!elemento || elemento.tipo !== 'figura') return;
        figuraEditandoActual = elemento;

        const p = obtenerOCrearPopoverEstilo();
        _sincronizarControlesPopover(p, elemento);
        p.style.display = 'block';
        _posicionarPopoverEstilo(p, _obtenerRectAnclaPopover(elemento, anchorEl));
    }

    function cerrarPopoverEstiloFigura() {
        const p = document.getElementById(POPOVER_ID);
        if (p) {
            p.style.display = 'none';
            p.classList.remove('arrastrando');
        }
        figuraEditandoActual = null;
    }

    window._LiraFigurasDibujo = {
        registrarListenersDibujo,
        resetDibujo: () => { removerPreview(); dibujoActivo = null; },
        eliminarFiguraActivaPdf: _eliminarFiguraActivaPdf
    };
    window.abrirPopoverEstiloFigura = abrirPopoverEstiloFigura;
    window.cerrarPopoverEstiloFigura = cerrarPopoverEstiloFigura;
})();
