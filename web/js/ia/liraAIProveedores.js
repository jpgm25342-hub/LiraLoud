/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

/**
 * ==========================================================================
 * LIRALOUD - MÓDULO FRONTEND DE INTELIGENCIA ARTIFICIAL (LiraAI / RAG)
 * ==========================================================================
 */

const PROVEEDORES_CLOUD = {
    gemini: {
        nombre: 'Gemini',
        cardTitulo: '✨ Conexión Gemini',
        linkKey: 'https://aistudio.google.com/app/apikey',
        linkTexto: '🔑 Obtener Gemini API Key gratis ↗',
        placeholder: 'Pega tu clave AIzaSy... aquí',
        modelos: [
            { id: 'gemini-1.5-flash', nombre: 'Gemini 1.5 Flash (Ultrarrápido, Recomendado)' },
            { id: 'gemini-2.0-flash', nombre: 'Gemini 2.0 Flash (Última generación)' },
            { id: 'gemini-1.5-pro', nombre: 'Gemini 1.5 Pro (Máximo razonamiento)' }
        ],
        defaultModelo: 'gemini-1.5-flash'
    },
    groq: {
        nombre: 'Groq',
        cardTitulo: '∅ Conexión Groq',
        linkKey: 'https://console.groq.com/keys',
        linkTexto: '🔑 Obtener Groq API Key gratis ↗',
        placeholder: 'Pega tu clave gsk_... aquí',
        modelos: [
            { id: 'llama-3.3-70b-versatile', nombre: 'Llama 3.3 70B Versatile (Recomendado)' },
            { id: 'llama-3.1-8b-instant', nombre: 'Llama 3.1 8B Instant (Ultra veloz)' },
            { id: 'deepseek-r1-distill-llama-70b', nombre: 'DeepSeek R1 Distill Llama 70B' },
            { id: 'mixtral-8x7b-32768', nombre: 'Mixtral 8x7B (Contexto 32k)' }
        ],
        defaultModelo: 'llama-3.3-70b-versatile'
    },
    openrouter: {
        nombre: 'OpenRouter',
        cardTitulo: '⭕ Conexión OpenRouter',
        linkKey: 'https://openrouter.ai/keys',
        linkTexto: '🔑 Obtener OpenRouter API Key ↗',
        placeholder: 'Pega tu clave sk-or-... aquí',
        modelos: [
            { id: 'meta-llama/llama-3.3-70b-instruct:free', nombre: 'Llama 3.3 70B Instruct (Gratis :free)' },
            { id: 'deepseek/deepseek-r1:free', nombre: 'DeepSeek R1 (Gratis :free)' },
            { id: 'google/gemini-2.0-flash-exp:free', nombre: 'Gemini 2.0 Flash (Gratis :free)' },
            { id: 'qwen/qwen-2.5-72b-instruct:free', nombre: 'Qwen 2.5 72B Instruct (Gratis :free)' },
            { id: 'meta-llama/llama-3.1-8b-instruct:free', nombre: 'Llama 3.1 8B Instruct (Gratis :free)' },
            { id: 'mistralai/mistral-7b-instruct:free', nombre: 'Mistral 7B Instruct (Gratis :free)' }
        ],
        defaultModelo: 'meta-llama/llama-3.3-70b-instruct:free'
    },
    openai: {
        nombre: 'ChatGPT',
        cardTitulo: '֎ Conexión ChatGPT',
        linkKey: 'https://platform.openai.com/api-keys',
        linkTexto: '🔑 Obtener OpenAI API Key ↗',
        placeholder: 'Pega tu clave sk-... aquí',
        modelos: [
            { id: 'gpt-4o-mini', nombre: 'GPT-4o Mini (Rápido y económico)' },
            { id: 'gpt-4o', nombre: 'GPT-4o (Modelo insignia)' },
            { id: 'gpt-3.5-turbo', nombre: 'GPT-3.5 Turbo' }
        ],
        defaultModelo: 'gpt-4o-mini'
    },
    deepseek: {
        nombre: 'DeepSeek',
        cardTitulo: '🐋 Conexión DeepSeek',
        linkKey: 'https://platform.deepseek.com/api_keys',
        linkTexto: '🔑 Obtener DeepSeek API Key ↗',
        placeholder: 'Pega tu clave sk-... aquí',
        modelos: [
            { id: 'deepseek-chat', nombre: 'DeepSeek-V3 (deepseek-chat)' },
            { id: 'deepseek-reasoner', nombre: 'DeepSeek-R1 (Razonamiento profundo)' }
        ],
        defaultModelo: 'deepseek-chat'
    }
};

