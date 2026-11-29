/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

/**
 * ==========================================================================
 * LIRALOUD - MÓDULO DE CUADERNO DE NOTAS Y APUNTES (OBSIDIAN / MARKDOWN / IA)
 * ==========================================================================
 */

window.notasLista = [];
window.notaSeleccionadaActual = null;
window.filtroNotasModo = 'pagina_actual'; // 'pagina_actual' | 'todo_libro' | 'global'
window.filtroNotasClasificacion = 'TODAS';
window.filtroNotasBusqueda = '';
window.rutaNotasBaseActual = '';

// ==========================================================================
// 1. PANEL FLOTANTE COMPACTO: CREAR NOTA RÁPIDA (SIN TAPAR EL VISOR)
// ==========================================================================

function togglePanelNotaRapida() {
    const panel = document.getElementById('panel-nota-rapida');
    if (!panel) return;
    if (panel.style.display === 'flex') {
        cerrarPanelNotaRapida();
    } else {
        abrirPanelNotaRapida();
    }
}

function abrirPanelNotaRapida() {
    // Cerrar el modal grande si estuviera abierto
    cerrarModalNotas();
    
    const panel = document.getElementById('panel-nota-rapida');
    if (!panel) return;
    
    const pagActual = (typeof paginaActual !== 'undefined' && paginaActual) ? paginaActual : 1;
    const libroActual = obtenerNombreLibroActivo();
    
    // Actualizar encabezados
    const lblPag = document.getElementById('nota-rapida-lbl-pag');
    if (lblPag) lblPag.innerText = `Pág. ${pagActual}`;
    
    const inpPag = document.getElementById('nota-rapida-pagina');
    if (inpPag) inpPag.value = pagActual;
    
    const inpTitulo = document.getElementById('nota-rapida-titulo-input');
    if (inpTitulo) {
        inpTitulo.value = `Nota - Pág. ${pagActual}`;
    }
    
    const editor = document.getElementById('nota-rapida-editor-content');
    if (editor) {
        editor.innerHTML = '';
    }
    
    panel.style.display = 'flex';
    
    // Poblar clasificaciones en el datalist
    actualizarDatalistClasificaciones();
    
    setTimeout(() => {
        if (editor) editor.focus();
    }, 100);
}

function cerrarPanelNotaRapida() {
    const panel = document.getElementById('panel-nota-rapida');
    if (panel) panel.style.display = 'none';
}

function _leerCamposNotaDOM(ids, libroFallback) {
    const inpTitulo = document.getElementById(ids.titulo);
    const editor = document.getElementById(ids.editor);
    if (!inpTitulo || !editor) return null;
    const inpClasif = document.getElementById(ids.clasif);
    const inpPag = document.getElementById(ids.pagina);
    const pagVal = parseInt(inpPag?.value || 1, 10) || 1;
    return {
        titulo: inpTitulo.value.trim() || ("Nota Pág " + pagVal),
        clasificacion: (inpClasif?.value.trim()) || "General",
        pagina: pagVal,
        libro: libroFallback || obtenerNombreLibroActivo(),
        contenido: editor.innerHTML.trim()
    };
}

async function _persistirNotaEnBackend(notaData, cfgUI) {
    const btnSave = cfgUI.btnSave;
    try {
        if (btnSave) btnSave.innerText = "⏳ Guardando...";
        const res = await eel.notas_guardar(notaData, window.rutaNotasPersonalizada || "")();
        if (res && res.exito) {
            if (typeof cfgUI.onExito === 'function') cfgUI.onExito(res);
            if (btnSave) {
                btnSave.innerText = "✅ Guardada";
                setTimeout(() => {
                    if (btnSave) btnSave.innerText = cfgUI.textoNormal;
                    if (typeof cfgUI.despuesFeedback === 'function') cfgUI.despuesFeedback();
                }, cfgUI.delayMs);
            }
            if (cfgUI.esperarRecarga) await cargarNotasDesdeBackend();
            else cargarNotasDesdeBackend();
        } else {
            await liraAlert("Error al guardar nota: " + (res?.error || "Error desconocido"), "advertencia");
            if (btnSave) btnSave.innerText = cfgUI.textoNormal;
        }
    } catch (e) {
        console.error(cfgUI.logError, e);
        if (btnSave) btnSave.innerText = cfgUI.textoNormal;
    }
}

