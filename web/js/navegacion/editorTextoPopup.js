// ==========================================================================
// 🪟 EDITOR DE TEXTO PDF - POPUP FLOTANTE, BARRA DE FORMATO Y GUARDADO
// ==========================================================================

function _crearDOMPopupEditorTexto(rectVisual, metaInicial) {
    const { familiaInicial, tamanoInicial, colorInicial, spansIniciales } = metaInicial;
    const primero = spansIniciales[0] || {};
    const containerRect = document.getElementById('visor-container').getBoundingClientRect();

    const editor = document.createElement('div');
    editor.id = 'lira-editor-popup';
    editor.className = 'editor-wrapper';
    Object.assign(editor.style, {
        left: Math.min(rectVisual.x, containerRect.width - 620) + 'px',
        top: Math.max(10, rectVisual.y - 36) + 'px',
        width: Math.max(620, rectVisual.w + 24) + 'px',
        height: Math.max(200, rectVisual.h + 64) + 'px',
        maxWidth: (containerRect.width - 20) + 'px',
        maxHeight: (containerRect.height - 20) + 'px'
    });

    const barra = document.createElement('div');
    barra.className = 'barra-superior';

    const handle = document.createElement('div');
    handle.className = 'drag-handle';
    handle.title = 'Arrastrar para mover';

    const toolbar = document.createElement('div');
    toolbar.className = 'editor-toolbar';
    Object.assign(toolbar.style, {
        display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 6px',
        background: '#21262d', borderBottom: '1px solid #30363d', flexShrink: '0'
    });

    const selFuente = document.createElement('select');
    selFuente.className = 'editor-font-family';
    selFuente.title = 'Familia tipográfica';
    selFuente.style.maxWidth = '175px';

    const btnDescargarFuente = document.createElement('button');
    btnDescargarFuente.type = 'button';
    btnDescargarFuente.className = 'editor-font-download-btn';
    btnDescargarFuente.title = 'Descargar e instalar esta familia tipográfica';
    btnDescargarFuente.innerHTML = '⬇ Instalar';
    btnDescargarFuente.onmousedown = (e) => e.preventDefault();

    const familiasEnBloque = [familiaInicial, ...spansIniciales.map(s => s.fuente)];
    poblarSelectFuentesEditor(selFuente, familiasEnBloque, primero.fuente || familiaInicial);

    const inpTamano = document.createElement('input');
    inpTamano.type = 'number';
    inpTamano.className = 'editor-font-size';
    inpTamano.value = Number(primero.tamano || tamanoInicial).toFixed(1);
    inpTamano.min = '4';
    inpTamano.max = '72';
    inpTamano.step = '0.5';
    inpTamano.style.width = '55px';
    inpTamano.title = 'Tamaño (pt)';

    const inpColor = document.createElement('input');
    inpColor.type = 'color';
    inpColor.className = 'editor-font-color';
    inpColor.value = primero.color || colorInicial;
    inpColor.title = 'Color de fuente';

    const btnColorApply = document.createElement('button');
    btnColorApply.type = 'button';
    btnColorApply.className = 'editor-format-btn color-apply';
    btnColorApply.innerHTML = 'A';
    btnColorApply.title = 'Aplicar color a selección o span activo';
    Object.assign(btnColorApply.style, {
        fontSize: '11px', fontWeight: '700', width: '28px', height: '24px', borderRadius: '3px', cursor: 'pointer'
    });
    btnColorApply.onmousedown = (e) => e.preventDefault();
    actualizarContrasteBotonColor(btnColorApply, inpColor.value);

    const btnBold = createFormatBtn('B', 'bold', 'Negrita (Ctrl+B)', Boolean(primero.negrita));
    const btnItalic = createFormatBtn('I', 'italic', 'Cursiva (Ctrl+I)', Boolean(primero.cursiva));
    const btnUnderline = createFormatBtn('U', 'underline', 'Subrayado (Ctrl+U)', Boolean(primero.subrayado));
    [btnBold, btnItalic, btnUnderline].forEach(b => { b.onmousedown = (e) => e.preventDefault(); });

    const btnG = document.createElement('button');
    btnG.className = 'btn-guardar';
    btnG.innerText = 'Guardar';
    btnG.style.marginLeft = 'auto';

    const btnCancel = document.createElement('button');
    btnCancel.className = 'btn-cancelar';
    btnCancel.innerText = 'Cancelar';
    Object.assign(btnCancel.style, {
        marginLeft: '4px', background: '#da3633', border: '1px solid #f85149', color: 'white',
        borderRadius: '4px', padding: '2px 10px', fontSize: '11px', fontWeight: '600',
        cursor: 'pointer', display: 'none'
    });

    [selFuente, btnDescargarFuente, inpTamano, inpColor, btnColorApply, btnBold, btnItalic, btnUnderline]
        .forEach(el => toolbar.appendChild(el));
    [handle, toolbar, btnG, btnCancel].forEach(el => barra.appendChild(el));

    const editorArea = document.createElement('div');
    editorArea.id = 'editor-contenteditable';
    editorArea.className = 'editor-contenteditable';
    editorArea.contentEditable = 'true';
    editorArea.spellcheck = false;
    Object.assign(editorArea.style, {
        flex: '1', padding: '10px', lineHeight: '1.5', overflow: 'auto',
        outline: 'none', whiteSpace: 'pre-wrap', wordBreak: 'break-word'
    });
    editorArea.dataset.fontFamily = selFuente.value;
    editorArea.dataset.fontSize = inpTamano.value;
    editorArea.dataset.fontColor = inpColor.value;

    const tooltip = document.createElement('div');
    tooltip.className = 'editor-tooltip';

    editor.appendChild(barra);
    editor.appendChild(editorArea);
    editor.appendChild(tooltip);

    return {
        editor, handle, selFuente, btnDescargarFuente, inpTamano, inpColor, btnColorApply,
        btnBold, btnItalic, btnUnderline, btnG, btnCancel, editorArea, tooltip, familiasEnBloque
    };
}

