// ==========================================================================
// 🤖 LIRAAI - NÚCLEO DE MODAL, GAUGE DE TOKENS, INDEXACIÓN Y OLLAMA
// ==========================================================================

function abrirModalIA() {
    if (typeof cerrarOtrasFuncionesPrincipales === 'function') {
        cerrarOtrasFuncionesPrincipales('ia');
    }
    const modal = document.getElementById('modal-ia');
    if (!modal) return;
    modal.style.display = 'flex';
    if (typeof cambiarProveedorIA === 'function') {
        cambiarProveedorIA(configProveedores.proveedorActivo);
    }
    verificarEstadoIA();
    cargarHistorialChatDocumento();
    actualizarGaugeTokensUI(true);
}

function cerrarModalIA() {
    const modal = document.getElementById('modal-ia');
    if (modal) modal.style.display = 'none';
    if (window.liraAIAudioState && window.liraAIAudioState.activo) {
        window.liraDetenerLectura();
    }
    if (typeof window.limpiarResaltadoBusqueda === 'function') {
        window.limpiarResaltadoBusqueda(true);
    }
    if (typeof guardarTodosAjustes === 'function') {
        guardarTodosAjustes(false);
    }
}

async function _obtenerStatsTokensIA(prov, key, forzarSyncAPI) {
    let stats = null;
    if (forzarSyncAPI && eel.rag_sincronizar_tokens_api) {
        stats = await eel.rag_sincronizar_tokens_api(prov, key)();
    }
    if (!stats && eel.rag_obtener_estadisticas_tokens) {
        stats = await eel.rag_obtener_estadisticas_tokens(prov)();
    }
    return stats;
}

function _colorGaugePorPorcentajeIA(pct) {
    if (pct <= 20) return '#ff4757';
    if (pct <= 50) return '#ffa502';
    if (pct <= 80) return '#1e90ff';
    return '#2ed573';
}

function _aplicarAnilloGaugeTokensDOM(pct) {
    const circum = 2 * Math.PI * 48;
    const offset = circum - (pct / 100.0) * circum;
    const bar = document.getElementById('ia-token-gauge-bar');
    const miniDot = document.querySelector('#ia-chat-mini-tokens .ia-mini-dot');
    if (!bar) return;
    bar.style.strokeDasharray = `${circum.toFixed(1)}`;
    bar.style.strokeDashoffset = `${offset.toFixed(1)}`;
    const color = _colorGaugePorPorcentajeIA(pct);
    bar.style.stroke = color;
    if (miniDot) miniDot.style.background = color;
}

function _aplicarTextosGaugeTokensDOM(prov, stats, pct) {
    const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    const fmt = (n) => (typeof n === 'number' ? n.toLocaleString() : (n || '0'));

    setTxt('ia-gauge-percent', `${pct.toFixed(pct < 100 && pct > 0 ? 1 : 0)}%`);
    setTxt('ia-mini-tokens-texto', `Tokens: ${pct.toFixed(0)}%`);
    setTxt('ia-stat-tokens-restantes', `${fmt(stats.tokens_restantes)} / ${fmt(stats.limite_tokens)}`);
    setTxt('ia-stat-tokens-sesion', `${fmt(stats.tokens_usados_sesion)} tokens`);
    setTxt('ia-stat-tokens-ultimo', `${fmt(stats.ultimo_prompt_tokens)} in + ${fmt(stats.ultimo_completion_tokens)} out`);

    const nomProv = PROVEEDORES_CLOUD[prov]?.nombre || (prov === 'ollama' ? 'Local Ollama' : prov.toUpperCase());
    const modeloActual = (prov === 'ollama') ? (estadoIA.modeloChatSeleccionado || 'Ollama') : (configProveedores.modelos[prov] || '');
    setTxt('ia-token-badge-text', `Motor: ${nomProv} (${modeloActual})`);

    const txtDetalle = document.getElementById('ia-stat-tokens-detalle');
    if (txtDetalle) {
        txtDetalle.innerText = stats.detalle_api || 'Información de cuota sincronizada';
        txtDetalle.title = stats.detalle_api || '';
    }
}

