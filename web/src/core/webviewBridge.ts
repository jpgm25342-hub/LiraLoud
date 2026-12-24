import {
  deleteRuntimeField,
  getRuntimeField,
  patchRuntimeState,
} from '../store/runtimeState';
import { getServicioApp, registrarServiciosApp } from './appServices';
import type {
  EelCallableResult,
  EelProxyApi,
  EelProxyBase,
  OpcionesCrearProxyEel,
  PyWebViewApiLike,
} from './types';
import type {
  AudioSfxDataUrlResponse,
  AudioSfxImportResponse,
  AudioSfxListaResponse,
  EelBridge,
  EscenasVinietasResponse,
  GloboEditable,
  ImagenVinietaEscaladaResponse,
  LayoutEditableComicResponse,
  PdfBBox,
  PuntoNorm,
  VinietaEditable,
} from '../types/bridge';

const defaultWrappedCallbackMaps = new WeakSet<object>();
let colaEspera: Array<(api: PyWebViewApiLike) => void> = [];
let readyListener: (() => void) | null = null;
let puenteLogueado = false;

function esObjeto(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null;
}

function noopCallback(): void {
  // Callback vacío para invocaciones obsoletas de pywebview
}

function envolverMapaCallbacks(
  mapa: Record<string, unknown>,
  wrappedSet: WeakSet<object>
): Record<string, unknown> {
  if (wrappedSet.has(mapa)) return mapa;
  const proxyMapa = new Proxy(mapa, {
    get(target, prop) {
      if (typeof prop === 'symbol') return Reflect.get(target, prop);
      const val = target[prop];
      if (typeof val === 'function') return val;
      return val === undefined ? noopCallback : val;
    },
    set(target, prop, value) {
      if (typeof prop === 'string') target[prop] = value;
      return true;
    },
  });
  wrappedSet.add(proxyMapa);
  return proxyMapa;
}

export function crearProxyReturnValuesCallbacks(
  actual: Record<string, unknown>,
  wrappedSet: WeakSet<object> = defaultWrappedCallbackMaps
): Record<string, unknown> {
  if (!esObjeto(actual) || wrappedSet.has(actual)) return actual;
  for (const k of Object.keys(actual)) {
    const item = actual[k];
    if (esObjeto(item)) actual[k] = envolverMapaCallbacks(item, wrappedSet);
  }
  const proxyRoot = new Proxy(actual, {
    get(target, fnName) {
      if (typeof fnName === 'symbol') return Reflect.get(target, fnName);
      const entry = target[fnName];
      if (esObjeto(entry)) return envolverMapaCallbacks(entry, wrappedSet);
      return entry === undefined ? envolverMapaCallbacks({}, wrappedSet) : entry;
    },
    set(target, fnName, val) {
      if (typeof fnName === 'string') {
        target[fnName] = esObjeto(val) ? envolverMapaCallbacks(val, wrappedSet) : val;
      }
      return true;
    },
  });
  wrappedSet.add(proxyRoot);
  return proxyRoot;
}

function invocarMetodoApi(
  api: PyWebViewApiLike,
  prop: string,
  args: unknown[],
  resolver: (res: unknown) => void,
  obtenerCb: () => ((res: unknown) => void) | null,
  logger: Pick<Console, 'warn' | 'error'>
): Promise<void> | void {
  const fn = api[prop];
  if (typeof fn !== 'function') {
    logger.warn(`⚠️ [PYWEBVIEW BRIDGE] La función '${prop}' no existe en el backend Python.`);
    resolver(undefined);
    obtenerCb()?.(undefined);
    return;
  }
  return Promise.resolve(fn(...args)).then((resultado) => {
    resolver(resultado);
    obtenerCb()?.(resultado);
  });
}

function crearInvocadorSegundoNivel(
  promesa: Promise<unknown>,
  registrarCb: (cb: (res: unknown) => void) => void
): EelCallableResult<unknown> {
  const invocador = ((callback?: (result: unknown) => void): Promise<unknown> => {
    if (typeof callback === 'function') registrarCb(callback);
    return promesa;
  }) as EelCallableResult<unknown>;
  invocador.then = (onFulfilled, onRejected) => promesa.then(onFulfilled, onRejected);
  invocador.catch = (onRejected) => promesa.catch(onRejected);
  invocador.finally = (onFinally) => promesa.finally(onFinally);
  return invocador;
}