function _actualizarBotonDescargaFuenteEditor(ctx) {
    const info = buscarInfoFuenteCatalogo(ctx.selFuente.value);
    if (info && !info.instalada && info.descargable) {
        ctx.btnDescargarFuente.style.display = 'inline-flex';
        ctx.btnDescargarFuente.disabled = false;
        ctx.btnDescargarFuente.innerHTML = `⬇ Instalar ${info.familia}`;
    } else {
        ctx.btnDescargarFuente.style.display = 'none';
    }
}

function _actualizarTooltipEditor(ctx, metaOverride = null) {
    const m = metaOverride || ctx.estiloDefaultActual();
    const famLimpia = limpiarNombreFuenteJS(m.fuente || ctx.selFuente.value || ctx.familiaInicial);
    const info = buscarInfoFuenteCatalogo(famLimpia);
    const estadoFuente = (info && !info.instalada) ? ' (Descargable)' : '';
    const flagsTxt = [m.negrita ? 'B' : '', m.cursiva ? 'I' : '', m.subrayado ? 'U' : ''].filter(Boolean).join(' ');
    const sufFlags = flagsTxt ? ` | ${flagsTxt}` : '';
    ctx.tooltip.innerText = `Fuente: ${famLimpia}${estadoFuente} | Tamaño: ${Number(m.tamano).toFixed(1)}pt | Color: ${normalizarColorHex(m.color).toUpperCase()}${sufFlags}`;
}

async function _descargarFuenteDesdeEditor(ctx) {
    const fam = limpiarNombreFuenteJS(ctx.selFuente.value);
    if (!fam || typeof eel === 'undefined' || typeof eel.descargar_fuente_editor !== 'function') return;

    ctx.btnDescargarFuente.disabled = true;
    ctx.btnDescargarFuente.innerHTML = '⏳ Descargando...';
    try {
        const res = await eel.descargar_fuente_editor(fam)();
        if (res && res.success) {
            await cargarCatalogoFuentesEditor(true);
            const spansActuales = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
            const fams = [fam, ...ctx.familiasEnBloque, ...spansActuales.map(s => s.fuente)];
            poblarSelectFuentesEditor(ctx.selFuente, fams, res.familia || fam);
            _actualizarBotonDescargaFuenteEditor(ctx);
            _actualizarTooltipEditor(ctx);
            if (typeof mostrarToastLira === 'function') {
                mostrarToastLira(`Tipografía "${res.familia || fam}" instalada.`);
            }
        } else {
            const msg = (res && res.error) ? res.error : 'No se pudo descargar la tipografía.';
            if (typeof liraAlert === 'function') await liraAlert(msg, 'advertencia');
            _actualizarBotonDescargaFuenteEditor(ctx);
        }
    } catch (err) {
        console.error('[Editor] Error descargando fuente:', err);
        _actualizarBotonDescargaFuenteEditor(ctx);
    }
}

