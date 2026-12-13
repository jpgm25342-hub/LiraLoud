import type {
  BloqueTextoPdf,
  EditorTextoEngineCallbacks,
  InfoFuenteCatalogo,
} from '../../engines/editor/types';
import type { DatosPaginaPdf, MemoriaLayoutLibro } from '../../engines/pdf/types';
import type { EelBridge, RpcStatusResponse } from '../../types/bridge';

export type EditorTextoEngineBridgeCallbacks = EditorTextoEngineCallbacks;

export interface EditorTextoEstadoLegacyParcial {
  modoEditorTextoActivo?: boolean;
  catalogoFuentesEditor?: InfoFuenteCatalogo[];
}

export interface RespuestaBloquesTextoPagina extends RpcStatusResponse {
  bloques?: BloqueTextoPdf[];
}

export interface RespuestaListarFuentesEditor extends RpcStatusResponse {
  fuentes?: Array<Record<string, unknown>>;
}

export interface RespuestaDescargarFuenteEditor extends RpcStatusResponse {
  familia?: string;
}

export interface LiraEditorCursoresLegacy {
  sincronizarCursorVisor?: () => void;
  aplicarModoCursorEditor?: (modo: string) => void;
  aplicarCursorHoverBorde?: (
    el: HTMLElement,
    clientX: number,
    clientY: number,
    cursorInterior?: string,
    margen?: number
  ) => void;
}

export interface EditorTextoLegacyWindowView {
  datosPagina?: DatosPaginaPdf | null;
  memoriaLayout?: MemoriaLayoutLibro | null;
  paginaActual?: number;
  rutaPDFActual?: string;
  nivelZoomPDF?: number;
  modoEditorTextoActivo?: boolean;
  catalogoFuentesEditor?: InfoFuenteCatalogo[];
  modoPrivacidadEstricta?: boolean;
  modoBorradorActivo?: boolean;
  modoSubrayadorActivo?: boolean;
  modoCuadroTextoActivo?: boolean;
  modoRecorteActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  capturandoCorte?: boolean;
  eel?: Partial<EelBridge>;
  LiraEditorCursores?: LiraEditorCursoresLegacy;
  toggleModoBorrador?: (activo?: boolean) => void;
  toggleModoSubrayador?: (activo?: boolean) => void;
  activarModoCuadroTexto?: (activo?: boolean) => void;
  toggleModoRecorteExtraccion?: (activo?: boolean) => void;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  toggleCapturaCorte?: (activo?: boolean) => void;
  toggleDibujoLimites?: (activo?: boolean) => void;
  actualizarEstadoInteractivoCapaSoloLectura?: () => void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  notificarBloqueoPrivacidad?: (accion: string) => void;
  liraAlert?: (msg: string, tipo?: string) => Promise<unknown> | void;
  liraConfirm?: (msg: string, tipo?: string) => Promise<boolean> | boolean;
}