// --- MONITOR Y GRÁFICO CIRCULAR DE TOKENS EN TIEMPO REAL ---
async function actualizarGaugeTokensUI(forzarSyncAPI = false) {
    try {
        if (typeof eel === 'undefined') return;
        const prov = configProveedores.proveedorActivo || 'ollama';
        const stats = await _obtenerStatsTokensIA(prov, configProveedores.keys[prov] || '', forzarSyncAPI);
        if (!stats) return;

        const pct = Math.max(0, Math.min(100, parseFloat(stats.porcentaje_restante ?? 100)));
        _aplicarAnilloGaugeTokensDOM(pct);
        _aplicarTextosGaugeTokensDOM(prov, stats, pct);
    } catch (err) {
        console.warn("⚠️ [LiraAI] Error actualizando gauge de tokens:", err);
    }
}
window.actualizarGaugeTokensUI = actualizarGaugeTokensUI;

// --- GESTIÓN DE PESTAÑAS (TABS) ---
function cambiarTabIA(tabId) {
    document.querySelectorAll('.tab-ia-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.ia-tab-panel').forEach(panel => panel.classList.remove('active'));

    const btnActivo = document.getElementById(`btn-tab-${tabId}`);
    const panelActivo = document.getElementById(`ia-tab-${tabId}`);

    if (btnActivo) btnActivo.classList.add('active');
    if (panelActivo) panelActivo.classList.add('active');
    actualizarGaugeTokensUI(false);
}

// --- VERIFICACIÓN DE ESTADO DE OLLAMA Y MODELOS ---
async function verificarEstadoIA() {
    const txtOllamaStatus = document.getElementById('ia-config-ollama-status');

    try {
        if (typeof eel !== 'undefined' && eel.rag_verificar_estado) {
            const res = await eel.rag_verificar_estado()();
            if (res && (res.ollama_online || res.ollama_activo)) {
                estadoIA.ollamaOnline = true;
                estadoIA.modelosChat = res.modelos_instalados || res.modelos_disponibles || [];

                actualizarBadgeEstadoIA(configProveedores.proveedorActivo);

                if (txtOllamaStatus) {
                    const cantModelos = estadoIA.modelosChat.length;
                    txtOllamaStatus.innerHTML = `<span style="color:#27ae60; font-weight:bold;">🟢 Conectado</span> (Puerto 11434, ${cantModelos} modelo${cantModelos === 1 ? '' : 's'})`;
                }

                poblarSelectoresModelos(estadoIA.modelosChat);
            } else {
                marcarIAOffline(res?.error || 'Servidor Ollama no disponible');
            }
        } else {
            marcarIAOffline('Reinicio de LiraLoud necesario para sincronizar Eel');
        }
    } catch (e) {
        console.warn("⚠️ [LiraAI] Error verificando estado de IA:", e);
        marcarIAOffline('Error de conexión con el backend');
    }
}

function marcarIAOffline(errorMsg) {
    estadoIA.ollamaOnline = false;
    const txtOllamaStatus = document.getElementById('ia-config-ollama-status');

    actualizarBadgeEstadoIA(configProveedores.proveedorActivo);

    if (txtOllamaStatus) {
        txtOllamaStatus.innerHTML = `<span style="color:#e74c3c; font-weight:bold;">🔴 Desconectado</span> <br><small style="color:#7f8c8d;">${errorMsg}</small>`;
    }
}

function poblarSelectoresModelos(modelos) {
    const selectChat = document.getElementById('ia-select-modelo-chat');
    if (!selectChat) return;

    selectChat.innerHTML = '';
    if (!modelos || modelos.length === 0) {
        const opt = document.createElement('option');
        opt.value = 'llama3.2';
        opt.text = 'llama3.2 (No detectado aún)';
        selectChat.appendChild(opt);
        return;
    }

    // Si el modelo actual no está en la lista, seleccionar el primero disponible
    if (!modelos.includes(estadoIA.modeloChatSeleccionado)) {
        estadoIA.modeloChatSeleccionado = modelos[0];
        if (typeof eel !== 'undefined' && eel.rag_cambiar_modelos) {
            eel.rag_cambiar_modelos(modelos[0], null)();
        }
    }

    selectChat.onchange = async function () {
        estadoIA.modeloChatSeleccionado = this.value;
        if (typeof eel !== 'undefined' && eel.rag_cambiar_modelos) {
            try {
                await eel.rag_cambiar_modelos(this.value, null)();
                console.log(`🤖 [LiraAI] Modelo cambiado a: ${this.value}`);
            } catch (e) {
                console.warn("⚠️ [LiraAI] Error cambiando modelo:", e);
            }
        }
    };

    modelos.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.text = m;
        opt.selected = (m === estadoIA.modeloChatSeleccionado);
        selectChat.appendChild(opt);
    });
}

