import {
  exponerFuncionEelRuntime,
  safeCheck,
  safeUI,
} from '../runtime/bootstrapRuntime';
import { registrarServiciosBootstrap } from '../runtime/bootstrapRuntime';
import { vincularEventosBootstrap } from './bootstrapEventos';
import { forzarCargaPiper } from './bootstrapInicio';
import { ejecutarArranqueBootstrap } from './bootstrapOnload';
import {
  crearControladorPantallaCarga,
  crearTimerTrackerBootstrap,
} from './bootstrapPantallaCarga';
import { ejecutarGuardarTodosAjustes } from './bootstrapPersistencia';
import type { BootstrapCoreAPI } from './types';

export type * from './types';
export {
  calcularNuevoTamanoLetra,
  calcularNuevoZoomRueda,
  calcularPrecargaHojasSegura,
  calcularProgresoVisualInterpolado,
  clasificarClaseLogCarga,
  normalizarDiccionarioLegacy,
} from './bootstrapPure';

let instanciaBootstrap: BootstrapCoreAPI | null = null;

export function crearMotorBootstrap(): BootstrapCoreAPI {
  const pantallaCtrl = crearControladorPantallaCarga();
  let timers = crearTimerTrackerBootstrap();
  let abortCtrl: AbortController | null = null;
  let montado = false;
  let arranqueDisparado = false;

  const guardarTodosAjustes = (forceRamReload = false): Promise<void> =>
    ejecutarGuardarTodosAjustes(forceRamReload, pantallaCtrl, timers);

  const ejecutarArranqueUnaVez = (): void => {
    if (arranqueDisparado || !abortCtrl) return;
    arranqueDisparado = true;
    void ejecutarArranqueBootstrap(pantallaCtrl, timers, abortCtrl.signal);
  };

  const mount = (): void => {
    if (montado) return;
    montado = true;
    if (timers.estaDestruido()) timers = crearTimerTrackerBootstrap();
    abortCtrl = new AbortController();
    const { signal } = abortCtrl;

    vincularEventosBootstrap(guardarTodosAjustes, signal);
    if (typeof document !== 'undefined' && document.readyState === 'complete') {
      ejecutarArranqueUnaVez();
    } else if (typeof window !== 'undefined') {
      window.addEventListener('load', ejecutarArranqueUnaVez, { once: true, signal });
    }
  };

  const destroy = (): void => {
    if (abortCtrl) {
      abortCtrl.abort();
      abortCtrl = null;
    }
    timers.limpiarTodos();
    pantallaCtrl.limpiarTimers();
    montado = false;
    arranqueDisparado = false;
    if (instanciaBootstrap === api) instanciaBootstrap = null;
  };

  const api: BootstrapCoreAPI = {
    mount,
    destroy,
    dispose: destroy,
    guardarTodosAjustes,
    forzarCargaPiper: () => forzarCargaPiper(timers),
    retirarPantallaCarga: pantallaCtrl.retirarPantallaCarga,
    invocarPantallaCarga: pantallaCtrl.invocarPantallaCarga,
    logCarga: pantallaCtrl.logCarga,
    actualizar_log_carga: pantallaCtrl.actualizar_log_carga,
    actualizar_progreso_modal: pantallaCtrl.actualizar_progreso_modal,
  };
  return api;
}

export function inicializarBootstrap(): BootstrapCoreAPI {
  if (instanciaBootstrap) return instanciaBootstrap;
  const api = crearMotorBootstrap();
  instanciaBootstrap = api;

  exponerFuncionEelRuntime(api.actualizar_log_carga, 'actualizar_log_carga');
  exponerFuncionEelRuntime(api.actualizar_progreso_modal, 'actualizar_progreso_modal');

  registrarServiciosBootstrap({
    guardarTodosAjustes: api.guardarTodosAjustes,
    forzarCargaPiper: api.forzarCargaPiper,
    retirarPantallaCarga: api.retirarPantallaCarga,
    invocarPantallaCarga: api.invocarPantallaCarga,
    logCarga: api.logCarga,
    actualizar_log_carga: api.actualizar_log_carga,
    actualizar_progreso_modal: api.actualizar_progreso_modal,
    safeUI,
    safeCheck,
  });

  api.mount();
  return api;
}