let configProveedores = {
    proveedorActivo: 'ollama', // 'ollama' | 'gemini' | 'groq' | 'openrouter' | 'openai' | 'deepseek'
    keys: {
        gemini: '',
        groq: '',
        openrouter: '',
        openai: '',
        deepseek: ''
    },
    modelos: {
        gemini: 'gemini-1.5-flash',
        groq: 'llama-3.3-70b-versatile',
        openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
        openai: 'gpt-4o-mini',
        deepseek: 'deepseek-chat'
    }
};

let estadoIA = {
    ollamaOnline: false,
    modelosChat: [],
    modelosEmbed: [],
    modeloChatSeleccionado: 'llama3.2',
    modeloEmbedSeleccionado: 'nomic-embed-text',
    documentoIndexado: false,
    totalChunks: 0,
    enProceso: false
};

let modoSalidaIA = 'trazabilidad';

// Exponer en window para sincronización global entre módulos
window.configProveedores = configProveedores;
window.estadoIA = estadoIA;
window.modoSalidaIA = modoSalidaIA;

function cambiarModoSalidaIA(nuevoModo) {
    modoSalidaIA = (nuevoModo === 'prosa') ? 'prosa' : 'trazabilidad';
    window.modoSalidaIA = modoSalidaIA;
    const selects = document.querySelectorAll('.sel-ia-modo-salida, #sel-ia-modo-salida, #sel-ia-modo-salida-config');
    selects.forEach(s => {
        if (s && s.value !== modoSalidaIA) {
            s.value = modoSalidaIA;
        }
    });
}
window.cambiarModoSalidaIA = cambiarModoSalidaIA;

function _preservarEstadoProveedorAnteriorIA() {
    const prevProv = configProveedores.proveedorActivo;
    if (!prevProv || prevProv === 'ollama') return;
    const currentKey = document.getElementById('txt-ia-api-key')?.value;
    const currentModel = document.getElementById('sel-ia-modelo-cloud')?.value;
    if (currentKey && currentKey.trim()) configProveedores.keys[prevProv] = currentKey.trim();
    if (currentModel && currentModel !== '__custom_model_prompt__') configProveedores.modelos[prevProv] = currentModel.trim();
}

function _poblarSelectModelosCloudIA(selModeloCloud, modelosBase, modeloGuardado, fallbackPrimero = false, prov = null) {
    if (!selModeloCloud) return;
    selModeloCloud.innerHTML = '';
    const lista = [...(modelosBase || [])];
    if (modeloGuardado && !lista.some(m => m.id === modeloGuardado)) {
        lista.unshift({ id: modeloGuardado, nombre: `${modeloGuardado} (Guardado / Personalizado)` });
    }

    let matchFound = false;
    lista.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.text = m.nombre || m.id;
        if (m.id === modeloGuardado) {
            opt.selected = true;
            matchFound = true;
        }
        selModeloCloud.appendChild(opt);
    });

    const optCustom = document.createElement('option');
    optCustom.value = '__custom_model_prompt__';
    optCustom.text = '✍️ Escribir otro modelo...';
    selModeloCloud.appendChild(optCustom);

    if (matchFound) {
        selModeloCloud.value = modeloGuardado;
    } else if (fallbackPrimero && lista.length > 0) {
        selModeloCloud.value = lista[0].id;
        if (prov) configProveedores.modelos[prov] = lista[0].id;
    }
}

function _configurarUICloudProveedorIA(proveedor, info) {
    const cardTitle = document.getElementById('ia-cloud-card-title');
    const btnObtenerKey = document.getElementById('btn-ia-obtener-key');
    const txtApiKey = document.getElementById('txt-ia-api-key');
    const selModeloCloud = document.getElementById('sel-ia-modelo-cloud');

    if (cardTitle) cardTitle.innerText = info.cardTitulo;
    if (btnObtenerKey) {
        btnObtenerKey.innerText = info.linkTexto;
        btnObtenerKey.title = `Abrir consola oficial de ${info.nombre}`;
    }
    if (txtApiKey) {
        txtApiKey.placeholder = info.placeholder;
        txtApiKey.value = configProveedores.keys[proveedor] || '';
    }
    const activeModel = configProveedores.modelos[proveedor] || info.defaultModelo;
    _poblarSelectModelosCloudIA(selModeloCloud, info.modelos, activeModel, false, proveedor);
    actualizarBadgeEstadoIA(proveedor);

    const activeKey = configProveedores.keys[proveedor] || '';
    if (typeof eel !== 'undefined' && eel.rag_configurar_proveedor) {
        eel.rag_configurar_proveedor(proveedor, activeKey, activeModel)();
    }
    refrescarModelosProveedorActual(false);
}

