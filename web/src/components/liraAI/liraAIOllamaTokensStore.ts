import {
  detenerLecturaAudioIALegacy,
  leerDiccionarioUsuarioLegacy,
  limpiarResaltadoBusquedaLegacy,
} from '../../compat/liraAILegacyHelpers';
import {
  cerrarOtrasFuncionesPrincipalesLegacy,
  mostrarAlertaLegacy,
  mostrarToastLegacy,
  traducirTextoLegacy,
} from '../../compat/tutorialBridge';
import { $ajustes } from '../../store';
import {
  agregarMensajeAIChat,
  cargarHistorialChatDocumento,
} from './liraAIChatStore';
import { actualizarGaugeTokensUI } from './liraAIGaugeTokens';
import { cargarPromptsPersonalizados } from './liraAIPromptsStore';
import {
  esProveedorCloud,
  normalizarProveedorIA,
} from './liraAIProveedoresCatalogo';
import { setBotonEstadoDOM } from './liraAIProveedoresDOM';
import {
  cambiarModoSalidaIA,
  cambiarProveedorIA,
} from './liraAIProveedoresStore';
import {
  $configProveedores,
  $conectandoOllama,
  $estadoIA,
  $estadoOllamaHtml,
  $iniciandoOllama,
  $liraAIAbierto,
  $progresoIndexacion,
  $tabIAActivo,
  actualizarBadgeEstadoIA,
  actualizarConfigProveedoresState,
  actualizarEstadoIAState,
  asegurarAjustesHidratadosIA,
  estaPrivacidadActivaIA,
  marcarSyncInicialIACompletada,
  obtenerPromesaSyncInicialIA,
  persistirAjustesIA,
  registrarPromesaSyncInicialIA,
} from './liraAIState';
import type { ProveedorCloudId, TabIAId } from './types';

function normalizarTabIA(tabId: string): TabIAId {
  if (tabId === 'solicitudes' || tabId === 'fuentes' || tabId === 'config') {
    return tabId;
  }
  return 'chat';
}

export function abrirModalIA(): void {
  cerrarOtrasFuncionesPrincipalesLegacy('ia');
  $liraAIAbierto.set(true);

  const modal = document.getElementById('modal-ia');
  if (modal) modal.style.display = 'flex';

  const provActual = estaPrivacidadActivaIA()
    ? 'ollama'
    : $configProveedores.get().proveedorActivo;
  cambiarProveedorIA(provActual, false);
  void verificarEstadoIA();
  void cargarHistorialChatDocumento();
  void cargarPromptsPersonalizados();
  void actualizarGaugeTokensUI(!estaPrivacidadActivaIA());
}

export function cerrarModalIA(): void {
  $liraAIAbierto.set(false);
  const modal = document.getElementById('modal-ia');
  if (modal) modal.style.display = 'none';
  detenerLecturaAudioIALegacy();
  limpiarResaltadoBusquedaLegacy(true);
  void persistirAjustesIA();
}

export function cambiarTabIA(tabId: string): void {
  const tab = normalizarTabIA(tabId);
  $tabIAActivo.set(tab);

  document
    .querySelectorAll('.tab-ia-btn')
    .forEach((btn) => btn.classList.remove('active'));
  document
    .querySelectorAll('.ia-tab-panel')
    .forEach((panel) => panel.classList.remove('active'));

  document.getElementById(`btn-tab-${tab}`)?.classList.add('active');
  document.getElementById(`ia-tab-${tab}`)?.classList.add('active');
  void actualizarGaugeTokensUI(false);
}

function setEstadoOllamaDOM(html: string): void {
  $estadoOllamaHtml.set(html);
  const txtStatus = document.getElementById('ia-config-ollama-status');
  if (txtStatus) txtStatus.innerHTML = html;
}

