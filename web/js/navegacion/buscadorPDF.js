// ==========================================
// BUSCADOR DE TEXTO EN PDF Y RESALTADO
// ==========================================

function _extraerRectPrincipalBusqueda(coords) {
    if (!coords) return null;
    if (Array.isArray(coords)) {
        return Array.isArray(coords[0]) ? coords[0] : (coords.length >= 4 ? coords : null);
    }
    if (Array.isArray(coords.rects) && coords.rects.length > 0) {
        return coords.rects[0];
    }
    return null;
}

function _ejecutarScrollVisorARect(rect, intentos) {
    const visor = document.getElementById('visor-container');
    const canvas = document.getElementById('lienzo-pdf');
    if (!visor || !canvas || canvas.offsetHeight === 0) {
        if (intentos > 0) setTimeout(() => _ejecutarScrollVisorARect(rect, intentos - 1), 80);
        return;
    }
    const altoPdf = (typeof datosPagina !== 'undefined' && datosPagina?.alto_pagina_pdf) || canvas.offsetHeight;
    const anchoPdf = (typeof datosPagina !== 'undefined' && datosPagina?.ancho_pagina_pdf) || canvas.offsetWidth;
    const scaleY = canvas.offsetHeight / altoPdf;
    const scaleX = canvas.offsetWidth / anchoPdf;
    const targetTop = Math.max(0, canvas.offsetTop + (rect[1] * scaleY) - (visor.clientHeight * 0.35));
    const targetLeft = Math.max(0, canvas.offsetLeft + (rect[0] * scaleX) - (visor.clientWidth * 0.35));
    visor.scrollTo({ top: targetTop, left: targetLeft, behavior: 'smooth' });
}

function _scrollAResultadoBusqueda(coords) {
    const rect = _extraerRectPrincipalBusqueda(coords);
    if (!rect || rect.length < 4) return;
    setTimeout(() => _ejecutarScrollVisorARect(rect, 6), 120);
}

function cerrarBuscadorPDF() {
    document.getElementById('panel-busqueda').style.display = 'none';
    window.busquedaResultadosPorPagina = null;
    window._busquedaEstadoPaginacion = null;
    limpiarResaltadoBusqueda(true);
}

let _inputBuscadorPDFVinculado = false;
function _vincularInputBuscadorPDF() {
    if (_inputBuscadorPDFVinculado) return;
    const inp = document.getElementById('input-busqueda-pdf');
    if (!inp) return;
    _inputBuscadorPDFVinculado = true;
    inp.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') ejecutarBusquedaPDF();
    });
}
_vincularInputBuscadorPDF();
if (!_inputBuscadorPDFVinculado && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('lira:componentes-cargados', _vincularInputBuscadorPDF, { once: true });
}

function _escHtmlBusqueda(s) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(s);
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _traducirBusqueda(key, fallback, params) {
    return (typeof window.t === 'function') ? window.t(key, fallback, params) : fallback;
}

function _normalizarRespuestaBusqueda(resp) {
    if (Array.isArray(resp)) {
        return { resultados: resp, hayMas: false, siguientePagina: null, siguienteOffset: 0 };
    }
    if (resp && Array.isArray(resp.resultados)) {
        return {
            resultados: resp.resultados,
            hayMas: Boolean(resp.hay_mas),
            siguientePagina: (typeof resp.siguiente_pagina === 'number') ? resp.siguiente_pagina : null,
            siguienteOffset: Number(resp.siguiente_offset) || 0,
        };
    }
    return { resultados: [], hayMas: false, siguientePagina: null, siguienteOffset: 0 };
}

function _claveCoincidenciaBusqueda(res) {
    const pag = parseInt(res?.pagina, 10) || 0;
    const coords = Array.isArray(res?.coords)
        ? res.coords.map((n) => Math.round(Number(n) * 10)).join(',')
        : '';
    return `${pag}|${coords}|${String(res?.frase || '').slice(0, 40)}`;
}

function _agregarResultadoAMapaPagina(res) {
    if (!window.busquedaResultadosPorPagina) window.busquedaResultadosPorPagina = {};
    const pIdx = parseInt(res.pagina, 10) - 1;
    if (!window.busquedaResultadosPorPagina[pIdx]) {
        window.busquedaResultadosPorPagina[pIdx] = [];
    }
    if (res.coords) {
        window.busquedaResultadosPorPagina[pIdx].push(res.coords);
    }
}

