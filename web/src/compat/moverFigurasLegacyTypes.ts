import type { EelBridge, PdfBBox } from '../types/bridge';
import type { ElementoContextualPdf, LiraEditorCursoresApi, TipoElementoContextualPdf } from './editorHerramientasLegacyTypes';

export type TipoElementoPdfMover = TipoElementoContextualPdf;
export type TipoFiguraPdf = 'rect' | 'circle' | 'arrow' | 'crop_img';
export type HandleDireccionPdf = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface RectVisualPdf { x: number; y: number; w: number; h: number; }
export interface LimitesCanvasPdf { minX: number; minY: number; maxX: number; maxY: number; }
export interface ResultadoSnapRotacion { delta: number; total: number; snapped: boolean; }
export interface OpcionesImanRotacion { shiftKey?: boolean; pasoShift?: number; tolerancia?: number; }

export interface OperacionRedimensionadoPdf {
  handle: HandleDireccionPdf | string;
  startClientX: number;
  startClientY: number;
  origRect: RectVisualPdf;
  bounds: LimitesCanvasPdf;
}

export interface ElementoPdfMover extends ElementoContextualPdf {
  id: string; tipo: TipoElementoPdfMover; bbox: PdfBBox; xref?: number; angulo_rotacion?: number;
  tipo_figura?: TipoFiguraPdf | string; color_borde?: string; color_relleno?: string | null;
  grosor?: number; vertices?: number[];
}

export interface SeleccionPendienteMover { tipo: TipoElementoPdfMover; xref?: number; bbox?: PdfBBox; }

export interface RotacionLibreTarget {
  el: ElementoPdfMover; boxEl: HTMLElement | null; badgeEl?: HTMLElement | null;
  arrastrando: boolean; cx: number; cy: number;
  startPointerAngle: number; currentDeg: number; totalDeg: number; snapped: boolean;
}

export interface LiraPdfEditorUtilsApi {
  clamp: (val: number, min: number, max: number) => number;
  txt: (key: string, fallback: string) => string;
  obtenerPaginaIdx: () => number;
  obtenerRutaPdf: () => string;
  proyectarPdfACanvas: (bboxPdf: PdfBBox) => RectVisualPdf;
  proyectarCanvasAPdf: (rectVisual: RectVisualPdf) => PdfBBox;
  proyectarPuntoCanvasAPdf: (pxCanvas: number, pyCanvas: number) => [number, number];
  obtenerLimitesPaginaCanvas: () => LimitesCanvasPdf;
  calcularRectRedimensionado: (
    op: OperacionRedimensionadoPdf, clientX: number, clientY: number, shiftKey: boolean, minPx?: number
  ) => RectVisualPdf;
  aplicarImanRotacion: (deltaGrados: number, anguloBase?: number, opciones?: OpcionesImanRotacion) => ResultadoSnapRotacion;
}

export interface MoverFigurasEstadoLegacyParcial {
  modoMoverElementosActivo?: boolean;
  rotacionLibreActiva?: boolean;
  modoFigurasActivo?: boolean;
  tipoFiguraSeleccionada?: TipoFiguraPdf;
  colorBordeFigura?: string;
  colorRellenoFigura?: string;
  grosorBordeFigura?: number;
  creandoZonaExcluida?: boolean;
  arrastreZonaExcluida?: unknown;
}

export interface MoverFigurasBridgeCallbacks {
  LiraPdfEditorUtils: LiraPdfEditorUtilsApi;
  toggleModoMoverElementos: (activo?: boolean) => void;
  cargarYRenderizarElementosMover: () => Promise<void>;
  reproyectarElementosMover: () => void;
  limpiarCapaMoverElementos: () => void;
  limpiarEstadoMoverElementos: () => void;
  seleccionarElementoPendienteMover: (sel: SeleccionPendienteMover | null) => void;
  reemplazarImagenElementoMover: (el: ElementoPdfMover) => Promise<void>;
  rotarImagenElementoMover: (el: ElementoPdfMover, anguloGrados: number, absoluto?: boolean) => Promise<void>;
  restablecerRotacionImagenMover: (el: ElementoPdfMover) => Promise<void>;
  eliminarElementoMover: (el: ElementoPdfMover) => Promise<void>;
  cambiarCapaElementoMover: (el: ElementoPdfMover, accion: string) => Promise<void>;
  iniciarRotacionLibreElemento: (el: ElementoPdfMover) => void;
  ejecutarDeshacerMoverElementos: () => Promise<void>;
  toggleModoFiguras: (activo?: boolean) => void;
  limpiarSeleccionFiguraRecienCreada: () => void;
  reposicionarMarcoFiguraRecienCreada: () => void;
  posicionarToolbarFiguras: () => void;
  abrirPopoverEstiloFigura: (elemento: ElementoPdfMover, anchorEl?: HTMLElement | null) => void;
  cerrarPopoverEstiloFigura: () => void;
}

export interface LayoutPaginaProyeccionLegacy { escala?: number; width?: number; height?: number; }
export interface DatosPaginaProyeccionLegacy { factor_zoom?: number; ancho_pagina_pdf?: number; alto_pagina_pdf?: number; }

export interface MoverFigurasLegacyWindowView
  extends Partial<MoverFigurasBridgeCallbacks>, MoverFigurasEstadoLegacyParcial {
  eel?: Partial<EelBridge>;
  LiraEditorCursores?: LiraEditorCursoresApi;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  memoriaLayout?: Record<string, LayoutPaginaProyeccionLegacy> | null;
  datosPagina?: DatosPaginaProyeccionLegacy | null;
  nivelZoomPDF?: unknown;
  calcRectCanvas?: (bboxPdf: PdfBBox) => RectVisualPdf;
  pdfRectFromCanvas?: (rectVisual: RectVisualPdf) => PdfBBox;
  cargarPagina?: (pagIdx: number) => Promise<unknown> | void;
  forzarRenderizadoPDF?: (pagIdx: number) => Promise<unknown> | void;
  abrirMenuContextualElemento?: (el: ElementoContextualPdf, clientX: number, clientY: number) => void;
  cerrarMenuContextualElementos?: () => void;
  mostrarNotificacionToast?: (msg: string, tipo?: string) => void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  actualizarEstadoInteractivoCapaSoloLectura?: () => void;
  textoEditandoActivo?: boolean; modoEditorTextoActivo?: boolean; modoCuadroTextoActivo?: boolean;
  modoSubrayadorActivo?: boolean; modoBorradorActivo?: boolean; modoRecorteActivo?: boolean; capturandoCorte?: boolean;
  toggleModoEditorTexto?: (activo?: boolean) => void; activarModoCuadroTexto?: (activo?: boolean) => void;
  toggleModoSubrayador?: (activo?: boolean) => void; toggleModoBorrador?: (activo?: boolean) => void;
  toggleModoRecorteExtraccion?: (activo?: boolean) => void; toggleCapturaCorte?: (activo?: boolean) => void;
  toggleDibujoLimites?: (activo?: boolean) => void; t?: (key: string, fallback?: string) => unknown;
}
