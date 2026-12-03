/* LiraLoud
 * Módulo de Edición In-Place para PDFs (Estilo Acrobat Reader)
 */

window.modoEditorTextoActivo = false;
window.catalogoFuentesEditor = [];
let bloquesEditor = [];
let dragInfo = null;
let editorSelectionChangeHandler = null;

// Resize handler para recalcular overlays al cambiar tamaño de ventana
let editorResizeHandler = null;


const _MODOS_A_DESACTIVAR_EDITOR = [
    ['modoBorradorActivo', () => typeof toggleModoBorrador === 'function' && toggleModoBorrador(false)],
    ['modoSubrayadorActivo', () => typeof toggleModoSubrayador === 'function' && toggleModoSubrayador(false)],
    ['modoCuadroTextoActivo', () => typeof activarModoCuadroTexto === 'function' && activarModoCuadroTexto(false)],
    ['modoRecorteActivo', () => typeof toggleModoRecorteExtraccion === 'function' && toggleModoRecorteExtraccion(false)],
    ['modoMoverElementosActivo', () => typeof toggleModoMoverElementos === 'function' && toggleModoMoverElementos(false)],
    ['capturandoCorte', () => typeof toggleCapturaCorte === 'function' && toggleCapturaCorte(false)]
];

function _desactivarOtrosModosEditor() {
    _MODOS_A_DESACTIVAR_EDITOR.forEach(([flag, fn]) => {
        if (window[flag]) fn();
    });
    const chkLimites = document.getElementById('chk-dibujar-limites');
    if (chkLimites && chkLimites.checked) {
        chkLimites.checked = false;
        if (typeof toggleDibujoLimites === 'function') toggleDibujoLimites(false);
    }
}

function _actualizarBotonesUIEditorTexto(activo) {
    const btnGroup = document.getElementById('group-text-editor');
    if (btnGroup) btnGroup.classList.toggle('active', activo);
    const btn = document.getElementById('btn-text-editor');
    if (btn) {
        btn.classList.toggle('activo', activo);
        btn.classList.toggle('active', activo);
    }
    const btnZen = document.getElementById('btn-edit-pdf');
    if (btnZen) btnZen.classList.toggle('activo', activo);
    document.querySelectorAll('.zen-item-editor-texto').forEach(el => {
        el.classList.toggle('tool-active-underline', activo);
    });
    if (typeof window.actualizarEstadoInteractivoCapaSoloLectura === 'function') {
        window.actualizarEstadoInteractivoCapaSoloLectura();
    }
}

function toggleModoEditorTexto(activo) {
    console.log('[Editor] toggleModo activo=', activo);
    console.log('[Editor] rutaPDFActual=', typeof rutaPDFActual !== 'undefined' ? rutaPDFActual : 'NO DEFINIDA');
    console.log('[Editor] paginaActual=', typeof paginaActual !== 'undefined' ? paginaActual : 'NO DEFINIDA');
    window.modoEditorTextoActivo = activo;
    const capa = document.getElementById('lira-pdf-text-editor-layer');
    _actualizarBotonesUIEditorTexto(activo);
    window.LiraEditorCursores?.sincronizarCursorVisor?.();

    if (activo) {
        if (capa) capa.classList.add('activo');
        _desactivarOtrosModosEditor();
        if (typeof cargarCatalogoFuentesEditor === 'function') cargarCatalogoFuentesEditor(false);
        renderizarBloquesEditor();

        if (!editorResizeHandler) {
            editorResizeHandler = () => {
                if (window.modoEditorTextoActivo) {
                    if (typeof cargarCatalogoFuentesEditor === 'function') cargarCatalogoFuentesEditor(false);
                    renderizarBloquesEditor();
                }
            };
            window.addEventListener('resize', editorResizeHandler);
        }
    } else {
        if (capa) {
            capa.classList.remove('activo');
            capa.innerHTML = '';
        }
        cerrarEditorTexto();
        if (editorResizeHandler) {
            window.removeEventListener('resize', editorResizeHandler);
            editorResizeHandler = null;
        }
    }
}