function _actualizarContadorBusqueda() {
    const cnt = document.getElementById('busqueda-contador');
    if (!cnt) return;
    const total = Array.isArray(window._busquedaListaGlobal) ? window._busquedaListaGlobal.length : 0;
    if (total === 0) {
        cnt.textContent = '0/0';
        return;
    }
    const idx = (typeof window._busquedaIdxActual === 'number' && window._busquedaIdxActual >= 0)
        ? window._busquedaIdxActual
        : 0;
    const sufijo = window._busquedaEstadoPaginacion?.hayMas ? '+' : '';
    cnt.textContent = `${idx + 1}/${total}${sufijo}`;
}

function _seleccionarCoincidenciaBusqueda(res, idxRes) {
    window._busquedaIdxActual = idxRes;
    _actualizarContadorBusqueda();
    resaltadoBusqueda = res.coords;
    window.resaltadoBusqueda = res.coords;
    window.resaltadoBBox = null;
    window.resaltadoPagina = parseInt(res.pagina, 10) - 1;
    window._preservarResaltadoEnSalto = true;
    const inpPag = document.getElementById('input-pagina-actual');
    if (inpPag) inpPag.value = res.pagina;
    if (typeof irAPaginaDirecta === 'function') irAPaginaDirecta();
    _scrollAResultadoBusqueda(res.coords);
}

function _crearItemResultadoBusqueda(res, idxRes) {
    const div = document.createElement('div');
    div.className = 'buscador-resultado-item';
    div.onclick = () => _seleccionarCoincidenciaBusqueda(res, idxRes);
    const lblPagina = _traducirBusqueda('lbl-pagina-num', `Página ${res.pagina}`, { num: res.pagina });
    div.innerHTML = `
        <div class="buscador-resultado-pag">${_escHtmlBusqueda(lblPagina)}</div>
        <div class="buscador-resultado-frase">"${_escHtmlBusqueda(res.frase)}"</div>
    `;
    return div;
}

function _actualizarBotonBuscarMas(contenedor) {
    const existente = document.getElementById('btn-buscar-mas-pdf');
    if (existente) existente.remove();

    const est = window._busquedaEstadoPaginacion;
    if (!contenedor || !est || !est.hayMas) return;

    const btn = document.createElement('button');
    btn.id = 'btn-buscar-mas-pdf';
    btn.type = 'button';
    btn.className = 'buscador-btn-mas';
    btn.textContent = _traducirBusqueda('btn-buscar-mas-pdf', 'Buscar más');
    btn.onclick = () => buscarMasResultadosPDF();
    contenedor.appendChild(btn);
}

function _anexarLoteResultadosBusqueda(contenedor, lote) {
    const est = window._busquedaEstadoPaginacion;
    const lista = window._busquedaListaGlobal;
    const vistos = est.clavesVistas;
    let agregados = 0;

    lote.resultados.forEach((res) => {
        const clave = _claveCoincidenciaBusqueda(res);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        const idxRes = lista.length;
        lista.push(res);
        _agregarResultadoAMapaPagina(res);
        contenedor.appendChild(_crearItemResultadoBusqueda(res, idxRes));
        agregados += 1;
    });

    est.hayMas = lote.hayMas;
    est.siguientePagina = lote.siguientePagina;
    est.siguienteOffset = lote.siguienteOffset;
    _actualizarContadorBusqueda();
    _actualizarBotonBuscarMas(contenedor);
    if (typeof dibujar === 'function') dibujar();
    return agregados;
}

function _mostrarEstadoBuscando(contenedor) {
    const rawBuscando = _traducirBusqueda('msg-buscando-doc', 'Buscando en el documento...');
    const txtBuscando = (typeof window.limpiarTextoEmoji === 'function') ? window.limpiarTextoEmoji(rawBuscando).texto : rawBuscando;
    const svgBuscando = (typeof window.obtenerIconoDialogoSVG === 'function')
        ? window.obtenerIconoDialogoSVG('buscar', 'buscador-estado-icon')
        : '<svg class="lira-svg-icon buscador-estado-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
    contenedor.innerHTML = `<div class="buscador-estado-msg">${svgBuscando}<span>${_escHtmlBusqueda(txtBuscando)}</span></div>`;
}