async function guardarNotaRapida() {
    const campos = _leerCamposNotaDOM({
        titulo: 'nota-rapida-titulo-input',
        clasif: 'nota-rapida-clasif-input',
        pagina: 'nota-rapida-pagina',
        editor: 'nota-rapida-editor-content'
    });
    if (!campos) return;
    if (!campos.contenido && !campos.titulo) {
        await liraAlert("Escribe contenido o un título para tu nota.", "archivo");
        return;
    }
    const notaData = { ...campos, fecha_creacion: null, ruta_absoluta: null };
    await _persistirNotaEnBackend(notaData, {
        btnSave: document.getElementById('btn-guardar-nota-rapida'),
        textoNormal: "Guardar",
        delayMs: 700,
        esperarRecarga: false,
        logError: '[Notas] Error al guardar nota rápida:',
        despuesFeedback: cerrarPanelNotaRapida
    });
}

async function enviarNotaRapidaAIA() {
    const inpTitulo = document.getElementById('nota-rapida-titulo-input');
    const inpClasif = document.getElementById('nota-rapida-clasif-input');
    const inpPag = document.getElementById('nota-rapida-pagina');
    const editor = document.getElementById('nota-rapida-editor-content');
    
    const titulo = inpTitulo?.value.trim() || 'Nota';
    const clasif = inpClasif?.value.trim() || 'General';
    const pag = inpPag?.value || '1';
    const textoNota = (editor?.innerText || editor?.textContent || '').trim();
    
    if (!textoNota) {
        await liraAlert("La nota actual está vacía. Escribe contenido antes de enviarla a la IA.", "info");
        return;
    }
    
    const promptParaIA = `[NOTA de Apuntes - ${titulo} | Pág. ${pag} | Área: ${clasif}]\n\n${textoNota}\n\nPregunta / Instrucción: Por favor analiza, resume y explica los puntos clave de este apunte.`;
    
    cerrarPanelNotaRapida();
    if (typeof abrirModalIA === 'function') {
        abrirModalIA();
        setTimeout(() => {
            const inputChat = document.getElementById('ia-chat-input');
            if (inputChat) {
                inputChat.value = promptParaIA;
                inputChat.focus();
            }
        }, 150);
    }
}


// ==========================================================================
// 2. MODAL GENERAL: GESTOR DE TODAS LAS NOTAS (3 COLUMNAS)
// ==========================================================================

function toggleModalNotas() {
    const modal = document.getElementById('modal-notas');
    if (!modal) return;
    if (modal.style.display === 'flex') {
        cerrarModalNotas();
    } else {
        abrirModalNotas();
    }
}

function abrirModalNotas() {
    cerrarPanelNotaRapida();
    if (typeof cerrarOtrasFuncionesPrincipales === 'function') {
        cerrarOtrasFuncionesPrincipales('notas');
    }
    const modal = document.getElementById('modal-notas');
    if (!modal) return;
    modal.style.display = 'flex';
    
    const libroActual = obtenerNombreLibroActivo();
    const badgeLibro = document.getElementById('notas-header-libro-badge');
    if (badgeLibro) {
        const svgBadge = libroActual
            ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'
            : '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
        badgeLibro.innerHTML = `${svgBadge}<span>${libroActual || 'Todas las notas'}</span>`;
    }
    
    cargarNotasDesdeBackend();
}

function cerrarModalNotas() {
    const modal = document.getElementById('modal-notas');
    if (modal) modal.style.display = 'none';
    if (typeof guardarTodosAjustes === 'function') {
        guardarTodosAjustes(false);
    }
}

