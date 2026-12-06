export type IdiomaVozEntry = readonly [string, string];

export interface OpcionesPoblarSelectIdiomas {
  limpiar?: boolean;
  incluirPlaceholder?: { value: string; text: string };
}

export type PyWebViewApiLike = Record<string, ((...args: unknown[]) => unknown) | undefined>;
export type PyWebViewCallbacksMap = Record<string, (...args: unknown[]) => void>;
export type PyWebViewReturnValuesRoot = Record<string, PyWebViewCallbacksMap>;

export type EelCallableResult<TResult = unknown> = PromiseLike<TResult> & {
  (callback?: (result: TResult) => void): Promise<TResult>;
  catch: Promise<TResult>['catch'];
  finally: Promise<TResult>['finally'];
};

export interface EelProxyBase {
  _exposed_functions: Record<string, (...args: never[]) => unknown>;
  _websocket: { readonly readyState: number };
  expose: <TArgs extends readonly unknown[], TReturn>(fn: (...args: TArgs) => TReturn, name?: string) => void;
  set_host: (host: string) => void;
}

export type EelProxyApi = EelProxyBase &
  Record<string, ((...args: unknown[]) => EelCallableResult<unknown>) | unknown>;

export interface OpcionesCrearProxyEel {
  obtenerApiAsync: () => Promise<PyWebViewApiLike>;
  onExpose?: (nombre: string, fn: (...args: unknown[]) => unknown) => void;
  logger?: Pick<Console, 'warn' | 'error'>;
}

export interface CoreBridgeCallbacks {
  asignarEel: (eelProxy: unknown) => void;
  exponerFuncion: (nombre: string, fn: (...args: unknown[]) => unknown) => void;
  protegerReturnValues: (envolverFn: (actual: Record<string, Record<string, unknown>>) => unknown) => void;
}

export interface ArrastreEstado { tipo: string | null; index: number; colKey: string | null; cual: string | null; }
export interface LibroTeatroEstado { rutaDoc: string; obra: unknown; intervenciones: unknown[]; personajes: Record<string, unknown>; }

export type EstadoCoreInicial = {
  paginaActual: number;
  totalPaginas: number;
  datosPagina: unknown;
  canvas: HTMLElement | null;
  panel: HTMLElement | null;
  ctx: CanvasRenderingContext2D | null;
  piperQueueTimer: ReturnType<typeof setInterval> | null;
  isPlayingPiper: boolean;
  audioCtx: AudioContext | null;
  resaltadoBusqueda: unknown;
  resaltadoBBox: unknown;
  readingSessionID: number;
  palabraKaraoke: unknown;
  palabraHover: unknown;
  oracionActiva: unknown;
  indiceOracion: number;
  leyendo: boolean;
  nextScheduleTime: number;
  synth: SpeechSynthesis | null;
  currentReadingSession: number;
  contadorPalabrasOracion: number;
  piperSetupTimeout: ReturnType<typeof setTimeout> | null;
  velocidadLectura: number;
  pitchLectura: number;
  pausaPunto: number;
  tamanoLetraActual: number;
  nivelZoomPDF: number;
  activeAudioSources: unknown[];
  ajustesInicialesCargados: boolean;
  vocesPython: unknown[];
  vocesSistema: unknown[];
  vocesFavoritas: string[];
  vozPredeterminada: string;
  volumenPorcentaje: number;
  gainNode: GainNode | null;
  cortesV: number[];
  limitesH: Record<string, unknown>;
  zonasExcluidas: unknown[];
  arrastre: ArrastreEstado;
  memoriaLayout: Record<string, unknown>;
  rutaPDFActual: string;
  dbDiccionario: Record<string, unknown>;
  seccionActual: string | null;
  misAtajos: Record<string, string>;
  timeoutGuardadoOrden: ReturnType<typeof setTimeout> | null;
  bloqueoCambioPagina: boolean;
  obraActualTeatro: string | null;
  dbTeatro: Record<string, unknown>;
  libroTeatro: LibroTeatroEstado;
  progresoVisualActual: number;
  intervaloMicroAvance: ReturnType<typeof setInterval> | null;
  duracionAudioAcumulada: number;
  tiempoInicioRealAudio: number;
  latenciaGlobalMs: number;
  umbralVelBaja: number;
  umbralVelAlta: number;
  factorCompensacionBaja: number;
  factorCompensacionAlta: number;
  multiplicadorKaraoke: number;
  partituraActual: unknown[];
  requestID_Karaoke: number | null;
  ultimoMomentoInicioPiper: number;
  nombresAcciones: Record<string, string>;
  MAPA_IDIOMAS: Record<string, string>;
  obtenerNombreIdioma: (codigoIso: string) => string;
  IDIOMAS_VOCES: ReadonlyArray<IdiomaVozEntry>;
  ALIASES_IDIOMAS: Record<string, string>;
  poblarSelectIdiomas: (selectEl: HTMLSelectElement | null, opciones?: OpcionesPoblarSelectIdiomas) => void;
};