async function ejecutarBusquedaPDF() {
    const query = document.getElementById('input-busqueda-pdf').value.trim();
    if (query.length < 3) return;

    const contenedor = document.getElementById('resultados-busqueda');
    _mostrarEstadoBuscando(contenedor);

    try {
        const resp = await eel.buscar_texto_avanzado(query, 0, 0)();
        const lote = _normalizarRespuestaBusqueda(resp);
        contenedor.innerHTML = "";

        if (lote.resultados.length === 0) {
            window.busquedaResultadosPorPagina = null;
            window._busquedaListaGlobal = [];
            window._busquedaIdxActual = -1;
            window._busquedaEstadoPaginacion = null;
            _actualizarContadorBusqueda();
            if (typeof dibujar === 'function') dibujar();
            const txtSinCoincidencias = _traducirBusqueda('msg-sin-coincidencias', 'Sin coincidencias.');
            contenedor.innerHTML = `<div class="buscador-estado-msg buscador-estado-vacio">${_escHtmlBusqueda(txtSinCoincidencias)}</div>`;
            return;
        }

        window._busquedaListaGlobal = [];
        window._busquedaIdxActual = 0;
        window.busquedaResultadosPorPagina = {};
        window._busquedaEstadoPaginacion = {
            query,
            hayMas: false,
            siguientePagina: null,
            siguienteOffset: 0,
            cargando: false,
            clavesVistas: new Set(),
        };

        _anexarLoteResultadosBusqueda(contenedor, lote);
    } catch (error) {
        console.error("Error en búsqueda:", error);
        const txtErrBusqueda = _traducirBusqueda('msg-error-busqueda', 'Error en el motor de búsqueda.');
        contenedor.innerHTML = `<div class="buscador-estado-msg buscador-estado-error">${_escHtmlBusqueda(txtErrBusqueda)}</div>`;
    }
}

function _setEstadoBotonBuscarMas(btn, cargando) {
    if (!btn) return;
    btn.disabled = Boolean(cargando);
    btn.textContent = cargando
        ? _traducirBusqueda('msg-buscando-mas-pdf', 'Buscando más...')
        : _traducirBusqueda('btn-buscar-mas-pdf', 'Buscar más');
}

async function buscarMasResultadosPDF() {
    const est = window._busquedaEstadoPaginacion;
    const contenedor = document.getElementById('resultados-busqueda');
    if (!est || !est.hayMas || est.cargando || !contenedor) return;

    est.cargando = true;
    const btn = document.getElementById('btn-buscar-mas-pdf');
    _setEstadoBotonBuscarMas(btn, true);

    try {
        const resp = await eel.buscar_texto_avanzado(est.query, est.siguientePagina || 0, est.siguienteOffset || 0)();
        if (btn) btn.remove();
        _anexarLoteResultadosBusqueda(contenedor, _normalizarRespuestaBusqueda(resp));
    } catch (error) {
        console.error("Error cargando más resultados:", error);
        _setEstadoBotonBuscarMas(btn, false);
    } finally {
        est.cargando = false;
    }
}
window.buscarMasResultadosPDF = buscarMasResultadosPDF;

function navegarBusquedaPDF(delta) {
    const lista = window._busquedaListaGlobal;
    if (!Array.isArray(lista) || lista.length === 0) return;
    let idx = (typeof window._busquedaIdxActual === 'number') ? window._busquedaIdxActual + delta : 0;
    if (idx < 0) idx = lista.length - 1;
    if (idx >= lista.length) idx = 0;
    const res = lista[idx];
    if (!res) return;
    _seleccionarCoincidenciaBusqueda(res, idx);
}

function limpiarResaltadoBusqueda(redibujar = false) {
    window.resaltadoBusqueda = null;
    window.resaltadoBBox = null;
    window.resaltadoPagina = null;
    window._preservarResaltadoEnSalto = false;
    if (typeof resaltadoBusqueda !== 'undefined') {
        resaltadoBusqueda = null;
    }
    if (redibujar && typeof dibujar === 'function') {
        dibujar();
    }
}
window.limpiarResaltadoBusqueda = limpiarResaltadoBusqueda;