function escaparHtmlBasico(texto: string): string {
  return String(texto || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function invocarCambiarModelosEel(
  chatModel: string | null,
  embedModel: string | null
): Promise<void> {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.rag_cambiar_modelos;
  if (typeof rpc === 'function') {
    await rpc(chatModel, embedModel)();
  }
}

export function marcarIAOffline(errorMsg: string): void {
  actualizarEstadoIAState((prev) => ({ ...prev, ollamaOnline: false }));
  actualizarBadgeEstadoIA($configProveedores.get().proveedorActivo);
  const safeMsg = escaparHtmlBasico(errorMsg);
  setEstadoOllamaDOM(
    `<span style="color:#e74c3c; font-weight:bold;">🔴 Desconectado</span> <br><small style="color:#7f8c8d;">${safeMsg}</small>`
  );
}

function seleccionarPrimerModeloSiFalta(modelos: string[]): string {
  const actual = $estadoIA.get().modeloChatSeleccionado;
  if (modelos.includes(actual)) return actual;
  const primero = modelos[0];
  actualizarEstadoIAState((prev) => ({
    ...prev,
    modeloChatSeleccionado: primero,
  }));
  void invocarCambiarModelosEel(primero, null);
  return primero;
}

export function poblarSelectoresModelos(modelos: string[]): void {
  const selectChat = document.getElementById('ia-select-modelo-chat');
  if (!(selectChat instanceof HTMLSelectElement)) return;

  selectChat.innerHTML = '';
  if (!modelos || modelos.length === 0) {
    const opt = document.createElement('option');
    opt.value = 'llama3.2';
    opt.text = 'llama3.2 (No detectado aún)';
    selectChat.appendChild(opt);
    return;
  }

  const seleccionado = seleccionarPrimerModeloSiFalta(modelos);
  selectChat.onchange = async () => {
    const nuevoModelo = selectChat.value;
    actualizarEstadoIAState((prev) => ({
      ...prev,
      modeloChatSeleccionado: nuevoModelo,
    }));
    try {
      await invocarCambiarModelosEel(nuevoModelo, null);
    } catch (err) {
      console.warn('⚠️ [LiraAI] Error cambiando modelo:', err);
    }
    void persistirAjustesIA();
  };

  for (const m of modelos) {
    const opt = document.createElement('option');
    opt.value = m;
    opt.text = m;
    opt.selected = m === seleccionado;
    selectChat.appendChild(opt);
  }
}

function extraerModelosOllama(res: Record<string, unknown>): string[] {
  const raw = res.modelos_instalados ?? res.modelos_disponibles;
  if (!Array.isArray(raw)) return [];
  return raw.filter((m): m is string => typeof m === 'string');
}

function aplicarEstadoOllamaOnline(res: Record<string, unknown>): void {
  const modelos = extraerModelosOllama(res);
  actualizarEstadoIAState((prev) => ({
    ...prev,
    ollamaOnline: true,
    modelosChat: modelos,
  }));
  actualizarBadgeEstadoIA($configProveedores.get().proveedorActivo);
  const sufijo = modelos.length === 1 ? '' : 's';
  setEstadoOllamaDOM(
    `<span style="color:#27ae60; font-weight:bold;">🟢 Conectado</span> (Puerto 11434, ${modelos.length} modelo${sufijo})`
  );
  poblarSelectoresModelos(modelos);
}

export async function verificarEstadoIA(): Promise<void> {
  const rpc = window.eel?.rag_verificar_estado;
  if (typeof rpc !== 'function') {
    marcarIAOffline('Reinicio de LiraLoud necesario para sincronizar Eel');
    return;
  }
  try {
    const res = await rpc()();
    if (!res || !(res.ollama_online || res.ollama_activo)) {
      const msg =
        typeof res?.error === 'string' && res.error
          ? res.error
          : 'Servidor Ollama no disponible';
      marcarIAOffline(msg);
      return;
    }
    aplicarEstadoOllamaOnline(res);
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error verificando estado de IA:', err);
    marcarIAOffline('Error de conexión con el backend');
  }
}

function obtenerElementosProgresoIndexacion(): {
  btn: HTMLButtonElement | null;
  txtProgreso: HTMLElement | null;
  barProgreso: HTMLElement | null;
  contProgreso: HTMLElement | null;
} {
  const btnEl = document.getElementById('btn-ia-indexar');
  return {
    btn: btnEl instanceof HTMLButtonElement ? btnEl : null,
    txtProgreso:
      document.getElementById('ia-index-progreso-texto') ||
      document.getElementById('ia-txt-progreso-index'),
    barProgreso:
      document.getElementById('ia-index-progreso') ||
      document.getElementById('ia-progress-bar'),
    contProgreso: document.getElementById('ia-progress-container'),
  };
}

function registrarExitoIndexacion(
  res: Record<string, unknown>,
  barProgreso: HTMLElement | null,
  txtProgreso: HTMLElement | null
): void {
  const totalChunks = Number(res.total_chunks) || 0;
  const totalPaginas = Number(res.total_paginas) || 1;
  const docIdRaw =
    typeof res.doc_id === 'string' && res.doc_id ? res.doc_id : 'PDF';
  const docIdHtml = escaparHtmlBasico(docIdRaw);
  const textoHtml = `✅ <b>Indexado con éxito:</b> ${totalChunks} fragmentos estructurados (${totalPaginas} páginas).`;

  actualizarEstadoIAState((prev) => ({
    ...prev,
    documentoIndexado: true,
    totalChunks,
  }));
  $progresoIndexacion.set({
    visible: true,
    porcentaje: 100,
    textoHtml,
    enCurso: false,
  });
  if (barProgreso) barProgreso.style.width = '100%';
  if (txtProgreso) txtProgreso.innerHTML = textoHtml;
  agregarMensajeAIChat(
    `He indexado el documento actual (**${docIdHtml}**) con **${totalChunks} fragmentos semánticos** y memoria completa. ¡Ahora puedes hacerme cualquier consulta clínica, metodológica o pedirme resúmenes detallados!`
  );
}

function aplicarResultadoIndexacion(
  res: Record<string, unknown> | null | undefined,
  barProgreso: HTMLElement | null,
  txtProgreso: HTMLElement | null
): void {
  if (res && res.exito) {
    registrarExitoIndexacion(res, barProgreso, txtProgreso);
    return;
  }

  const msgErr =
    typeof res?.error === 'string' && res.error ? res.error : 'Desconocido';
  const errHtml = `❌ <span style="color:#e74c3c;">Error al indexar: ${escaparHtmlBasico(msgErr)}</span>`;
  $progresoIndexacion.set({
    visible: true,
    porcentaje: 0,
    textoHtml: errHtml,
    enCurso: false,
  });
  if (txtProgreso) txtProgreso.innerHTML = errHtml;
}

function iniciarVisualIndexacion(
  elems: ReturnType<typeof obtenerElementosProgresoIndexacion>
): void {
  const labelCargando = traducirTextoLegacy(
    'msg-ia-indexando-doc',
    'Indexando documento en ChromaDB...'
  );
  if (elems.btn) {
    elems.btn.disabled = true;
    elems.btn.innerHTML = `<span class="ia-spinner"></span> ${labelCargando}`;
  }
  const msg = 'Extrayendo texto, oraciones y calculando embeddings...';
  $progresoIndexacion.set({
    visible: true,
    porcentaje: 30,
    textoHtml: msg,
    enCurso: true,
  });
  if (elems.contProgreso) elems.contProgreso.style.display = 'block';
  if (elems.barProgreso) elems.barProgreso.style.width = '30%';
  if (elems.txtProgreso) elems.txtProgreso.innerText = msg;
}

export async function indexarDocumentoActualIA(): Promise<void> {
  const rpc = window.eel?.rag_indexar_documento_actual;
  const elems = obtenerElementosProgresoIndexacion();
  if (!elems.btn && typeof rpc !== 'function') return;

  iniciarVisualIndexacion(elems);
  try {
    if (typeof rpc === 'function') {
      const res = await rpc(leerDiccionarioUsuarioLegacy())();
      aplicarResultadoIndexacion(res, elems.barProgreso, elems.txtProgreso);
    }
  } catch (err) {
    console.error('❌ [LiraAI] Error indexando documento:', err);
    const msg = err instanceof Error ? err.message : String(err);
    const errHtml = `❌ <span style="color:#e74c3c;">Excepción: ${escaparHtmlBasico(msg)}</span>`;
    $progresoIndexacion.set({
      visible: true,
      porcentaje: 0,
      textoHtml: errHtml,
      enCurso: false,
    });
    if (elems.txtProgreso) elems.txtProgreso.innerHTML = errHtml;
  } finally {
    if (elems.btn) {
      elems.btn.disabled = false;
      elems.btn.innerHTML = '📥 Indexar / Re-indexar Documento Actual';
    }
  }
}

function notificarOllamaFaltante(
  mensaje: string | undefined,
  prefijo: string
): void {
  const detalle =
    mensaje || 'Descarga Ollama desde ollama.com para usar modelos locales.';
  void mostrarAlertaLegacy(`${prefijo}: ${detalle}`, 'advertencia');
}

async function ejecutarInicioOllamaRpc(): Promise<{
  instalado: boolean;
  mensaje?: string;
} | null> {
  const rpc = window.eel?.iniciar_ollama_local;
  if (typeof rpc !== 'function') return null;
  const res = await rpc()();
  const instalado = Boolean(res && (res as Record<string, unknown>).instalado);
  const mensaje =
    res && typeof res.mensaje === 'string' ? res.mensaje : undefined;
  return { instalado, mensaje };
}

export async function conectarOIniciarOllama(): Promise<void> {
  $conectandoOllama.set(true);
  setBotonEstadoDOM('btn-conectar-ollama', true, 'Conectando...');
  try {
    const res = await ejecutarInicioOllamaRpc();
    if (res && !res.instalado) {
      notificarOllamaFaltante(res.mensaje, 'Ollama no instalado');
      return;
    }
    if (res?.mensaje) mostrarToastLegacy(res.mensaje);
    await verificarEstadoIA();
  } catch {
    mostrarToastLegacy('Error al conectar con Ollama', 'error');
  } finally {
    $conectandoOllama.set(false);
    setBotonEstadoDOM('btn-conectar-ollama', false, 'Conectar / Iniciar Ollama');
  }
}

export async function iniciarOllamaDesdeUI(): Promise<void> {
  $iniciandoOllama.set(true);
  setBotonEstadoDOM('btn-iniciar-ollama', true, 'Iniciando...');
  try {
    const res = await ejecutarInicioOllamaRpc();
    if (res) {
      mostrarToastLegacy(res.mensaje || 'Listo');
      if (!res.instalado) {
        notificarOllamaFaltante(res.mensaje, 'Ollama no detectado');
      }
    }
  } catch {
    mostrarToastLegacy('Error al iniciar Ollama', 'error');
  } finally {
    $iniciandoOllama.set(false);
    setBotonEstadoDOM('btn-iniciar-ollama', false, '▶ Iniciar Ollama');
  }
}

function filtrarMapaCloud(
  raw: Record<string, string> | undefined,
  base: Record<ProveedorCloudId, string>
): Record<ProveedorCloudId, string> {
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base };
  for (const k of Object.keys(base) as ProveedorCloudId[]) {
    if (typeof raw[k] === 'string') out[k] = raw[k];
  }
  return out;
}

async function fusionarApiKeysJsonDedicado(): Promise<void> {
  const rpc = window.eel?.cargar_api_keys_json;
  if (typeof rpc !== 'function') return;
  try {
    const apiData = await rpc()();
    if (!apiData || typeof apiData !== 'object') return;
    actualizarConfigProveedoresState((prev) => ({
      proveedorActivo: apiData.proveedorActivo
        ? normalizarProveedorIA(apiData.proveedorActivo)
        : prev.proveedorActivo,
      keys: filtrarMapaCloud(apiData.keys, prev.keys),
      modelos: filtrarMapaCloud(apiData.modelos, prev.modelos),
    }));
  } catch {
    // Silencioso si no existe api_keys.json aún
  }
}

function aplicarAjustesDesdeStoreHidratado(): void {
  const ajustes = $ajustes.get();
  actualizarConfigProveedoresState((prev) => ({
    proveedorActivo: normalizarProveedorIA(ajustes.ia_proveedor_activo),
    keys: filtrarMapaCloud(ajustes.ia_cloud_keys, prev.keys),
    modelos: filtrarMapaCloud(ajustes.ia_cloud_modelos, prev.modelos),
  }));
  actualizarEstadoIAState((prev) => ({
    ...prev,
    modeloChatSeleccionado:
      ajustes.ia_modelo_chat || prev.modeloChatSeleccionado,
    modeloEmbedSeleccionado:
      ajustes.ia_modelo_embed || prev.modeloEmbedSeleccionado,
  }));
  if (ajustes.ia_modo_salida) {
    cambiarModoSalidaIA(ajustes.ia_modo_salida);
  }
}

async function ejecutarSincronizacionInicialIA(): Promise<void> {
  try {
    await asegurarAjustesHidratadosIA();
    aplicarAjustesDesdeStoreHidratado();
    await fusionarApiKeysJsonDedicado();

    const privacidad = estaPrivacidadActivaIA();
    const provActual = $configProveedores.get().proveedorActivo;
    const provSeguro =
      privacidad && esProveedorCloud(provActual) ? 'ollama' : provActual;

    if (provSeguro !== provActual) {
      actualizarConfigProveedoresState((prev) => ({
        ...prev,
        proveedorActivo: 'ollama',
      }));
    }

    cambiarProveedorIA(provSeguro, false);
    if (!esProveedorCloud(provSeguro)) {
      await actualizarGaugeTokensUI(false);
    }
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error sincronizando ajustes iniciales de IA:', err);
  } finally {
    marcarSyncInicialIACompletada();
  }
}

export async function sincronizarAjustesInicialesIA(): Promise<void> {
  const existente = obtenerPromesaSyncInicialIA();
  if (existente) {
    await existente;
    return;
  }
  const tarea = ejecutarSincronizacionInicialIA();
  registrarPromesaSyncInicialIA(tarea);
  await tarea;
}
