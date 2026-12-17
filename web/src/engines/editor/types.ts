import type { PdfBBox } from '../../types/bridge';

export type AlineacionTextoPdf = 'left' | 'center' | 'right' | 'justify';

export interface SpanTextoPdf {
  texto?: string;
  fuente?: string;
  fuente_limpia?: string;
  tamano?: number;
  color?: number | number[] | string;
  negrita?: boolean;
  cursiva?: boolean;
  subrayado?: boolean;
}

export interface BloqueTextoPdf {
  id: string | number;
  bbox: PdfBBox;
  texto?: string;
  fuente?: string;
  fuente_limpia?: string;
  fuente_sugerida?: string | null;
  tamano?: number;
  color?: number | number[] | string;
  flags?: number;
  negrita?: boolean;
  cursiva?: boolean;
  spans?: SpanTextoPdf[];
  is_ocr?: boolean;
  es_parrafo?: boolean;
  interlineado?: number;
  alineacion?: AlineacionTextoPdf;
  sangria_primera_linea?: number;
  sangria_francesa?: number;
  lineas?: BloqueTextoPdf[];
}

export interface EstiloSegmentoEditor {
  fuente: string;
  tamano: number;
  color: string;
  negrita: boolean;
  cursiva: boolean;
  subrayado: boolean;
}

export interface SegmentoTextoEditor extends EstiloSegmentoEditor {
  texto: string;
}

export interface SegmentoPartidoSeleccion extends SegmentoTextoEditor {
  enSeleccion: boolean;
}

export interface InfoFuenteCatalogo {
  familia: string;
  clave: string;
  instalada: boolean;
  descargable: boolean;
  variantes_disponibles?: string[];
  origen?: string;
  categoria?: string;
}

export interface RectVisualEditor {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RectCanvasConClick extends RectVisualEditor {
  clickX: number;
  clickY: number;
  clickW: number;
  clickH: number;
}

export interface EditorTextoMountRefs {
  capa: HTMLElement | null;
  canvas: HTMLCanvasElement | null;
  wrapper: HTMLElement | null;
  container: HTMLElement | null;
}

export interface EditorPopupDOMRefs {
  editor: HTMLDivElement;
  handle: HTMLDivElement;
  selFuente: HTMLSelectElement;
  btnBuscarFuente: HTMLButtonElement;
  btnDescargarFuente: HTMLButtonElement;
  inpTamano: HTMLInputElement;
  inpColor: HTMLInputElement;
  btnColorApply: HTMLButtonElement;
  btnBold: HTMLButtonElement;
  btnItalic: HTMLButtonElement;
  btnUnderline: HTMLButtonElement;
  btnG: HTMLButtonElement;
  btnCancel: HTMLButtonElement;
  editorArea: HTMLDivElement;
  tooltip: HTMLDivElement;
  resizeHandle: HTMLDivElement;
  familiasEnBloque: string[];
}

export interface EditorPopupContext extends EditorPopupDOMRefs {
  bloquePdf: BloqueTextoPdf;
  familiaInicial: string;
  tamanoInicial: number;
  colorInicial: string;
  spansIniciales: SegmentoTextoEditor[];
  escalaCanvas?: number;
  cajaRedimensionada: boolean;
  hasUnsavedChanges: boolean;
  sincronizandoToolbar: boolean;
  ultimoRangoSeleccion: Range | null;
  estiloDefaultActual: () => EstiloSegmentoEditor;
  evaluarCambiosPendientes: () => void;
}

export interface EditorTextoEngineCallbacks {
  toggleModoEditorTexto: (activo?: boolean) => void;
  renderizarBloquesEditor: () => Promise<void>;
  calcRectCanvas: (bboxPdf: PdfBBox) => RectCanvasConClick | RectVisualEditor;
  pdfRectFromCanvas: (rectVisual: RectVisualEditor) => PdfBBox;
  toggleModoCuadroTexto: (activo: boolean) => void;
  crearCuadroTextoEnClick: (e: MouseEvent) => void;
  abrirEditorTexto: (bloquePdf: BloqueTextoPdf, rectVisual: RectVisualEditor) => void;
  cerrarEditorTexto: () => void;
  cargarCatalogoFuentesEditor: (forzar?: boolean) => Promise<InfoFuenteCatalogo[]>;
  rgbPdfToHex: (pdfColor: unknown) => string;
  hexToRgbPdf: (hex: string) => [number, number, number];
  getFontFamilyName: (key?: string) => string;
  normalizarClaveFamiliaJS: (nombre?: string) => string;
  limpiarNombreFuenteJS: (nombreRaw?: string) => string;
}

export interface EditorTextoEngineAPI {
  mount: (refs?: Partial<EditorTextoMountRefs>) => void;
  update: (refs?: Partial<EditorTextoMountRefs>) => void;
  destroy: () => void;
  dispose: () => void;
  callbacks: EditorTextoEngineCallbacks;
}
