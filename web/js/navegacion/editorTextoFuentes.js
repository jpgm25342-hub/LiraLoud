// ==========================================================================
// 🔤 EDITOR DE TEXTO PDF - CATÁLOGO DE FUENTES, COLORES Y SEGMENTOS RICOS
// ==========================================================================

function normalizarClaveFamiliaJS(nombre) {
    return String(nombre || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function limpiarNombreFuenteJS(nombreRaw) {
    if (!nombreRaw) return 'Helvetica';
    let s = String(nombreRaw).trim().replace(/^[A-Z]{6}\+/, '');
    const mapBase = {
        helv: 'Helvetica',
        hebo: 'Helvetica',
        heit: 'Helvetica',
        hebi: 'Helvetica',
        tiro: 'Times New Roman',
        tibo: 'Times New Roman',
        tiit: 'Times New Roman',
        tibi: 'Times New Roman',
        cour: 'Courier New',
        cobo: 'Courier New',
        coit: 'Courier New',
        cobi: 'Courier New',
        symb: 'Symbol',
        zadb: 'ZapfDingbats'
    };
    if (mapBase[s.toLowerCase()]) return mapBase[s.toLowerCase()];
    s = s.replace(/[-,](BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular|Roman|MediumItalic|Medium|SemiBoldItalic|SemiBold|LightItalic|Light|ExtraBold|Black|PSMT|MT)$/i, '');
    s = s.replace(/(PSMT|MT)$/i, '');
    s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s || 'Helvetica';
}

async function cargarCatalogoFuentesEditor(forzar = false) {
    if (!forzar && Array.isArray(window.catalogoFuentesEditor) && window.catalogoFuentesEditor.length > 0) {
        return window.catalogoFuentesEditor;
    }
    if (typeof eel !== 'undefined' && typeof eel.listar_fuentes_editor === 'function') {
        try {
            const res = await eel.listar_fuentes_editor()();
            if (res && res.success && Array.isArray(res.fuentes)) {
                window.catalogoFuentesEditor = res.fuentes;
                return window.catalogoFuentesEditor;
            }
        } catch (err) {
            console.warn('[Editor] Aviso al listar fuentes del backend:', err);
        }
    }
    if (!Array.isArray(window.catalogoFuentesEditor) || window.catalogoFuentesEditor.length === 0) {
        window.catalogoFuentesEditor = [
            { familia: 'Arial', clave: 'arial', instalada: true, descargable: false },
            { familia: 'Helvetica', clave: 'helvetica', instalada: true, descargable: false },
            { familia: 'Times New Roman', clave: 'timesnewroman', instalada: true, descargable: false },
            { familia: 'Courier New', clave: 'couriernew', instalada: true, descargable: false },
            { familia: 'Georgia', clave: 'georgia', instalada: true, descargable: false },
            { familia: 'Verdana', clave: 'verdana', instalada: true, descargable: false }
        ];
    }
    return window.catalogoFuentesEditor;
}

function buscarInfoFuenteCatalogo(nombreFamilia) {
    const clave = normalizarClaveFamiliaJS(nombreFamilia);
    if (!clave) return null;
    const lista = Array.isArray(window.catalogoFuentesEditor) ? window.catalogoFuentesEditor : [];
    return lista.find(f => (f.clave === clave) || (normalizarClaveFamiliaJS(f.familia) === clave)) || null;
}

function calcularLuminanciaHex(hexColor) {
    const rgb = hexToRgb255(hexColor);
    return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function hexToRgb255(hex) {
    if (!hex || typeof hex !== 'string') return [0, 0, 0];
    let clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
        clean = clean.split('').map(c => c + c).join('');
    }
    if (clean.length !== 6) return [0, 0, 0];
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return [
        Number.isFinite(r) ? r : 0,
        Number.isFinite(g) ? g : 0,
        Number.isFinite(b) ? b : 0
    ];
}

function normalizarColorHex(colorVal) {
    if (!colorVal) return '#000000';
    if (typeof colorVal === 'string') {
        const s = colorVal.trim();
        if (s.startsWith('#')) {
            if (s.length === 4) {
                return '#' + s.slice(1).split('').map(c => c + c).join('').toLowerCase();
            }
            return s.slice(0, 7).toLowerCase();
        }
        const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (m) {
            const r = Math.max(0, Math.min(255, parseInt(m[1], 10))).toString(16).padStart(2, '0');
            const g = Math.max(0, Math.min(255, parseInt(m[2], 10))).toString(16).padStart(2, '0');
            const b = Math.max(0, Math.min(255, parseInt(m[3], 10))).toString(16).padStart(2, '0');
            return `#${r}${g}${b}`;
        }
    }
    return rgbPdfToHex(colorVal).toLowerCase();
}

function actualizarContrasteBotonColor(btnColorApply, hexColor) {
    if (!btnColorApply) return;
    const hex = normalizarColorHex(hexColor);
    const lum = calcularLuminanciaHex(hex);
    btnColorApply.style.background = hex;
    if (lum > 165) {
        btnColorApply.style.color = '#0f172a';
        btnColorApply.style.borderColor = '#64748b';
        btnColorApply.style.textShadow = 'none';
    } else {
        btnColorApply.style.color = '#f8fafc';
        btnColorApply.style.borderColor = '#3d444d';
        btnColorApply.style.textShadow = '0 1px 1px rgba(0,0,0,0.45)';
    }
}

function actualizarContrasteEditor(editorArea, colorFallback = '#000000') {
    if (!editorArea) return;
    const spans = Array.from(editorArea.querySelectorAll('.editor-rich-span'));
    const colores = [];
    spans.forEach(sp => {
        if ((sp.textContent || '').replace(/\u200B/g, '').trim().length > 0) {
            colores.push(normalizarColorHex(sp.dataset.color || sp.style.color || colorFallback));
        }
    });
    if (colores.length === 0) {
        colores.push(normalizarColorHex(editorArea.dataset.fontColor || colorFallback));
    }

    const luminancias = colores.map(c => calcularLuminanciaHex(c));
    const tieneMuyClaro = luminancias.some(l => l > 180);
    const tieneMuyOscuro = luminancias.some(l => l < 80);
    const todosClaros = luminancias.every(l => l > 165);

    if (tieneMuyClaro && tieneMuyOscuro) {
        editorArea.style.background = '#64748b';
        editorArea.style.caretColor = '#f8fafc';
    } else if (todosClaros) {
        editorArea.style.background = '#1e293b';
        editorArea.style.caretColor = '#38bdf8';
    } else {
        editorArea.style.background = '#ffffff';
        editorArea.style.caretColor = '#0f172a';
    }
}

function poblarSelectFuentesEditor(selFuente, familiasExtra = [], seleccionActual = '') {
    if (!selFuente) return '';
    const catalogo = Array.isArray(window.catalogoFuentesEditor) ? window.catalogoFuentesEditor : [];
    const clavesCatalogo = new Set(catalogo.map(f => f.clave || normalizarClaveFamiliaJS(f.familia)));

    const extrasUnicas = [];
    const clavesExtras = new Set();
    familiasExtra.forEach(fam => {
        const limpia = limpiarNombreFuenteJS(fam);
        const clave = normalizarClaveFamiliaJS(limpia);
        if (limpia && clave && !clavesCatalogo.has(clave) && !clavesExtras.has(clave)) {
            clavesExtras.add(clave);
            extrasUnicas.push(limpia);
        }
    });

    selFuente.innerHTML = '';

    if (extrasUnicas.length > 0) {
        const grpPdf = document.createElement('optgroup');
        grpPdf.label = 'Detectadas en PDF';
        extrasUnicas.forEach(fam => {
            const opt = document.createElement('option');
            opt.value = fam;
            opt.textContent = `${fam} (En PDF)`;
            grpPdf.appendChild(opt);
        });
        selFuente.appendChild(grpPdf);
    }

    const instaladas = catalogo.filter(f => f.instalada);
    if (instaladas.length > 0) {
        const grpInst = document.createElement('optgroup');
        grpInst.label = 'Instaladas (Sistema / Local)';
        instaladas.forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.familia;
            opt.textContent = f.familia;
            grpInst.appendChild(opt);
        });
        selFuente.appendChild(grpInst);
    }

    const descargables = catalogo.filter(f => !f.instalada && f.descargable);
    if (descargables.length > 0) {
        const grpDesc = document.createElement('optgroup');
        grpDesc.label = 'Descargables (Catálogo)';
        descargables.forEach(f => {
            const opt = document.createElement('option');
            opt.value = f.familia;
            opt.textContent = `⬇ ${f.familia}`;
            grpDesc.appendChild(opt);
        });
        selFuente.appendChild(grpDesc);
    }

    return seleccionarFamiliaEnSelect(selFuente, seleccionActual);
}