// --- INDEXAR DOCUMENTO ACTUAL EN CHROMADB ---
async function indexarDocumentoActual() {
    return indexarDocumentoActualIA();
}

function _aplicarResultadoIndexacionIA(res, barProgreso, txtProgreso) {
    if (res && res.exito) {
        estadoIA.documentoIndexado = true;
        estadoIA.totalChunks = res.total_chunks || 0;
        if (barProgreso) barProgreso.style.width = '100%';
        if (txtProgreso) {
            txtProgreso.innerHTML = `✅ <b>Indexado con éxito:</b> ${res.total_chunks} fragmentos estructurados (${res.total_paginas || 1} páginas).`;
        }
        agregarMensajeAIChat(`He indexado el documento actual (**${res.doc_id || 'PDF'}**) con **${res.total_chunks} fragmentos semánticos** y memoria completa. ¡Ahora puedes hacerme cualquier consulta clínica, metodológica o pedirme resúmenes detallados!`);
    } else if (txtProgreso) {
        txtProgreso.innerHTML = `❌ <span style="color:#e74c3c;">Error al indexar: ${res?.error || 'Desconocido'}</span>`;
    }
}

async function indexarDocumentoActualIA() {
    const btn = document.getElementById('btn-ia-indexar');
    const txtProgreso = document.getElementById('ia-index-progreso-texto') || document.getElementById('ia-txt-progreso-index');
    const barProgreso = document.getElementById('ia-index-progreso') || document.getElementById('ia-progress-bar');
    const contProgreso = document.getElementById('ia-progress-container');
    if (!btn) return;

    btn.disabled = true;
    btn.innerHTML = `<span class="ia-spinner"></span> ${(typeof window.t === 'function') ? window.t('msg-ia-indexando-doc', 'Indexando documento en ChromaDB...') : 'Indexando documento en ChromaDB...'}`;
    if (contProgreso) contProgreso.style.display = 'block';
    if (barProgreso) barProgreso.style.width = '30%';
    if (txtProgreso) txtProgreso.innerText = 'Extrayendo texto, oraciones y calculando embeddings...';

    try {
        if (typeof eel !== 'undefined' && eel.rag_indexar_documento_actual) {
            const dictActivo = (typeof diccionario_usuario !== 'undefined') ? diccionario_usuario : {};
            const res = await eel.rag_indexar_documento_actual(dictActivo)();
            _aplicarResultadoIndexacionIA(res, barProgreso, txtProgreso);
        }
    } catch (e) {
        console.error("❌ [LiraAI] Error indexando documento:", e);
        if (txtProgreso) txtProgreso.innerHTML = `❌ <span style="color:#e74c3c;">Excepción: ${e.message}</span>`;
    } finally {
        btn.disabled = false;
        btn.innerHTML = `📥 Indexar / Re-indexar Documento Actual`;
    }
}

// Exportar globalmente
window.configProveedores = configProveedores;
window.estadoIA = estadoIA;
window.cambiarProveedorIA = cambiarProveedorIA;
window.actualizarApiKeyProveedorActual = actualizarApiKeyProveedorActual;
window.actualizarModeloCloudActual = actualizarModeloCloudActual;
window.abrirModalIA = abrirModalIA;
window.cerrarModalIA = cerrarModalIA;
window.cambiarTabIA = cambiarTabIA;

function _aplicarAjustesCargadosIA(ajustes) {
    if (ajustes.ia_proveedor_activo) configProveedores.proveedorActivo = ajustes.ia_proveedor_activo;
    if (ajustes.ia_cloud_keys && typeof ajustes.ia_cloud_keys === 'object') {
        configProveedores.keys = Object.assign({}, configProveedores.keys, ajustes.ia_cloud_keys);
    }
    if (ajustes.ia_cloud_modelos && typeof ajustes.ia_cloud_modelos === 'object') {
        configProveedores.modelos = Object.assign({}, configProveedores.modelos, ajustes.ia_cloud_modelos);
    }
    if (ajustes.ia_modelo_chat) estadoIA.modeloChatSeleccionado = ajustes.ia_modelo_chat;
    if (ajustes.ia_modelo_embed) estadoIA.modeloEmbedSeleccionado = ajustes.ia_modelo_embed;
}