function _alternarTarjetasProveedorIA(esOllama) {
    const cardLocal = document.getElementById('ia-card-local-ollama');
    const cardCloud = document.getElementById('ia-card-cloud-config');
    if (cardLocal) cardLocal.style.display = esOllama ? 'block' : 'none';
    if (cardCloud) cardCloud.style.display = esOllama ? 'none' : 'block';
}

// --- GESTIÓN DE PROVEEDORES DE IA (MODO HÍBRIDO) ---
function cambiarProveedorIA(proveedor) {
    if (!proveedor) proveedor = 'ollama';
    _preservarEstadoProveedorAnteriorIA();
    configProveedores.proveedorActivo = proveedor;

    const selProveedor = document.getElementById('sel-ia-proveedor');
    if (selProveedor && selProveedor.value !== proveedor) selProveedor.value = proveedor;
    const testStatus = document.getElementById('ia-cloud-test-status');
    if (testStatus) testStatus.innerHTML = '';
    const lblInfo = document.getElementById('lbl-info-modelos-cloud');
    if (lblInfo) lblInfo.innerHTML = '';

    const esOllama = proveedor === 'ollama';
    _alternarTarjetasProveedorIA(esOllama);

    if (esOllama) {
        actualizarBadgeEstadoIA('ollama');
        if (typeof eel !== 'undefined' && eel.rag_configurar_proveedor) {
            eel.rag_configurar_proveedor('ollama', '', '')();
        }
    } else if (PROVEEDORES_CLOUD[proveedor]) {
        _configurarUICloudProveedorIA(proveedor, PROVEEDORES_CLOUD[proveedor]);
    }

    if (typeof guardarTodosAjustes === 'function') guardarTodosAjustes(false);
    if (typeof actualizarGaugeTokensUI === 'function') actualizarGaugeTokensUI(true);
}

function _actualizarEstadoModelosCloudUI(lblInfo, res, prov, notificarUsuario) {
    if (lblInfo) {
        if (res.origen === 'live') {
            lblInfo.innerHTML = `<span style="color:#27ae60; font-weight:600;">🟢 ${res.modelos.length} modelos actualizados en vivo</span>`;
        } else if (res.origen === 'fallback_sin_key') {
            lblInfo.innerHTML = `<span style="color:#e67e22;">ℹ️ Ingresa tu clave para listar los modelos en vivo.</span>`;
        } else {
            lblInfo.innerHTML = `<span style="color:#747d8c;">ℹ️ Modelos estándar recomendados.</span>`;
        }
    }
    if (!notificarUsuario) return;
    if (res.origen === 'live') {
        mostrarToastLira(`Modelos de ${PROVEEDORES_CLOUD[prov]?.nombre || prov} actualizados.`, 'exito');
    } else if (res.error) {
        mostrarToastLira(`Usando lista base (${res.error})`, 'advertencia');
    }
}

async function _obtenerModelosProveedorBackendIA(prov, key) {
    if (typeof eel === 'undefined' || !eel.rag_obtener_modelos_proveedor) return null;
    const res = await eel.rag_obtener_modelos_proveedor(prov, key)();
    return (res && Array.isArray(res.modelos) && res.modelos.length > 0) ? res : null;
}