function seleccionarFamiliaEnSelect(selFuente, nombreFamilia) {
    if (!selFuente) return 'Helvetica';
    const limpia = limpiarNombreFuenteJS(nombreFamilia || 'Helvetica');
    const claveBuscada = normalizarClaveFamiliaJS(limpia);
    const opciones = Array.from(selFuente.options);

    let match = opciones.find(o => o.value === limpia)
        || opciones.find(o => normalizarClaveFamiliaJS(o.value) === claveBuscada);

    if (!match && limpia) {
        let grpPdf = selFuente.querySelector('optgroup[label="Detectadas en PDF"]');
        if (!grpPdf) {
            grpPdf = document.createElement('optgroup');
            grpPdf.label = 'Detectadas en PDF';
            selFuente.insertBefore(grpPdf, selFuente.firstChild);
        }
        const opt = document.createElement('option');
        opt.value = limpia;
        opt.textContent = `${limpia} (En PDF)`;
        grpPdf.appendChild(opt);
        match = opt;
    }

    if (match) {
        selFuente.value = match.value;
        return match.value;
    }
    return selFuente.value || 'Helvetica';
}

function aplicarEstilosSpanDOM(span) {
    const fam = span.dataset.fuente || 'Helvetica';
    const tam = Math.max(4, parseFloat(span.dataset.tamano) || 12);
    const col = normalizarColorHex(span.dataset.color || '#000000');
    const neg = span.dataset.negrita === '1';
    const cur = span.dataset.cursiva === '1';
    const sub = span.dataset.subrayado === '1';

    span.style.fontFamily = getFontFamilyName(fam);
    span.style.fontSize = `${tam}px`;
    span.style.color = col;
    span.style.fontWeight = neg ? '700' : '400';
    span.style.fontStyle = cur ? 'italic' : 'normal';
    span.style.textDecoration = sub ? 'underline' : 'none';
}