function _obtenerRangoValidoEditor(ctx) {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
        const r = sel.getRangeAt(0);
        if (ctx.editorArea.contains(r.commonAncestorContainer)) {
            ctx.ultimoRangoSeleccion = r.cloneRange();
            return ctx.ultimoRangoSeleccion;
        }
    }
    if (ctx.ultimoRangoSeleccion && ctx.editorArea.contains(ctx.ultimoRangoSeleccion.commonAncestorContainer)) {
        return ctx.ultimoRangoSeleccion;
    }
    return null;
}

function _sincronizarBarraConCursorEditor(ctx) {
    if (ctx.sincronizandoToolbar) return;
    const r = _obtenerRangoValidoEditor(ctx);
    if (!r) return;
    const sp = _obtenerSpanActivoDesdeRangoEditor(ctx.editorArea, r);
    if (!sp) return;

    ctx.sincronizandoToolbar = true;
    try {
        const meta = leerMetaDeSpanDOM(sp, ctx.estiloDefaultActual());
        seleccionarFamiliaEnSelect(ctx.selFuente, meta.fuente);
        _actualizarBotonDescargaFuenteEditor(ctx);
        if (document.activeElement !== ctx.inpTamano) {
            ctx.inpTamano.value = Number(meta.tamano).toFixed(1);
        }
        ctx.inpColor.value = meta.color;
        actualizarContrasteBotonColor(ctx.btnColorApply, meta.color);
        ctx.btnBold.classList.toggle('activo', Boolean(meta.negrita));
        ctx.btnItalic.classList.toggle('activo', Boolean(meta.cursiva));
        ctx.btnUnderline.classList.toggle('activo', Boolean(meta.subrayado));
        ctx.editorArea.dataset.fontFamily = meta.fuente;
        ctx.editorArea.dataset.fontSize = String(meta.tamano);
        ctx.editorArea.dataset.fontColor = meta.color;
        _actualizarTooltipEditor(ctx, meta);
    } finally {
        ctx.sincronizandoToolbar = false;
    }
}

function _aplicarCambioDeEstiloEditor(ctx, mutadorFn) {
    const range = _obtenerRangoValidoEditor(ctx);
    const fallback = ctx.estiloDefaultActual();
    const offsets = range ? obtenerOffsetsSeleccionEnEditor(ctx.editorArea, range) : null;
    const segmentos = extraerSegmentosPlanos(ctx.editorArea, fallback);

    if (offsets && offsets.end > offsets.start && segmentos.length > 0) {
        const partidos = _dividirSegmentosPorSeleccion(segmentos, offsets.start, offsets.end);
        const cambios = mutadorFn(partidos.filter(p => p.enSeleccion));
        const actualizados = partidos.map(p => p.enSeleccion ? { ...p, ...cambios } : p);
        renderizarSegmentosEnEditor(ctx.editorArea, actualizados, { ...fallback, ...cambios });
        ctx.editorArea.focus();
        ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, offsets.start, offsets.end);
    } else {
        const spActivo = _obtenerSpanActivoDesdeRangoEditor(ctx.editorArea, range);
        if (spActivo) {
            const metaActual = leerMetaDeSpanDOM(spActivo, fallback);
            _aplicarMetaASpanDOM(spActivo, { ...metaActual, ...mutadorFn([metaActual]) });
            if (offsets) {
                ctx.editorArea.focus();
                ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, offsets.start, offsets.start);
            }
        } else {
            const nuevoMeta = { ...fallback, ...mutadorFn([fallback]), texto: '' };
            renderizarSegmentosEnEditor(ctx.editorArea, [nuevoMeta], nuevoMeta);
        }
    }

    actualizarContrasteEditor(ctx.editorArea, ctx.inpColor.value);
    _sincronizarBarraConCursorEditor(ctx);
    ctx.evaluarCambiosPendientes();
}

