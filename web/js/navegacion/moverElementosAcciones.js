/* LiraLoud
 * Submódulo "Mover elementos": mutaciones RPC (mover, redimensionar, reemplazar, rotar, eliminar, capa, deshacer)
 * y rotación libre interactiva. El estado compartido vive en moverElementos.js (window._LiraMoverInterno).
 */

(function () {
    const LAYER_ID = 'lira-mover-elementos-layer';
    const BADGE_ID = 'lira-mover-angulo-badge';

    const { clamp, obtenerPaginaIdx, obtenerRutaPdf } = window.LiraPdfEditorUtils;

    const I = () => window._LiraMoverInterno || {};
    const setEstadoManipulacion = (a) => I().setEstadoManipulacion(a);
    const seleccionarElementoMover = (id) => I().seleccionarElementoMover(id);
    const mostrarAvisoToast = (msg, tipo) => I().mostrarAvisoToast(msg, tipo);
    const cargarYRenderizarElementosMover = () => I().cargarYRenderizarElementosMover();
    const renderizarElementosDesdeCache = () => I().renderizarElementosDesdeCache();

    async function recargarPaginaTrasMutacion(pagIdx) {
        if (typeof cargarPagina === 'function') {
            await cargarPagina(pagIdx);
        }
        if (window.modoMoverElementosActivo) {
            await cargarYRenderizarElementosMover();
        }
    }

    async function _procesarRespuestaMutacionElementoPdf(cfg, res, pagIdx) {
        if (!res || res.cancelado) return;
        if (res.success) {
            if (cfg.limpiarSeleccion) {
                I().setSeleccionId(null);
                I().setPendiente(null);
            } else {
                I().setPendiente(cfg.construirSeleccion(res));
            }
            await recargarPaginaTrasMutacion(pagIdx);
            return;
        }
        mostrarAvisoToast(res.error || cfg.msgError, 'error');
        if (cfg.redibujarEnError) renderizarElementosDesdeCache();
    }

    async function _ejecutarMutacionElementoPdf(cfg) {
        if (!cfg.el || I().getMutacion()) return;
        if (cfg.soloImagen && cfg.el.tipo !== 'imagen') return;
        if (typeof eel === 'undefined' || typeof eel[cfg.rpcName] !== 'function') return;

        I().setMutacion(true);
        const pagIdx = obtenerPaginaIdx();
        try {
            const res = await cfg.invocar(obtenerRutaPdf(), pagIdx);
            await _procesarRespuestaMutacionElementoPdf(cfg, res, pagIdx);
        } catch (err) {
            console.error(cfg.logError, err);
            if (cfg.redibujarEnError) renderizarElementosDesdeCache();
        } finally {
            I().setMutacion(false);
        }
    }

    async function ejecutarMoverElemento(el, nuevoBbox) {
        return _ejecutarMutacionElementoPdf({
            el,
            rpcName: 'mover_elemento_pdf',
            invocar: (ruta, pagIdx) => eel.mover_elemento_pdf(ruta, pagIdx, el, nuevoBbox)(),
            construirSeleccion: (res) => ({ tipo: el.tipo, xref: res.xref || el.xref, bbox: res.bbox || nuevoBbox }),
            msgError: 'No se pudo mover el elemento.',
            logError: '[MoverElementos] Error moviendo elemento:',
            redibujarEnError: true
        });
    }

    async function ejecutarRedimensionarElemento(el, nuevoBbox) {
        return _ejecutarMutacionElementoPdf({
            el,
            rpcName: 'redimensionar_elemento_pdf',
            invocar: (ruta, pagIdx) => eel.redimensionar_elemento_pdf(ruta, pagIdx, el, nuevoBbox)(),
            construirSeleccion: (res) => ({ tipo: el.tipo, xref: res.xref || el.xref, bbox: res.bbox || nuevoBbox }),
            msgError: 'No se pudo redimensionar el elemento.',
            logError: '[MoverElementos] Error redimensionando elemento:',
            redibujarEnError: true
        });
    }

    async function reemplazarImagenElementoMover(el) {
        return _ejecutarMutacionElementoPdf({
            el,
            soloImagen: true,
            rpcName: 'reemplazar_imagen_pdf',
            invocar: async (ruta, pagIdx) => {
                let rutaImg = null;
                if (typeof eel.seleccionar_imagen_reemplazo === 'function') {
                    rutaImg = await eel.seleccionar_imagen_reemplazo()();
                    if (!rutaImg) return { cancelado: true };
                }
                return eel.reemplazar_imagen_pdf(ruta, pagIdx, el, rutaImg)();
            },
            construirSeleccion: (res) => ({ tipo: 'imagen', xref: res.xref || el.xref, bbox: res.bbox || el.bbox }),
            msgError: 'No se pudo reemplazar la imagen.',
            logError: '[MoverElementos] Error reemplazando imagen:'
        });
    }

    async function rotarImagenElementoMover(el, anguloGrados, absoluto = false) {
        return _ejecutarMutacionElementoPdf({
            el,
            soloImagen: true,
            rpcName: 'rotar_imagen_pdf',
            invocar: (ruta, pagIdx) => eel.rotar_imagen_pdf(ruta, pagIdx, el, anguloGrados, Boolean(absoluto))(),
            construirSeleccion: (res) => ({ tipo: 'imagen', xref: res.xref || el.xref, bbox: res.bbox || el.bbox }),
            msgError: 'No se pudo rotar la imagen.',
            logError: '[MoverElementos] Error rotando imagen:',
            redibujarEnError: true
        });
    }

    async function restablecerRotacionImagenMover(el) {
        return rotarImagenElementoMover(el, 0, true);
    }

    async function eliminarElementoMover(el) {
        return _ejecutarMutacionElementoPdf({
            el,
            rpcName: 'eliminar_elemento_pdf',
            invocar: (ruta, pagIdx) => eel.eliminar_elemento_pdf(ruta, pagIdx, el)(),
            limpiarSeleccion: true,
            msgError: 'No se pudo eliminar el elemento.',
            logError: '[MoverElementos] Error eliminando elemento:'
        });
    }

    async function cambiarCapaElementoMover(el, accion) {
        return _ejecutarMutacionElementoPdf({
            el,
            rpcName: 'cambiar_capa_elemento_rpc',
            invocar: (ruta, pagIdx) => eel.cambiar_capa_elemento_rpc(ruta, pagIdx, el, accion)(),
            construirSeleccion: (res) => ({ tipo: res.tipo || el.tipo, xref: res.xref || el.xref, bbox: res.bbox || el.bbox }),
            msgError: 'No se pudo cambiar la capa del elemento.',
            logError: '[MoverElementos] Error cambiando capa:'
        });
    }

    async function ejecutarDeshacerMoverElementos() {
        if (!window.modoMoverElementosActivo || I().getMutacion()) return;
        if (typeof eel === 'undefined' || typeof eel.deshacer_edicion_pdf !== 'function') return;

        I().setMutacion(true);
        try {
            if (typeof window.cerrarMenuContextualElementos === 'function') {
                window.cerrarMenuContextualElementos();
            }
            finalizarRotacionLibre(false);

            const res = await eel.deshacer_edicion_pdf(obtenerRutaPdf() || null)();
            if (res && res.success) {
                I().setSeleccionId(null);
                I().setPendiente(null);
                const pagDestino = (typeof res.pagina_idx === 'number' && res.pagina_idx >= 0)
                    ? res.pagina_idx
                    : obtenerPaginaIdx();
                await recargarPaginaTrasMutacion(pagDestino);
            } else if (res && res.error) {
                mostrarAvisoToast(res.error, 'info');
            }
        } catch (err) {
            console.error('[MoverElementos] Error al deshacer:', err);
        } finally {
            I().setMutacion(false);
        }
    }

    // --- ROTACIÓN LIBRE INTERACTIVA ---
    function actualizarBadgeAngulo(deg, clientX, clientY, snapped = false) {
        let badge = document.getElementById(BADGE_ID);
        if (!badge) {
            badge = document.createElement('div');
            badge.id = BADGE_ID;
            badge.className = 'mover-angulo-badge';
            document.body.appendChild(badge);
        }
        const angEntero = Math.round(deg);
        badge.textContent = `${angEntero}°`;
        badge.classList.toggle('snap-activo', Boolean(snapped));

        let left = clientX + 16;
        let top = clientY - 28;
        if (typeof clientX !== 'number' || typeof clientY !== 'number') {
            const box = I().getRotacionTarget()?.boxEl;
            if (box) {
                const br = box.getBoundingClientRect();
                left = br.left + br.width / 2 - 20;
                top = Math.max(10, br.top - 32);
            } else {
                left = 20;
                top = 20;
            }
        }
        badge.style.left = clamp(left, 8, window.innerWidth - 70) + 'px';
        badge.style.top = clamp(top, 8, window.innerHeight - 36) + 'px';
    }

    function removerBadgeAngulo() {
        const badge = document.getElementById(BADGE_ID);
        if (badge) badge.remove();
    }

    function iniciarArrastreRotacion(e) {
        const rotacionLibreTarget = I().getRotacionTarget();
        if (!rotacionLibreTarget || !rotacionLibreTarget.boxEl) return;
        const rect = rotacionLibreTarget.boxEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        rotacionLibreTarget.arrastrando = true;
        rotacionLibreTarget.cx = cx;
        rotacionLibreTarget.cy = cy;
        rotacionLibreTarget.startPointerAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
        rotacionLibreTarget.currentDeg = 0;
        rotacionLibreTarget.boxEl.classList.add('manipulando');
        setEstadoManipulacion(true);
        actualizarBadgeAngulo(0, e.clientX, e.clientY);
    }

    function iniciarRotacionLibreElemento(el) {
        if (!el || el.tipo !== 'imagen' || !window.modoMoverElementosActivo) return;
        finalizarRotacionLibre(false);

        seleccionarElementoMover(el.id);
        const layer = document.getElementById(LAYER_ID);
        const visor = document.getElementById('visor-container');
        const boxEl = layer ? layer.querySelector(`.mover-el-box[data-el-id="${CSS.escape(el.id)}"]`) : null;
        if (!layer || !boxEl) return;

        window.rotacionLibreActiva = true;
        layer.classList.add('mover-rotacion-libre-activa');
        if (visor) visor.classList.add('mover-rotacion-libre-activa');

        I().setRotacionTarget({
            el: el,
            boxEl: boxEl,
            arrastrando: false,
            cx: 0,
            cy: 0,
            startPointerAngle: 0,
            currentDeg: 0,
            totalDeg: Number(el.angulo_rotacion) || 0,
            snapped: false
        });
        actualizarBadgeAngulo(Number(el.angulo_rotacion) || 0);
    }

    function _aplicarResultadoRotacionLibre(target, confirmar) {
        if (target.boxEl) {
            target.boxEl.classList.remove('manipulando');
            setEstadoManipulacion(false);
        }
        if (confirmar && Math.abs(target.currentDeg) >= 0.5) {
            if (target.snapped && target.totalDeg === 0) {
                rotarImagenElementoMover(target.el, 0, true);
            } else {
                rotarImagenElementoMover(target.el, target.currentDeg);
            }
            return;
        }
        if (target.boxEl) target.boxEl.style.transform = '';
    }

    function finalizarRotacionLibre(confirmar) {
        const target = I().getRotacionTarget();
        const layer = document.getElementById(LAYER_ID);
        const visor = document.getElementById('visor-container');

        window.rotacionLibreActiva = false;
        I().setRotacionTarget(null);
        if (layer) layer.classList.remove('mover-rotacion-libre-activa');
        if (visor) visor.classList.remove('mover-rotacion-libre-activa');
        removerBadgeAngulo();

        if (!target) {
            setEstadoManipulacion(false);
            return;
        }
        _aplicarResultadoRotacionLibre(target, confirmar);
    }

    window._LiraMoverAcciones = {
        finalizarRotacionLibre,
        iniciarArrastreRotacion,
        actualizarBadgeAngulo,
        ejecutarMoverElemento,
        ejecutarRedimensionarElemento,
        eliminarElementoMover,
        ejecutarDeshacerMoverElementos
    };
    window.reemplazarImagenElementoMover = reemplazarImagenElementoMover;
    window.rotarImagenElementoMover = rotarImagenElementoMover;
    window.restablecerRotacionImagenMover = restablecerRotacionImagenMover;
    window.eliminarElementoMover = eliminarElementoMover;
    window.cambiarCapaElementoMover = cambiarCapaElementoMover;
    window.iniciarRotacionLibreElemento = iniciarRotacionLibreElemento;
    window.ejecutarDeshacerMoverElementos = ejecutarDeshacerMoverElementos;
})();
