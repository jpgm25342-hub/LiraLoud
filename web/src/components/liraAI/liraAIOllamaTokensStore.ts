import {
  detenerLecturaAudioIALegacy,
  leerDiccionarioUsuarioLegacy,
  limpiarResaltadoBusquedaLegacy,
} from '../../core/runtime/liraAIRuntime';
import {
  cerrarOtrasFuncionesPrincipalesLegacy,
  mostrarAlertaLegacy,
  mostrarToastLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { t } from '../../i18n';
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
import {
  cambiarModoSalidaIA,
  cambiarProveedorIA,
} from './liraAIProveedoresStore';
import {
  $configProveedores,
  $conectandoOllama,
  $embedMotorIA,
  $estadoIA,
  $estadoOllamaHtml,
  $estadoOllamaUI,
  $iniciandoOllama,
  $liraAIAbierto,
  $ollamaEmbedModelIA,
  $progresoIndexacion,
  $rerankerActivoIA,
  $tabIAActivo,
  actualizarBadgeEstadoIA,
  actualizarConfigProveedoresState,
  actualizarEstadoIAState,
  asegurarAjustesHidratadosIA,
  estaPrivacidadActivaIA,
  invocarConfigurarRecuperacionEel,
  marcarSyncInicialIACompletada,
  normalizarEmbedMotorIA,
  obtenerPromesaSyncInicialIA,
  persistirAjustesIA,
  registrarPromesaSyncInicialIA,
} from './liraAIState';
import type { EstadoOllamaUIIA, ProveedorCloudId, TabIAId } from './types';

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
  void actualizarGaugeTokensUI(false);
}

function actualizarEstadoOllamaUI(
  estado: EstadoOllamaUIIA['estado'],
  detalle: string,
  htmlLegacy: string
): void {
  $estadoOllamaUI.set({ estado, detalle });
  $estadoOllamaHtml.set(htmlLegacy);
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
  const lblDesconectado = t('lbl-ollama-desconectado', '🔴 Desconectado');
  actualizarEstadoOllamaUI(
    'offline',
    errorMsg,
    `<span style="color:var(--ui-accent-warm); font-weight:bold;">${lblDesconectado}</span> <br><small style="color:var(--ui-ink-muted);">${safeMsg}</small>`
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

export async function seleccionarModeloChatOllama(
  nuevoModelo: string
): Promise<void> {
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
}

export function poblarSelectoresModelos(modelos: string[]): void {
  const lista = Array.isArray(modelos) ? modelos : [];
  actualizarEstadoIAState((prev) => ({
    ...prev,
    modelosChat: lista,
  }));
  if (lista.length > 0) {
    seleccionarPrimerModeloSiFalta(lista);
  }
}

const EMBED_KEYWORDS = [
  'embed',
  'bge',
  'e5',
  'minilm',
  'gte',
  'arctic',
  'mxbai',
  'nomic',
];

export function priorizarModelosEmbedOllama(modelos: string[]): string[] {
  if (!Array.isArray(modelos)) return [];
  const unicos = Array.from(
    new Set(
      modelos.filter(
        (m): m is string => typeof m === 'string' && m.trim().length > 0
      )
    )
  );
  const esEmbed = (m: string) => {
    const lower = m.toLowerCase();
    return EMBED_KEYWORDS.some((kw) => lower.includes(kw));
  };
  return [...unicos.filter(esEmbed), ...unicos.filter((m) => !esEmbed(m))];
}

export function cambiarEmbedMotorIA(nuevoMotor: string): void {
  const motor = normalizarEmbedMotorIA(nuevoMotor);
  $embedMotorIA.set(motor);
  invocarConfigurarRecuperacionEel(
    motor,
    $ollamaEmbedModelIA.get(),
    $rerankerActivoIA.get()
  );
  void persistirAjustesIA();
}

export function cambiarModeloEmbedOllamaIA(nuevoModelo: string): void {
  $ollamaEmbedModelIA.set(nuevoModelo);
  invocarConfigurarRecuperacionEel(
    $embedMotorIA.get(),
    nuevoModelo,
    $rerankerActivoIA.get()
  );
  void persistirAjustesIA();
}

export function cambiarRerankerActivoIA(activo: boolean): void {
  $rerankerActivoIA.set(activo);
  invocarConfigurarRecuperacionEel(
    $embedMotorIA.get(),
    $ollamaEmbedModelIA.get(),
    activo
  );
  void persistirAjustesIA();
}

function extraerModelosOllama(res: Record<string, unknown>): string[] {
  const raw = res.modelos_instalados ?? res.modelos_disponibles;
  if (!Array.isArray(raw)) return [];
  return raw.filter((m): m is string => typeof m === 'string');
}

function extraerModelosEmbedOllama(
  res: Record<string, unknown>,
  modelos: string[]
): string[] {
  const rawEmbed = res.modelos_ollama_embed;
  if (Array.isArray(rawEmbed) && rawEmbed.length > 0) {
    return rawEmbed.filter(
      (m): m is string => typeof m === 'string' && m.trim().length > 0
    );
  }
  return priorizarModelosEmbedOllama(modelos);
}

function aplicarEstadoOllamaOnline(res: Record<string, unknown>): void {
  const modelos = extraerModelosOllama(res);
  const modelosEmbed = extraerModelosEmbedOllama(res, modelos);
  actualizarEstadoIAState((prev) => ({
    ...prev,
    ollamaOnline: true,
    modelosChat: modelos,
    modelosEmbed,
  }));
  if (!$ollamaEmbedModelIA.get() && modelosEmbed.length > 0) {
    $ollamaEmbedModelIA.set(modelosEmbed[0]);
  }
  actualizarBadgeEstadoIA($configProveedores.get().proveedorActivo);
  const detalle = modelos.length === 1
    ? t('lbl-ollama-puerto-modelos-uno', 'Puerto {port}, {count} modelo', { port: 11434, count: modelos.length })
    : t('lbl-ollama-puerto-modelos', 'Puerto {port}, {count} modelos', { port: 11434, count: modelos.length });
  const lblConectado = t('lbl-ollama-conectado-texto', 'Conectado');
  actualizarEstadoOllamaUI(
    'online',
    detalle,
    `<span style="color:var(--ui-success); font-weight:bold;"><svg viewBox="0 0 16 16" width="10" height="10" fill="currentColor" style="vertical-align:middle;margin-right:4px;" aria-hidden="true"><circle cx="8" cy="8" r="6"/></svg>${lblConectado}</span> (${detalle})`
  );
  poblarSelectoresModelos(modelos);
}

export async function verificarEstadoIA(): Promise<void> {
  const rpc = window.eel?.rag_verificar_estado;
  if (typeof rpc !== 'function') {
    marcarIAOffline(t('err-ollama-reinicio-eel', 'Reinicio de LiraLoud necesario para sincronizar Eel'));
    return;
  }
  try {
    const res = await rpc()();
    if (!res || !(res.ollama_online || res.ollama_activo)) {
      const msg =
        typeof res?.error === 'string' && res.error
          ? res.error
          : t('err-ollama-no-disponible', 'Servidor Ollama no disponible');
      marcarIAOffline(msg);
      return;
    }
    aplicarEstadoOllamaOnline(res);
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error verificando estado de IA:', err);
    marcarIAOffline(t('err-ollama-conexion-backend', 'Error de conexión con el backend'));
  }
}

function registrarExitoIndexacion(res: Record<string, unknown>): void {
  const totalChunks = Number(res.total_chunks) || 0;
  const totalPaginas = Number(res.total_paginas) || 1;
  const docIdRaw =
    typeof res.doc_id === 'string' && res.doc_id ? res.doc_id : 'PDF';
  const docIdHtml = escaparHtmlBasico(docIdRaw);
  const detalle = `${totalChunks} fragmentos estructurados (${totalPaginas} páginas).`;
  const textoHtml = `✅ <b>Indexado con éxito:</b> ${detalle}`;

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
    tono: 'exito',
    titulo: 'Indexado con éxito:',
    detalle,
  });
  agregarMensajeAIChat(
    `He indexado el documento actual (**${docIdHtml}**) con **${totalChunks} fragmentos semánticos** y memoria completa. ¡Ahora puedes hacerme cualquier consulta clínica, metodológica o pedirme resúmenes detallados!`
  );
}

