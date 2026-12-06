import {
  asignarEelLegacy,
  exponerFuncionEnWindowLegacy,
  protegerReturnValuesPywebviewLegacy,
} from '../compat/tutorialBridge';
import type {
  EelCallableResult,
  EelProxyApi,
  EelProxyBase,
  OpcionesCrearProxyEel,
  PyWebViewApiLike,
} from './types';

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

function verificarDisponibilidadApi(): boolean {
  protegerReturnValuesPywebviewLegacy((actual) =>
    crearProxyReturnValuesCallbacks(actual) as Record<string, Record<string, unknown>>
  );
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
    onExpose: exponerFuncionEnWindowLegacy,
  });
  asignarEelLegacy(eelProxy);
  window.dispatchEvent(new Event('lira:bridge-listo'));
  return eelProxy;
}
