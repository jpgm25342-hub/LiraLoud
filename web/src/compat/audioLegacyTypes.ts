import type {
  AudioKaraokeCallbacks,
  EstadoAlineacionKaraoke,
  OracionKaraoke,
  PalabraKaraokeVisual,
  PartituraPalabra,
  ResultadoTraduccion,
} from '../engines/audio/types';
import type { EelBridge } from '../types/bridge';

export type AudioEngineBridgeCallbacks = AudioKaraokeCallbacks;

export interface DatosPaginaAudioLegacy {
  factor_zoom?: number;
  oraciones?: OracionKaraoke[];
}

export interface AudioEstadoLegacyParcial {
  audioCtx?: AudioContext | null;
  gainNode?: GainNode | null;
  isPlayingPiper?: boolean;
  piperQueueTimer?: ReturnType<typeof setInterval> | null;
  leyendo?: boolean;
  readingSessionID?: number;
  currentReadingSession?: number;
  nextScheduleTime?: number;
  ultimoMomentoInicioPiper?: number;
  lastProcessedSID?: number;
  piperSampleRate?: number;
  partituraActual?: PartituraPalabra[] | null;
  requestID_Karaoke?: number | null;
  progresoFraccional?: number;
  ultimoIdxAudio?: number;
  palabraKaraoke?: PalabraKaraokeVisual | null;
  palabraPausada?: PalabraKaraokeVisual | null;
  listaPalabrasActuales?: PalabraKaraokeVisual[];
  activeAudioSources?: AudioBufferSourceNode[];
  duracionAudioAcumulada?: number;
  contadorPalabrasOracion?: number;
  colaEsperaPalabras?: unknown[];
  subtituloEsAudioDirecto?: boolean;
  modoSoloLecturaActivo?: boolean;
  _karaokeAlignState?: EstadoAlineacionKaraoke;
  cacheTraduccionesJS?: Map<string, ResultadoTraduccion>;
  promesasTraduccionJS?: Map<string, Promise<ResultadoTraduccion>>;
  onPiperEndCallback?: (() => void) | null;
  piperSetupTimeout?: ReturnType<typeof setTimeout> | null;
  timerAutoAvance?: ReturnType<typeof setTimeout> | null;
  _oracionRecortadaActivaIdx?: number;
  piperJsCompensacion?: number;
  oracionActiva?: OracionKaraoke | null;
  indiceOracion?: number;
  autoContinuarLectura?: boolean;
  vozActivaSnapshot?: string;
  vozPredeterminada?: string;
  vozIntencionUsuario?: string;
}

export interface ResultadoMascaraParentesis {
  listaVisual: PalabraKaraokeVisual[];
  textoClean: string;
}

export interface AudioLegacyWindowView {
  audioCtx?: AudioContext | null;
  webkitAudioContext?: typeof AudioContext;
  gainNode?: GainNode | null;
  isPlayingPiper?: boolean;
  piperQueueTimer?: ReturnType<typeof setInterval> | null;
  leyendo?: boolean;
  readingSessionID?: number;
  currentReadingSession?: number;
  nextScheduleTime?: number;
  ultimoMomentoInicioPiper?: number;
  lastProcessedSID?: number;
  piperSampleRate?: number;
  partituraActual?: PartituraPalabra[] | null;
  requestID_Karaoke?: number | null;
  progresoFraccional?: number;
  ultimoIdxAudio?: number;
  palabraKaraoke?: PalabraKaraokeVisual | null;
  palabraPausada?: PalabraKaraokeVisual | null;
  palabraContextual?: PalabraKaraokeVisual | null;
  palabraHover?: PalabraKaraokeVisual | null;
  listaPalabrasActuales?: PalabraKaraokeVisual[];
  activeAudioSources?: AudioBufferSourceNode[];
  duracionAudioAcumulada?: number;
  contadorPalabrasOracion?: number;
  colaEsperaPalabras?: unknown[];
  subtituloEsAudioDirecto?: boolean;
  modoSoloLecturaActivo?: boolean;
  _karaokeAlignState?: EstadoAlineacionKaraoke;
  cacheTraduccionesJS?: Map<string, ResultadoTraduccion>;
  promesasTraduccionJS?: Map<string, Promise<ResultadoTraduccion>>;
  onPiperEndCallback?: (() => void) | null;
  piperSetupTimeout?: ReturnType<typeof setTimeout> | null;
  timerAutoAvance?: ReturnType<typeof setTimeout> | null;
  _oracionRecortadaActivaIdx?: number;
  piperJsCompensacion?: number;
  vozActivaSnapshot?: string;
  cachePerfilesEqKokoro?: Record<string, string>;
  perfilEqPiperActivo?: string;
  velocidadLectura?: number;
  pitchLectura?: number;
  pausaPunto?: number;
  volumenPorcentaje?: number;
  vozPredeterminada?: string;
  vozIntencionUsuario?: string;
  vocesPython?: Array<{ id?: string; local?: boolean; tipo?: string }>;
  datosPagina?: DatosPaginaAudioLegacy | null;
  oracionActiva?: OracionKaraoke | null;
  indiceOracion?: number;
  rutaPDFActual?: string;
  paginaActual?: number;
  bloqueoCambioPagina?: boolean;
  _promesaCargaPaginaActual?: Promise<unknown> | null;
  tutorialActivo?: boolean;
  autoContinuarLectura?: boolean;
  capturandoCorte?: boolean;
  obraActualTeatro?: string | null;
  modoPrivacidadEstricta?: boolean;
  synth?: SpeechSynthesis;
  eel?: Partial<EelBridge>;
  dibujar?: () => void;
  cambiarPagina?: (delta: number) => void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
  esperarCargaPaginaActual?: () => Promise<void>;
  aplicarMascaraParentesis?: (
    palabras: PalabraKaraokeVisual[]
  ) => ResultadoMascaraParentesis;
  empezarDesdePalabra?: (palabra: PalabraKaraokeVisual) => void;
  mostrarSubtituloTraduccion?: (
    texto: string,
    origen?: string,
    destino?: string
  ) => void;
  limpiarSubtitulosTraduccion?: () => void;
  actualizarKaraokeSubtitulos?: (
    tiempoAudioActual: number,
    pAudio?: PartituraPalabra | null,
    pIdx?: number
  ) => void;
  actualizarKaraokeIA?: (
    tiempoAudioActual: number,
    pAudio?: PartituraPalabra | null,
    pIdx?: number
  ) => void;
  restaurarOracionesRecortadas?: () => void;
  detenerAudioTutorial?: () => void;
  limpiarCapaTextoSoloLectura?: () => void;
  mostrarOverlayCargaAudio?: (mostrar: boolean) => void;
  dibujarCortesEnCanvas?: () => void;
  toggleCapturaCorte?: (activo?: boolean) => void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  actualizarEstado?: (msg: string) => void;
  esVozOnlineRestringida?: (vozId: string) => boolean;
  t?: (key: string, fallback?: string) => string;
}
