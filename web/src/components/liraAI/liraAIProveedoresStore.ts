import {
  leerConfigProveedoresLegacy,
  notificarBloqueoPrivacidadLegacy,
} from '../../compat/liraAILegacyHelpers';
import {
  mostrarToastLegacy,
  solicitarTextoLegacy,
} from '../../compat/tutorialBridge';
import { actualizarGaugeTokensUI } from './liraAIGaugeTokens';
import {
  esProveedorCloud,
  normalizarModoSalidaIA,
  normalizarProveedorIA,
  PROVEEDORES_CLOUD,
  SUGERENCIAS_MODELO_CLOUD,
} from './liraAIProveedoresCatalogo';
import {
  actualizarMetaTarjetaCloudDOM,
  alternarTarjetasProveedorDOM,
  insertarOpcionCustomSelectCloud,
  leerValorInputDOM,
  limpiarEstadosCloudDOM,
  poblarSelectModelosCloudDOM,
  restaurarSelectModeloCloudDOM,
  setBotonEstadoDOM,
  setEstadoModelosCloudUI,
  setEstadoTestCloudUI,
  sincronizarSelectProveedorDOM,
  sincronizarSelectsModoSalidaDOM,
} from './liraAIProveedoresDOM';
import {
  $apiKeyVisible,
  $configProveedores,
  $modoSalidaIA,
  actualizarBadgeEstadoIA,
  actualizarConfigProveedoresState,
  estaPrivacidadActivaIA,
  estaSyncInicialIACompletada,
  invocarConfigurarProveedorEel,
  persistirAjustesIA,
  sincronizarEstadoConLegacyIA,
} from './liraAIState';
import type { ModeloCloudItem, ProveedorCloudId } from './types';

let timeoutDebounceKey: ReturnType<typeof setTimeout> | null = null;

function guardarModeloCloudEnEstado(
  prov: ProveedorCloudId,
  modeloId: string
): void {
  actualizarConfigProveedoresState((prev) => ({
    ...prev,
    modelos: { ...prev.modelos, [prov]: modeloId },
  }));
}

function preservarEstadoProveedorAnteriorDOM(): void {
  const prevProv = $configProveedores.get().proveedorActivo;
  if (!esProveedorCloud(prevProv)) return;

  const currentKey = leerValorInputDOM('txt-ia-api-key');
  const currentModel = leerValorInputDOM('sel-ia-modelo-cloud');
  const tieneModeloValido =
    Boolean(currentModel) && currentModel !== '__custom_model_prompt__';

  actualizarConfigProveedoresState((prev) => ({
    ...prev,
    keys: currentKey ? { ...prev.keys, [prevProv]: currentKey } : prev.keys,
    modelos: tieneModeloValido
      ? { ...prev.modelos, [prevProv]: currentModel }
      : prev.modelos,
  }));
}

function aplicarBloqueoPrivacidadOllama(accion: string): false {
  if (timeoutDebounceKey) {
    clearTimeout(timeoutDebounceKey);
    timeoutDebounceKey = null;
  }
  notificarBloqueoPrivacidadLegacy(accion);
  actualizarConfigProveedoresState((prev) => ({
    ...prev,
    proveedorActivo: 'ollama',
  }));
  sincronizarSelectProveedorDOM('ollama');
  alternarTarjetasProveedorDOM(true);
  actualizarBadgeEstadoIA('ollama');
  invocarConfigurarProveedorEel('ollama', '', '');
  return false;
}

export function cambiarModoSalidaIA(nuevoModo: string): void {
  $modoSalidaIA.set(normalizarModoSalidaIA(nuevoModo));
  sincronizarEstadoConLegacyIA();
  sincronizarSelectsModoSalidaDOM();
}

function absorberLegacyAntesDeSync(): void {
  if (estaSyncInicialIACompletada()) return;
  const leg = leerConfigProveedoresLegacy();
  if (!leg) return;

  actualizarConfigProveedoresState((prev) => ({
    ...prev,
    keys: { ...prev.keys, ...leg.keys } as Record<ProveedorCloudId, string>,
    modelos: {
      ...prev.modelos,
      ...leg.modelos,
    } as Record<ProveedorCloudId, string>,
  }));
}

