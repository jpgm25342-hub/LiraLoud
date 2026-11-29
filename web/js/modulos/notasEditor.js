// ==========================================================================
// 📝 NOTAS - EDITOR RICO, FORMATO, ACCIONES IA Y CARPETA
// ==========================================================================

window._ultimaSeleccionNotas = window._ultimaSeleccionNotas || {};

function _obtenerBloqueEnEditor(editor, node) {
    const BLOQUES = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'LI']);
    let cur = node;
    while (cur && cur !== editor) {
        if (cur.nodeType === 1 && BLOQUES.has(cur.tagName)) {
            return cur;
        }
        cur = cur.parentNode;
    }
    return null;
}

function _colocarCursorEnElemento(el, alFinal = true) {
    const sel = window.getSelection();
    if (!sel || !el) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(!alFinal);
    sel.removeAllRanges();
    sel.addRange(range);
}

const _BLOQUES_SEPARADORES_INLINE = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'UL', 'OL', 'BLOCKQUOTE']);

function _esCorteLineaInline(node) {
    return !node || node.nodeName === 'BR' || (node.nodeType === 1 && _BLOQUES_SEPARADORES_INLINE.has(node.tagName));
}

function _restaurarSeleccionGuardadaNota(editor) {
    const sel = window.getSelection();
    if ((!sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode)) && window._ultimaSeleccionNotas[editor.id]) {
        sel.removeAllRanges();
        sel.addRange(window._ultimaSeleccionNotas[editor.id].cloneRange());
    }
    return sel;
}

function _envolverLineaInlineEnTag(editor, anchor, targetTag) {
    let nodoBase = anchor;
    while (nodoBase && nodoBase.parentNode !== editor) nodoBase = nodoBase.parentNode;

    const nuevo = document.createElement(targetTag);
    if (!nodoBase || nodoBase.parentNode !== editor) {
        nuevo.innerHTML = '<br>';
        editor.appendChild(nuevo);
        return nuevo;
    }

    const inlineNodes = [nodoBase];
    let prev = nodoBase.previousSibling;
    while (!_esCorteLineaInline(prev)) { inlineNodes.unshift(prev); prev = prev.previousSibling; }
    let next = nodoBase.nextSibling;
    while (!_esCorteLineaInline(next)) { inlineNodes.push(next); next = next.nextSibling; }

    editor.insertBefore(nuevo, inlineNodes[0]);
    for (const n of inlineNodes) nuevo.appendChild(n);
    if (next && next.nodeName === 'BR') next.remove();
    return nuevo;
}

function _aplicarToggleEncabezado(editor, tagRaw) {
    const targetTag = String(tagRaw || 'H1').replace(/[<>]/g, '').toUpperCase();
    if (!['H1', 'H2', 'H3'].includes(targetTag)) return;

    const sel = _restaurarSeleccionGuardadaNota(editor);
    const estaVacio = !editor.childNodes.length
        || editor.innerHTML === '<br>'
        || (editor.textContent.trim() === '' && !editor.querySelector('h1,h2,h3,p,div'));
    if (estaVacio) {
        editor.innerHTML = '';
        const nuevo = document.createElement(targetTag);
        nuevo.innerHTML = '<br>';
        editor.appendChild(nuevo);
        _colocarCursorEnElemento(nuevo, false);
        return;
    }

    const anchor = (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) ? sel.anchorNode : editor.firstChild;
    const bloque = _obtenerBloqueEnEditor(editor, anchor);
    if (bloque) {
        const nuevo = document.createElement(bloque.tagName === targetTag ? 'P' : targetTag);
        nuevo.innerHTML = bloque.innerHTML || '<br>';
        bloque.parentNode.replaceChild(nuevo, bloque);
        _colocarCursorEnElemento(nuevo, true);
        return;
    }

    _colocarCursorEnElemento(_envolverLineaInlineEnTag(editor, anchor, targetTag), true);
}

// --- FORMATEO EN EDITOR ENRIQUECIDO Y ESTADOS ACTIVOS ---
function aplicarFormatoNota(comando, valor = null, targetEditorId = 'nota-editor-content') {
    const editor = document.getElementById(targetEditorId);
    if (!editor) return;
    editor.focus();

    if (comando === 'heading') {
        _aplicarToggleEncabezado(editor, valor);
    } else if (comando === 'highlight') {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
            const parent = sel.anchorNode?.parentElement;
            const tieneFondo = parent && (parent.style.backgroundColor || parent.tagName === 'MARK');
            if (tieneFondo) {
                document.execCommand('hiliteColor', false, 'transparent');
            } else {
                document.execCommand('hiliteColor', false, valor || '#fff3cd');
            }
        } else {
            document.execCommand('hiliteColor', false, valor || '#fff3cd');
        }
    } else {
        document.execCommand(comando, false, valor);
    }

    setTimeout(() => {
        actualizarEstadosFormato(targetEditorId);
    }, 15);
}