function _aplicarMetaASpanDOM(span, meta) {
    span.dataset.fuente = limpiarNombreFuenteJS(meta.fuente_limpia || meta.fuente || 'Helvetica');
    span.dataset.tamano = String(Number(meta.tamano || 12));
    span.dataset.color = normalizarColorHex(meta.color || '#000000');
    span.dataset.negrita = meta.negrita ? '1' : '0';
    span.dataset.cursiva = meta.cursiva ? '1' : '0';
    span.dataset.subrayado = meta.subrayado ? '1' : '0';
    aplicarEstilosSpanDOM(span);
}

function crearSpanDOM(meta) {
    const span = document.createElement('span');
    span.className = 'editor-rich-span';
    span.textContent = meta.texto ?? '';
    _aplicarMetaASpanDOM(span, meta);
    return span;
}

function leerMetaDeSpanDOM(el, fallback) {
    if (!el || !el.dataset) return { ...fallback };
    return {
        fuente: limpiarNombreFuenteJS(el.dataset.fuente || fallback.fuente || 'Helvetica'),
        tamano: parseFloat(el.dataset.tamano) || fallback.tamano || 12,
        color: normalizarColorHex(el.dataset.color || el.style?.color || fallback.color || '#000000'),
        negrita: el.dataset.negrita !== undefined ? el.dataset.negrita === '1' : Boolean(fallback.negrita),
        cursiva: el.dataset.cursiva !== undefined ? el.dataset.cursiva === '1' : Boolean(fallback.cursiva),
        subrayado: el.dataset.subrayado !== undefined ? el.dataset.subrayado === '1' : Boolean(fallback.subrayado)
    };
}