function obtenerNombreLibroActivo() {
    if (typeof rutaPDFActual !== 'undefined' && rutaPDFActual) {
        const nombreConExt = rutaPDFActual.split('\\').pop().split('/').pop();
        if (nombreConExt && nombreConExt !== "Sin archivo") {
            return nombreConExt.replace(/\.[^/.]+$/, "").trim();
        }
    }
    if (typeof nombreArchivoActual !== 'undefined' && nombreArchivoActual) {
        return nombreArchivoActual.replace(/\.[^/.]+$/, "").trim();
    }
    const lblTitulo = document.getElementById('nombre-pdf') || document.getElementById('titulo-pdf');
    if (lblTitulo && lblTitulo.innerText && lblTitulo.innerText !== "Sin archivo" && lblTitulo.innerText !== "LiraLoud") {
        return lblTitulo.innerText.replace(/\.[^/.]+$/, "").trim();
    }
    return "General";
}

// --- CARGA Y SINCRONIZACIÓN CON BACKEND ---
function _resolverFiltrosListadoNotas() {
    const libroActual = obtenerNombreLibroActivo();
    const pagActual = (typeof paginaActual !== 'undefined' && paginaActual) ? paginaActual : 1;
    if (window.filtroNotasModo === 'pagina_actual') return { filtroLibro: libroActual, filtroPag: pagActual };
    if (window.filtroNotasModo === 'todo_libro') return { filtroLibro: libroActual, filtroPag: null };
    return { filtroLibro: null, filtroPag: null };
}

function _seleccionarNotaTrasCarga() {
    if (window.notasLista.length === 0) { crearNuevaNota(); return; }
    const rutaAct = window.notaSeleccionadaActual?.ruta_absoluta;
    const existe = rutaAct ? window.notasLista.find(n => n.ruta_absoluta === rutaAct) : null;
    seleccionarNota(existe || window.notasLista[0]);
}

async function cargarNotasDesdeBackend() {
    try {
        if (typeof eel === 'undefined' || !eel.notas_listar) return;
        const { filtroLibro, filtroPag } = _resolverFiltrosListadoNotas();
        const res = await eel.notas_listar(
            window.rutaNotasPersonalizada || "",
            filtroLibro,
            filtroPag,
            window.filtroNotasClasificacion,
            window.filtroNotasBusqueda
        )();
        if (!res?.exito) return;

        window.notasLista = res.notas || [];
        window.rutaNotasBaseActual = res.ruta_base || "";
        const lblRuta = document.getElementById('notas-ruta-carpeta-lbl');
        if (lblRuta) lblRuta.innerText = window.rutaNotasBaseActual;

        renderizarSidebarFiltros();
        renderizarListaNotas();
        _seleccionarNotaTrasCarga();
    } catch (e) {
        console.error('[Notas] Error al cargar notas desde backend:', e);
    }
}

async function actualizarDatalistClasificaciones() {
    try {
        if (typeof eel === 'undefined' || !eel.notas_obtener_clasificaciones_y_libros) return;
        const res = await eel.notas_obtener_clasificaciones_y_libros(window.rutaNotasPersonalizada || "")();
        let clasifs = (res && res.exito) ? res.clasificaciones : [];
        if (!clasifs.includes('General')) clasifs.unshift('General');
        
        ['dl-clasificaciones', 'dl-clasificaciones-rapida'].forEach(dlId => {
            const dl = document.getElementById(dlId);
            if (dl) {
                dl.innerHTML = '';
                clasifs.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c;
                    dl.appendChild(opt);
                });
            }
        });
    } catch(e) { }
}