async function renderizarBloquesEditor() {
    console.log('[Editor] Iniciando renderizarBloquesEditor');
    if (typeof rutaPDFActual === 'undefined' || !rutaPDFActual) { console.error('[Editor] Abortado: rutaPDFActual es inválida'); return; }
    const capa = document.getElementById('lira-pdf-text-editor-layer');
    if (!capa) return;
    capa.innerHTML = '';

    try {
        console.log('[Editor] Pidiendo bloques a python...');
        let res = await eel.obtener_bloques_texto_pagina(rutaPDFActual, paginaActual)();
        console.log('[Editor] Respuesta bloques:', res);
        if (res && res.success && res.bloques) {
            bloquesEditor = res.bloques;
            bloquesEditor.forEach(b => {
                let r = calcRectCanvas(b.bbox);
                console.log('[Editor] Rect calculado para span:', r);
                let div = document.createElement('div');
                div.className = 'bbox-overlay';
                // Usar área de clic ampliada para facilitar selección de textos pequeños
                div.style.left = r.clickX + 'px';
                div.style.top = r.clickY + 'px';
                div.style.width = r.clickW + 'px';
                div.style.height = r.clickH + 'px';
                // Guardar rect visual preciso para el editor
                div.dataset.visualX = r.x;
                div.dataset.visualY = r.y;
                div.dataset.visualW = r.w;
                div.dataset.visualH = r.h;

                
                div.addEventListener('mousemove', (e) => {
                    window.LiraEditorCursores?.aplicarCursorHoverBorde?.(div, e.clientX, e.clientY, 'text', 6);
                });
                div.addEventListener('mouseleave', () => {
                    div.style.cursor = '';
                });

                div.onclick = (e) => {
                    e.stopPropagation();
                    // Reconstruir rect visual preciso para el editor
                    const rectVisual = {
                        x: parseFloat(div.dataset.visualX),
                        y: parseFloat(div.dataset.visualY),
                        w: parseFloat(div.dataset.visualW),
                        h: parseFloat(div.dataset.visualH)
                    };
                    abrirEditorTexto(b, rectVisual);
                };
                
                capa.appendChild(div);
            });
        }
    } catch(e) {
        console.error("Error al obtener bloques para edición:", e);
    }
}

function _obtenerContextoProyeccionEditor() {
    const memPag = (typeof memoriaLayout !== 'undefined' && memoriaLayout) ? memoriaLayout[paginaActual.toString()] : null;
    const baseEscala = memPag?.escala || (typeof datosPagina !== 'undefined' && datosPagina?.factor_zoom) || 0;
    if (!baseEscala) return null;

    const wrapper = document.getElementById('pdf-crop-wrapper');
    const canvas = document.getElementById('lienzo-pdf');
    const container = document.getElementById('visor-container');
    if (!wrapper || !canvas || !container) return null;

    const sc = baseEscala * (typeof nivelZoomPDF !== 'undefined' ? nivelZoomPDF : 1.0);
    return { wrapper, canvas, container, sc };
}

function calcRectCanvas(bboxPdf) {
    const ctx = _obtenerContextoProyeccionEditor();
    if (!ctx) return { x: 0, y: 0, w: 0, h: 0 };

    const { wrapper, canvas, sc } = ctx;
    const x0 = bboxPdf[0] * sc;
    const y0 = bboxPdf[1] * sc;
    const w = Math.max(bboxPdf[2] * sc - x0, 1);
    const h = Math.max(bboxPdf[3] * sc - y0, 1);

    const visual = {
        x: wrapper.offsetLeft + canvas.offsetLeft + x0,
        y: wrapper.offsetTop + canvas.offsetTop + y0,
        w,
        h
    };

    const CLICK_MIN = 24;
    const clickW = Math.max(w, CLICK_MIN);
    const clickH = Math.max(h, CLICK_MIN);
    return {
        ...visual,
        clickX: visual.x + (w - clickW) / 2,
        clickY: visual.y + (h - clickH) / 2,
        clickW,
        clickH
    };
}

function pdfRectFromCanvas(rectVisual) {
    const ctx = _obtenerContextoProyeccionEditor();
    if (!ctx) return [0, 0, 0, 0];

    const { wrapper, canvas, container, sc } = ctx;
    const containerRect = container.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const canvasLeft = (typeof canvas.offsetLeft === 'number') ? canvas.offsetLeft : (parseFloat(canvas.style.left) || 0);
    const canvasTop = (typeof canvas.offsetTop === 'number') ? canvas.offsetTop : (parseFloat(canvas.style.top) || 0);

    const wrapperLeft = wrapperRect.left - containerRect.left + (container.scrollLeft || 0) - (container.clientLeft || 0);
    const wrapperTop = wrapperRect.top - containerRect.top + (container.scrollTop || 0) - (container.clientTop || 0);

    return [
        (rectVisual.x - wrapperLeft - canvasLeft) / sc,
        (rectVisual.y - wrapperTop - canvasTop) / sc,
        (rectVisual.x + rectVisual.w - wrapperLeft - canvasLeft) / sc,
        (rectVisual.y + rectVisual.h - wrapperTop - canvasTop) / sc
    ];
}

