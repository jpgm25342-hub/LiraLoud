import { atom, map } from 'nanostores';
import {
  leerPrivacidadLegacyDOM,
  mostrarToastLegacy,
  sincronizarEstadoIALegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from '../../store';
import {
  normalizarCatalogoHF,
  normalizarHardwareInfo,
  normalizarIniciarOllama,
  type DescargaActivaOllama,
  type EstadoDescargaLocal,
  type HardwareInfoOllama,
  type ModeloHF,
  type ProgresoTarjetaOllama,
  type TipoModeloOllama,
} from './types';

export const $tiendaOllamaAbierta = atom<boolean>(false);
export const $cargandoHardware = atom<boolean>(false);
export const $alertaNoInstalado = atom<string | null>(null);
export const $hardwareInfo = atom<HardwareInfoOllama | null>(null);
export const $instaladosOllama = atom<string[]>([]);
export const $recomPanelAbierto = atom<boolean>(false);
export const $queryHF = atom<string>('');
export const $cargandoCatalogo = atom<boolean>(false);
export const $errorCatalogo = atom<string | null>(null);
export const $bloqueadoPorPrivacidad = atom<boolean>(false);
export const $modelosHF = atom<ModeloHF[]>([]);

export const $descargasActivas = map<Record<string, DescargaActivaOllama>>({});
export const $estadoDescargaPorModelo = map<Record<string, EstadoDescargaLocal>>({});
export const $ultimoPctPorModelo = map<Record<string, number>>({});
export const $tipoPendientePorModelo = map<Record<string, TipoModeloOllama>>({});
export const $progresoTarjetaPorModelo = map<Record<string, ProgresoTarjetaOllama>>({});

let catalogoRequestSeq = 0;

function setRecordKey<T>(
  store: { get(): Record<string, T>; set(val: Record<string, T>): void },
  key: string,
  value: T
): void {
  store.set({
    ...store.get(),
    [key]: value,
  });
}

function deleteRecordKey<T>(
  store: { get(): Record<string, T>; set(val: Record<string, T>): void },
  key: string
): void {
  const current = store.get();
  if (!(key in current)) return;
  const next = { ...current };
  delete next[key];
  store.set(next);
}

export function estaModoPrivacidadActivo(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}

async function asegurarAjustesHidratados(): Promise<void> {
  if ($ajustesHidratados.get()) return;
  try {
    await hidratarAjustesDesdeBackend();
  } catch {
    // Continuar con estado local si eel no responde
  }
}

async function obtenerHardwareOllamaSeguro(
  fallback: HardwareInfoOllama | null = null
): Promise<HardwareInfoOllama> {
  const fn = typeof window !== 'undefined' ? window.eel?.obtener_info_hardware_ollama : undefined;
  if (typeof fn !== 'function') return fallback ?? normalizarHardwareInfo(null);
  try {
    return normalizarHardwareInfo(await fn()());
  } catch {
    return fallback ?? normalizarHardwareInfo(null);
  }
}

async function intentarIniciarOllamaSiInactivo(info: HardwareInfoOllama): Promise<{
  info: HardwareInfoOllama;
  noInstaladoMsg: string | null;
}> {
  const fnInit = typeof window !== 'undefined' ? window.eel?.iniciar_ollama_local : undefined;
  if (info.ollama_activo || typeof fnInit !== 'function') return { info, noInstaladoMsg: null };
  try {
    const initRes = normalizarIniciarOllama(await fnInit()());
    if (initRes.exito) return { info: await obtenerHardwareOllamaSeguro(info), noInstaladoMsg: null };
    if (initRes.instalado === false) {
      return {
        info,
        noInstaladoMsg: initRes.mensaje
          || 'Ollama no está instalado. Descarga Ollama desde ollama.com para acceder a los modelos locales.',
      };
    }
  } catch { /* conservar info actual */ }
  return { info, noInstaladoMsg: null };
}

export async function abrirTiendaOllama(): Promise<void> {
  $tiendaOllamaAbierta.set(true);
  await asegurarAjustesHidratados();
  $alertaNoInstalado.set(null);
  $recomPanelAbierto.set(false);
  $cargandoHardware.set(true);

  const inicial = await obtenerHardwareOllamaSeguro();
  const { info, noInstaladoMsg } = await intentarIniciarOllamaSiInactivo(inicial);
  if (noInstaladoMsg) {
    $alertaNoInstalado.set(noInstaladoMsg);
    $cargandoHardware.set(false);
    await cargarCatalogoHF();
    return;
  }

  $hardwareInfo.set(info);
  $instaladosOllama.set(info.instalados);
  $cargandoHardware.set(false);
  await cargarCatalogoHF();
}

export function cerrarTiendaOllama(): void {
  $tiendaOllamaAbierta.set(false);
}

export function toggleRecomendacionHardware(): void {
  $recomPanelAbierto.set(!$recomPanelAbierto.get());
}

async function consultarModelosHfSeguro(query: string): Promise<unknown> {
  const fn = typeof window !== 'undefined' ? window.eel?.buscar_modelos_hf_gguf : undefined;
  if (typeof fn !== 'function') return { exito: false, modelos: [] };
  try {
    return await fn(query, 15)();
  } catch {
    return { exito: false, modelos: [] };
  }
}

export async function cargarCatalogoHF(queryOverride?: string): Promise<void> {
  if (queryOverride !== undefined) $queryHF.set(queryOverride);
  if (estaModoPrivacidadActivo()) {
    $bloqueadoPorPrivacidad.set(true);
    $modelosHF.set([]);
    $cargandoCatalogo.set(false);
    $errorCatalogo.set(null);
    return;
  }
  $bloqueadoPorPrivacidad.set(false);
  $cargandoCatalogo.set(true);
  $errorCatalogo.set(null);

  const requestId = ++catalogoRequestSeq;
  const rawResponse = await consultarModelosHfSeguro($queryHF.get());
  if (requestId !== catalogoRequestSeq) return;
  if (estaModoPrivacidadActivo()) {
    $bloqueadoPorPrivacidad.set(true);
    $modelosHF.set([]);
    $cargandoCatalogo.set(false);
    return;
  }

  const res = normalizarCatalogoHF(rawResponse);
  $cargandoCatalogo.set(false);
  if (!res.exito || res.modelos.length === 0) {
    $modelosHF.set([]);
    $errorCatalogo.set(`No se pudieron cargar modelos de Hugging Face${res.error ? ': ' + res.error : ''}.`);
    return;
  }
  $modelosHF.set(res.modelos);
  $errorCatalogo.set(null);
}

export function aplicarFiltroCuantizacionHF(qTag: string): void {
  void cargarCatalogoHF(qTag);
}

export async function asignarModeloOllamaActivo(
  nombre: string,
  tipo: TipoModeloOllama
): Promise<void> {
  await asegurarAjustesHidratados();

  sincronizarEstadoIALegacy(nombre, tipo);
  await guardarAjustesParciales({
    ia_proveedor_activo: 'ollama',
    ...(tipo === 'embed'
      ? { ia_modelo_embed: nombre }
      : { ia_modelo_chat: nombre }),
  });

  mostrarToastLegacy(`Modelo activo: ${nombre}`, 'exito');
}

function estaModeloOllamaInstalado(nombre: string): boolean {
  const sinPrefijo = nombre.startsWith('hf.co/') ? nombre.slice('hf.co/'.length) : '';
  return $instaladosOllama
    .get()
    .some((x) => x.includes(nombre) || (sinPrefijo.length > 0 && x.includes(sinPrefijo)));
}

export async function instalarModeloOllama(
  nombre: string,
  tipo: TipoModeloOllama
): Promise<void> {
  if (estaModeloOllamaInstalado(nombre)) {
    await asignarModeloOllamaActivo(nombre, tipo);
    return;
  }
  if (estaModoPrivacidadActivo()) {
    mostrarToastLegacy('Modo privacidad activo: descargas externas bloqueadas.', 'advertencia');
    return;
  }

  const pctPrev = $ultimoPctPorModelo.get()[nombre] ?? 0;
  setRecordKey($estadoDescargaPorModelo, nombre, 'descargando');
  setRecordKey($tipoPendientePorModelo, nombre, tipo);
  setRecordKey($progresoTarjetaPorModelo, nombre, {
    texto: pctPrev > 0 ? `Reanudando (${pctPrev}%)...` : 'Iniciando descarga...',
    color: 'var(--ui-accent-warm)',
    visible: true,
  });
  setRecordKey($descargasActivas, nombre, {
    pct: Number(pctPrev) || 0,
    estado: pctPrev > 0 ? 'Reanudando...' : 'Iniciando descarga...',
    pausado: false,
    esError: false,
  });

  const fn = typeof window !== 'undefined' ? window.eel?.descargar_modelo_ollama : undefined;
  if (typeof fn === 'function') await fn(nombre)();
}

export async function pausarDescargaOllama(nombre: string): Promise<void> {
  setRecordKey($estadoDescargaPorModelo, nombre, 'pausado');
  const pct = $ultimoPctPorModelo.get()[nombre] ?? 0;

  setRecordKey($descargasActivas, nombre, {
    pct: Number(pct) || 0,
    estado: 'Pausado',
    pausado: true,
    esError: false,
  });
  setRecordKey($progresoTarjetaPorModelo, nombre, {
    texto: `Pausado (${pct}%)`,
    color: 'var(--ui-warning)',
    visible: true,
  });

  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.pausar_descarga_ollama === 'function'
  ) {
    await window.eel.pausar_descarga_ollama(nombre)();
  }
}