export function crearProxyEel(opciones: OpcionesCrearProxyEel): EelProxyApi {
  const exposedFunctions: Record<string, (...args: never[]) => unknown> = {};
  const logger = opciones.logger ?? console;
  const baseEel: EelProxyBase = {
    _exposed_functions: exposedFunctions,
    _websocket: { readyState: 1 },
    expose(fn, name) {
      if (typeof fn !== 'function') return;
      const fnName = name || fn.name;
      if (!fnName) return;
      exposedFunctions[fnName] = fn as (...args: never[]) => unknown;
      opciones.onExpose?.(fnName, fn as unknown as (...args: unknown[]) => unknown);
    },
    set_host() {
      // Compatibilidad heredada con Eel
    },
  };

  return new Proxy(baseEel, {
    get(target, prop) {
      if (prop in target) return Reflect.get(target, prop);
      if (typeof prop !== 'string' || prop.startsWith('_')) return undefined;
      return (...args: unknown[]): EelCallableResult<unknown> => {
        let resolverPromesa!: (val: unknown) => void;
        let rechazarPromesa!: (err: unknown) => void;
        const promesa = new Promise<unknown>((resolve, reject) => {
          resolverPromesa = resolve;
          rechazarPromesa = reject;
        });
        let callbackRegistrado: ((res: unknown) => void) | null = null;
        queueMicrotask(() => {
          opciones
            .obtenerApiAsync()
            .then((api) =>
              invocarMetodoApi(api, prop, args, resolverPromesa, () => callbackRegistrado, logger)
            )
            .catch((err: unknown) => {
              logger.error(`🔥 [PYWEBVIEW BRIDGE] Error ejecutando '${prop}':`, err);
              rechazarPromesa(err);
            });
        });
        return crearInvocadorSegundoNivel(promesa, (cb) => {
          callbackRegistrado = cb;
        });
      };
    },
  }) as EelProxyApi;
}

function leerPywebviewApi(): PyWebViewApiLike | null {
  if (typeof window === 'undefined') return null;
  const api = window.pywebview?.api;
  if (!esObjeto(api)) return null;
  return Object.keys(api).length > 0 ? (api as PyWebViewApiLike) : null;
}

function protegerReturnValuesPywebview(): void {
  if (typeof window === 'undefined' || !esObjeto(window.pywebview)) return;
  const pv = window.pywebview as unknown as Record<string, unknown>;
  if (!esObjeto(pv._returnValuesCallbacks)) return;
  const envuelto = crearProxyReturnValuesCallbacks(pv._returnValuesCallbacks);
  if (envuelto !== pv._returnValuesCallbacks) pv._returnValuesCallbacks = envuelto;
}

function exponerFuncionEnWindowBridge(nombre: string, fn: (...args: unknown[]) => unknown): void {
  if (typeof window === 'undefined' || !nombre) return;
  const win = window as unknown as Record<string, unknown>;
  win[nombre] = fn;
}

export function getEelBridge(): EelBridge | null {
  if (typeof window === 'undefined') return null;
  const eel = (window as unknown as { eel?: EelBridge }).eel;
  return eel && typeof eel === 'object' ? eel : null;
}

export function asegurarEelBridgeRecord(): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { eel?: Record<string, unknown> };
  if (!win.eel || typeof win.eel !== 'object') win.eel = {};
  return win.eel;
}

function verificarDisponibilidadApi(): boolean {
  protegerReturnValuesPywebview();
  const api = leerPywebviewApi();
  if (!api) return false;
  while (colaEspera.length > 0) {
    const resolver = colaEspera.shift();
    resolver?.(api);
  }
  return true;
}