function _construirPayloadGuardarEditor(ctx) {
    const rectNewVisual = {
        x: parseFloat(ctx.editor.style.left),
        y: parseFloat(ctx.editor.style.top) + 32,
        w: parseFloat(ctx.editor.style.width),
        h: parseFloat(ctx.editor.style.height) - 32
    };
    const fallback = ctx.estiloDefaultActual();
    const spansSerializados = extraerSegmentosPlanos(ctx.editorArea, fallback).map(seg => ({
        texto: seg.texto,
        fuente: seg.fuente,
        fuente_limpia: seg.fuente,
        tamano: Number(seg.tamano) || fallback.tamano,
        color: normalizarColorHex(seg.color),
        negrita: Boolean(seg.negrita),
        cursiva: Boolean(seg.cursiva),
        subrayado: Boolean(seg.subrayado)
    }));
    const spanDom = spansSerializados.find(s => s.texto.trim().length > 0) || fallback;
    const flags = (spanDom.negrita ? 16 : 0) | (spanDom.cursiva ? 2 : 0);

    return {
        id: ctx.bloquePdf.id,
        bbox: pdfRectFromCanvas(rectNewVisual),
        bbox_original: ctx.bloquePdf.bbox,
        texto: spansSerializados.map(s => s.texto).join(''),
        fuente: spanDom.fuente || ctx.selFuente.value,
        flags,
        tamano: Number(spanDom.tamano) || parseFloat(ctx.inpTamano.value) || 12,
        color: hexToRgbPdf(spanDom.color || ctx.inpColor.value),
        spans: spansSerializados
    };
}

async function _guardarCambiosEditorTexto(ctx) {
    const datosEnvio = _construirPayloadGuardarEditor(ctx);
    const restaurarBotones = () => {
        ctx.btnG.innerText = 'Guardar';
        ctx.btnG.disabled = false;
        ctx.btnCancel.disabled = false;
    };

    ctx.btnG.innerText = '...';
    ctx.btnG.disabled = true;
    ctx.btnCancel.disabled = true;

    try {
        const r = await eel.editar_texto_pdf(rutaPDFActual, paginaActual, datosEnvio)();
        if (r.success) {
            ctx.hasUnsavedChanges = false;
            cerrarEditorTexto();
            if (typeof cargarPagina === 'function') await cargarPagina(paginaActual);
            await renderizarBloquesEditor();
        } else {
            console.error("Error de edición:", r.error);
            if (typeof liraAlert === 'function') await liraAlert("Error guardando cambios.", "advertencia");
            restaurarBotones();
        }
    } catch (err) {
        console.error(err);
        restaurarBotones();
    }
}

function _vincularEventosBarraEditor(ctx) {
    ctx.btnDescargarFuente.onclick = (e) => {
        e.stopPropagation();
        _descargarFuenteDesdeEditor(ctx);
    };

    ctx.selFuente.addEventListener('change', () => {
        if (ctx.sincronizandoToolbar) return;
        const nuevaFam = limpiarNombreFuenteJS(ctx.selFuente.value);
        _actualizarBotonDescargaFuenteEditor(ctx);
        _aplicarCambioDeEstiloEditor(ctx, () => ({ fuente: nuevaFam }));
    });

    ctx.inpTamano.addEventListener('change', () => {
        if (ctx.sincronizandoToolbar) return;
        const nuevoTam = Math.max(4, Math.min(72, parseFloat(ctx.inpTamano.value) || ctx.tamanoInicial));
        ctx.inpTamano.value = nuevoTam.toFixed(1);
        _aplicarCambioDeEstiloEditor(ctx, () => ({ tamano: nuevoTam }));
    });

    const aplicarColor = () => {
        const nuevoColor = normalizarColorHex(ctx.inpColor.value);
        actualizarContrasteBotonColor(ctx.btnColorApply, nuevoColor);
        _aplicarCambioDeEstiloEditor(ctx, () => ({ color: nuevoColor }));
    };

    ctx.inpColor.addEventListener('input', () => {
        if (!ctx.sincronizandoToolbar) aplicarColor();
    });
    ctx.btnColorApply.addEventListener('click', () => {
        aplicarColor();
        ctx.btnColorApply.classList.add('activo');
        setTimeout(() => ctx.btnColorApply.classList.remove('activo'), 200);
    });

    [
        [ctx.btnBold, 'negrita'],
        [ctx.btnItalic, 'cursiva'],
        [ctx.btnUnderline, 'subrayado']
    ].forEach(([btn, prop]) => {
        btn.addEventListener('click', () => {
            _aplicarCambioDeEstiloEditor(ctx, (lista) => ({
                [prop]: !(lista.length > 0 && lista.every(s => Boolean(s[prop])))
            }));
        });
    });
}

