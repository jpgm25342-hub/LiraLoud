/* LiraLoud
 * Módulo "Añadir figuras" (Rectángulo, Círculo, Óvalo y Flecha) para el editor PDF
 */

window.modoFigurasActivo = false;
window.tipoFiguraSeleccionada = 'rect'; // 'rect' | 'circle' | 'arrow'
window.colorBordeFigura = '#e74c3c';
window.colorRellenoFigura = 'none'; // 'none' o hex '#RRGGBB'
window.grosorBordeFigura = 2;

(function () {
    const TOOLBAR_ID = 'toolbar-figuras-pdf';
    const POPOVER_ID = 'popover-estilo-figura';
    const MARCO_TEMPORAL_ID = 'figura-recien-creada-box';
    const MIN_PX = 10;
    const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

    let figuraRecienCreada = null; // Figura activa recién creada
    let hookDibujarInstalado = false;

    const {
        clamp,
        txt,
        obtenerPaginaIdx,
        obtenerRutaPdf,
        proyectarPdfACanvas,
        proyectarCanvasAPdf,
        obtenerLimitesPaginaCanvas
    } = window.LiraPdfEditorUtils;

    function esContextoEditable(e) {
        const el = document.activeElement || (e && e.target);
        if (!el) return false;
        const tag = el.tagName ? el.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (el.isContentEditable) return true;
        if (typeof window.textoEditandoActivo !== 'undefined' && window.textoEditandoActivo) return true;
        return false;
    }

    function calcularRectRedimensionado(op, clientX, clientY, shiftKey) {
        return window.LiraPdfEditorUtils.calcularRectRedimensionado(op, clientX, clientY, shiftKey, MIN_PX);
    }

    function proyectarPuntoCanvasAPdf(pxCanvas, pyCanvas) {
        if (typeof window.LiraPdfEditorUtils?.proyectarPuntoCanvasAPdf === 'function') {
            return window.LiraPdfEditorUtils.proyectarPuntoCanvasAPdf(pxCanvas, pyCanvas);
        }
        const rectPdf = proyectarCanvasAPdf({ x: pxCanvas, y: pyCanvas, w: 0, h: 0 });
        return [rectPdf[0], rectPdf[1]];
    }

    const _MODOS_A_DESACTIVAR_FIGURAS = [
        ['modoEditorTextoActivo', () => typeof toggleModoEditorTexto === 'function' && toggleModoEditorTexto(false)],
        ['modoCuadroTextoActivo', () => typeof activarModoCuadroTexto === 'function' && activarModoCuadroTexto(false)],
        ['modoMoverElementosActivo', () => typeof toggleModoMoverElementos === 'function' && toggleModoMoverElementos(false)],
        ['modoSubrayadorActivo', () => typeof toggleModoSubrayador === 'function' && toggleModoSubrayador(false)],
        ['modoBorradorActivo', () => typeof toggleModoBorrador === 'function' && toggleModoBorrador(false)],
        ['modoRecorteActivo', () => typeof toggleModoRecorteExtraccion === 'function' && toggleModoRecorteExtraccion(false)],
        ['capturandoCorte', () => typeof toggleCapturaCorte === 'function' && toggleCapturaCorte(false)]
    ];

    function desactivarOtrosModos() {
        _MODOS_A_DESACTIVAR_FIGURAS.forEach(([flag, fn]) => {
            if (window[flag]) fn();
        });
        const chkLimites = document.getElementById('chk-dibujar-limites');
        if (chkLimites && chkLimites.checked) {
            chkLimites.checked = false;
            if (typeof toggleDibujoLimites === 'function') toggleDibujoLimites(false);
        }
    }

    function actualizarBotonesUI(activo) {
        const btnGroup = document.getElementById('group-anadir-figura');
        if (btnGroup) btnGroup.classList.toggle('active', activo);

        const btn = document.getElementById('btn-anadir-figura');
        if (btn) {
            btn.classList.toggle('activo', activo);
            btn.classList.toggle('active', activo);
            btn.setAttribute('aria-pressed', activo ? 'true' : 'false');
        }

        const btnZen = document.getElementById('btn-anadir-figura-zen');
        if (btnZen) {
            btnZen.setAttribute('aria-pressed', activo ? 'true' : 'false');
        }

        document.querySelectorAll('.zen-item-anadir-figura').forEach((el) => {
            el.classList.toggle('tool-active-underline', activo);
        });
    }

    function actualizarVisibilidadRellenoToolbar(tb) {
        if (!tb) return;
        const itemRelleno = tb.querySelector('#toolbar-item-relleno');
        const sepRelleno = tb.querySelector('#toolbar-sep-relleno');
        const esArrow = window.tipoFiguraSeleccionada === 'arrow';
        if (itemRelleno) itemRelleno.style.display = esArrow ? 'none' : 'flex';
        if (sepRelleno) sepRelleno.style.display = esArrow ? 'none' : 'block';
    }

    function limpiarSeleccionFiguraRecienCreada() {
        const box = document.getElementById(MARCO_TEMPORAL_ID);
        if (box) box.remove();
        cerrarPopoverEstiloFigura();
        figuraRecienCreada = null;
    }

    function reposicionarMarcoFiguraRecienCreada() {
        if (!figuraRecienCreada || !Array.isArray(figuraRecienCreada.bbox)) return;
        const box = document.getElementById(MARCO_TEMPORAL_ID);
        if (!box) return;
        const r = proyectarPdfACanvas(figuraRecienCreada.bbox);
        box.style.left = r.x.toFixed(2) + 'px';
        box.style.top = r.y.toFixed(2) + 'px';
        box.style.width = r.w.toFixed(2) + 'px';
        box.style.height = r.h.toFixed(2) + 'px';
    }

    function instalarHookDibujar() {
        if (hookDibujarInstalado) return;
        if (typeof window.dibujar === 'function' && !window.dibujar._liraFigurasWrapped) {
            const orig = window.dibujar;
            window.dibujar = function (...args) {
                const res = orig.apply(this, args);
                if (window.modoFigurasActivo && figuraRecienCreada) {
                    requestAnimationFrame(() => reposicionarMarcoFiguraRecienCreada());
                }
                return res;
            };
            window.dibujar._liraFigurasWrapped = true;
            hookDibujarInstalado = true;
        }
    }

    function _aplicarRectACajaFigura(box, r) {
        box.style.left = r.x.toFixed(2) + 'px';
        box.style.top = r.y.toFixed(2) + 'px';
        box.style.width = r.w.toFixed(2) + 'px';
        box.style.height = r.h.toFixed(2) + 'px';
    }

    function _leerRectDeCajaFigura(box) {
        return {
            x: parseFloat(box.style.left) || 0,
            y: parseFloat(box.style.top) || 0,
            w: parseFloat(box.style.width) || box.offsetWidth || MIN_PX,
            h: parseFloat(box.style.height) || box.offsetHeight || MIN_PX
        };
    }

    function _setManipulacionMarcoFigura(box, activo) {
        box.classList.toggle('manipulando', activo);
        const pop = document.getElementById(POPOVER_ID);
        if (pop) pop.classList.toggle('manipulando-figura', activo);
    }

    async function _persistirTransformacionFigura(rpcName, nuevoBbox, box, labelErr) {
        const ruta = obtenerRutaPdf();
        const pagIdx = obtenerPaginaIdx();
        if (!ruta || typeof eel === 'undefined' || typeof eel[rpcName] !== 'function') return;
        try {
            const res = await eel[rpcName](ruta, pagIdx, figuraRecienCreada, nuevoBbox)();
            if (res && res.success) {
                if (res.bbox) figuraRecienCreada.bbox = res.bbox;
                if (res.xref) figuraRecienCreada.xref = res.xref;
                if (res.vertices) figuraRecienCreada.vertices = res.vertices;
                if (typeof cargarPagina === 'function') await cargarPagina(pagIdx);
                reposicionarMarcoFiguraRecienCreada();
                abrirPopoverEstiloFigura(figuraRecienCreada, box);
            }
        } catch (err) {
            console.error(`[FigurasPdf] Error al ${labelErr} figura:`, err);
        }
    }

    function _vincularInteraccionMarcoFigura(target, box, dir) {
        target.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            if (!dir && e.target.classList.contains('mover-handle')) return;
            e.preventDefault();
            e.stopPropagation();

            const origRect = _leerRectDeCajaFigura(box);
            const op = {
                handle: dir,
                startClientX: e.clientX,
                startClientY: e.clientY,
                origRect,
                currentRect: { ...origRect },
                bounds: obtenerLimitesPaginaCanvas()
            };
            _setManipulacionMarcoFigura(box, true);

            const onMouseMove = (ev) => {
                if (dir) {
                    op.currentRect = calcularRectRedimensionado(op, ev.clientX, ev.clientY, ev.shiftKey);
                    _aplicarRectACajaFigura(box, op.currentRect);
                } else {
                    const newX = clamp(op.origRect.x + (ev.clientX - op.startClientX), op.bounds.minX, op.bounds.maxX - op.origRect.w);
                    const newY = clamp(op.origRect.y + (ev.clientY - op.startClientY), op.bounds.minY, op.bounds.maxY - op.origRect.h);
                    op.currentRect.x = newX;
                    op.currentRect.y = newY;
                    box.style.left = newX.toFixed(2) + 'px';
                    box.style.top = newY.toFixed(2) + 'px';
                }
            };

            const onMouseUp = async () => {
                window.removeEventListener('mousemove', onMouseMove);
                window.removeEventListener('mouseup', onMouseUp);
                _setManipulacionMarcoFigura(box, false);

                const delta = dir
                    ? Math.max(
                        Math.abs(op.currentRect.x - op.origRect.x),
                        Math.abs(op.currentRect.y - op.origRect.y),
                        Math.abs(op.currentRect.w - op.origRect.w),
                        Math.abs(op.currentRect.h - op.origRect.h)
                    )
                    : Math.hypot(op.currentRect.x - op.origRect.x, op.currentRect.y - op.origRect.y);
                if (delta <= 1.0) return;

                const rpcName = dir ? 'redimensionar_elemento_pdf' : 'mover_elemento_pdf';
                await _persistirTransformacionFigura(rpcName, proyectarCanvasAPdf(op.currentRect), box, dir ? 'redimensionar' : 'mover');
            };

            window.addEventListener('mousemove', onMouseMove);
            window.addEventListener('mouseup', onMouseUp);
        });
    }

    function mostrarMarcoFiguraRecienCreada(figura) {
        limpiarSeleccionFiguraRecienCreada();
        if (!figura || !Array.isArray(figura.bbox)) return;
        figuraRecienCreada = figura;

        const container = document.getElementById('visor-container');
        if (!container) return;

        const box = document.createElement('div');
        box.id = MARCO_TEMPORAL_ID;
        box.className = 'mover-el-box seleccionado';
        box.dataset.tipo = 'figura';
        _aplicarRectACajaFigura(box, proyectarPdfACanvas(figura.bbox));

        HANDLES.forEach((dir) => {
            const handle = document.createElement('div');
            handle.className = 'mover-handle';
            handle.dataset.dir = dir;
            _vincularInteraccionMarcoFigura(handle, box, dir);
            box.appendChild(handle);
        });

        _vincularInteraccionMarcoFigura(box, box, null);
        container.appendChild(box);
        abrirPopoverEstiloFigura(figuraRecienCreada, box);
    }

    async function _notificarImagenCreadaParaMover(res, pagIdx) {
        toggleModoFiguras(false);
        if (typeof window.seleccionarElementoPendienteMover === 'function') {
            window.seleccionarElementoPendienteMover({
                tipo: 'imagen',
                xref: res.xref,
                bbox: res.bbox
            });
        }
        if (typeof cargarPagina === 'function') await cargarPagina(pagIdx);
        if (typeof toggleModoMoverElementos === 'function') toggleModoMoverElementos(true);
    }

    async function _insertarImagenDesdeToolbarFiguras(btnAgregarImg) {
        if (typeof eel === 'undefined' || typeof eel.insertar_imagen_pdf_rpc !== 'function') return;
        const rutaPdf = obtenerRutaPdf();
        if (!rutaPdf) return;
        const pagIdx = obtenerPaginaIdx();
        btnAgregarImg.disabled = true;
        try {
            const res = await eel.insertar_imagen_pdf_rpc(rutaPdf, pagIdx, null, null)();
            if (res && res.cancelado) return;
            if (res && res.success) {
                await _notificarImagenCreadaParaMover(res, pagIdx);
            } else if (res && res.error) {
                mostrarAvisoToast(res.error, 'error');
            }
        } catch (err) {
            console.error('[FigurasPdf] Error insertando imagen:', err);
        } finally {
            btnAgregarImg.disabled = false;
        }
    }

    function _vincularEventosToolbarFiguras(tb) {
        tb.querySelectorAll('.btn-figura-tipo[data-tipo]').forEach((b) => {
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                tb.querySelectorAll('.btn-figura-tipo[data-tipo]').forEach((x) => x.classList.remove('activo'));
                b.classList.add('activo');
                window.tipoFiguraSeleccionada = b.dataset.tipo;
                actualizarVisibilidadRellenoToolbar(tb);
            });
        });

        const btnAgregarImg = tb.querySelector('#btn-figura-agregar-imagen');
        if (btnAgregarImg) {
            btnAgregarImg.addEventListener('click', (e) => {
                e.stopPropagation();
                _insertarImagenDesdeToolbarFiguras(btnAgregarImg);
            });
        }

        const inputBorde = tb.querySelector('#input-color-borde-fig');
        if (inputBorde) {
            inputBorde.addEventListener('input', (e) => { window.colorBordeFigura = e.target.value; });
        }

        const inputRelleno = tb.querySelector('#input-color-relleno-fig');
        const btnSinRelleno = tb.querySelector('#btn-toggle-sin-relleno');
        if (inputRelleno && btnSinRelleno) {
            inputRelleno.addEventListener('input', (e) => {
                window.colorRellenoFigura = e.target.value;
                btnSinRelleno.classList.remove('activo');
            });
            btnSinRelleno.addEventListener('click', (e) => {
                e.stopPropagation();
                const activarColor = window.colorRellenoFigura === 'none';
                window.colorRellenoFigura = activarColor ? (inputRelleno.value || '#3498db') : 'none';
                btnSinRelleno.classList.toggle('activo', !activarColor);
            });
        }

        const selGrosor = tb.querySelector('#select-grosor-fig');
        if (selGrosor) {
            selGrosor.value = String(window.grosorBordeFigura);
            selGrosor.addEventListener('change', (e) => {
                window.grosorBordeFigura = parseFloat(e.target.value) || 2;
            });
        }

        const btnCerrar = tb.querySelector('.btn-cerrar-toolbar-fig');
        if (btnCerrar) {
            btnCerrar.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleModoFiguras(false);
            });
        }
    }

    function _construirHTMLToolbarFiguras() {
        const tipo = window.tipoFiguraSeleccionada;
        const sinRelleno = window.colorRellenoFigura === 'none';
        return `
            <div class="toolbar-figuras-grupo">
                <button type="button" class="btn-figura-tipo ${tipo === 'rect' ? 'activo' : ''}" data-tipo="rect" title="${txt('ttl-figura-rect', 'Rectángulo')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/></svg>
                </button>
                <button type="button" class="btn-figura-tipo ${tipo === 'circle' ? 'activo' : ''}" data-tipo="circle" title="${txt('ttl-figura-circulo', 'Círculo / Óvalo')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>
                </button>
                <button type="button" class="btn-figura-tipo ${tipo === 'arrow' ? 'activo' : ''}" data-tipo="arrow" title="${txt('ttl-figura-flecha', 'Flecha')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                </button>
                <button type="button" class="btn-figura-tipo ${tipo === 'crop_img' ? 'activo' : ''}" data-tipo="crop_img" title="${txt('ttl-figura-recortar-zona', 'Recortar diagrama/zona como imagen (Shift: duplicar)')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3.2 2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/></svg>
                </button>
                <button type="button" id="btn-figura-agregar-imagen" class="btn-figura-tipo" title="${txt('ttl-figura-imagen', 'Agregar imagen')}">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                </button>
            </div>
            <div class="toolbar-figuras-separador"></div>
            <div class="toolbar-figuras-item" title="${txt('ttl-figura-color-borde', 'Color')}">
                <label for="input-color-borde-fig">${txt('lbl-figura-borde', 'Borde')}</label>
                <input type="color" id="input-color-borde-fig" value="${window.colorBordeFigura}">
            </div>
            <div class="toolbar-figuras-separador" id="toolbar-sep-relleno"></div>
            <div class="toolbar-figuras-item" id="toolbar-item-relleno" title="${txt('ttl-figura-color-relleno', 'Color de relleno')}">
                <label for="input-color-relleno-fig">${txt('lbl-figura-relleno', 'Relleno')}</label>
                <input type="color" id="input-color-relleno-fig" value="${sinRelleno ? '#ffffff' : window.colorRellenoFigura}">
                <button type="button" id="btn-toggle-sin-relleno" class="btn-sin-relleno ${sinRelleno ? 'activo' : ''}" title="${txt('ttl-figura-transparente', 'Sin relleno / Transparente')}">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                </button>
            </div>
            <div class="toolbar-figuras-separador"></div>
            <div class="toolbar-figuras-item" title="${txt('ttl-figura-grosor', 'Grosor de borde')}">
                <label for="select-grosor-fig">${txt('lbl-figura-grosor', 'Grosor')}</label>
                <select id="select-grosor-fig">
                    <option value="1">1 pt</option>
                    <option value="2" selected>2 pt</option>
                    <option value="3">3 pt</option>
                    <option value="4">4 pt</option>
                    <option value="6">6 pt</option>
                    <option value="8">8 pt</option>
                </select>
            </div>
            <button type="button" class="btn-cerrar-toolbar-fig" title="${txt('ttl-cerrar', 'Cerrar')}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;
    }

    function obtenerOCrearToolbar() {
        let tb = document.getElementById(TOOLBAR_ID);
        if (tb) return tb;

        tb = document.createElement('div');
        tb.id = TOOLBAR_ID;
        tb.className = 'toolbar-figuras-flotante';
        tb.innerHTML = _construirHTMLToolbarFiguras();
        _vincularEventosToolbarFiguras(tb);
        document.body.appendChild(tb);
        actualizarVisibilidadRellenoToolbar(tb);
        return tb;
    }

    function mostrarToolbar(mostrar) {
        const tb = obtenerOCrearToolbar();
        if (mostrar) {
            actualizarVisibilidadRellenoToolbar(tb);
            tb.style.display = 'flex';
            posicionarToolbarFiguras();
        } else {
            tb.style.display = 'none';
        }
    }

    function posicionarToolbarFiguras() {
        const tb = document.getElementById(TOOLBAR_ID);
        if (!tb || tb.style.display === 'none') return;
        let topOffset = 54;
        const banner = document.getElementById('banner-container');
        if (banner) {
            const rect = banner.getBoundingClientRect();
            if (rect && rect.bottom > 0) {
                topOffset = Math.round(rect.bottom + 8);
            }
        }
        tb.style.top = `${topOffset}px`;
    }

    function toggleModoFiguras(activo) {
        if (typeof activo === 'undefined') {
            window.modoFigurasActivo = !window.modoFigurasActivo;
        } else {
            window.modoFigurasActivo = Boolean(activo);
        }

        actualizarBotonesUI(window.modoFigurasActivo);
        const container = document.getElementById('visor-container');

        if (window.modoFigurasActivo) {
            desactivarOtrosModos();
            mostrarToolbar(true);
            limpiarSeleccionFiguraRecienCreada();
            if (container) container.classList.add('modo-figuras-activo');
            window.LiraEditorCursores?.aplicarModoCursorEditor('figura', container);
            window._LiraFigurasDibujo?.registrarListenersDibujo?.();
            instalarHookDibujar();
        } else {
            mostrarToolbar(false);
            limpiarSeleccionFiguraRecienCreada();
            if (container) container.classList.remove('modo-figuras-activo');
            window.LiraEditorCursores?.aplicarModoCursorEditor('navegacion', container);
            window._LiraFigurasDibujo?.resetDibujo?.();
        }
    }

    window._LiraFigurasInterno = {
        getFiguraRecienCreada: () => figuraRecienCreada,
        setFiguraRecienCreada: (f) => { figuraRecienCreada = f; },
        limpiarSeleccionFiguraRecienCreada,
        mostrarMarcoFiguraRecienCreada,
        esContextoEditable,
        proyectarPuntoCanvasAPdf,
        notificarImagenCreadaParaMover: _notificarImagenCreadaParaMover
    };

    // Atajos de teclado en modo figuras (Escape, Delete, Backspace, Ctrl+Z)
    document.addEventListener('keydown', (e) => {
        if (!window.modoFigurasActivo) return;

        // Escape: limpiar selección temporal y cerrar popover
        if (e.key === 'Escape') {
            limpiarSeleccionFiguraRecienCreada();
            return;
        }

        // Delete / Backspace: eliminar figura recién creada activa (sin foco en inputs)
        if ((e.key === 'Delete' || e.key === 'Backspace') && figuraRecienCreada) {
            if (esContextoEditable(e)) return;
            e.preventDefault();
            window._LiraFigurasDibujo?.eliminarFiguraActivaPdf?.(figuraRecienCreada, false);
            return;
        }

        // Ctrl + Z: Deshacer dentro del Modo Figuras
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
            if (window.modoMoverElementosActivo) return;
            if (esContextoEditable(e)) return;

            e.preventDefault();
            limpiarSeleccionFiguraRecienCreada();
            const ruta = obtenerRutaPdf();
            const pagIdx = obtenerPaginaIdx();
            if (ruta && typeof eel !== 'undefined' && typeof eel.deshacer_edicion_pdf === 'function') {
                eel.deshacer_edicion_pdf(ruta)().then(async (res) => {
                    if (res && res.success && typeof cargarPagina === 'function') {
                        await cargarPagina(pagIdx);
                    }
                }).catch((err) => {
                    console.error('[FigurasPdf] Error al deshacer en modo figuras:', err);
                });
            }
            return;
        }
    });

    window.addEventListener('resize', () => {
        posicionarToolbarFiguras();
        reposicionarMarcoFiguraRecienCreada();
    });
    try {
        const observerZen = new MutationObserver(() => {
            if (window.modoFigurasActivo) {
                setTimeout(posicionarToolbarFiguras, 50);
            }
        });
        observerZen.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch (_) { }

    window.toggleModoFiguras = toggleModoFiguras;
    window.limpiarSeleccionFiguraRecienCreada = limpiarSeleccionFiguraRecienCreada;
    window.reposicionarMarcoFiguraRecienCreada = reposicionarMarcoFiguraRecienCreada;
    window.posicionarToolbarFiguras = posicionarToolbarFiguras;
})();
