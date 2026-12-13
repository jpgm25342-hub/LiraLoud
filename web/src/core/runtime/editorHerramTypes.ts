import type { EelBridge, PdfBBox } from '../../types/bridge';

export type TipoElementoContextualPdf = 'imagen' | 'freetext' | 'figura';

export interface ElementoContextualPdf {
  tipo: TipoElementoContextualPdf;
  [key: string]: unknown;
}

export interface RectBordeCursor { left: number; right: number; top: number; bottom: number; }

export interface LiraEditorCursoresApi {
  MAPA_CURSORES_EDITOR: Record<string, string>;
  MAPA_CURSORES_HANDLE: Record<string, string>;
  resolverCursorEditor: (herramienta: string) => string;
  resolverCursorHandle: (dir: string) => string;
  resolverModoCursorActivo: () => string;
  sincronizarCursorVisor: () => string;
  aplicarModoCursorEditor: (herramienta: string, objetivo?: HTMLElement | null) => void;
  setEstadoArrastreCursorEditor: (activo: boolean, dirResize?: string | null) => void;
  estaEnBordeElemento: (clientX: number, clientY: number, rect: RectBordeCursor | null | undefined, margen?: number) => boolean;
  resolverCursorElementoEditable: (clientX: number, clientY: number, rect: RectBordeCursor | null | undefined, margen?: number, cursorInterior?: string) => string;
  aplicarCursorHoverBorde: (el: HTMLElement | null | undefined, clientX: number, clientY: number, cursorInterior?: string, margen?: number) => string;
}

export interface CuadroTextoEstadoLegacyParcial {
  modoCuadroTextoActivo?: boolean;
  cuadroTextoActivoUI?: HTMLDivElement | null;
  textoEditandoActivo?: boolean;
}

export interface EditorHerramientasBridgeCallbacks {
  LiraEditorCursores: LiraEditorCursoresApi;
  activarModoCuadroTexto: (activo?: boolean) => void;
  iniciarCreacionCuadroTexto: (e: MouseEvent) => void;
  crearCajaTextoFlotante: (x: number, y: number) => void;
  seleccionarCuadroTexto: (div: HTMLDivElement) => void;
  posicionarToolbar: (div: HTMLDivElement) => void;
  toggleFmtBold: () => void;
  toggleFmtItalic: () => void;
  toggleFmtUnderline: () => void;
  actualizarAjustesCuadroTexto: () => void;
  eliminarCuadroTextoActual: () => void;
  guardarCuadroTextoActual: () => Promise<void>;
  abrirMenuContextualElemento: (elemento: ElementoContextualPdf, clientX: number, clientY: number) => void;
  cerrarMenuContextualElementos: () => void;
  obtenerElementoContextualActual: () => ElementoContextualPdf | null;
}

export interface EditorHerramientasLegacyWindowView
  extends Partial<EditorHerramientasBridgeCallbacks>,
    CuadroTextoEstadoLegacyParcial {
  eel?: Partial<EelBridge>;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  modoFigurasActivo?: boolean;
  modoEditorTextoActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  modoRecorteActivo?: boolean;
  capturandoCorte?: boolean;
  actualizarCursorSubrayador?: () => void;
  toggleModoEditorTexto?: (activo?: boolean) => void;
  toggleModoBorrador?: (activo?: boolean) => void;
  toggleModoSubrayador?: (activo?: boolean) => void;
  toggleModoRecorteExtraccion?: (activo?: boolean) => void;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  toggleCapturaCorte?: (activo?: boolean) => void;
  toggleDibujoLimites?: (activo?: boolean) => void;
  actualizarEstadoInteractivoCapaSoloLectura?: () => void;
  guardarTodosAjustes?: () => void;
  pdfRectFromCanvas?: (rectVisual: { x: number; y: number; w: number; h: number }) => PdfBBox;
  forzarRenderizadoPDF?: (pagina: number) => void | Promise<void>;
  cargarPagina?: (pagina: number) => void | Promise<void>;
  abrirPopoverEstiloFigura?: (el: ElementoContextualPdf) => void;
  reemplazarImagenElementoMover?: (el: ElementoContextualPdf) => void;
  rotarImagenElementoMover?: (el: ElementoContextualPdf, deg: number, absoluto?: boolean) => void;
  restablecerRotacionImagenMover?: (el: ElementoContextualPdf) => void;
  iniciarRotacionLibreElemento?: (el: ElementoContextualPdf) => void;
  cambiarCapaElementoMover?: (el: ElementoContextualPdf, accion: string) => void;
  eliminarElementoMover?: (el: ElementoContextualPdf) => void;
  t?: (key: string, fallback?: string) => string;
}