// --- RENDERIZADO DE SIDEBAR Y CLASIFICACIONES ---
async function renderizarSidebarFiltros() {
    document.querySelectorAll('.notas-scope-btn').forEach(btn => {
        const modo = btn.getAttribute('data-modo');
        btn.classList.toggle('activo', modo === window.filtroNotasModo);
    });
    
    const container = document.getElementById('notas-clasif-lista');
    if (!container) return;
    
    try {
        const res = await eel.notas_obtener_clasificaciones_y_libros(window.rutaNotasPersonalizada || "")();
        let clasifs = (res && res.exito) ? res.clasificaciones : [];
        if (!clasifs.includes('General')) clasifs.unshift('General');
        
        const svgAllAreas = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
        const svgTag = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>';
        container.innerHTML = `
            <button class="notas-clasif-item ${window.filtroNotasClasificacion === 'TODAS' ? 'activo' : ''}" onclick="filtrarNotasPorClasificacion('TODAS')">
                <span style="display:inline-flex; align-items:center; gap:6px;">${svgAllAreas}<span>Todas las áreas</span></span>
                <span class="notas-badge">${window.notasLista.length}</span>
            </button>
        `;
        
        clasifs.forEach(c => {
            const count = window.notasLista.filter(n => (n.clasificacion || 'General').toLowerCase() === c.toLowerCase()).length;
            const btn = document.createElement('button');
            btn.className = `notas-clasif-item ${window.filtroNotasClasificacion.toLowerCase() === c.toLowerCase() ? 'activo' : ''}`;
            btn.onclick = () => filtrarNotasPorClasificacion(c);
            btn.innerHTML = `
                <span style="display:inline-flex; align-items:center; gap:6px;">${svgTag}<span>${c}</span></span>
                <span class="notas-badge">${count}</span>
            `;
            container.appendChild(btn);
        });
        
        actualizarDatalistClasificaciones();
    } catch(e) {
        console.error('[Notas] Error al renderizar clasificaciones:', e);
    }
}

