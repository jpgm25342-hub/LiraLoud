import type {
  DiccionarioData,
  PaginaDataResponse,
  PdfBBox,
  ProgresoLibro,
} from '../../types/bridge';

export interface CorteVerticalObjeto {
  x: number;
  yMin?: number;
  yMax?: number;
}

export type CorteVertical = CorteVerticalObjeto | number;

export type LimiteHorizontalTuple = [number, number];

export type LimitesHorizontalesMapa = Record<string, LimiteHorizontalTuple>;

export type ZonaExcluida = PdfBBox;

export interface LayoutPaginaGuardado {
  cortesV?: CorteVertical[];
  limitesH?: LimitesHorizontalesMapa;
  zonasExcluidas?: ZonaExcluida[];
  width?: number;
  height?: number;
  escala?: number;
  canvasWidth?: number;
  canvasHeight?: number;
  limitesHManual?: boolean;
  configuradaManualmente?: boolean;
  _autoDetectado?: boolean;
}

export type MemoriaLayoutLibro = Record<string, LayoutPaginaGuardado>;

export interface SegmentacionLibro {
  usarBloquesNativos?: boolean;
  sensibilidadSalto?: number;
  detectarSangria?: boolean;
}

export interface ProgresoLibroPdf extends ProgresoLibro {
  ultima_pagina?: number;
  layouts?: MemoriaLayoutLibro;
  segmentacion?: (SegmentacionLibro & Record<string, unknown>) | null;
}

export interface DatosPaginaPdf extends PaginaDataResponse {
  total_paginas?: number;
  ancho_pagina_pdf?: number;
  alto_pagina_pdf?: number;
  factor_zoom?: number;
  _esSoloLectura?: boolean;
}

export interface LayoutAutoDetectadoResponse {
  exito?: boolean;
  desde_cache?: boolean;
  error?: string;
  cortesV?: CorteVertical[];
  limitesH?: LimitesHorizontalesMapa;
  zonasExcluidas?: ZonaExcluida[];
}

export interface LayoutClonado {
  cortesV: CorteVertical[];
  limitesH: LimitesHorizontalesMapa;
  zonasExcluidas: ZonaExcluida[];
}

export interface OpcionesAbrirDocumento {
  tipoDocumento?: string;
}

export interface ContextoCargaPagina {
  esTextoEscrito: boolean;
  esCapturaDoc: boolean;
  usarAutoLayout: boolean;
  yaConfigurado: boolean;
  esperaAutoLayout: boolean;
  imagenVistaRapida: string | null;
  imagenNuevaLista: boolean;
  layoutPendiente: LayoutClonado | null;
}

export interface PdfEngineMountRefs {
  canvas: HTMLCanvasElement | null;
  cropWrapper: HTMLElement | null;
  capaEditor: HTMLElement | null;
}

export interface PdfEngineLifecycle {
  mount: (refs: Partial<PdfEngineMountRefs>) => void;
  update: (refs: Partial<PdfEngineMountRefs>) => void;
  destroy: () => void;
  dispose: () => void;
}

export interface ContextoProyeccionPdf {
  escala: number;
  nivelZoom: number;
  originX?: number;
  originY?: number;
}

export interface RectCanvas {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type DiccionarioPdfActivo = DiccionarioData | Record<string, string> | null;