function actualizarEstadosFormato(targetEditorId = 'nota-editor-content') {
    const editor = document.getElementById(targetEditorId);
    const esRapida = targetEditorId === 'nota-rapida-editor-content';
    const sufijo = esRapida ? '-rapida' : '-general';

    const esBold = document.queryCommandState('bold');
    const esItalic = document.queryCommandState('italic');
    const esUnderline = document.queryCommandState('underline');
    const esStrike = document.queryCommandState('strikeThrough');

    const btnBold = document.getElementById(`btn-fmt-bold${sufijo}`);
    const btnItalic = document.getElementById(`btn-fmt-italic${sufijo}`);
    const btnUnderline = document.getElementById(`btn-fmt-underline${sufijo}`);
    const btnStrike = document.getElementById(`btn-fmt-strike${sufijo}`);

    if (btnBold) btnBold.classList.toggle('activo', !!esBold);
    if (btnItalic) btnItalic.classList.toggle('activo', !!esItalic);
    if (btnUnderline) btnUnderline.classList.toggle('activo', !!esUnderline);
    if (btnStrike) btnStrike.classList.toggle('activo', !!esStrike);

    const sel = window.getSelection();
    const bloque = (editor && sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode))
        ? _obtenerBloqueEnEditor(editor, sel.anchorNode)
        : null;
    const tagActual = bloque ? bloque.tagName : '';
    ['H1', 'H2', 'H3'].forEach(h => {
        const btnH = document.getElementById(`btn-fmt-${h.toLowerCase()}${sufijo}`);
        if (btnH) btnH.classList.toggle('activo', tagActual === h);
    });
}

// Enlazar listeners para detectar cursor y selección
document.addEventListener('selectionchange', () => {
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.id === 'nota-editor-content' || activeEl.id === 'nota-rapida-editor-content')) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && activeEl.contains(sel.anchorNode)) {
            window._ultimaSeleccionNotas[activeEl.id] = sel.getRangeAt(0).cloneRange();
        }
        actualizarEstadosFormato(activeEl.id);
    }
});

// --- MENÚ CONTEXTUAL DE IA PARA NOTAS ---
function toggleMenuIANota(tipo = 'rapida') {
    const menu = document.getElementById(`menu-ia-nota-${tipo}`);
    if (!menu) return;
    const estaAbierto = menu.style.display === 'flex';
    
    // Cerrar otros menús
    document.querySelectorAll('.menu-ia-nota-popup').forEach(m => m.style.display = 'none');
    
    if (!estaAbierto) {
        menu.style.display = 'flex';
    }
}

// Cerrar menús de IA al hacer clic fuera
document.addEventListener('click', (e) => {
    if (!e.target.closest('.notas-btn-ia') && !e.target.closest('.menu-ia-nota-popup')) {
        document.querySelectorAll('.menu-ia-nota-popup').forEach(m => m.style.display = 'none');
    }
});

function formatearMarkdownParaNotaHTML(textoMD) {
    if (!textoMD) return "";
    let html = textoMD
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Encabezados
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Negrita, Cursiva, Subrayado, Tachado
    html = html.replace(/\*\*(.*?)\*\*/gim, '<b>$1</b>');
    html = html.replace(/\*(.*?)\*/gim, '<i>$1</i>');
    html = html.replace(/__(.*?)__/gim, '<u>$1</u>');
    html = html.replace(/~~(.*?)~~/gim, '<s>$1</s>');

    // Listas con viñetas
    html = html.replace(/^\s*[-*]\s+(.*$)/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gim, '<ul>$1</ul>');
    html = html.replace(/<\/ul>\s*<ul>/gim, '');

    // Saltos de línea
    html = html.replace(/\n\n/g, '<br><br>').replace(/\n/g, '<br>');

    return html;
}

const _INSTRUCCIONES_IA_NOTA = {
    mejorar: "Mejora la redacción y claridad de este apunte, haciéndolo fluido, profesional y bien estructurado con viñetas limpias sin omitir ningún concepto clave.",
    ortografia: "Corrige minuciosamente todas las faltas de ortografía, acentuación, puntuación y concordancia gramatical de este apunte. Devuelve únicamente el texto corregido.",
    expandir: "Explica a fondo y complementa los conceptos clave de este apunte con definiciones claras y ejemplos didácticos para facilitar el estudio."
};

const _HTML_BOTON_IA_NOTA_DEFAULT = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3zM5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8L5 15z"/></svg><span>IA</span>';

