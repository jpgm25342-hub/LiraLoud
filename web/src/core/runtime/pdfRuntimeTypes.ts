import type { AjustesLectura, DiccionarioData } from '../../types/bridge';
import type {
  CorteVertical,
  DatosPaginaPdf,
  LimitesHorizontalesMapa,
  MemoriaLayoutLibro,
  OpcionesAbrirDocumento,
  ZonaExcluida,
} from '../../engines/pdf/types';

export interface PdfEngineBridgeCallbacks {
  abrirBuscador: () => Promise<boolean>;
  abrirDocumentoDesdeRuta: (
    ruta: string,
    esTemporal?: boolean,
    esCaptura?: boolean,
    opciones?: OpcionesAbrirDocumento
  ) => Promise<void>;
  cargarPagina: (num: number) => Promise<void>;
  cambiarPagina: (delta: number) => void;
  irAPaginaDirecta: () => void;
  guardarEstadoPaginaActual: () => void;
  tieneLimitesHActivos: (
    limH: LimitesHorizontalesMapa | null | undefined,
    altoPag?: number
  ) => boolean;
  bloquearControlesNavegacion: (bloqueado: boolean) => void;
  recalcularLayoutPaginaActual: () => Promise<void>;
  agregarCorteV: () => void;
  quitarCorteV: () => void;
  limpiarCortesV: () => void;
  eliminarCorteVPorIndice: (index: number) => boolean;
  inicializarLimitesH: () => void;
  restablecerLimitesHorizontales: () => void;
  limpiarZonasExcluidas: () => void;
  autoDetectarLayoutActual: () => Promise<void>;
  esperarCargaPaginaActual: () => Promise<void>;
}

export interface PdfEstadoLegacyParcial {
  rutaPDFActual?: string;
  paginaActual?: number;
  totalPaginas?: number;
  datosPagina?: DatosPaginaPdf | null;
  oracionActiva?: unknown;
  indiceOracion?: number;
  memoriaLayout?: MemoriaLayoutLibro;
  cortesV?: CorteVertical[];
  limitesH?: LimitesHorizontalesMapa;
  zonasExcluidas?: ZonaExcluida[];
  bloqueoCambioPagina?: boolean;
  tipoDocumento?: string;
  corteVSeleccionado?: number;
  autoContinuarLectura?: boolean;
  _preservarResaltadoEnSalto?: boolean;
  resaltadoBusqueda?: unknown;
  resaltadoBBox?: unknown;
  imagenCacheadaCanvas?: HTMLImageElement | null;
  imagenCacheadaSrc?: string | null;
  _alphaLayoutIA?: number | null;
  _liraSnippetsMap?: Record<string, string>;
}

export interface PdfLegacyWindowView {
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  totalPaginas?: unknown;
  datosPagina?: unknown;
  oracionActiva?: unknown;
  indiceOracion?: unknown;
  memoriaLayout?: unknown;
  cortesV?: unknown;
  limitesH?: unknown;
  zonasExcluidas?: unknown;
  bloqueoCambioPagina?: unknown;
  tipoDocumento?: unknown;
  nivelZoomPDF?: unknown;
  autoOCRActivo?: unknown;
  autoLayoutActivo?: unknown;
  modoSoloLecturaActivo?: unknown;
  tutorialActivo?: unknown;
  modoEditorTextoActivo?: unknown;
  modoMoverElementosActivo?: unknown;
  modoPrivacidadEstricta?: unknown;
  vozActivaSnapshot?: unknown;
  vozPredeterminada?: unknown;
  velocidadLectura?: unknown;
  resaltadoPagina?: unknown;
  _preservarResaltadoEnSalto?: unknown;
  autoContinuarLectura?: unknown;
  corteVSeleccionado?: unknown;
  _alphaLayoutIA?: number;
  detenerLectura?: () => void;
  dibujar?: () => void;
  iniciarLectura?: () => Promise<void> | void;
  cerrarEditorTexto?: () => void;
  renderizarBloquesEditor?: () => Promise<void> | void;
  obtenerDiccionarioConsolidado?: () => DiccionarioData | Record<string, string> | null;
  ocultarHUDScannerOCR?: () => void;
  abrirModalOCRDecision?: () => void;
  iniciarBatchOCR?: (inicio?: number, fin?: number | null) => Promise<void> | void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  liraAlert?: (msg: string, tipo?: string) => Promise<unknown> | void;
  cerrarLanzador?: () => void;
  abrirLanzador?: () => void;
  _destruirBienvenida?: () => void;
  _mostrarBienvenida?: () => void;
  cargarHistorialChatDocumento?: (docId?: string | null) => Promise<void> | void;
  reiniciarLibroTeatro?: (rutaDoc?: string) => void;
  compilarLibroTeatroPagina?: (numPagina: number, oracionesPag?: unknown) => unknown;
  cargarPaginaSoloLecturaRapida?: (num: number) => Promise<boolean> | boolean;
  limpiarResaltadoBusqueda?: (redibujar?: boolean) => void;
  limpiarEstadoMoverElementos?: () => void;
  limpiarCapaMoverElementos?: () => void;
  cargarYRenderizarElementosMover?: () => Promise<void> | void;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  toggleOpcionesSegmentacion?: () => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  sincronizarConfigTabsDesdeAjustes?: (ajustes: AjustesLectura) => void;
}