export async function reanudarDescargaOllama(nombre: string): Promise<void> {
  const tipo = $tipoPendientePorModelo.get()[nombre] ?? 'chat';
  await instalarModeloOllama(nombre, tipo);
}

export async function cancelarDescargaOllama(nombre: string): Promise<void> {
  setRecordKey($estadoDescargaPorModelo, nombre, 'cancelado');
  setRecordKey($ultimoPctPorModelo, nombre, 0);
  deleteRecordKey($descargasActivas, nombre);
  setRecordKey($progresoTarjetaPorModelo, nombre, {
    texto: 'Cancelado',
    color: 'var(--ui-danger)',
    visible: true,
  });

  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.cancelar_descarga_ollama === 'function'
  ) {
    await window.eel.cancelar_descarga_ollama(nombre)();
  }
}

function debeDescartarEventoOllama(
  estadoLocal: EstadoDescargaLocal | undefined,
  estado: string,
  esError: boolean
): boolean {
  if (estadoLocal === 'cancelado' && !(esError && estado === 'Cancelado')) {
    return true;
  }
  return estadoLocal === 'pausado' && estado !== 'Pausado' && !esError;
}

function finalizarDescargaOllamaCompletada(nombre: string, pct: number, estado: string): void {
  deleteRecordKey($estadoDescargaPorModelo, nombre);
  deleteRecordKey($ultimoPctPorModelo, nombre);
  deleteRecordKey($descargasActivas, nombre);

  const instalados = $instaladosOllama.get();
  if (!instalados.includes(nombre)) $instaladosOllama.set([...instalados, nombre]);
  setRecordKey($progresoTarjetaPorModelo, nombre, {
    texto: `${estado} (${pct}%)`,
    color: 'var(--ui-accent-warm)',
    visible: true,
  });
  void asignarModeloOllamaActivo(nombre, $tipoPendientePorModelo.get()[nombre] ?? 'chat');
}