function configurarProveedorCloudActivo(prov: ProveedorCloudId): void {
  const info = PROVEEDORES_CLOUD[prov];
  const cfg = $configProveedores.get();
  const activeKey = cfg.keys[prov] || '';
  const activeModel = cfg.modelos[prov] || info.defaultModelo;

  actualizarMetaTarjetaCloudDOM(info, activeKey);
  poblarSelectModelosCloudDOM(
    info.modelos,
    activeModel,
    false,
    guardarModeloCloudEnEstado,
    prov
  );
  actualizarBadgeEstadoIA(prov);
  invocarConfigurarProveedorEel(prov, activeKey, activeModel);
  void refrescarModelosProveedorActual(false);
}

export function cambiarProveedorIA(
  proveedor?: string,
  persistir = true
): boolean {
  const provNormalizado = normalizarProveedorIA(proveedor);
  if (esProveedorCloud(provNormalizado) && estaPrivacidadActivaIA()) {
    return aplicarBloqueoPrivacidadOllama('LiraAI en la nube');
  }

  absorberLegacyAntesDeSync();
  preservarEstadoProveedorAnteriorDOM();
  actualizarConfigProveedoresState((prev) => ({
    ...prev,
    proveedorActivo: provNormalizado,
  }));

  sincronizarSelectProveedorDOM(provNormalizado);
  limpiarEstadosCloudDOM();

  const esOllama = provNormalizado === 'ollama';
  alternarTarjetasProveedorDOM(esOllama);

  if (esOllama) {
    actualizarBadgeEstadoIA('ollama');
    invocarConfigurarProveedorEel('ollama', '', '');
  } else {
    configurarProveedorCloudActivo(provNormalizado);
  }

  if (persistir && estaSyncInicialIACompletada()) {
    void persistirAjustesIA();
  }
  void actualizarGaugeTokensUI(!esOllama && !estaPrivacidadActivaIA());
  return true;
}

export function validarProveedorIA(selectEl: HTMLSelectElement): boolean {
  if (estaPrivacidadActivaIA() && selectEl.value !== 'ollama') {
    selectEl.value = 'ollama';
    cambiarProveedorIA('ollama');
    return false;
  }
  return cambiarProveedorIA(selectEl.value);
}

function normalizarItemModeloCloud(item: unknown): ModeloCloudItem | null {
  if (typeof item !== 'object' || item === null) return null;
  const rec = item as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id : '';
  if (!id) return null;
  const nombre = typeof rec.nombre === 'string' ? rec.nombre : id;
  return { id, nombre };
}

function parsearModelosCloudRespuesta(raw: unknown): {
  modelos: ModeloCloudItem[];
  origen: string;
  error: string;
} | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.modelos)) return null;

  const modelos = obj.modelos
    .map(normalizarItemModeloCloud)
    .filter((m): m is ModeloCloudItem => m !== null);
  if (modelos.length === 0) return null;

  return {
    modelos,
    origen: typeof obj.origen === 'string' ? obj.origen : 'fallback',
    error: typeof obj.error === 'string' ? obj.error : '',
  };
}

function notificarResultadoModelosCloud(
  prov: ProveedorCloudId,
  res: { modelos: ModeloCloudItem[]; origen: string; error: string },
  notificarUsuario: boolean
): void {
  if (res.origen === 'live') {
    setEstadoModelosCloudUI(
      'exito',
      '#27ae60',
      `🟢 ${res.modelos.length} modelos actualizados en vivo`,
      true
    );
  } else if (res.origen === 'fallback_sin_key') {
    setEstadoModelosCloudUI(
      'advertencia',
      '#e67e22',
      'ℹ️ Ingresa tu clave para listar los modelos en vivo.'
    );
  } else {
    setEstadoModelosCloudUI(
      'neutral',
      '#747d8c',
      'ℹ️ Modelos estándar recomendados.'
    );
  }

  if (!notificarUsuario) return;
  if (res.origen === 'live') {
    mostrarToastLegacy(
      `Modelos de ${PROVEEDORES_CLOUD[prov].nombre} actualizados.`,
      'exito'
    );
  } else if (res.error) {
    mostrarToastLegacy(`Usando lista base (${res.error})`, 'advertencia');
  }
}

