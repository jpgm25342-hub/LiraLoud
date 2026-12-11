import type { DiccionarioData, EelBridge, PaginaDataResponse, PdfBBox } from '../../types/bridge';

export type CoordsBusquedaPdf =
  | PdfBBox
  | PdfBBox[]
  | { rects?: PdfBBox[]; bbox?: PdfBBox };

export interface ResultadoBusquedaItem {
  pagina: number;
  frase?: string;
  coords?: CoordsBusquedaPdf | null;
}

export interface RespuestaBusquedaAvanzada {
  resultados?: ResultadoBusquedaItem[];
  hay_mas?: boolean;
  siguiente_pagina?: number | null;
  siguiente_offset?: number;
}

export type MapaResultadosPorPagina = Record<number, CoordsBusquedaPdf[]>;

export interface BuscadorPdfBridgeCallbacks {
  cerrarBuscadorPDF: () => void;
  ejecutarBusquedaPDF: () => Promise<void>;
  buscarMasResultadosPDF: () => Promise<void>;
  navegarBusquedaPDF: (delta: number) => void;
  limpiarResaltadoBusqueda: (redibujar?: boolean) => void;
  aplicarResaltadoBuscador: (ctx: CanvasRenderingContext2D, factorZoom: number) => void;
}

export interface BuscadorEstadoLegacyParcial {
  busquedaResultadosPorPagina?: MapaResultadosPorPagina | null;
  resaltadoBusqueda?: CoordsBusquedaPdf | null;
  resaltadoBBox?: PdfBBox | null;
  resaltadoPagina?: number | null;
  _preservarResaltadoEnSalto?: boolean;
}

export interface OcrBridgeCallbacks {
  mostrarHUDScannerOCR: (textoInicial?: string | null, numPagina?: number | null) => void;
  ocultarHUDScannerOCR: () => void;
  abrirModalOCRDecision: () => void;
  cerrarModalOCRDecision: () => void;
  poblarSelectoresIdiomaOCR: () => void;
  cambiarIdiomaOCR: (idioma: string, guardar?: boolean) => void;
  toggleOcrAltaPrecision: (activo?: boolean, guardar?: boolean) => void;
  toggleOcrAltaPrecisionClic: () => void;
  toggleAutoLayout: (activo?: boolean) => void;
  toggleAutoLayoutClic: () => void;
  toggleAutoOCR: (activo?: boolean) => void;
  toggleAutoOCRClic: () => void;
  ignorarYEntrarAlPDF: () => void;
  abrirModalRangoOCR: () => void;
  volverADecisionOCR: () => void;
  cerrarModalRangoOCR: () => void;
  cambiarPasoRangoOCR: (tipo: 'desde' | 'hasta', delta: number) => void;
  actualizarPreviewRangoOCR: (tipo: 'desde' | 'hasta') => Promise<void> | void;
  actualizarResumenRangoOCR: () => void;
  iniciarRangoOCRConfirmado: () => Promise<void> | void;
  seleccionarOpcionOCR: (modo: 'batch' | 'demanda') => Promise<void> | void;
  iniciarBatchOCR: (inicio?: number, fin?: number | null) => Promise<void> | void;
  cancelarBatchOCRYLeer: () => void;
  cerrarModalOCRProgreso: () => void;
  notificar_inicio_ocr_pagina: (num: number) => void;
  notificar_fin_ocr_pagina: (num?: number) => void;
  actualizar_progreso_ocr_batch: (actual: number, total: number, porcentaje: number, tiempoEstimado?: string) => void;
  finalizar_batch_ocr: (completado: boolean) => void;
  abrir_desde_extension: (ruta: string, tipo?: string) => boolean;
  toggleMenuOCR: (event?: Event) => void;
  cerrarMenuOCR: () => void;
  ejecutarOpcionOCRMenu: (tipo: 'forzar' | 'rango' | 'todo') => void;
  forzarOCRPaginaActual: () => Promise<void>;
}

export interface DatosPaginaOcrLegacy extends PaginaDataResponse {
  alto_pagina_pdf?: number;
  ancho_pagina_pdf?: number;
  total_paginas?: number;
}

export interface OcrEstadoLegacyParcial {
  autoOCRActivo?: boolean;
  autoLayoutActivo?: boolean;
  ocrAltaPrecisionActivo?: boolean;
  ocrIdiomaActual?: string;
  datosPagina?: DatosPaginaOcrLegacy | null;
  totalPaginas?: number;
  indiceOracion?: number;
}

export interface BuscadorOcrLegacyWindowView
  extends Partial<BuscadorPdfBridgeCallbacks>,
    Partial<OcrBridgeCallbacks> {
  eel?: Partial<EelBridge>;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  totalPaginas?: unknown;
  datosPagina?: DatosPaginaOcrLegacy | null;
  cortesV?: unknown;
  limitesH?: unknown;
  zonasExcluidas?: unknown;
  autoOCRActivo?: unknown;
  autoLayoutActivo?: unknown;
  ocrAltaPrecisionActivo?: unknown;
  ocrIdiomaActual?: unknown;
  indiceOracion?: unknown;
  canvas?: unknown;
  resaltadoBusqueda?: CoordsBusquedaPdf | null;
  resaltadoBBox?: PdfBBox | null;
  resaltadoPagina?: number | null;
  busquedaResultadosPorPagina?: MapaResultadosPorPagina | null;
  _preservarResaltadoEnSalto?: boolean;
  dibujar?: () => void;
  irAPaginaDirecta?: () => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  guardarAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
  obtenerDiccionarioConsolidado?: () => DiccionarioData | null;
  detenerLectura?: (resetUI?: boolean) => void;
  guardarEstadoPaginaActual?: () => void;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string, esTemporal?: boolean, esCaptura?: boolean, opciones?: { tipoDocumento?: string }) => Promise<void>;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  t?: (key: string, fallback?: string, params?: Record<string, string | number>) => string;
  limpiarTextoEmoji?: (texto: string) => { texto: string; icono?: string | null };
}