async function refrescarModelosProveedorActual(notificarUsuario = false) {
    const prov = configProveedores.proveedorActivo;
    if (!prov || prov === 'ollama') return;

    const btnRefresh = document.getElementById('btn-refrescar-modelos-cloud');
    const selModeloCloud = document.getElementById('sel-ia-modelo-cloud');
    const lblInfo = document.getElementById('lbl-info-modelos-cloud');

    if (btnRefresh) btnRefresh.innerText = '⏳ Cargando...';
    if (lblInfo) lblInfo.innerHTML = `<span style="color:#747d8c;">Consultando modelos activos de ${PROVEEDORES_CLOUD[prov]?.nombre || prov}...</span>`;

    try {
        const res = await _obtenerModelosProveedorBackendIA(prov, configProveedores.keys[prov] || '');
        if (res) {
            const modeloGuardado = configProveedores.modelos[prov] || PROVEEDORES_CLOUD[prov]?.defaultModelo;
            _poblarSelectModelosCloudIA(selModeloCloud, res.modelos, modeloGuardado, true, prov);
            _actualizarEstadoModelosCloudUI(lblInfo, res, prov, notificarUsuario);
        }
    } catch (e) {
        console.warn("⚠️ [LiraAI] Error consultando modelos en tiempo real:", e);
        if (lblInfo) lblInfo.innerHTML = `<span style="color:#e74c3c;">⚠️ Error consultando lista en vivo.</span>`;
    } finally {
        if (btnRefresh) btnRefresh.innerText = '🔄 Actualizar lista';
    }
}

function actualizarBadgeEstadoIA(proveedor) {
    const badgeDot = document.getElementById('ia-status-dot');
    const badgeTexto = document.getElementById('ia-status-texto');
    if (!badgeDot || !badgeTexto) return;

    if (proveedor === 'ollama') {
        badgeDot.style.background = '';
        if (estadoIA.ollamaOnline) {
            badgeDot.className = 'ia-status-dot';
            badgeTexto.innerText = 'Local';
        } else {
            badgeDot.className = 'ia-status-dot offline';
            badgeTexto.innerText = 'Local (Offline)';
        }
    } else if (proveedor === 'gemini') {
        badgeDot.className = 'ia-status-dot';
        badgeDot.style.background = '#4285F4';
        badgeTexto.innerText = 'Gemini';
    } else if (proveedor === 'groq') {
        badgeDot.className = 'ia-status-dot';
        badgeDot.style.background = '#F55036';
        badgeTexto.innerText = 'Groq';
    } else if (proveedor === 'openrouter') {
        badgeDot.className = 'ia-status-dot';
        badgeDot.style.background = '#6366F1';
        badgeTexto.innerText = 'OpenRouter';
    } else if (proveedor === 'openai') {
        badgeDot.className = 'ia-status-dot';
        badgeDot.style.background = '#10A37F';
        badgeTexto.innerText = 'ChatGPT';
    } else if (proveedor === 'deepseek') {
        badgeDot.className = 'ia-status-dot';
        badgeDot.style.background = '#4D6BFE';
        badgeTexto.innerText = 'DeepSeek';
    }
}

let timeoutDebounceKey = null;
function actualizarApiKeyProveedorActual(val) {
    const prov = configProveedores.proveedorActivo;
    if (prov && prov !== 'ollama') {
        configProveedores.keys[prov] = (val || '').trim();
        const mod = configProveedores.modelos[prov] || '';
        if (typeof eel !== 'undefined' && eel.rag_configurar_proveedor) {
            eel.rag_configurar_proveedor(prov, configProveedores.keys[prov], mod)();
        }

        // Guardar inmediatamente la API Key en el JSON de ajustes en disco
        if (typeof guardarTodosAjustes === 'function') {
            guardarTodosAjustes(false);
        }

        // Si el usuario pega o escribe una clave, consultar la lista viva de modelos y sincronizar tokens
        clearTimeout(timeoutDebounceKey);
        timeoutDebounceKey = setTimeout(() => {
            if (configProveedores.keys[prov].length > 10) {
                refrescarModelosProveedorActual(false);
                actualizarGaugeTokensUI(true);
            }
        }, 1200);
    }
}

const _SUGERENCIAS_MODELO_CLOUD = {
    gemini: 'gemini-2.0-flash',
    deepseek: 'deepseek-reasoner',
    groq: 'llama-3.3-70b-versatile'
};

async function _solicitarYAgregarModeloCustomCloud(prov) {
    const modeloActual = configProveedores.modelos[prov] || '';
    const sugerencia = _SUGERENCIAS_MODELO_CLOUD[prov] || '';
    const nuevoModelo = await liraPrompt(
        `Ingresa el nombre/ID exacto del modelo para ${PROVEEDORES_CLOUD[prov]?.nombre || prov}:\n(Ej: gemini-2.0-flash, deepseek-reasoner, llama-3.3-70b-versatile, etc.)`,
        modeloActual || sugerencia,
        'ia'
    );
    const sel = document.getElementById('sel-ia-modelo-cloud');
    if (!nuevoModelo || !nuevoModelo.trim()) {
        if (sel) sel.value = configProveedores.modelos[prov] || PROVEEDORES_CLOUD[prov]?.defaultModelo;
        return false;
    }
    const modTrim = nuevoModelo.trim();
    configProveedores.modelos[prov] = modTrim;
    if (sel) {
        if (!Array.from(sel.options).some(o => o.value === modTrim)) {
            const opt = document.createElement('option');
            opt.value = modTrim;
            opt.text = `${modTrim} (Personalizado)`;
            sel.insertBefore(opt, sel.firstChild);
        }
        sel.value = modTrim;
    }
    return true;
}