function mismoEstiloSegmento(a, b) {
    return normalizarClaveFamiliaJS(a.fuente) === normalizarClaveFamiliaJS(b.fuente)
        && Math.abs(Number(a.tamano) - Number(b.tamano)) < 0.05
        && normalizarColorHex(a.color) === normalizarColorHex(b.color)
        && Boolean(a.negrita) === Boolean(b.negrita)
        && Boolean(a.cursiva) === Boolean(b.cursiva)
        && Boolean(a.subrayado) === Boolean(b.subrayado);
}

function fusionarSegmentosContiguos(segmentos) {
    const res = [];
    segmentos.forEach(seg => {
        if (!seg || seg.texto === undefined || seg.texto === null || seg.texto === '') return;
        const limpio = {
            texto: String(seg.texto),
            fuente: limpiarNombreFuenteJS(seg.fuente || 'Helvetica'),
            tamano: Number(seg.tamano || 12),
            color: normalizarColorHex(seg.color || '#000000'),
            negrita: Boolean(seg.negrita),
            cursiva: Boolean(seg.cursiva),
            subrayado: Boolean(seg.subrayado)
        };
        if (res.length > 0 && mismoEstiloSegmento(res[res.length - 1], limpio)) {
            res[res.length - 1].texto += limpio.texto;
        } else {
            res.push(limpio);
        }
    });
    return res;
}

function _heredarMetaElementoEditor(nodo, tag, metaActual) {
    if (nodo.classList && nodo.classList.contains('editor-rich-span')) {
        return leerMetaDeSpanDOM(nodo, metaActual);
    }
    const nuevoMeta = { ...metaActual };
    if (tag === 'B' || tag === 'STRONG') nuevoMeta.negrita = true;
    if (tag === 'I' || tag === 'EM') nuevoMeta.cursiva = true;
    if (tag === 'U') nuevoMeta.subrayado = true;
    if (nodo.style && nodo.style.color) nuevoMeta.color = normalizarColorHex(nodo.style.color);
    return nuevoMeta;
}

function _recorrerNodoSegmentosEditor(nodo, metaActual, editorArea, raw) {
    if (!nodo) return;
    if (nodo.nodeType === Node.TEXT_NODE) {
        const txt = (nodo.nodeValue || '').replace(/\u200B/g, '');
        if (txt.length > 0) raw.push({ ...metaActual, texto: txt });
        return;
    }
    if (nodo.nodeType !== Node.ELEMENT_NODE) return;

    const tag = nodo.tagName.toUpperCase();
    if (tag === 'BR') {
        raw.push({ ...metaActual, texto: '\n' });
        return;
    }

    const nuevoMeta = _heredarMetaElementoEditor(nodo, tag, metaActual);
    if ((tag === 'DIV' || tag === 'P') && nodo !== editorArea && raw.length > 0) {
        if (!raw[raw.length - 1].texto.endsWith('\n')) {
            raw.push({ ...nuevoMeta, texto: '\n' });
        }
    }

    Array.from(nodo.childNodes).forEach(h => _recorrerNodoSegmentosEditor(h, nuevoMeta, editorArea, raw));
}

function extraerSegmentosPlanos(editorArea, fallbackMeta) {
    const raw = [];
    _recorrerNodoSegmentosEditor(editorArea, fallbackMeta, editorArea, raw);
    return fusionarSegmentosContiguos(raw);
}

function renderizarSegmentosEnEditor(editorArea, segmentos, fallbackMeta) {
    editorArea.innerHTML = '';
    const lista = (Array.isArray(segmentos) && segmentos.length > 0)
        ? fusionarSegmentosContiguos(segmentos)
        : [{ ...fallbackMeta, texto: '' }];

    lista.forEach(seg => {
        editorArea.appendChild(crearSpanDOM(seg));
    });
}