function aplicarResultadoIndexacion(
  res: Record<string, unknown> | null | undefined
): void {
  if (res && res.exito) {
    registrarExitoIndexacion(res);
    return;
  }

  const msgErr =
    typeof res?.error === 'string' && res.error ? res.error : 'Desconocido';
  const errHtml = `❌ <span style="color:var(--ui-accent-warm);">Error al indexar: ${escaparHtmlBasico(msgErr)}</span>`;
  $progresoIndexacion.set({
    visible: true,
    porcentaje: 0,
    textoHtml: errHtml,
    enCurso: false,
    tono: 'error',
    titulo: 'Error al indexar:',
    detalle: msgErr,
  });
}

function iniciarVisualIndexacion(): void {
  const msg = 'Extrayendo texto, oraciones y calculando embeddings...';
  $progresoIndexacion.set({
    visible: true,
    porcentaje: 30,
    textoHtml: msg,
    enCurso: true,
    tono: 'info',
    titulo: '',
    detalle: msg,
  });
}

export async function indexarDocumentoActualIA(): Promise<void> {
  const rpc = window.eel?.rag_indexar_documento_actual;
  if (typeof rpc !== 'function') return;

  iniciarVisualIndexacion();
  const motor = $embedMotorIA.get();
  const modelo = $ollamaEmbedModelIA.get();
  const reranker = $rerankerActivoIA.get();
  invocarConfigurarRecuperacionEel(motor, modelo, reranker);
  try {
    const res = await rpc(
      leerDiccionarioUsuarioLegacy(),
      motor,
      modelo,
      reranker
    )();
    aplicarResultadoIndexacion(res);
  } catch (err) {
    console.error('❌ [LiraAI] Error indexando documento:', err);
    const msg = err instanceof Error ? err.message : String(err);
    const errHtml = `❌ <span style="color:var(--ui-accent-warm);">Excepción: ${escaparHtmlBasico(msg)}</span>`;
    $progresoIndexacion.set({
      visible: true,
      porcentaje: 0,
      textoHtml: errHtml,
      enCurso: false,
      tono: 'error',
      titulo: 'Excepción:',
      detalle: msg,
    });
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
  }
}

export async function iniciarOllamaDesdeUI(): Promise<void> {
  $iniciandoOllama.set(true);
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
  $embedMotorIA.set(normalizarEmbedMotorIA(ajustes.ia_embed_motor));
  if (typeof ajustes.ia_embed_model === 'string') {
    $ollamaEmbedModelIA.set(ajustes.ia_embed_model);
  }
  $rerankerActivoIA.set(Boolean(ajustes.ia_reranker_activo));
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
