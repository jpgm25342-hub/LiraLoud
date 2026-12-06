import type {
  AjustesLectura,
  AtajosMapa,
  DiccionarioData,
  DiccionarioTeatroData,
  EelBridge,
  VozDisponible,
} from '../types/bridge';
import type { LegacyConfigProveedoresSync, LegacyEstadoIASync } from './bridgeTypes';

export interface BootstrapBridgeCallbacks {
  guardarTodosAjustes: (forceRamReload?: boolean) => Promise<void>;
  forzarCargaPiper: () => Promise<void>;
  retirarPantallaCarga: () => void;
  invocarPantallaCarga: (mensaje: string) => void;
  logCarga: (mensaje: string) => void;
  actualizar_log_carga: (mensaje: string) => void;
  actualizar_progreso_modal: (paso: number, total: number) => void;
  safeUI: (id: string, val: string | number) => void;
  safeCheck: (id: string, val: boolean) => void;
}

export interface BootstrapEstadoLegacyParcial {
  ajustesInicialesCargados?: boolean;
  vocesPython?: VozDisponible[];
  vocesFavoritas?: string[];
  vozPredeterminada?: string;
  dbDiccionario?: DiccionarioData;
  seccionActual?: string | null;
  dbTeatro?: DiccionarioTeatroData;
  obraActualTeatro?: string | null;
  misAtajos?: AtajosMapa;
  velocidadLectura?: number;
  pitchLectura?: number;
  pausaPunto?: number;
  volumenPorcentaje?: number;
  seguirTextoActivo?: boolean;
  nivelZoomPDF?: number;
  tamanoLetraActual?: number;
  tutorialCompletado?: boolean;
  idiomaDictadoActual?: string;
  perfilEqPiperActivo?: string;
  rutaNotasPersonalizada?: string;
  filtroNotasModo?: string;
  filtroNotasClasificacion?: string;
  precargaHojas?: number;
  ollamaAutoSolicitud?: boolean;
  progresoVisualActual?: number;
  intervaloMicroAvance?: ReturnType<typeof setInterval> | null;
  configProveedores?: LegacyConfigProveedoresSync;
  estadoIA?: Partial<LegacyEstadoIASync>;
}

export interface BootstrapLegacyWindowView extends BootstrapEstadoLegacyParcial {
  eel?: Partial<EelBridge>;
  synth?: SpeechSynthesis;
  speechSynthesis?: SpeechSynthesis;
  datosPagina?: { ancho_img?: number; alto_img?: number } | null;
  rutaPDFActual?: string;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  modoEditorTextoActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  colorSubrayadorActual?: string;
  modoSoloLecturaActivo?: boolean;
  ocrAltaPrecisionActivo?: boolean;
  ocrIdiomaActual?: string;
  autoOCRActivo?: boolean;
  autoLayoutActivo?: boolean;
  modoSalidaIA?: string;
  cargarVocesSistema?: () => void;
  llenarTodosLosSelectores?: () => void;
  actualizarListaVocesUI?: () => void;
  filtrarVocesPorIdiomaLive?: () => void;
  aplicarAtajosAlNavegador?: () => void;
  sincronizarConfigTabsDesdeAjustes?: (ajustes: AjustesLectura) => void;
  aplicarRecorteDinamico?: (val: number) => void;
  aplicarZoomDinamico?: (val: number) => void;
  aplicarMargenDinamico?: (val: number) => void;
  setSubrayadoColor?: (color: string, guardar?: boolean) => void;
  toggleModoSubrayador?: (activo?: boolean) => void;
  toggleModoBorrador?: (activo?: boolean) => void;
  toggleModoEditorTexto?: (activo?: boolean) => void;
  toggleModoMoverElementos?: (activo?: boolean) => void;
  toggleModoZen?: (activo?: boolean) => void;
  toggleEtiquetasZen?: (activo?: boolean) => void;
  toggleUnirSoloLecturaZen?: (activo?: boolean) => void;
  toggleOcrAltaPrecision?: (activo?: boolean, guardar?: boolean) => void;
  cambiarIdiomaOCR?: (idioma: string, guardar?: boolean) => void;
  toggleSidebarIzquierda?: (colapsado?: boolean) => void;
  toggleOpcionesSegmentacion?: () => void;
  inicializarSelectorIdiomaDictado?: (idioma?: string) => void;
  toggleModoPrivacidad?: (activo: boolean) => void;
  sincronizarIndicadorTeatroZen?: () => void;
  actualizarVisibilidadEqPiperPersonalizado?: () => void;
  actualizarEtiquetasBlendKokoro?: () => void;
  cargarYRenderizarMezclasKokoroUI?: () => void;
  cargarYRenderizarClonesPocketUI?: () => void;
  toggleAutoOCR?: (activo?: boolean) => void;
  toggleAutoLayout?: (activo?: boolean) => void;
  toggleDarkMode?: (activo?: boolean, guardar?: boolean) => void;
  toggleIdiomaDrop?: (idioma: string) => void;
  toggleBotonKofi?: (mostrar?: boolean) => void;
  toggleModoSoloLectura?: (activo?: boolean, silencio?: boolean) => void;
  toggleVisibilidadElemento?: (selector: string, hidden: boolean) => void;
  aplicarVisibilidadDucking?: () => void;
  actualizarVisibilidadPrecargaHojas?: () => void;
  toggleMenuTraduccion?: (activo?: boolean) => void;
  actualizarVisibilidadBtnTraduccion?: () => void;
  aplicarSubtituloEspaciado?: () => void;
  cambiarProveedorIA?: (proveedor?: string) => void;
  cambiarModoSalidaIA?: (modo: string) => void;
  toggleOpcionesSubrayadosUI?: (mostrar: boolean) => void;
  toggleOpcionesNotasUI?: (mostrar: boolean) => void;
  actualizarEstadoFuentesUI?: () => void;
  sincronizarVolumen?: (val: number) => void;
  mostrarSelectorIdiomaInicial?: () => void;
  abrirTutorial?: (pasoInicial?: number, opciones?: { auto?: boolean }) => void;
  sincronizarCapaTextoSoloLectura?: () => void;
  cerrarConfiguracion?: () => void;
  sincronizarInput?: (campo: string) => void;
  dibujar?: () => void;
  guardarEstadoPaginaActual?: () => void;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string, esTemporal?: boolean) => Promise<void>;
}