function obtenerOffsetsSeleccionEnEditor(editorArea, range) {
    if (!editorArea || !range) return null;
    if (!editorArea.contains(range.commonAncestorContainer)) return null;

    let start = 0;
    let end = 0;
    try {
        const rStart = document.createRange();
        rStart.selectNodeContents(editorArea);
        rStart.setEnd(range.startContainer, range.startOffset);
        start = rStart.toString().replace(/\u200B/g, '').length;

        const rEnd = document.createRange();
        rEnd.selectNodeContents(editorArea);
        rEnd.setEnd(range.endContainer, range.endOffset);
        end = rEnd.toString().replace(/\u200B/g, '').length;
    } catch (e) {
        return null;
    }
    if (end < start) {
        const tmp = start;
        start = end;
        end = tmp;
    }
    return { start, end };
}

function _resolverLimitesTextoPorOffsets(editorArea, startOffset, endOffset) {
    const walker = document.createTreeWalker(editorArea, NodeFilter.SHOW_TEXT, null);
    let nodo;
    let acumulado = 0;
    let startNode = null;
    let startLocal = 0;
    let endNode = null;
    let endLocal = 0;
    let ultimoTextNode = null;

    while ((nodo = walker.nextNode())) {
        ultimoTextNode = nodo;
        const len = (nodo.nodeValue || '').length;
        if (!startNode && startOffset <= acumulado + len) {
            startNode = nodo;
            startLocal = Math.max(0, startOffset - acumulado);
        }
        if (!endNode && endOffset <= acumulado + len) {
            endNode = nodo;
            endLocal = Math.max(0, endOffset - acumulado);
            break;
        }
        acumulado += len;
    }

    const fallbackLen = ultimoTextNode ? (ultimoTextNode.nodeValue || '').length : 0;
    return {
        startNode: startNode || ultimoTextNode,
        startLocal: startNode ? startLocal : fallbackLen,
        endNode: endNode || ultimoTextNode,
        endLocal: endNode ? endLocal : fallbackLen
    };
}

function restaurarSeleccionPorOffsets(editorArea, startOffset, endOffset) {
    if (!editorArea) return null;
    const { startNode, startLocal, endNode, endLocal } = _resolverLimitesTextoPorOffsets(editorArea, startOffset, endOffset);

    const range = document.createRange();
    if (startNode && endNode) {
        range.setStart(startNode, startLocal);
        range.setEnd(endNode, endLocal);
    } else {
        range.selectNodeContents(editorArea);
        range.collapse(false);
    }

    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return range.cloneRange();
}

function _normalizarSpanInicialEditor(sp, bloquePdf, defaults) {
    return {
        texto: sp.texto ?? '',
        fuente: limpiarNombreFuenteJS(sp.fuente_limpia || sp.fuente || defaults.familiaInicial),
        tamano: Number(sp.tamano || defaults.tamanoInicial),
        color: normalizarColorHex(rgbPdfToHex(sp.color || bloquePdf.color)),
        negrita: sp.negrita !== undefined ? Boolean(sp.negrita) : defaults.negritaInicial,
        cursiva: sp.cursiva !== undefined ? Boolean(sp.cursiva) : defaults.cursivaInicial,
        subrayado: Boolean(sp.subrayado)
    };
}

function _construirSpansInicialesEditor(bloquePdf) {
    const familiaInicial = limpiarNombreFuenteJS(bloquePdf.fuente_limpia || bloquePdf.fuente || 'Helvetica');
    const tamanoInicial = Number(bloquePdf.tamano || 12);
    const colorInicial = normalizarColorHex(rgbPdfToHex(bloquePdf.color));
    const negritaInicial = Boolean((bloquePdf.flags || 0) & 16);
    const cursivaInicial = Boolean((bloquePdf.flags || 0) & 2);
    const defaults = { familiaInicial, tamanoInicial, negritaInicial, cursivaInicial };

    const spansIniciales = (Array.isArray(bloquePdf.spans) && bloquePdf.spans.length > 0)
        ? bloquePdf.spans.map(sp => _normalizarSpanInicialEditor(sp, bloquePdf, defaults))
        : [{
            texto: bloquePdf.texto ?? '',
            fuente: familiaInicial,
            tamano: tamanoInicial,
            color: colorInicial,
            negrita: negritaInicial,
            cursiva: cursivaInicial,
            subrayado: false
        }];

    return { familiaInicial, tamanoInicial, colorInicial, spansIniciales };
}