function _manejarKeydownAreaEditor(e, ctx) {
    if (e.ctrlKey || e.metaKey) {
        const mapa = { b: ctx.btnBold, i: ctx.btnItalic, u: ctx.btnUnderline, s: ctx.btnG };
        const targetBtn = mapa[e.key.toLowerCase()] || (e.key === 'Enter' ? ctx.btnG : null);
        if (targetBtn) {
            e.preventDefault();
            targetBtn.click();
        }
    }
    if (e.key === 'Escape') {
        if (ctx.hasUnsavedChanges) ctx.btnCancel.click();
        else cerrarEditorTexto();
    }
}

function _manejarInputAreaEditor(ctx) {
    const tieneTextoSuelto = Array.from(ctx.editorArea.childNodes).some(
        n => n.nodeType === Node.TEXT_NODE && (n.nodeValue || '').length > 0
    );
    if (tieneTextoSuelto || ctx.editorArea.querySelectorAll('.editor-rich-span').length === 0) {
        const r = _obtenerRangoValidoEditor(ctx);
        const off = r ? obtenerOffsetsSeleccionEnEditor(ctx.editorArea, r) : null;
        const segs = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
        renderizarSegmentosEnEditor(ctx.editorArea, segs, ctx.estiloDefaultActual());
        if (off) ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, off.start, off.end);
    }
    actualizarContrasteEditor(ctx.editorArea, ctx.inpColor.value);
    ctx.evaluarCambiosPendientes();
}

function _vincularAccionesVentanaEditor(ctx) {
    ctx.btnG.onclick = (e) => {
        e.stopPropagation();
        _guardarCambiosEditorTexto(ctx);
    };

    ctx.btnCancel.onclick = async (e) => {
        e.stopPropagation();
        if (!ctx.hasUnsavedChanges || await liraConfirm('Hay cambios sin guardar. ¿Descartar y cerrar?', 'advertencia')) {
            cerrarEditorTexto();
        }
    };

    ctx.editor.addEventListener('contextmenu', async (e) => {
        if (ctx.editor.contains(e.target)) return;
        e.preventDefault();
        if (ctx.hasUnsavedChanges) {
            if (typeof liraAlert === 'function') await liraAlert('Hay cambios sin guardar. Usa "Guardar" o "Cancelar".', 'info');
        } else {
            cerrarEditorTexto();
        }
    });

    ctx.handle.onmousedown = (e) => {
        e.preventDefault();
        dragInfo = {
            el: ctx.editor,
            startX: e.clientX,
            startY: e.clientY,
            startLeft: parseFloat(ctx.editor.style.left) || 0,
            startTop: parseFloat(ctx.editor.style.top) || 0
        };
        document.addEventListener('mousemove', dragMouse);
        document.addEventListener('mouseup', dropMouse);
    };
}

function _vincularEventosAreaEditor(ctx) {
    editorSelectionChangeHandler = () => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const r = sel.getRangeAt(0);
        if (ctx.editorArea.contains(r.commonAncestorContainer)) {
            ctx.ultimoRangoSeleccion = r.cloneRange();
            _sincronizarBarraConCursorEditor(ctx);
        }
    };
    document.addEventListener('selectionchange', editorSelectionChangeHandler);

    ctx.editorArea.addEventListener('keyup', () => _sincronizarBarraConCursorEditor(ctx));
    ctx.editorArea.addEventListener('mouseup', () => _sincronizarBarraConCursorEditor(ctx));
    ctx.editorArea.addEventListener('keydown', (e) => _manejarKeydownAreaEditor(e, ctx));
    ctx.editorArea.addEventListener('input', () => _manejarInputAreaEditor(ctx));
    _vincularAccionesVentanaEditor(ctx);
}

