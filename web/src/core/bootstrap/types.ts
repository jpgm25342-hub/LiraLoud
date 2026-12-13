import type { AjustesLectura } from '../../types/bridge';

export type ClaseLogCarga = 'log-error' | 'log-exito' | 'log-cargando' | 'log-info';

export interface ContextoApiKeysIA {
  proveedorActivo: string;
  cloudKeys: Record<string, string>;
  cloudModelos: Record<string, string>;
}

export type AjustesConfigSalida = AjustesLectura;

export interface ResultadoProgresoInterpolado {
  progresoSiguiente: number;
  visualRealista: number;
}

export interface ResultadoNormalizacionDiccionario {
  normalizado: import('../../types/bridge').DiccionarioData;
  huboCambios: boolean;
}

export interface TimerTrackerBootstrap {
  programarTimeout: (fn: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
  cancelarTimeout: (id: ReturnType<typeof setTimeout> | null) => void;
  limpiarTodos: () => void;
  estaDestruido: () => boolean;
}

export interface PantallaCargaController {
  logCarga: (mensaje: string) => void;
  actualizar_log_carga: (mensaje: string) => void;
  invocarPantallaCarga: (mensaje: string) => void;
  retirarPantallaCarga: () => void;
  actualizar_progreso_modal: (paso: number, total: number) => void;
  limpiarTimers: () => void;
}

export interface BootstrapCoreAPI {
  mount: () => void;
  destroy: () => void;
  dispose: () => void;
  guardarTodosAjustes: (forceRamReload?: boolean) => Promise<void>;
  forzarCargaPiper: () => Promise<void>;
  retirarPantallaCarga: () => void;
  invocarPantallaCarga: (mensaje: string) => void;
  logCarga: (mensaje: string) => void;
  actualizar_log_carga: (mensaje: string) => void;
  actualizar_progreso_modal: (paso: number, total: number) => void;
}