// Atajo global: Esc para cerrar editor si no hay cambios
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && window.modoEditorTextoActivo) {
        const editor = document.getElementById('lira-editor-popup');
        if (editor) {
            const btnCancel = editor.querySelector('.btn-cancelar');
            if (btnCancel && btnCancel.style.display !== 'none') {
                btnCancel.click();
            } else {
                cerrarEditorTexto();
            }
        } else {
            toggleModoEditorTexto(false);
        }
    }
});

// ==========================================
// MODO CUADRO DE TEXTO (Añadir nuevo texto)
// ==========================================

let modoCuadroTextoActivo = false;

function _salirModoCuadroTextoPorEvento(e) {
    if (!modoCuadroTextoActivo) return;
    if (e.type === 'keydown' && e.key !== 'Escape') return;
    if (e.type === 'pointerdown') {
        const target = e.target;
        if (target && (target.closest('#lira-pdf-text-editor-layer') || target.closest('#btn-add-text-box') || target.id === 'lienzo-pdf')) {
            return;
        }
    }
    toggleModoCuadroTexto(false);
}

function _gestionarListenersSalidaCuadroTexto(activo) {
    const fn = activo ? 'addEventListener' : 'removeEventListener';
    document[fn]('keydown', _salirModoCuadroTextoPorEvento);
    document[fn]('pointerdown', _salirModoCuadroTextoPorEvento);
}

function toggleModoCuadroTexto(activo) {
    modoCuadroTextoActivo = activo;
    const btn = document.getElementById('btn-add-text-box');
    const capa = document.getElementById('lira-pdf-text-editor-layer');
    
    if (btn) btn.classList.toggle('activo', activo);
    _gestionarListenersSalidaCuadroTexto(activo);
    
    if (activo) {
        if (capa) {
            capa.classList.add('activo', 'editor-editando-texto');
        }
        window.LiraEditorCursores?.aplicarModoCursorEditor('texto');
        
        // Desactivar modo editor si estaba activo
        if (window.modoEditorTextoActivo) {
            toggleModoEditorTexto(false);
        }
        
        // Listener para crear cuadro al hacer click en el PDF
        const canvas = document.getElementById('lienzo-pdf');
        if (canvas) {
            canvas.addEventListener('click', crearCuadroTextoEnClick);
        }
    } else {
        if (capa) {
            capa.classList.remove('activo', 'editor-editando-texto');
            capa.innerHTML = '';
        }
        window.LiraEditorCursores?.aplicarModoCursorEditor('navegacion');
        const canvas = document.getElementById('lienzo-pdf');
        if (canvas) {
            canvas.removeEventListener('click', crearCuadroTextoEnClick);
        }
    }
}

function crearCuadroTextoEnClick(e) {
    if (!modoCuadroTextoActivo) return;
    
    const canvas = document.getElementById('lienzo-pdf');
    const wrapper = document.getElementById('pdf-crop-wrapper');
    const container = document.getElementById('visor-container');
    const capa = document.getElementById('lira-pdf-text-editor-layer');
    
    if (!canvas || !wrapper || !container || !capa) return;
    
    // Coordenadas relativas al wrapper
    const wrapperRect = wrapper.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const canvasLeft = canvas.offsetLeft;
    const canvasTop = canvas.offsetTop;
    const wrapperLeft = wrapperRect.left - containerRect.left;
    const wrapperTop = wrapperRect.top - containerRect.top;
    
    // Posición del click en coordenadas del wrapper
    const clickX = e.clientX - containerRect.left - wrapperLeft - canvasLeft;
    const clickY = e.clientY - containerRect.top - wrapperTop - canvasTop;
    
    // Convertir a coordenadas PDF
    const sc = (memoriaLayout[paginaActual.toString()].escala || 1.0) * (typeof nivelZoomPDF !== 'undefined' ? nivelZoomPDF : 1.0);
    const pdfX = clickX / sc;
    const pdfY = clickY / sc;
    
    // Crear cuadro de texto inicial (100x50 puntos PDF)
    const anchoPdf = 100;
    const altoPdf = 50;
    const bbox = [pdfX, pdfY, pdfX + anchoPdf, pdfY + altoPdf];
    
    // Enviar al backend para crear el cuadro
    eel.crear_cuadro_texto_pdf(rutaPDFActual, paginaActual, bbox)()
        .then(res => {
            if (res.success) {
                // Recargar bloques
                if (typeof cargarCatalogoFuentesEditor === 'function') cargarCatalogoFuentesEditor(false);
        renderizarBloquesEditor();
            } else {
                console.error("Error creando cuadro:", res.error);
            }
        });
}