function aplicarResaltadoBuscador(ctx, factorZoom) {
    const pagIdxActual = (typeof paginaActual === 'number') ? paginaActual : 0;
    const todasEnPag = (window.busquedaResultadosPorPagina && window.busquedaResultadosPorPagina[pagIdxActual])
        ? window.busquedaResultadosPorPagina[pagIdxActual]
        : null;
    if (todasEnPag && todasEnPag.length > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 213, 0, 0.35)";
        ctx.strokeStyle = "rgba(243, 156, 18, 0.75)";
        ctx.lineWidth = 1;
        for (let r of todasEnPag) {
            const [x0, y0, x1, y1] = r;
            ctx.fillRect((x0 * factorZoom) - 2, (y0 * factorZoom) - 1.5, Math.max(8, ((x1 - x0) * factorZoom) + 4), Math.max(8, ((y1 - y0) * factorZoom) + 3));
        }
        ctx.restore();
    }

    if (typeof window.resaltadoPagina === 'number' && typeof paginaActual === 'number' && window.resaltadoPagina !== paginaActual) {
        return;
    }
    const fuente = window.resaltadoBusqueda || (typeof resaltadoBusqueda !== 'undefined' ? resaltadoBusqueda : null);
    if (!fuente) return;

    ctx.save();

    let rects = [];
    if (Array.isArray(fuente)) {
        if (fuente.length > 0 && Array.isArray(fuente[0])) {
            rects = fuente;
        } else if (fuente.length >= 4 && typeof fuente[0] === 'number') {
            rects = [fuente];
        }
    } else if (fuente && typeof fuente === 'object' && fuente.rects) {
        rects = fuente.rects;
    }

    if (!rects || rects.length === 0) {
        ctx.restore();
        return;
    }

    ctx.fillStyle = "rgba(108, 92, 231, 0.28)";
    ctx.strokeStyle = "rgba(95, 39, 205, 0.85)";
    ctx.lineWidth = 1.5;

    const padH = 2.0;
    const padV = 1.5;
    for (let r of rects) {
        const [x0, y0, x1, y1] = r;
        const rectX = (x0 * factorZoom) - padH;
        const rectY = (y0 * factorZoom) - padV;
        const rectW = Math.max(8, ((x1 - x0) * factorZoom) + (padH * 2));
        const rectH = Math.max(8, ((y1 - y0) * factorZoom) + (padV * 2));

        if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(rectX, rectY, rectW, rectH, 3);
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.fillRect(rectX, rectY, rectW, rectH);
            ctx.strokeRect(rectX, rectY, rectW, rectH);
        }
    }

    const bbox = window.resaltadoBBox || (fuente && fuente.bbox ? fuente.bbox : null);
    if (bbox && Array.isArray(bbox) && bbox.length >= 4) {
        const [bx0, by0, bx1, by1] = bbox;
        ctx.fillStyle = "#6c5ce7";
        const barX = Math.max(0, (bx0 * factorZoom) - 8);
        const barY = by0 * factorZoom;
        const barH = Math.max(16, (by1 - by0) * factorZoom);
        ctx.fillRect(barX, barY, 4, barH);
    }

    ctx.restore();
}



// --- MOTOR DE BÚSQUEDA (Ctrl + F) ---

document.addEventListener('keydown', function (e) {
    const dlgOverlay = document.getElementById('lira-dialog-overlay');
    if (dlgOverlay && dlgOverlay.classList.contains('activo')) return;

    if (e.ctrlKey && e.key === 'f') {
        e.preventDefault(); // Evita que el navegador use su propio buscador
        const panel = document.getElementById('panel-busqueda');
        if (!panel) return;
        const abrir = (panel.style.display === 'none' || getComputedStyle(panel).display === 'none');
        panel.style.display = abrir ? 'block' : 'none';
        if (abrir) document.getElementById('input-busqueda-pdf')?.focus();
    } else if (e.key === 'Escape') {
        const panel = document.getElementById('panel-busqueda');
        if (panel && panel.style.display !== 'none' && getComputedStyle(panel).display !== 'none') {
            e.preventDefault();
            cerrarBuscadorPDF();
        }
    }
});