function _esSpanRicoEditor(nodo) {
    return Boolean(nodo && nodo.classList && nodo.classList.contains('editor-rich-span'));
}

function _obtenerSpanActivoDesdeRangoEditor(editorArea, range) {
    if (!range) return editorArea.querySelector('.editor-rich-span');
    let nodo = range.startContainer;
    if (nodo && nodo.nodeType === Node.TEXT_NODE) {
        const prev = nodo.previousSibling;
        nodo = (range.startOffset === 0 && _esSpanRicoEditor(prev)) ? prev : nodo.parentElement;
    }
    const sp = nodo && nodo.closest ? nodo.closest('.editor-rich-span') : null;
    if (sp && editorArea.contains(sp)) return sp;

    if (nodo === editorArea && editorArea.childNodes.length > 0) {
        const idx = Math.min(Math.max(0, range.startOffset - 1), editorArea.childNodes.length - 1);
        const cand = editorArea.childNodes[idx];
        if (_esSpanRicoEditor(cand)) return cand;
    }
    return editorArea.querySelector('.editor-rich-span');
}

function _dividirSegmentosPorSeleccion(segmentos, start, end) {
    const partidos = [];
    let pos = 0;
    segmentos.forEach(seg => {
        const len = seg.texto.length;
        const segStart = pos;
        const segEnd = pos + len;
        pos = segEnd;

        if (segEnd <= start || segStart >= end) {
            partidos.push({ ...seg, enSeleccion: false });
            return;
        }
        const cut0 = Math.max(0, start - segStart);
        const cut1 = Math.min(len, end - segStart);
        if (cut0 > 0) partidos.push({ ...seg, texto: seg.texto.slice(0, cut0), enSeleccion: false });
        if (cut1 > cut0) partidos.push({ ...seg, texto: seg.texto.slice(cut0, cut1), enSeleccion: true });
        if (cut1 < len) partidos.push({ ...seg, texto: seg.texto.slice(cut1), enSeleccion: false });
    });
    return partidos;
}

// Helper: obtener nombre de familia legible para CSS
function getFontFamilyName(key) {
    if (!key) return 'Helvetica, Arial, sans-serif';
    const map = {
        helv: 'Helvetica, Arial, sans-serif',
        tiro: '"Times New Roman", Times, serif',
        cour: '"Courier New", Courier, monospace',
        symb: 'Symbol',
        zadb: 'ZapfDingbats',
        zb: 'ZapfDingbats',
        zi: 'ZapfDingbats'
    };
    if (map[key.toLowerCase()]) return map[key.toLowerCase()];
    const limpia = limpiarNombreFuenteJS(key).replace(/"/g, '');
    return `"${limpia}", Helvetica, Arial, sans-serif`;
}

// Convertir color PDF (array [r,g,b] 0-1 o entero 0xRRGGBB) a hex
function rgbPdfToHex(pdfColor) {
    if (!pdfColor) return '#000000';
    if (typeof pdfColor === 'number') {
        const hex = (pdfColor & 0xFFFFFF).toString(16).padStart(6, '0');
        return '#' + hex;
    }
    if (Array.isArray(pdfColor)) {
        const r = Math.round(pdfColor[0] * 255).toString(16).padStart(2, '0');
        const g = Math.round(pdfColor[1] * 255).toString(16).padStart(2, '0');
        const b = Math.round(pdfColor[2] * 255).toString(16).padStart(2, '0');
        return '#' + r + g + b;
    }
    return '#000000';
}

// Convertir hex a array RGB PDF [r, g, b] (0 a 1)
function hexToRgbPdf(hex) {
    if (!hex) return [0, 0, 0];
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    return [r, g, b];
}
