/* LiraLoud
 * Módulo "Mover elementos" para manipular imágenes y cuadros de texto (FreeText) sobre el PDF
 */

window.modoMoverElementosActivo = false;
window.rotacionLibreActiva = false;

(function () {
    const LAYER_ID = 'lira-mover-elementos-layer';
    const BADGE_ID = 'lira-mover-angulo-badge';
    const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    const MIN_PX = 8;

    let elementosPaginaActual = [];
    let elementoSeleccionadoId = null;
    let pendienteSeleccion = null; // { tipo, xref, bbox }
    let operacionActiva = null;
    let rotacionLibreTarget = null; // { el, boxEl, badgeEl, arrastrando, cx, cy, startPointerAngle, currentDeg }
    let cargaToken = 0;
    let mutacionEnCurso = false;
    let listenersInicializados = false;
    let hookDibujarInstalado = false;

    function setEstadoManipulacion(activo) {
        if (activo) {
            document.body.classList.add('manipulando-elemento');
            const pop = document.getElementById('popover-estilo-figura');
            if (pop) pop.classList.add('manipulando-figura');
        } else {
            document.body.classList.remove('manipulando-elemento');
            const pop = document.getElementById('popover-estilo-figura');
            if (pop) pop.classList.remove('manipulando-figura');
        }
    }

    const {
        clamp,
        obtenerPaginaIdx,
        obtenerRutaPdf,
        proyectarPdfACanvas,
        proyectarCanvasAPdf,
        obtenerLimitesPaginaCanvas
    } = window.LiraPdfEditorUtils;

    const A = () => window._LiraMoverAcciones || {};
    function finalizarRotacionLibre(confirmar) { return A().finalizarRotacionLibre?.(confirmar); }
    function iniciarArrastreRotacion(e) { return A().iniciarArrastreRotacion?.(e); }
    function actualizarBadgeAngulo(deg, x, y, snapped) { return A().actualizarBadgeAngulo?.(deg, x, y, snapped); }
    function ejecutarMoverElemento(el, bbox) { return A().ejecutarMoverElemento?.(el, bbox); }
    function ejecutarRedimensionarElemento(el, bbox) { return A().ejecutarRedimensionarElemento?.(el, bbox); }
    function eliminarElementoMover(el) { return A().eliminarElementoMover?.(el); }
    function ejecutarDeshacerMoverElementos() { return A().ejecutarDeshacerMoverElementos?.(); }

    function obtenerElementoPorId(id) {
        if (!id) return null;
        return elementosPaginaActual.find((el) => el && el.id === id) || null;
    }

    function asegurarCapaMoverElementos() {
        const container = document.getElementById('visor-container');
        if (!container) return null;
        let layer = document.getElementById(LAYER_ID);
        if (!layer) {
            layer = document.createElement('div');
            layer.id = LAYER_ID;
            container.appendChild(layer);
        }
        return layer;
    }

    function ajustarDimensionesCapa(layer) {
        if (!layer) return;
        const container = document.getElementById('visor-container');
        const wrapper = document.getElementById('pdf-crop-wrapper');
        if (!container) return;
        const targetW = wrapper ? Math.max(container.clientWidth, wrapper.offsetLeft + wrapper.offsetWidth + 20) : container.clientWidth;
        const targetH = wrapper ? Math.max(container.clientHeight, wrapper.offsetTop + wrapper.offsetHeight + 20) : container.clientHeight;
        layer.style.width = targetW + 'px';
        layer.style.height = targetH + 'px';
    }

    function actualizarBotonesUI(activo) {
        const btnGroup = document.getElementById('group-mover-elementos');
        if (btnGroup) btnGroup.classList.toggle('active', activo);

        const btn = document.getElementById('btn-mover-elementos');
        if (btn) {
            btn.classList.toggle('activo', activo);
            btn.classList.toggle('active', activo);
            btn.setAttribute('aria-pressed', activo ? 'true' : 'false');
        }

        const btnZen = document.getElementById('btn-mover-elementos-zen');
        if (btnZen) {
            btnZen.setAttribute('aria-pressed', activo ? 'true' : 'false');
        }

        document.querySelectorAll('.zen-item-mover-elementos').forEach((el) => {
            el.classList.toggle('tool-active-underline', activo);
        });
    }

    function desactivarOtrosModos() {
        const modosExcluyentes = [
            ['modoEditorTextoActivo', 'toggleModoEditorTexto'],
            ['modoCuadroTextoActivo', 'activarModoCuadroTexto'],
            ['modoFigurasActivo', 'toggleModoFiguras'],
            ['modoSubrayadorActivo', 'toggleModoSubrayador'],
            ['modoBorradorActivo', 'toggleModoBorrador'],
            ['modoRecorteActivo', 'toggleModoRecorteExtraccion'],
            ['capturandoCorte', 'toggleCapturaCorte']
        ];
        modosExcluyentes.forEach(([flag, fn]) => {
            if (window[flag] && typeof window[fn] === 'function') window[fn](false);
        });
        const chkLimites = document.getElementById('chk-dibujar-limites');
        if (chkLimites && chkLimites.checked) {
            chkLimites.checked = false;
            if (typeof toggleDibujoLimites === 'function') toggleDibujoLimites(false);
        }
        const detailsLimites = document.getElementById('zen-details-limites');
        if (detailsLimites && detailsLimites.open) detailsLimites.open = false;
        if (typeof arrastre !== 'undefined' && arrastre) {
            arrastre = { tipo: null, index: -1, colKey: null, cual: null };
        }
        window.creandoZonaExcluida = false;
        window.arrastreZonaExcluida = null;
    }

    function _esNodoEditableMover(node) {
        if (!node || !node.tagName) return false;
        const tag = node.tagName.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (node.isContentEditable) return true;
        if (typeof node.getAttribute === 'function' && node.getAttribute('contenteditable') === 'true') return true;
        return typeof node.closest === 'function' && Boolean(node.closest('[contenteditable="true"]'));
    }

    function esContextoEditableConFoco(e) {
        if (window.textoEditandoActivo || document.getElementById('lira-editor-popup')) return true;
        if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return true;
        return [document.activeElement, e?.target].some(_esNodoEditableMover);
    }

    function mostrarAvisoToast(msg, tipo = 'info') {
        if (typeof mostrarNotificacionToast === 'function') {
            mostrarNotificacionToast(msg, tipo);
        } else if (typeof mostrarToastLira === 'function') {
            mostrarToastLira(msg, tipo);
        }
    }

    function limpiarCapaMoverElementos() {
        if (typeof window.cerrarMenuContextualElementos === 'function') {
            window.cerrarMenuContextualElementos();
        }
        finalizarRotacionLibre(false);
        operacionActiva = null;
        const layer = document.getElementById(LAYER_ID);
        if (layer) {
            layer.innerHTML = '';
        }
    }

    function limpiarEstadoMoverElementos() {
        limpiarCapaMoverElementos();
        elementosPaginaActual = [];
        elementoSeleccionadoId = null;
        pendienteSeleccion = null;
        cargaToken++;
    }

    function seleccionarElementoMover(id) {
        elementoSeleccionadoId = id || null;
        const layer = document.getElementById(LAYER_ID);
        if (!layer) return;
        layer.querySelectorAll('.mover-el-box').forEach((box) => {
            const esSel = Boolean(elementoSeleccionadoId && box.dataset.elId === elementoSeleccionadoId);
            box.classList.toggle('seleccionado', esSel);
            box.querySelectorAll('.mover-handle').forEach((h) => h.remove());
            if (esSel) {
                const el = obtenerElementoPorId(box.dataset.elId);
                if (el) agregarHandlesACaja(box, el);
            }
        });
    }

    function _iniciarOperacionCajaMover(modo, el, box, e, fallbackRect, handle = null) {
        const origRect = {
            x: parseFloat(box.style.left) || fallbackRect.x || 0,
            y: parseFloat(box.style.top) || fallbackRect.y || 0,
            w: parseFloat(box.style.width) || fallbackRect.w || box.offsetWidth || MIN_PX,
            h: parseFloat(box.style.height) || fallbackRect.h || box.offsetHeight || MIN_PX
        };
        operacionActiva = {
            modo,
            handle,
            el,
            boxEl: box,
            startClientX: e.clientX,
            startClientY: e.clientY,
            origRect,
            currentRect: { ...origRect },
            bounds: obtenerLimitesPaginaCanvas()
        };
        box.classList.add('manipulando');
        setEstadoManipulacion(true);
        window.LiraEditorCursores?.setEstadoArrastreCursorEditor(true, modo === 'resize' ? handle : null);
    }

    function agregarHandlesACaja(box, el) {
        HANDLES.forEach((dir) => {
            const handle = document.createElement('div');
            handle.className = 'mover-handle';
            handle.dataset.dir = dir;
            handle.addEventListener('mousedown', (e) => {
                if (e.button !== 0 || window.rotacionLibreActiva || mutacionEnCurso) return;
                e.preventDefault();
                e.stopPropagation();
                if (typeof window.cerrarMenuContextualElementos === 'function') window.cerrarMenuContextualElementos();
                _iniciarOperacionCajaMover('resize', el, box, e, {}, dir);
            });
            box.appendChild(handle);
        });
    }

    function aplicarRectACaja(box, rect) {
        box.style.left = rect.x.toFixed(2) + 'px';
        box.style.top = rect.y.toFixed(2) + 'px';
        box.style.width = rect.w.toFixed(2) + 'px';
        box.style.height = rect.h.toFixed(2) + 'px';
    }

    function calcularRectRedimensionado(op, clientX, clientY, shiftKey) {
        return window.LiraPdfEditorUtils.calcularRectRedimensionado(op, clientX, clientY, shiftKey, MIN_PX);
    }

    function _esTipoElementoMoverValido(el) {
        return Boolean(el && ['imagen', 'freetext', 'figura'].includes(el.tipo));
    }

    function _actualizarCursorHoverCajaElemento(box, el, e) {
        if (operacionActiva || window.rotacionLibreActiva || e.target?.classList?.contains('mover-handle')) return;
        const cursores = window.LiraEditorCursores;
        if (el.tipo === 'figura') {
            box.style.cursor = 'move';
            return;
        }
        const cursorInterior = (el.tipo === 'freetext') ? 'move' : 'grab';
        if (cursores && typeof cursores.aplicarCursorHoverBorde === 'function') {
            cursores.aplicarCursorHoverBorde(box, e.clientX, e.clientY, cursorInterior, 8);
        } else {
            box.style.cursor = 'move';
        }
    }

    function _onMouseDownCajaElemento(box, el, rectInicial, e) {
        if (e.button !== 0 || mutacionEnCurso || e.target?.classList.contains('mover-handle')) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.cerrarMenuContextualElementos === 'function') window.cerrarMenuContextualElementos();

        if (window.rotacionLibreActiva && rotacionLibreTarget) {
            if (rotacionLibreTarget.el.id === el.id) iniciarArrastreRotacion(e);
            return;
        }
        seleccionarElementoMover(el.id);
        _iniciarOperacionCajaMover('move', el, box, e, rectInicial);
    }

    function _onContextMenuCajaElemento(el, e) {
        if (!window.modoMoverElementosActivo || mutacionEnCurso) return;
        e.preventDefault();
        e.stopPropagation();
        if (window.rotacionLibreActiva) finalizarRotacionLibre(false);
        seleccionarElementoMover(el.id);
        if (typeof window.abrirMenuContextualElemento === 'function') {
            window.abrirMenuContextualElemento(el, e.clientX, e.clientY);
        }
    }

    function _vincularEventosCajaElemento(box, el, rectInicial) {
        box.addEventListener('mousemove', (e) => _actualizarCursorHoverCajaElemento(box, el, e));
        box.addEventListener('mouseleave', () => {
            if (!operacionActiva && !window.rotacionLibreActiva) box.style.cursor = '';
        });
        box.addEventListener('dblclick', (e) => {
            if (el.tipo !== 'figura' || typeof window.abrirPopoverEstiloFigura !== 'function') return;
            e.preventDefault();
            e.stopPropagation();
            window.abrirPopoverEstiloFigura(el, box);
        });
        box.addEventListener('mousedown', (e) => _onMouseDownCajaElemento(box, el, rectInicial, e));
        box.addEventListener('contextmenu', (e) => _onContextMenuCajaElemento(el, e));
    }

    function renderizarElementosDesdeCache() {
        if (!window.modoMoverElementosActivo) return;
        const layer = asegurarCapaMoverElementos();
        if (!layer) return;

        layer.classList.add('activo');
        ajustarDimensionesCapa(layer);
        layer.innerHTML = '';

        elementosPaginaActual.forEach((el) => {
            if (!_esTipoElementoMoverValido(el) || !Array.isArray(el.bbox) || el.bbox.length < 4) return;
            const r = proyectarPdfACanvas(el.bbox);
            const box = document.createElement('div');
            box.className = 'mover-el-box editor-elemento-arrastrable';
            box.dataset.elId = el.id;
            box.dataset.tipo = el.tipo;
            aplicarRectACaja(box, r);

            if (elementoSeleccionadoId === el.id) {
                box.classList.add('seleccionado');
                agregarHandlesACaja(box, el);
            }
            _vincularEventosCajaElemento(box, el, r);
            layer.appendChild(box);
        });
    }

    function reproyectarElementosMover() {
        if (!window.modoMoverElementosActivo || operacionActiva || window.rotacionLibreActiva) return;
        const layer = document.getElementById(LAYER_ID);
        if (!layer) return;
        ajustarDimensionesCapa(layer);

        layer.querySelectorAll('.mover-el-box').forEach((box) => {
            const el = obtenerElementoPorId(box.dataset.elId);
            if (!el || !Array.isArray(el.bbox) || el.bbox.length < 4) return;
            const r = proyectarPdfACanvas(el.bbox);
            aplicarRectACaja(box, r);
        });
    }

    function resolverSeleccionPendiente() {
        if (!pendienteSeleccion) {
            if (elementoSeleccionadoId && !obtenerElementoPorId(elementoSeleccionadoId)) {
                elementoSeleccionadoId = null;
            }
            return;
        }
        const cand = elementosPaginaActual.filter((e) => e && e.tipo === pendienteSeleccion.tipo);
        let mejor = null;
        let mejorDist = Infinity;

        cand.forEach((e) => {
            if (!Array.isArray(e.bbox) || e.bbox.length < 4) return;
            const pb = pendienteSeleccion.bbox;
            const dist = Array.isArray(pb) && pb.length >= 4
                ? (Math.abs(e.bbox[0] - pb[0]) + Math.abs(e.bbox[1] - pb[1]) + Math.abs(e.bbox[2] - pb[2]) + Math.abs(e.bbox[3] - pb[3]))
                : 999999;
            const bonusXref = (pendienteSeleccion.xref && e.xref === pendienteSeleccion.xref) ? -0.5 : 0;
            if (dist + bonusXref < mejorDist) {
                mejorDist = dist + bonusXref;
                mejor = e;
            }
        });

        elementoSeleccionadoId = mejor ? mejor.id : null;
        pendienteSeleccion = null;
    }

    async function cargarYRenderizarElementosMover() {
        if (!window.modoMoverElementosActivo) return;
        const ruta = obtenerRutaPdf();
        if (!ruta || typeof datosPagina === 'undefined' || !datosPagina) {
            limpiarCapaMoverElementos();
            return;
        }
        if (typeof eel === 'undefined' || typeof eel.obtener_elementos_pagina !== 'function') return;

        const miToken = ++cargaToken;
        try {
            const res = await eel.obtener_elementos_pagina(ruta, obtenerPaginaIdx())();
            if (miToken !== cargaToken || !window.modoMoverElementosActivo) return;

            if (res?.success && Array.isArray(res.elementos)) {
                elementosPaginaActual = res.elementos.filter(_esTipoElementoMoverValido);
                resolverSeleccionPendiente();
            } else {
                elementosPaginaActual = [];
                elementoSeleccionadoId = null;
            }
            renderizarElementosDesdeCache();
        } catch (err) {
            console.error('[MoverElementos] Error obteniendo elementos de página:', err);
        }
    }

    function seleccionarElementoPendienteMover(sel) {
        pendienteSeleccion = sel || null;
    }


    function _onLayerMouseDownMover(e, layer) {
        if (!window.modoMoverElementosActivo) return;
        if (window.rotacionLibreActiva && rotacionLibreTarget) {
            if (e.button === 0) {
                e.preventDefault();
                e.stopPropagation();
                iniciarArrastreRotacion(e);
            }
            return;
        }
        if (e.target === layer) {
            if (typeof window.cerrarMenuContextualElementos === 'function') {
                window.cerrarMenuContextualElementos();
            }
            seleccionarElementoMover(null);
        }
    }

    function _actualizarRotacionLibreEnMove(e) {
        const t = rotacionLibreTarget;
        const curAngle = Math.atan2(e.clientY - t.cy, e.clientX - t.cx) * (180 / Math.PI);
        const baseAngle = Number(t.el?.angulo_rotacion) || 0;
        const snap = window.LiraPdfEditorUtils.aplicarImanRotacion(
            curAngle - t.startPointerAngle,
            baseAngle,
            { shiftKey: Boolean(e.shiftKey) }
        );
        t.currentDeg = snap.delta;
        t.totalDeg = snap.total;
        t.snapped = snap.snapped;
        if (t.boxEl) t.boxEl.style.transform = `rotate(${t.currentDeg}deg)`;
        actualizarBadgeAngulo(t.totalDeg, e.clientX, e.clientY, t.snapped);
    }

    function _onDocMouseMoveMover(e) {
        if (window.rotacionLibreActiva && rotacionLibreTarget && rotacionLibreTarget.arrastrando) {
            _actualizarRotacionLibreEnMove(e);
            return;
        }
        if (!operacionActiva) return;
        const op = operacionActiva;
        if (op.modo === 'move') {
            const dx = e.clientX - op.startClientX;
            const dy = e.clientY - op.startClientY;
            const newX = clamp(op.origRect.x + dx, op.bounds.minX, Math.max(op.bounds.minX, op.bounds.maxX - op.origRect.w));
            const newY = clamp(op.origRect.y + dy, op.bounds.minY, Math.max(op.bounds.minY, op.bounds.maxY - op.origRect.h));
            op.currentRect = { x: newX, y: newY, w: op.origRect.w, h: op.origRect.h };
            aplicarRectACaja(op.boxEl, op.currentRect);
        } else if (op.modo === 'resize') {
            op.currentRect = calcularRectRedimensionado(op, e.clientX, e.clientY, e.shiftKey);
            aplicarRectACaja(op.boxEl, op.currentRect);
        }
    }

    function _onDocMouseUpMover() {
        if (window.rotacionLibreActiva && rotacionLibreTarget && rotacionLibreTarget.arrastrando) {
            finalizarRotacionLibre(true);
            return;
        }
        if (!operacionActiva) return;
        const op = operacionActiva;
        operacionActiva = null;
        if (op.boxEl) op.boxEl.classList.remove('manipulando');
        setEstadoManipulacion(false);
        window.LiraEditorCursores?.setEstadoArrastreCursorEditor(false);

        const deltaMax = Math.max(
            Math.abs(op.currentRect.x - op.origRect.x),
            Math.abs(op.currentRect.y - op.origRect.y),
            Math.abs(op.currentRect.w - op.origRect.w),
            Math.abs(op.currentRect.h - op.origRect.h)
        );
        if (deltaMax <= 1.0) return;

        const nuevoBbox = proyectarCanvasAPdf(op.currentRect);
        if (op.modo === 'move') {
            ejecutarMoverElemento(op.el, nuevoBbox);
        } else if (op.modo === 'resize') {
            ejecutarRedimensionarElemento(op.el, nuevoBbox);
        }
    }

    function _manejarEscapeMover(e) {
        if (window.rotacionLibreActiva) {
            e.preventDefault();
            e.stopPropagation();
            finalizarRotacionLibre(false);
            return;
        }
        if (typeof window.cerrarMenuContextualElementos === 'function') {
            window.cerrarMenuContextualElementos();
        }
        seleccionarElementoMover(null);
    }

    function _onDocKeyDownMover(e) {
        if (!window.modoMoverElementosActivo || esContextoEditableConFoco(e)) return;

        if (e.key === 'Escape') {
            _manejarEscapeMover(e);
            return;
        }

        if (e.key === 'Delete' || e.key === 'Backspace') {
            const elSel = obtenerElementoPorId(elementoSeleccionadoId);
            if (!elSel) return;
            e.preventDefault();
            e.stopPropagation();
            eliminarElementoMover(elSel);
            return;
        }

        const esUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey;
        if (esUndo && e.key && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            e.stopPropagation();
            ejecutarDeshacerMoverElementos();
        }
    }

    function registrarListenersGlobales() {
        if (listenersInicializados) return;
        listenersInicializados = true;

        const layer = asegurarCapaMoverElementos();
        if (layer) {
            layer.addEventListener('mousedown', (e) => _onLayerMouseDownMover(e, layer));
        }
        document.addEventListener('mousemove', _onDocMouseMoveMover);
        document.addEventListener('mouseup', _onDocMouseUpMover);
        document.addEventListener('pointerup', _onDocMouseUpMover);
        document.addEventListener('pointercancel', _onDocMouseUpMover);
        document.addEventListener('keydown', _onDocKeyDownMover);
        window.addEventListener('resize', () => {
            if (window.modoMoverElementosActivo) reproyectarElementosMover();
        });
    }

    function instalarHookDibujar() {
        if (hookDibujarInstalado) return;
        if (typeof window.dibujar === 'function' && !window.dibujar._liraMoverWrapped) {
            const originalDibujar = window.dibujar;
            window.dibujar = function (...args) {
                const res = originalDibujar.apply(this, args);
                if (window.modoMoverElementosActivo) {
                    requestAnimationFrame(() => reproyectarElementosMover());
                }
                return res;
            };
            window.dibujar._liraMoverWrapped = true;
            hookDibujarInstalado = true;
        }
    }

    function toggleModoMoverElementos(activo) {
        const nuevoEstado = (typeof activo === 'boolean') ? activo : !window.modoMoverElementosActivo;
        window.modoMoverElementosActivo = nuevoEstado;

        actualizarBotonesUI(nuevoEstado);

        if (typeof window.actualizarEstadoInteractivoCapaSoloLectura === 'function') {
            window.actualizarEstadoInteractivoCapaSoloLectura();
        }
        window.LiraEditorCursores?.sincronizarCursorVisor?.();

        if (nuevoEstado) {
            desactivarOtrosModos();
            registrarListenersGlobales();
            instalarHookDibujar();

            const layer = asegurarCapaMoverElementos();
            if (layer) {
                layer.classList.add('activo');
                ajustarDimensionesCapa(layer);
            }

            if (obtenerRutaPdf() && typeof datosPagina !== 'undefined' && datosPagina) {
                cargarYRenderizarElementosMover();
            }
        } else {
            limpiarEstadoMoverElementos();
            const layer = document.getElementById(LAYER_ID);
            if (layer) {
                layer.classList.remove('activo');
                layer.style.width = '';
                layer.style.height = '';
            }
        }
    }


    window._LiraMoverInterno = {
        getSeleccionId: () => elementoSeleccionadoId,
        setSeleccionId: (v) => { elementoSeleccionadoId = v; },
        setPendiente: (v) => { pendienteSeleccion = v; },
        getMutacion: () => mutacionEnCurso,
        setMutacion: (v) => { mutacionEnCurso = v; },
        getRotacionTarget: () => rotacionLibreTarget,
        setRotacionTarget: (v) => { rotacionLibreTarget = v; },
        setEstadoManipulacion,
        seleccionarElementoMover,
        mostrarAvisoToast,
        cargarYRenderizarElementosMover,
        renderizarElementosDesdeCache
    };

    window.toggleModoMoverElementos = toggleModoMoverElementos;
    window.cargarYRenderizarElementosMover = cargarYRenderizarElementosMover;
    window.reproyectarElementosMover = reproyectarElementosMover;
    window.limpiarCapaMoverElementos = limpiarCapaMoverElementos;
    window.limpiarEstadoMoverElementos = limpiarEstadoMoverElementos;
    window.seleccionarElementoPendienteMover = seleccionarElementoPendienteMover;
})();