async function consultarYActualizarModelosCloud(
  prov: ProveedorCloudId,
  notificarUsuario: boolean
): Promise<void> {
  const rpc = window.eel?.rag_obtener_modelos_proveedor;
  if (typeof rpc !== 'function') return;

  const cfg = $configProveedores.get();
  const raw = await rpc(prov, cfg.keys[prov] || '')();
  const res = parsearModelosCloudRespuesta(raw);
  if (!res) return;

  const modeloGuardado =
    cfg.modelos[prov] || PROVEEDORES_CLOUD[prov].defaultModelo;
  poblarSelectModelosCloudDOM(
    res.modelos,
    modeloGuardado,
    true,
    guardarModeloCloudEnEstado,
    prov
  );
  notificarResultadoModelosCloud(prov, res, notificarUsuario);
}

export async function refrescarModelosProveedorActual(
  notificarUsuario = false
): Promise<void> {
  if (estaPrivacidadActivaIA()) {
    aplicarBloqueoPrivacidadOllama('consulta de modelos cloud');
    return;
  }

  const prov = $configProveedores.get().proveedorActivo;
  if (!esProveedorCloud(prov)) return;

  setBotonEstadoDOM('btn-refrescar-modelos-cloud', false, '⏳ Cargando...');
  setEstadoModelosCloudUI(
    'info',
    '#747d8c',
    `Consultando modelos activos de ${PROVEEDORES_CLOUD[prov].nombre}...`
  );

  try {
    await consultarYActualizarModelosCloud(prov, notificarUsuario);
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error consultando modelos en tiempo real:', err);
    setEstadoModelosCloudUI(
      'error',
      '#e74c3c',
      '⚠️ Error consultando lista en vivo.'
    );
  } finally {
    setBotonEstadoDOM(
      'btn-refrescar-modelos-cloud',
      false,
      '🔄 Actualizar lista'
    );
  }
}

export function actualizarApiKeyProveedorActual(val: string): void {
  if (estaPrivacidadActivaIA()) {
    aplicarBloqueoPrivacidadOllama('configuración de API Key externa');
    return;
  }

  const prov = $configProveedores.get().proveedorActivo;
  if (!esProveedorCloud(prov)) return;

  const keyLimpia = (val || '').trim();
  const siguiente = actualizarConfigProveedoresState((prev) => ({
    ...prev,
    keys: { ...prev.keys, [prov]: keyLimpia },
  }));

  invocarConfigurarProveedorEel(
    prov,
    keyLimpia,
    siguiente.modelos[prov] || ''
  );
  void persistirAjustesIA();

  if (timeoutDebounceKey) clearTimeout(timeoutDebounceKey);
  timeoutDebounceKey = setTimeout(() => {
    if (estaPrivacidadActivaIA()) return;
    if (($configProveedores.get().keys[prov] || '').length > 10) {
      void refrescarModelosProveedorActual(false);
      void actualizarGaugeTokensUI(true);
    }
  }, 1200);
}

async function solicitarYAgregarModeloCustomCloud(
  prov: ProveedorCloudId
): Promise<string | null> {
  const info = PROVEEDORES_CLOUD[prov];
  const modeloActual = $configProveedores.get().modelos[prov] || '';
  const nuevo = await solicitarTextoLegacy(
    `Ingresa el nombre/ID exacto del modelo para ${info.nombre}:\n(Ej: gemini-2.0-flash, deepseek-reasoner, llama-3.3-70b-versatile, etc.)`,
    modeloActual || SUGERENCIAS_MODELO_CLOUD[prov] || '',
    'ia'
  );

  if (!nuevo) {
    restaurarSelectModeloCloudDOM(modeloActual || info.defaultModelo);
    return null;
  }
  insertarOpcionCustomSelectCloud(nuevo);
  return nuevo;
}

