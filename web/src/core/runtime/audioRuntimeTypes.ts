import type {
  AudioKaraokeCallbacks,
  EstadoAlineacionKaraoke,
  OracionKaraoke,
  PalabraKaraokeVisual,
  PartituraPalabra,
  ResultadoTraduccion,
} from '../../engines/audio/types';
import type { DiccionarioData, EelBridge } from '../../types/bridge';
import type {
  OpcionesFiltrarCombo,
  OpcionesPoblarVocesSimples,
  SeleccionComboDetalle,
  VozDisponible,
  VozSistemaItem,
} from '../../engines/audio/vocesPure';

export type AudioEngineBridgeCallbacks = AudioKaraokeCallbacks;

export interface FiltrosLecturaBridgeCallbacks {
  aplicarMascaraParentesis: (palabras: PalabraKaraokeVisual[] | null | undefined) => ResultadoMascaraParentesis;
  obtenerEstadosFiltros: () => Record<string, boolean>;
  sincronizarVolumen: (val: number | string) => void;
  cerrarModalesAbiertos: () => boolean;
  actualizarFiltrosSnapshot: (resegmentar?: boolean) => Promise<void>;
}

export interface SoloLecturaRapidaBridgeCallbacks {
  limpiarCapaTextoSoloLectura: () => void;
  actualizarEstadoInteractivoCapaSoloLectura: () => void;
  mostrarOverlayCargaAudio: (mostrar: boolean) => void;
  sincronizarCapaTextoSoloLectura: () => void;
  cargarPaginaSoloLecturaRapida: (num: number) => Promise<boolean>;
}

export interface SoloLecturaEstadoLegacyParcial {
  modoSoloLecturaActivo?: boolean;
  _preservarResaltadoEnSalto?: boolean;
  paginaActual?: number;
  indiceOracion?: number;
  palabraHover?: PalabraKaraokeVisual | null;
  tokenCargaActual?: number;
  cortesV?: unknown[];
  limitesH?: Record<string, unknown>;
  zonasExcluidas?: unknown[];
  imagenCacheadaCanvas?: HTMLImageElement | null;
  imagenCacheadaSrc?: string | null;
  datosPagina?: DatosPaginaAudioLegacy | null;
  totalPaginas?: number;
}

export interface DatosPaginaAudioLegacy {
  factor_zoom?: number;
  ancho_img?: number;
  alto_img?: number;
  ancho_pagina_pdf?: number;
  alto_pagina_pdf?: number;
  total_paginas?: number;
  imagen?: string;
  _esSoloLectura?: boolean;
  palabras?: PalabraKaraokeVisual[];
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
  totalPaginas?: number;
  nivelZoomPDF?: number;
  tokenCargaActual?: number;
  resaltadoPagina?: number;
  _preservarResaltadoEnSalto?: boolean;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  modoEditorTextoActivo?: boolean;
  modoCuadroTextoActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  modoFigurasActivo?: boolean;
  memoriaLayout?: Record<string, Record<string, unknown>>;
  LiraEditorCursores?: { sincronizarCursorVisor?: () => void };
  obtenerDiccionarioConsolidado?: () => DiccionarioData | Record<string, string> | null;
  actualizarCursorSubrayador?: () => void;
  limpiarResaltadoBusqueda?: (redibujar?: boolean) => void;
  cerrarEditorTexto?: () => void;
  limpiarCapaMoverElementos?: () => void;
  guardarEstadoPaginaActual?: () => void;
  renderizarBloquesEditor?: () => void;
  cargarYRenderizarElementosMover?: () => void;
}

export interface VocesEstadoLegacyParcial {
  vocesSistema?: VozSistemaItem[];
  vocesFavoritas?: string[];
  vozPredeterminada?: string;
  vozIntencionUsuario?: string;
}

export interface GestorVocesCombosBridgeCallbacks {
  togglePinVoz: () => Promise<void>;
  abrirComboLive: (tipo: string) => void;
  filtrarComboLive: (tipo: string) => void;
  seleccionarComboLive: (tipo: string) => void;
  cargarVocesSistema: () => void;
  filtrarVocesPorIdioma: () => void;
  fijarVozPredeterminada: () => Promise<void>;
  esModoPrivacidadEstrictaActivo: () => boolean;
  esVozOnlineRestringida: (vozId: string) => boolean;
  recolectarVocesDisponibles: (langFilter?: string) => VozDisponible[];
  poblarSelectVocesSimples: (
    selVoz: HTMLSelectElement | null,
    todasLasVoces: readonly VozDisponible[],
    opts?: OpcionesPoblarVocesSimples
  ) => void;
  actualizarListaVocesUI: () => void;
  actualizarBotonEstrella: () => void;
  sincronizarVozConIdiomaUI: (langOverride?: string | null) => boolean;
  guardarPreferenciaIdioma: (nombre: string) => void;
  filtrarVocesPorIdiomaLive: () => Promise<void>;
  abrirComboSelect: (selectId: string) => void;
  filtrarComboSelect: (selectId: string, inputId: string, opts?: OpcionesFiltrarCombo) => HTMLOptionElement[];
  seleccionarComboSelect: (
    selectId: string,
    inputId: string,
    onSeleccion?: (detalle: SeleccionComboDetalle) => void
  ) => HTMLOptionElement | null;
}