function obtenerApiAsync(): Promise<PyWebViewApiLike> {
  const api = leerPywebviewApi();
  if (api) {
    verificarDisponibilidadApi();
    return Promise.resolve(api);
  }
  verificarDisponibilidadApi();
  return new Promise((resolve) => {
    colaEspera.push(resolve);
  });
}

export function destruirWebviewBridge(): void {
  if (typeof window !== 'undefined' && readyListener) {
    window.removeEventListener('pywebviewready', readyListener);
    readyListener = null;
  }
  colaEspera = [];
  puenteLogueado = false;
}

function crearProxyLiraAppE2E(): Record<string, unknown> {
  return new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'eel') return getEelBridge() ?? undefined;
      if (prop === 'pywebview') return (window as unknown as { pywebview?: unknown }).pywebview;
      const val = getRuntimeField(prop);
      if (val !== undefined) return val;
      const svc = getServicioApp(prop);
      if (svc !== undefined) return svc;
      const exposed = (getEelBridge() as unknown as { _exposed_functions?: Record<string, unknown> } | null)
        ?._exposed_functions;
      return exposed && prop in exposed ? exposed[prop] : undefined;
    },
    set(_target, prop, value) {
      if (typeof prop !== 'string') return true;
      if (typeof value === 'function') registrarServiciosApp({ [prop]: value });
      else patchRuntimeState({ [prop]: value });
      return true;
    },
    deleteProperty(_target, prop) {
      if (typeof prop === 'string') deleteRuntimeField(prop);
      return true;
    },
  });
}

function instalarPuenteE2ESiActivo(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __LIRA_E2E__?: boolean; __liraApp?: Record<string, unknown> };
  if (win.__LIRA_E2E__ === true && !win.__liraApp) {
    win.__liraApp = crearProxyLiraAppE2E();
  }
}

export function inicializarWebviewBridge(): EelProxyApi | null {
  if (typeof window === 'undefined') return null;
  destruirWebviewBridge();
  const yaListo = verificarDisponibilidadApi();
  puenteLogueado = yaListo;
  readyListener = () => {
    if (!puenteLogueado) {
      console.log('🚀 [PYWEBVIEW BRIDGE] Canal nativo C++/WebView2 enlazado (<1ms).');
      puenteLogueado = true;
    }
    verificarDisponibilidadApi();
  };
  window.addEventListener('pywebviewready', readyListener);
  const eelProxy = crearProxyEel({
    obtenerApiAsync,
    onExpose: exponerFuncionEnWindowBridge,
  });
  (window as unknown as { eel: EelProxyApi }).eel = eelProxy;
  instalarPuenteE2ESiActivo();
  window.dispatchEvent(new Event('lira:bridge-listo'));
  return eelProxy;
}

export async function obtenerEscenasVinietasPaginaBridge(
  numPagina: number,
  direccion: string | null = null,
  forzar = false
): Promise<EscenasVinietasResponse | null> {
  const eel = getEelBridge();
  const fn = eel?.obtener_escenas_vinietas_pagina;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(numPagina, direccion, forzar)();
    sincronizarDireccionComicBridge(res?.direccion);
    return res;
  } catch (err) {
    console.warn('[secuenciaVinietas] Error en obtener_escenas_vinietas_pagina:', err);
    return null;
  }
}

export async function obtenerImagenVinietaEscaladaBridge(
  numPagina: number,
  bboxNorm: PdfBBox,
  maxAncho = 1600,
  maxAlto = 1080,
  puntosNorm: PuntoNorm[] | null = null
): Promise<ImagenVinietaEscaladaResponse | null> {
  const eel = getEelBridge();
  const fn = eel?.obtener_imagen_vinieta_escalada;
  if (typeof fn !== 'function') return null;
  try {
    return await fn(numPagina, bboxNorm, maxAncho, maxAlto, puntosNorm)();
  } catch (err) {
    console.warn('[secuenciaVinietas] Error en obtener_imagen_vinieta_escalada:', err);
    return null;
  }
}

export function sincronizarDireccionComicBridge(direccion?: string | null): void {
  if (typeof window === 'undefined' || !direccion) return;
  const norm = direccion.trim().toLowerCase();
  if (norm !== 'ltr' && norm !== 'rtl') return;
  (window as unknown as { direccionComic?: string }).direccionComic = norm;
}