// --- RENDERIZADO DE TARJETAS DE NOTAS ---
function renderizarListaNotas() {
    const container = document.getElementById('notas-cards-container');
    if (!container) return;
    container.innerHTML = '';
    
    if (window.notasLista.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; color: #94a3b8; padding: 30px 10px; font-size: 13px;">
                <p style="display:inline-flex; align-items:center; gap:6px; justify-content:center;"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg><span>No hay notas con este filtro.</span></p>
                <button class="notas-btn-crear" onclick="crearNuevaNota()" style="margin: 10px auto;">+ Crear Primera Nota</button>
            </div>
        `;
        return;
    }
    
    const svgTagCard = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>';
    window.notasLista.forEach(n => {
        const card = document.createElement('div');
        const esActiva = window.notaSeleccionadaActual && window.notaSeleccionadaActual.ruta_absoluta === n.ruta_absoluta;
        card.className = `nota-card ${esActiva ? 'activa' : ''}`;
        card.onclick = () => seleccionarNota(n);
        
        const snippetLimpio = (n.contenido || "").replace(/<[^>]*>?/gm, '').substring(0, 80);
        
        card.innerHTML = `
            <div class="nota-card-header">
                <div class="nota-card-titulo">${n.titulo || 'Sin título'}</div>
                <span class="nota-pill">Pág. ${n.pagina || 1}</span>
            </div>
            <div class="nota-card-snippet">${snippetLimpio || 'Nota vacía...'}</div>
            <div class="nota-card-meta">
                <span style="display:inline-flex; align-items:center; gap:4px;">${svgTagCard}<span>${n.clasificacion || 'General'}</span></span>
                <span>${(n.fecha_modificacion || '').split(' ')[0]}</span>
            </div>
        `;
        container.appendChild(card);
    });
}

// --- SELECCIÓN Y EDICIÓN DE NOTAS ---
function seleccionarNota(nota) {
    window.notaSeleccionadaActual = nota;
    
    const inpTitulo = document.getElementById('nota-editor-titulo');
    const inpClasif = document.getElementById('nota-editor-clasif');
    const inpPag = document.getElementById('nota-editor-pagina');
    const inpLibro = document.getElementById('nota-editor-libro');
    const contentDiv = document.getElementById('nota-editor-content');
    
    if (inpTitulo) inpTitulo.value = nota.titulo || '';
    if (inpClasif) inpClasif.value = nota.clasificacion || 'General';
    if (inpPag) inpPag.value = nota.pagina || 1;
    if (inpLibro) inpLibro.innerText = nota.libro || obtenerNombreLibroActivo();
    if (contentDiv) contentDiv.innerHTML = nota.contenido || '';
    
    document.querySelectorAll('.nota-card').forEach(c => {
        c.classList.toggle('activa', c.querySelector('.nota-card-titulo')?.innerText === nota.titulo);
    });
}

function crearNuevaNota() {
    const libroActual = obtenerNombreLibroActivo();
    const pagActual = (typeof paginaActual !== 'undefined' && paginaActual) ? paginaActual : 1;
    const clasifActual = (window.filtroNotasClasificacion && window.filtroNotasClasificacion !== 'TODAS') ? window.filtroNotasClasificacion : 'General';
    
    const nueva = {
        id: "Nueva Nota",
        titulo: "Nota - Pág. " + pagActual,
        libro: libroActual,
        pagina: pagActual,
        clasificacion: clasifActual,
        contenido: "",
        fecha_creacion: "",
        fecha_modificacion: "",
        ruta_absoluta: null
    };
    
    seleccionarNota(nueva);
    const inpTitulo = document.getElementById('nota-editor-titulo');
    if (inpTitulo) {
        inpTitulo.focus();
        inpTitulo.select();
    }
}

async function guardarNotaActual() {
    const campos = _leerCamposNotaDOM({
        titulo: 'nota-editor-titulo',
        clasif: 'nota-editor-clasif',
        pagina: 'nota-editor-pagina',
        editor: 'nota-editor-content'
    }, window.notaSeleccionadaActual?.libro);
    if (!campos) return;

    const notaData = {
        ...campos,
        fecha_creacion: window.notaSeleccionadaActual?.fecha_creacion || null,
        ruta_absoluta: window.notaSeleccionadaActual?.ruta_absoluta || null
    };
    await _persistirNotaEnBackend(notaData, {
        btnSave: document.querySelector('.notas-editor-footer .notas-btn-save'),
        textoNormal: "Guardar Nota",
        delayMs: 900,
        esperarRecarga: true,
        logError: '[Notas] Error al guardar nota:',
        onExito: (res) => {
            notaData.ruta_absoluta = res.ruta_absoluta;
            notaData.fecha_modificacion = res.fecha_modificacion;
            window.notaSeleccionadaActual = notaData;
        }
    });
}

async function eliminarNotaActual() {
    if (!window.notaSeleccionadaActual || !window.notaSeleccionadaActual.ruta_absoluta) {
        crearNuevaNota();
        return;
    }
    
    if (!await liraConfirm(`¿Deseas eliminar permanentemente la nota "${window.notaSeleccionadaActual.titulo}"?`, 'borrar')) {
        return;
    }
    
    try {
        const res = await eel.notas_eliminar(window.notaSeleccionadaActual.ruta_absoluta, window.rutaNotasPersonalizada || "")();
        if (res && res.exito) {
            window.notaSeleccionadaActual = null;
            await cargarNotasDesdeBackend();
        } else {
            await liraAlert("Error al eliminar nota: " + (res?.error || "No se pudo eliminar"), "advertencia");
        }
    } catch(e) {
        console.error('[Notas] Error al eliminar nota:', e);
    }
}

// --- FILTRADO Y BÚSQUEDA ---
function filtrarNotasPorModo(modo) {
    window.filtroNotasModo = modo;
    cargarNotasDesdeBackend();
}

function filtrarNotasPorClasificacion(clasif) {
    window.filtroNotasClasificacion = clasif;
    cargarNotasDesdeBackend();
}

let timerBusquedaNotas = null;
function onBuscarNotasInput(valor) {
    if (timerBusquedaNotas) clearTimeout(timerBusquedaNotas);
    timerBusquedaNotas = setTimeout(() => {
        window.filtroNotasBusqueda = valor;
        cargarNotasDesdeBackend();
    }, 250);
}