export async function actualizarModeloCloudActual(val: string): Promise<void> {
  if (estaPrivacidadActivaIA()) {
    aplicarBloqueoPrivacidadOllama('selección de modelo cloud');
    return;
  }

  const prov = $configProveedores.get().proveedorActivo;
  if (!esProveedorCloud(prov)) return;

  const modeloFinal =
    val === '__custom_model_prompt__'
      ? await solicitarYAgregarModeloCustomCloud(prov)
      : (val || '').trim();
  if (!modeloFinal) return;

  const siguiente = actualizarConfigProveedoresState((prev) => ({
    ...prev,
    modelos: { ...prev.modelos, [prov]: modeloFinal },
  }));

  invocarConfigurarProveedorEel(
    prov,
    siguiente.keys[prov] || '',
    modeloFinal
  );
  await persistirAjustesIA();
  await actualizarGaugeTokensUI(false);
}

export function abrirConsolaProveedorActual(): void {
  if (estaPrivacidadActivaIA()) {
    notificarBloqueoPrivacidadLegacy('Consola externa de proveedor IA');
    return;
  }
  const prov = $configProveedores.get().proveedorActivo;
  if (!esProveedorCloud(prov)) return;

  const url = PROVEEDORES_CLOUD[prov].linkKey;
  if (typeof window.eel?.abrir_enlace_externo === 'function') {
    void window.eel.abrir_enlace_externo(url)();
  } else {
    window.open(url, '_blank');
  }
}

export function toggleVisibilidadApiKey(): void {
  const next = !$apiKeyVisible.get();
  $apiKeyVisible.set(next);
  const txt = document.getElementById('txt-ia-api-key');
  if (txt instanceof HTMLInputElement) {
    txt.type = next ? 'text' : 'password';
  }
}

function aplicarResultadoPruebaCloud(
  prov: ProveedorCloudId,
  res: Record<string, unknown> | undefined
): void {
  const nombreProv = PROVEEDORES_CLOUD[prov].nombre;
  if (res && res.exito) {
    const msgOk =
      typeof res.mensaje === 'string' && res.mensaje
        ? res.mensaje
        : '¡Conexión exitosa!';
    setEstadoTestCloudUI('exito', '#27ae60', `✅ ${msgOk}`);
    mostrarToastLegacy(`Conexión exitosa con ${nombreProv}`, 'exito');
    void refrescarModelosProveedorActual(false);
    return;
  }
  const msgErr =
    typeof res?.error === 'string' && res.error
      ? res.error
      : 'No se pudo conectar';
  setEstadoTestCloudUI('error', '#e74c3c', `❌ Error: ${msgErr}`);
}

export async function probarConexionCloudIA(): Promise<void> {
  if (estaPrivacidadActivaIA()) {
    setEstadoTestCloudUI(
      'advertencia',
      '#e67e22',
      '🛡️ Modo privacidad activo: conexiones externas bloqueadas.'
    );
    aplicarBloqueoPrivacidadOllama('prueba de conexión cloud');
    return;
  }

  const cfg = $configProveedores.get();
  const prov = cfg.proveedorActivo;
  if (!esProveedorCloud(prov)) return;

  const nombreProv = PROVEEDORES_CLOUD[prov].nombre;
  const key = cfg.keys[prov] || '';
  if (!key) {
    setEstadoTestCloudUI(
      'error',
      '#e74c3c',
      `⚠️ Por favor ingresa primero la API Key de ${nombreProv}.`
    );
    return;
  }

  setBotonEstadoDOM('btn-ia-test-cloud', true, '⏳ Verificando conexión...');
  setEstadoTestCloudUI(
    'info',
    '#747d8c',
    `📡 Conectando con servidor de ${nombreProv}...`,
    false
  );

  try {
    const rpc = window.eel?.rag_verificar_conexion_cloud;
    if (typeof rpc !== 'function') return;
    const res = await rpc(prov, key, cfg.modelos[prov] || '')();
    aplicarResultadoPruebaCloud(prov, res);
    await actualizarGaugeTokensUI(true);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    setEstadoTestCloudUI('error', '#e74c3c', `❌ Error de comunicación: ${msg}`);
    await actualizarGaugeTokensUI(true);
  } finally {
    setBotonEstadoDOM(
      'btn-ia-test-cloud',
      false,
      '⚡ Probar Conexión con Proveedor'
    );
  }
}