async function _resolverInstruccionIANota(accion) {
    if (accion === 'custom') {
        const peticion = await liraPrompt("¿Qué deseas que la IA haga sobre esta nota?", "Resume los puntos principales", "editar");
        return (peticion && peticion.trim()) ? peticion.trim() : null;
    }
    return _INSTRUCCIONES_IA_NOTA[accion] || "";
}

function _restaurarBtnIANota(btnIA, textoOriginal) {
    if (!btnIA) return;
    btnIA.innerHTML = textoOriginal;
    btnIA.disabled = false;
}

async function _invocarIANotaBackend(textoNota, instruccion, accion) {
    if (typeof eel === 'undefined' || !eel.notas_procesar_con_ia) return null;
    const res = await eel.notas_procesar_con_ia(textoNota, instruccion, accion)();
    if (res && res.exito && res.resultado) return res.resultado;
    if (res && res.error) {
        console.warn("[Notas IA] Error al procesar con IA:", res.error);
        await liraAlert("Error de IA: " + res.error, "advertencia");
    }
    return null;
}

function _aplicarResultadoIANotaEnEditor(editor, accion, htmlResultado, esRapida) {
    if (accion === 'mejorar' || accion === 'ortografia') {
        editor.innerHTML = htmlResultado;
    } else if (accion === 'expandir') {
        editor.innerHTML = editor.innerHTML + `<br><hr><h3>💡 Explicación de Conceptos</h3>` + htmlResultado;
    } else {
        editor.innerHTML = editor.innerHTML + `<br><hr>` + htmlResultado;
    }
    if (!esRapida && window.notaSeleccionadaActual) {
        window.notaSeleccionadaActual.contenido = editor.innerHTML;
    }
}

async function ejecutarAccionIANota(accion, editorId, tituloInputId) {
    document.querySelectorAll('.menu-ia-nota-popup').forEach(m => m.style.display = 'none');

    const editor = document.getElementById(editorId);
    const esRapida = editorId === 'nota-rapida-editor-content';
    const btnIA = document.getElementById(esRapida ? 'btn-ia-nota-rapida' : 'btn-ia-nota-general');
    const textoNota = (editor?.innerText || editor?.textContent || '').trim();

    if (!textoNota) {
        await liraAlert("La nota está vacía. Escribe o dicta contenido para que la IA pueda trabajar sobre ella.", "info");
        return;
    }

    const instruccion = await _resolverInstruccionIANota(accion);
    if (instruccion === null) return;

    const textoBotonOriginal = btnIA ? btnIA.innerHTML : _HTML_BOTON_IA_NOTA_DEFAULT;
    if (btnIA) {
        btnIA.innerHTML = `⏳ Procesando...`;
        btnIA.disabled = true;
    }

    try {
        const textoGenerado = await _invocarIANotaBackend(textoNota, instruccion, accion);
        if (textoGenerado) {
            _aplicarResultadoIANotaEnEditor(editor, accion, formatearMarkdownParaNotaHTML(textoGenerado), esRapida);
            if (btnIA) btnIA.innerHTML = `✅ ¡Listo!`;
            setTimeout(() => _restaurarBtnIANota(btnIA, textoBotonOriginal), 1200);
        } else {
            await liraAlert("No se pudo procesar la nota con la IA. Asegúrate de tener Ollama activo o una API Key configurada en Ajustes > Inteligencia Artificial.", "ia");
            _restaurarBtnIANota(btnIA, textoBotonOriginal);
        }
    } catch (e) {
        console.error('[Notas IA] Error al procesar nota con IA:', e);
        await liraAlert("Error al procesar con IA: " + e.message, "error");
        _restaurarBtnIANota(btnIA, textoBotonOriginal);
    }
}



// --- CONFIGURACIÓN DE CARPETA OBSIDIAN / LOCAL ---
async function cambiarCarpetaNotasDialogo() {
    try {
        const res = await eel.notas_seleccionar_carpeta_dialogo(window.rutaNotasPersonalizada || "")();
        if (res && res.exito && res.ruta) {
            window.rutaNotasPersonalizada = res.ruta;
            if (typeof guardarTodosAjustes === 'function') {
                guardarTodosAjustes(false);
            }
            await cargarNotasDesdeBackend();
        }
    } catch(e) {
        console.error('[Notas] Error al cambiar carpeta de notas:', e);
    }
}

async function abrirCarpetaNotasExplorador() {
    try {
        await eel.notas_abrir_carpeta_explorador(window.rutaNotasPersonalizada || "")();
    } catch(e) {
        console.error('[Notas] Error al abrir carpeta de notas en explorador:', e);
    }
}