function abrirEditorTexto(bloquePdf, rectVisual) {
    cerrarEditorTexto();
    const capa = document.getElementById('lira-pdf-text-editor-layer');
    if (!capa) return;

    const metaInicial = _construirSpansInicialesEditor(bloquePdf);
    const serializacionInicial = JSON.stringify(fusionarSegmentosContiguos(metaInicial.spansIniciales));
    const dom = _crearDOMPopupEditorTexto(rectVisual, metaInicial);

    const ctx = {
        ...metaInicial,
        ...dom,
        bloquePdf,
        hasUnsavedChanges: false,
        sincronizandoToolbar: false,
        ultimoRangoSeleccion: null
    };

    ctx.estiloDefaultActual = () => ({
        fuente: limpiarNombreFuenteJS(ctx.selFuente.value || ctx.familiaInicial),
        tamano: Math.max(4, parseFloat(ctx.inpTamano.value) || ctx.tamanoInicial),
        color: normalizarColorHex(ctx.inpColor.value || ctx.colorInicial),
        negrita: ctx.btnBold.classList.contains('activo'),
        cursiva: ctx.btnItalic.classList.contains('activo'),
        subrayado: ctx.btnUnderline.classList.contains('activo')
    });

    ctx.evaluarCambiosPendientes = () => {
        const actualSerial = JSON.stringify(extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual()));
        ctx.hasUnsavedChanges = actualSerial !== serializacionInicial;
        ctx.btnG.innerText = ctx.hasUnsavedChanges ? 'Guardar cambios' : 'Guardar';
        ctx.btnG.style.background = ctx.hasUnsavedChanges ? '#238636' : '';
        ctx.btnCancel.style.display = ctx.hasUnsavedChanges ? 'inline-block' : 'none';
    };

    renderizarSegmentosEnEditor(ctx.editorArea, ctx.spansIniciales, ctx.estiloDefaultActual());
    actualizarContrasteEditor(ctx.editorArea, ctx.inpColor.value);

    cargarCatalogoFuentesEditor(false).then(() => {
        const actual = ctx.selFuente.value || ctx.spansIniciales[0]?.fuente || ctx.familiaInicial;
        poblarSelectFuentesEditor(ctx.selFuente, ctx.familiasEnBloque, actual);
        _actualizarBotonDescargaFuenteEditor(ctx);
        _actualizarTooltipEditor(ctx);
    });

    _vincularEventosBarraEditor(ctx);
    _vincularEventosAreaEditor(ctx);
    _actualizarTooltipEditor(ctx, ctx.spansIniciales[0]);
    capa.appendChild(ctx.editor);

    setTimeout(() => {
        ctx.editorArea.focus();
        const range = document.createRange();
        range.selectNodeContents(ctx.editorArea);
        range.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        ctx.ultimoRangoSeleccion = range.cloneRange();
        _sincronizarBarraConCursorEditor(ctx);
    }, 50);
}

// Helpers para botones de formato
function createFormatBtn(text, className, title, active) {
    let btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `editor-format-btn ${className}` + (active ? ' activo' : '');
    btn.innerText = text;
    btn.title = title;
    btn.style.fontWeight = className === 'bold' ? 'bold' : 'normal';
    btn.style.fontStyle = className === 'italic' ? 'italic' : 'normal';
    btn.style.textDecoration = className === 'underline' ? 'underline' : 'none';
    btn.style.width = '28px';
    btn.style.height = '24px';
    btn.style.fontSize = '11px';
    btn.style.padding = '0';
    btn.style.background = '#2d333b';
    btn.style.border = '1px solid #3d444d';
    btn.style.borderRadius = '3px';
    btn.style.color = '#e6edf3';
    btn.style.cursor = 'pointer';
    return btn;
}

function dragMouse(e) {
    if (!dragInfo) return;
    const dx = e.clientX - dragInfo.startX;
    const dy = e.clientY - dragInfo.startY;
    dragInfo.el.style.left = (dragInfo.startLeft + dx) + 'px';
    dragInfo.el.style.top = (dragInfo.startTop + dy) + 'px';
}

function dropMouse(e) {
    dragInfo = null;
    document.removeEventListener('mousemove', dragMouse);
    document.removeEventListener('mouseup', dropMouse);
}

function cerrarEditorTexto() {
    if (editorSelectionChangeHandler) {
        document.removeEventListener('selectionchange', editorSelectionChangeHandler);
        editorSelectionChangeHandler = null;
    }
    const editor = document.getElementById('lira-editor-popup');
    if (editor) editor.remove();
}