export function leerDireccionComicBridge(): string | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { direccionComic?: string };
  const norm = typeof win.direccionComic === 'string' ? win.direccionComic.trim().toLowerCase() : '';
  return norm === 'ltr' || norm === 'rtl' ? norm : null;
}

export function sincronizarPaginaVisorBridge(numPagina: number): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { irAPagina?: (p: number) => void };
  if (typeof win.irAPagina === 'function') {
    win.irAPagina(numPagina);
  }
}


async function invocarLayoutComic(
  nombre: string,
  ejecutar: (eel: EelBridge) => Promise<LayoutEditableComicResponse> | undefined
): Promise<LayoutEditableComicResponse | null> {
  const eel = getEelBridge();
  if (!eel) return null;
  try {
    return (await ejecutar(eel)) ?? null;
  } catch (err) {
    console.warn(`[editorVinietas] Error en ${nombre}:`, err);
    return null;
  }
}

export function obtenerLayoutEditableComicBridge(
  numPagina: number,
  direccion: string | null = null
): Promise<LayoutEditableComicResponse | null> {
  return invocarLayoutComic('obtener_layout_editable_comic', (eel) =>
    typeof eel.obtener_layout_editable_comic === 'function'
      ? eel.obtener_layout_editable_comic(numPagina, direccion)()
      : undefined
  );
}

export function guardarLayoutEditableComicBridge(
  numPagina: number,
  vinietas: VinietaEditable[],
  globos: GloboEditable[],
  direccion: string | null = null
): Promise<LayoutEditableComicResponse | null> {
  return invocarLayoutComic('guardar_layout_editable_comic', (eel) =>
    typeof eel.guardar_layout_editable_comic === 'function'
      ? eel.guardar_layout_editable_comic(numPagina, vinietas, globos, direccion)()
      : undefined
  );
}

export function restaurarLayoutEditableComicBridge(
  numPagina: number,
  direccion: string | null = null
): Promise<LayoutEditableComicResponse | null> {
  return invocarLayoutComic('restaurar_layout_editable_comic', (eel) =>
    typeof eel.restaurar_layout_editable_comic === 'function'
      ? eel.restaurar_layout_editable_comic(numPagina, direccion)()
      : undefined
  );
}

export async function establecerComicSoloGlobosBridge(activo: boolean): Promise<void> {
  const fn = getEelBridge()?.establecer_comic_solo_globos;
  if (typeof fn !== 'function') return;
  try {
    await Promise.resolve(fn(activo)());
  } catch {
    // Silencioso en modo degradado o sin bridge activo
  }
}

export async function listarAudiosSfxComicBridge(): Promise<AudioSfxListaResponse | null> {
  const fn = getEelBridge()?.listar_audios_sfx_comic_rpc;
  if (typeof fn !== 'function') return null;
  try {
    return (await fn()()) ?? null;
  } catch {
    return null;
  }
}

export async function seleccionarEImportarAudioSfxComicBridge(): Promise<AudioSfxImportResponse | null> {
  const fn = getEelBridge()?.seleccionar_e_importar_audio_sfx_comic;
  if (typeof fn !== 'function') return null;
  try {
    return (await fn()()) ?? null;
  } catch {
    return null;
  }
}

export async function obtenerAudioSfxComicBridge(archivo: string): Promise<AudioSfxDataUrlResponse | null> {
  const fn = getEelBridge()?.obtener_audio_sfx_comic_rpc;
  if (typeof fn !== 'function') return null;
  try {
    return (await fn(archivo)()) ?? null;
  } catch {
    return null;
  }
}

export async function eliminarAudioSfxComicBridge(archivo: string): Promise<AudioSfxListaResponse | null> {
  const fn = getEelBridge()?.eliminar_audio_sfx_comic_rpc;
  if (typeof fn !== 'function') return null;
  try {
    return (await fn(archivo)()) ?? null;
  } catch {
    return null;
  }
}