function _sincronizarProveedorInicialIA() {
    const prov = configProveedores.proveedorActivo || 'ollama';
    const key = configProveedores.keys[prov] || '';
    const mod = configProveedores.modelos[prov] || '';
    if (eel.rag_configurar_proveedor) eel.rag_configurar_proveedor(prov, key, mod)();
    if (typeof cambiarProveedorIA === 'function') cambiarProveedorIA(prov);
    if (typeof actualizarGaugeTokensUI === 'function') actualizarGaugeTokensUI(true);
}

// Sincronizar ajustes iniciales de IA cargados desde el JSON en disco
async function sincronizarAjustesInicialesIA() {
    try {
        if (typeof eel === 'undefined' || !eel.cargar_ajustes_lectura) return;
        const ajustes = await eel.cargar_ajustes_lectura()();
        if (!ajustes) return;
        _aplicarAjustesCargadosIA(ajustes);
        _sincronizarProveedorInicialIA();
    } catch (err) {
        console.warn("⚠️ [LiraAI] Error sincronizando ajustes iniciales de IA:", err);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', sincronizarAjustesInicialesIA);
} else {
    sincronizarAjustesInicialesIA();
}





// --- TIENDA DE MODELOS OLLAMA (HUGGING FACE GGUF EN VIVO) ---
let _ollamaInstaladosCache = [];

function actualizarVisibilidadAccionesOllama() {
    const sel = document.getElementById('sel-ia-proveedor');
    const box = document.getElementById('ollama-acciones-locales');
    if (box && sel) {
        box.style.display = (sel.value === 'ollama') ? 'flex' : 'none';
    }
}
document.addEventListener('DOMContentLoaded', () => {
    const sel = document.getElementById('sel-ia-proveedor');
    if (sel) {
        sel.addEventListener('change', actualizarVisibilidadAccionesOllama);
        actualizarVisibilidadAccionesOllama();
    }
});

function _notificarOllamaFaltante(res, prefijo) {
    const detalle = res.mensaje || 'Descarga Ollama desde ollama.com para usar modelos locales.';
    if (typeof liraAlert === 'function') {
        liraAlert(`${prefijo}: ${detalle}`, 'advertencia');
    } else if (typeof mostrarToastLira === 'function') {
        mostrarToastLira(res.mensaje || prefijo, 'advertencia');
    }
}

async function conectarOIniciarOllama() {
    const btn = document.getElementById('btn-conectar-ollama');
    if (btn) { btn.disabled = true; btn.textContent = 'Conectando...'; }
    try {
        if (typeof eel !== 'undefined' && typeof eel.iniciar_ollama_local === 'function') {
            const res = await eel.iniciar_ollama_local()();
            if (!res.instalado) {
                _notificarOllamaFaltante(res, 'Ollama no instalado');
                return;
            }
            if (typeof mostrarToastLira === 'function' && res.mensaje) mostrarToastLira(res.mensaje);
        }
        if (typeof verificarEstadoIA === 'function') await verificarEstadoIA();
    } catch (e) {
        if (typeof mostrarToastLira === 'function') mostrarToastLira('Error al conectar con Ollama', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Conectar / Iniciar Ollama'; }
    }
}

async function iniciarOllamaDesdeUI() {
    const btn = document.getElementById('btn-iniciar-ollama');
    if (btn) { btn.disabled = true; btn.textContent = 'Iniciando...'; }
    try {
        const res = await eel.iniciar_ollama_local()();
        if (typeof mostrarToastLira === 'function') mostrarToastLira(res.mensaje || 'Listo');
        if (!res.instalado) _notificarOllamaFaltante(res, 'Ollama no detectado');
    } catch (e) {
        if (typeof mostrarToastLira === 'function') mostrarToastLira('Error al iniciar Ollama', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = '▶ Iniciar Ollama'; }
    }
}
