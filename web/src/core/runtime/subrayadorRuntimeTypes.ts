import type { DatosPaginaPdf } from '../../engines/pdf/types';
import type { EelBridge, RpcStatusResponse } from '../../types/bridge';

export interface CoordenadaSubrayadoLegacy {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SubrayadorEngineBridgeCallbacks {
  toggleModoSubrayador: (activo?: boolean) => void;
  toggleModoBorrador: (activo?: boolean) => void;
  setSubrayadoColor: (colorHex: string, activar?: boolean) => void;
  actualizarCursorSubrayador: () => void;
  obtenerCursorSubrayador: () => string;
  iniciarTrazoSubrayado: () => void;
  procesarPalabraSubrayado: () => void;
  finalizarTrazoSubrayado: () => void;
  finalizarTrazoBorrado: () => void;
  borrarSubrayadoPuntual: (x: number, y: number) => void;
  eliminarSubrayadosEnArea: (x0: number, y0: number, x1: number, y1: number) => Promise<boolean>;
  limpiarSubrayadosTemporales: () => void;
  dibujarSubrayadoVisual: (x0: number, y0: number, x1: number, y1: number, color?: string) => void;
  appendExtractedText: (text: string, colorHex: string, id: string, pageNum?: number) => void;
  aplicarFiltrosSubrayados: () => void;
  limpiarFiltrosSubrayados: () => void;
  mostrarPanelSubrayados: () => void;
  cerrarPanelSubrayados: () => void;
}

export interface SubrayadorEstadoLegacyParcial {
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  colorSubrayadorActual?: string;
  subrayadosTemporales?: unknown[];
  isDraggingSubrayador?: boolean;
  startIndexSubrayado?: number;
  currentIndexSubrayado?: number;
  isRightClickErasing?: boolean;
  subrayadosPendientes?: unknown[];
}

export interface SubrayadoBackendRegistro {
  id?: unknown;
  texto?: unknown;
  color?: unknown;
  pagina?: unknown;
}

export interface RespuestaSubrayadosBackend extends RpcStatusResponse {
  subrayados?: SubrayadoBackendRegistro[];
  id_borrado?: unknown;
}

export interface RespuestaVistaRapidaSubrayado {
  imagen?: string;
}

export interface SubrayadorLegacyWindowView {
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  colorSubrayadorActual?: string;
  subrayadosTemporales?: unknown[];
  isDraggingSubrayador?: boolean;
  startIndexSubrayado?: number;
  currentIndexSubrayado?: number;
  isRightClickErasing?: boolean;
  subrayadosPendientes?: unknown[];
  tabExtraccionActual?: string;
  datosPagina?: DatosPaginaPdf | null;
  paginaActual?: number;
  rutaPDFActual?: string;
  tutorialActivo?: boolean;
  modoEditorTextoActivo?: boolean;
  modoCuadroTextoActivo?: boolean;
  modoRecorteActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  modoPrivacidadEstricta?: boolean;
  eel?: Partial<EelBridge>;
  toggleModoEditorTexto?: (activo?: boolean) => void;
  activarModoCuadroTexto?: (activo?: boolean) => void;
  toggleModoRecorteExtraccion?: (activo?: boolean) => void;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  actualizarEstadoInteractivoCapaSoloLectura?: () => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  onColorSubrayadorCambiado?: (colorHex: string) => void;
  onTrazoSubrayadoTutorial?: (
    fullText: string,
    colorHex: string,
    coordList: CoordenadaSubrayadoLegacy[]
  ) => void;
  dibujar?: () => void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
  cargarExtraccionesCompletas?: () => Promise<void> | void;
  capturaExtraccion?: unknown;
}
