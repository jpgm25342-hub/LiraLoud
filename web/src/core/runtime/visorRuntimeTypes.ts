import type { LimitesVisiblesRecorte } from '../../components/config/types';
import type {
  CorteVertical, DatosPaginaPdf, LimitesHorizontalesMapa, MemoriaLayoutLibro, ZonaExcluida,
} from '../../engines/pdf/types';
import type { EelBridge, PdfBBox } from '../../types/bridge';

export interface PalabraPdf {
  texto: string;
  bbox: PdfBBox;
  _cjkSlice?: { startFrac: number; endFrac: number };
}
export interface OracionPdf { texto?: string; rects?: PdfBBox[]; palabras?: PalabraPdf[]; }
export interface PartituraElemento { w?: string; s?: number; e?: number; sub_i?: number; sub_t?: number; }
export interface ArrastreCanvas {
  tipo: 'V' | 'V_TOP' | 'V_BOTTOM' | 'H' | null;
  index: number;
  colKey?: string | null;
  cual?: 0 | 1 | null;
}
export interface ZonaExcluidaTemp { x0: number; y0: number; x1: number; y1: number; }
export interface ArrastreZonaExcluida {
  index: number; tipo: 'move' | 'resize'; handle: string; origBox: PdfBBox; startX: number; startY: number;
}
export interface InteraccionZonaExcluida {
  index: number; tipo: 'delete' | 'resize' | 'move'; handle?: string; cursor: string;
}
export interface GuiaCorteVTutorial { min: number; max: number; centro: number; texto?: string; }
export interface GuiaLimiteHTutorial { min: number; max: number; xMin?: number; xMax?: number; texto?: string; }
export interface GuiaZonaExcluidaTutorial { x0: number; y0: number; x1: number; y1: number; texto?: string; }

export interface VisorEngineBridgeCallbacks {
  dibujar: () => void;
  hexToRGBA: (hex: string, alpha: number) => string;
  dibujarRecuadroExclusion: (
    ctx: CanvasRenderingContext2D, bx0: number, by0: number, bw: number, bh: number,
    esTemp?: boolean, indiceZona?: number
  ) => void;
  obtenerInteraccionZonaExcluida: (xCanvas: number, yCanvas: number, z: number) => InteraccionZonaExcluida | null;
  dibujarLinea: (x1: number, y1: number, x2: number, y2: number, color: string, punteada: boolean) => void;
}

export interface VisorEstadoLegacyParcial {
  palabraHover?: PalabraPdf | null;
  leyendo?: boolean;
  arrastre?: ArrastreCanvas;
  zonasExcluidas?: ZonaExcluida[];
  zonaExcluidaHoverIndex?: number;
  hoverTacheZonaExcluida?: number;
  arrastreZonaExcluida?: ArrastreZonaExcluida | null;
  isDraggingSubrayador?: boolean;
  startIndexSubrayado?: number;
  currentIndexSubrayado?: number;
  isRightClickErasing?: boolean;
  handleJustClicked?: boolean;
  creandoZonaExcluida?: boolean;
  zonaExcluidaTemp?: ZonaExcluidaTemp | null;
  puntoInicioZona?: { x: number; y: number } | null;
  corteVSeleccionado?: number;
  palabraContextual?: PalabraPdf | null;
  imagenCacheadaCanvas?: HTMLImageElement | null;
  imagenCacheadaSrc?: string | null;
  memoriaLayout?: MemoriaLayoutLibro;
  cortesV?: CorteVertical[];
  limitesH?: LimitesHorizontalesMapa;
}

export interface VisorLegacyWindowView {
  datosPagina?: DatosPaginaPdf | null;
  nivelZoomPDF?: number;
  cortesV?: CorteVertical[];
  limitesH?: LimitesHorizontalesMapa;
  zonasExcluidas?: ZonaExcluida[];
  memoriaLayout?: MemoriaLayoutLibro;
  paginaActual?: number;
  oracionActiva?: OracionPdf | null;
  palabraHover?: PalabraPdf | null;
  palabraKaraoke?: PalabraPdf | null;
  palabraContextual?: PalabraPdf | null;
  arrastre?: ArrastreCanvas;
  leyendo?: boolean;
  modoSoloLecturaActivo?: boolean;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  modoCuadroTextoActivo?: boolean;
  tutorialActivo?: boolean;
  corteVSeleccionado?: number;
  handleJustClicked?: boolean;
  tutorialGuiaCorteV?: GuiaCorteVTutorial | null;
  tutorialGuiaLimiteH?: GuiaLimiteHTutorial | null;
  tutorialGuiaZonaExcluida?: GuiaZonaExcluidaTutorial | null;
  imagenCacheadaCanvas?: HTMLImageElement | null;
  imagenCacheadaSrc?: string | null;
  partituraActual?: PartituraElemento[];
  ultimoIdxAudio?: number;
  progresoFraccional?: number;
  zonaExcluidaHoverIndex?: number;
  hoverTacheZonaExcluida?: number;
  creandoZonaExcluida?: boolean;
  zonaExcluidaTemp?: ZonaExcluidaTemp | null;
  puntoInicioZona?: { x: number; y: number } | null;
  arrastreZonaExcluida?: ArrastreZonaExcluida | null;
  isDraggingSubrayador?: boolean;
  startIndexSubrayado?: number;
  currentIndexSubrayado?: number;
  isRightClickErasing?: boolean;
  piperQueueTimer?: ReturnType<typeof setInterval> | null;
  activeAudioSources?: Array<{ stop: () => void }>;
  currentReadingSession?: number;
  _oracionRecortadaActivaIdx?: number;
  palabraPausada?: unknown;
  synth?: { cancel: () => void };
  eel?: Partial<EelBridge>;
  aplicarRecorteDinamico?: (recorte: number) => void;
  aplicarResaltadoBuscador?: (ctx: CanvasRenderingContext2D, z: number) => void;
  limpiarCapaTextoSoloLectura?: () => void;
  obtenerLimitesVisiblesRecorte?: () => LimitesVisiblesRecorte;
  mostrarToast?: (msg: string, icono?: string) => void;
  mostrarToastLira?: (msg: string, icono?: string) => void;
  guardarEstadoPaginaActual?: () => void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
  recalcularLayoutPaginaActual?: () => Promise<void> | void;
  iniciarTrazoSubrayado?: () => void;
  procesarPalabraSubrayado?: () => void;
  finalizarTrazoSubrayado?: () => void;
  finalizarTrazoBorrado?: () => void;
  borrarSubrayadoPuntual?: (pdfX: number, pdfY: number) => void;
  actualizarCursorSubrayador?: () => void;
  buscarOracionPorGeometria?: (palabra: PalabraPdf) => number;
  restaurarOracionesRecortadas?: () => void;
  reproducirSecuencia?: (idx: number) => void;
  empezarDesdePalabra?: (palabra: PalabraPdf) => void;
  abrirDiccionarioConPalabra?: (texto: string) => void;
}
