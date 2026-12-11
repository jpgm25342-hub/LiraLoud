import type { EelBridge } from '../../types/bridge';

export type TabExtraccionTipo = 'todas' | 'textos' | 'capturas';

export interface CapturaExtraccionItem {
  id: string;
  titulo: string;
  pagina?: number;
  data_url?: string;
  img_src?: string;
  fecha?: string;
  [key: string]: unknown;
}

export interface SubrayadoExtraccionItem {
  id?: string;
  texto?: string;
  color?: string;
  pagina?: number;
}

export interface RecorteDataTemp {
  dataUrl: string;
  pagina: number;
  ruta: string;
}

export interface CapturaEstadoLegacyParcial {
  modoRecorteActivo?: boolean;
  recorteDataTemp?: RecorteDataTemp | null;
  tabExtraccionActual?: TabExtraccionTipo;
}

export interface CapturaExtraccionBridgeCallbacks {
  toggleModoRecorteExtraccion: (forzarEstado?: boolean) => void;
  iniciarCapaSeleccionRecorte: () => void;
  removerCapaSeleccionRecorte: () => void;
  procesarRecorteVisual: (boxLeft: number, boxTop: number, boxRight: number, boxBottom: number) => Promise<void>;
  abrirModalGuardarCaptura: (dataUrl: string, paginaIdx: number) => void;
  cerrarModalGuardarCaptura: () => void;
  confirmarGuardarCaptura: () => Promise<void>;
  cargarExtraccionesCompletas: () => Promise<void>;
  renderizarTarjetaCaptura: (item: CapturaExtraccionItem, contenedor: HTMLElement) => void;
  eliminarCaptura: (idCaptura: string) => Promise<void>;
  abrirModalVerCaptura: (imgSrc: string, titulo?: string, pagina?: number) => void;
  cerrarModalVerCaptura: () => void;
  copiarImagenPortapapeles: (dataUrl: string, desdeLightbox?: boolean) => Promise<void>;
  cambiarTabExtraccion: (tipoTab: TabExtraccionTipo) => void;
  filtrarPorPestanaExtraccion: (tipoTab: TabExtraccionTipo) => void;
  actualizarContadoresExtraccion: (numTextos: number, numCapturas: number) => void;
}

export interface CapturaLegacyWindowView extends Partial<CapturaExtraccionBridgeCallbacks> {
  eel?: Partial<EelBridge>;
  modoRecorteActivo?: boolean;
  recorteDataTemp?: RecorteDataTemp | null;
  tabExtraccionActual?: TabExtraccionTipo;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  datosPagina?: { imagen?: string } | null;
  tutorialActivo?: unknown;
  onRecorteVisualTutorial?: (dataUrl: string) => void;
  demoCapturasTutorial?: CapturaExtraccionItem[];
  demoSubrayadosTutorial?: SubrayadoExtraccionItem[];
  generarMiniaturaDiagramaDemo?: () => string;
  modoSubrayadorActivo?: boolean;
  toggleModoSubrayador?: (activo?: boolean) => void;
  modoBorradorActivo?: boolean;
  toggleModoBorrador?: (activo?: boolean) => void;
  modoEditorTextoActivo?: boolean;
  toggleModoEditorTexto?: (activo?: boolean) => void;
  modoCuadroTextoActivo?: boolean;
  activarModoCuadroTexto?: (activo?: boolean) => void;
  modoMoverElementosActivo?: boolean;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  mostrarToast?: (msg: string, icono?: string) => void;
  mostrarToastLira?: (msg: string, icono?: string) => void;
  liraAlert?: (msg: string, icono?: string) => Promise<unknown> | void;
  liraConfirm?: (msg: string, icono?: string) => Promise<boolean> | boolean;
  appendExtractedText?: (texto: string, color: string, id: string, pagina?: number) => void;
  renderizarTarjetaSubrayado?: (texto: string, color: string, id: string, pagina?: number) => void;
  aplicarFiltrosSubrayados?: () => void;
  cerrarPanelSubrayados?: () => void;
  cargarPagina?: (pagina: number) => Promise<void> | void;
}