async function actualizarModeloCloudActual(val) {
    const prov = configProveedores.proveedorActivo;
    if (!prov || prov === 'ollama') return;

    if (val === '__custom_model_prompt__') {
        const ok = await _solicitarYAgregarModeloCustomCloud(prov);
        if (!ok) return;
    } else {
        configProveedores.modelos[prov] = (val || '').trim();
    }

    const key = configProveedores.keys[prov] || '';
    const activeMod = configProveedores.modelos[prov] || '';
    if (typeof eel !== 'undefined' && eel.rag_configurar_proveedor) {
        eel.rag_configurar_proveedor(prov, key, activeMod)();
    }
    if (typeof guardarTodosAjustes === 'function') guardarTodosAjustes(false);
    if (typeof actualizarGaugeTokensUI === 'function') actualizarGaugeTokensUI(false);
}

function abrirConsolaProveedorActual() {
    const prov = configProveedores.proveedorActivo;
    const info = PROVEEDORES_CLOUD[prov];
    if (info && info.linkKey) {
        if (typeof eel !== 'undefined' && eel.abrir_enlace_externo) {
            eel.abrir_enlace_externo(info.linkKey)();
        } else {
            window.open(info.linkKey, '_blank');
        }
    }
}

function toggleVisibilidadApiKey() {
    const txt = document.getElementById('txt-ia-api-key');
    if (txt) {
        txt.type = (txt.type === 'password') ? 'text' : 'password';
    }
}

function _setEstadoTestCloudIA(testStatus, color, texto, negrita = true) {
    if (!testStatus) return;
    const weight = negrita ? ' font-weight:600;' : '';
    testStatus.innerHTML = `<span style="color:${color};${weight}">${texto}</span>`;
}

async function probarConexionCloudIA() {
    const prov = configProveedores.proveedorActivo;
    if (prov === 'ollama') return;

    const btnTest = document.getElementById('btn-ia-test-cloud');
    const testStatus = document.getElementById('ia-cloud-test-status');
    const key = configProveedores.keys[prov] || '';
    const modelo = configProveedores.modelos[prov] || '';
    const nombreProv = PROVEEDORES_CLOUD[prov]?.nombre || prov;

    if (!key) {
        _setEstadoTestCloudIA(testStatus, '#e74c3c', `⚠️ Por favor ingresa primero la API Key de ${nombreProv}.`);
        return;
    }

    if (btnTest) {
        btnTest.disabled = true;
        btnTest.innerText = '⏳ Verificando conexión...';
    }
    _setEstadoTestCloudIA(testStatus, '#747d8c', `📡 Conectando con servidor de ${nombreProv}...`, false);

    try {
        if (typeof eel !== 'undefined' && eel.rag_verificar_conexion_cloud) {
            const res = await eel.rag_verificar_conexion_cloud(prov, key, modelo)();
            if (res && res.exito) {
                _setEstadoTestCloudIA(testStatus, '#27ae60', `✅ ${res.mensaje || '¡Conexión exitosa!'}`);
                mostrarToastLira(`Conexión exitosa con ${nombreProv}`, 'exito');
                refrescarModelosProveedorActual(false);
            } else {
                _setEstadoTestCloudIA(testStatus, '#e74c3c', `❌ Error: ${res?.error || 'No se pudo conectar'}`);
            }
            actualizarGaugeTokensUI(true);
        }
    } catch (e) {
        _setEstadoTestCloudIA(testStatus, '#e74c3c', `❌ Error de comunicación: ${e.message || e}`);
        actualizarGaugeTokensUI(true);
    } finally {
        if (btnTest) {
            btnTest.disabled = false;
            btnTest.innerText = '⚡ Probar Conexión con Proveedor';
        }
    }
}

// --- APERTURA Y CIERRE DEL PANEL ---