function resolverColorProgresoOllama(estado: string, esError: boolean): string {
  if (esError) return 'var(--ui-danger)';
  return estado === 'Pausado' ? 'var(--ui-warning)' : 'var(--ui-accent-warm)';
}

function registrarProgresoEnCursoOllama(
  nombre: string,
  pct: number,
  estado: string,
  esError: boolean
): void {
  if (esError) deleteRecordKey($estadoDescargaPorModelo, nombre);
  if (nombre) {
    setRecordKey($descargasActivas, nombre, {
      pct: Number(pct) || 0,
      estado: String(estado || 'Descargando...'),
      pausado: estado === 'Pausado',
      esError: Boolean(esError),
    });
  }
  setRecordKey($progresoTarjetaPorModelo, nombre, {
    texto: esError ? estado : `${estado} (${pct}%)`,
    color: resolverColorProgresoOllama(estado, esError),
    visible: true,
  });
}

export function actualizarProgresoOllama(
  nombre: string,
  pct: number,
  estado: string,
  completado: boolean,
  esError: boolean
): void {
  if (debeDescartarEventoOllama($estadoDescargaPorModelo.get()[nombre], estado, esError)) return;
  if (!completado && !esError && estado !== 'Pausado') setRecordKey($ultimoPctPorModelo, nombre, pct);
  if (completado) { finalizarDescargaOllamaCompletada(nombre, pct, estado); return; }

  if (esError && estado === 'Cancelado') {
    setRecordKey($ultimoPctPorModelo, nombre, 0);
    deleteRecordKey($descargasActivas, nombre);
    setRecordKey($progresoTarjetaPorModelo, nombre, { texto: estado, color: 'var(--ui-danger)', visible: true });
    return;
  }
  registrarProgresoEnCursoOllama(nombre, pct, estado, esError);
}

export function registrarBridgeEelOllama(): void {
  if (typeof window !== 'undefined' && typeof window.eel?.expose === 'function') {
    window.eel.expose(actualizarProgresoOllama, 'actualizarProgresoOllama');
  }
}
