import type { AtajosMapa, EelBridge } from '../../types/bridge';

export interface AtajosWebReaderBridgeCallbacks {
  abrirLanzador: () => void;
  cerrarLanzador: () => void;
  mostrarVistaGrid: () => void;
  lanzarAbrirPDF: () => Promise<void>;
  lanzarAbrirURL: () => void;
  ejecutarImportarURL: () => Promise<void>;
  lanzarAbrirTexto: () => void;
  ejecutarImportarTexto: () => Promise<void>;
  lanzarCaptura: () => Promise<void>;
  aplicarAtajosAlNavegador: () => void;
  navegarOracion: (delta: number) => void;
  ciclarVoz: () => void;
  toggleDiccionarioModal: () => void;
  agregarTerminoRapido: () => void;
  _destruirBienvenida: () => void;
  _mostrarBienvenida: () => void;
}

export interface PuenteCreditosCallbacks {
  abrirModalCreditos: () => Promise<void> | void;
  cerrarModalCreditos: () => void;
}

export interface ArrastreHerramientasLegacy { tipo?: string | null; index?: number; [key: string]: unknown; }
export interface DatosPaginaOracionesLegacy { oraciones?: unknown[]; [key: string]: unknown; }
export interface OpcionesAbrirDocHerramientas { tipoDocumento?: string; }

export interface HerramientasLegacyWindowView {
  misAtajos?: AtajosMapa;
  bloqueoCambioPagina?: unknown;
  datosPagina?: DatosPaginaOracionesLegacy | null;
  indiceOracion?: unknown;
  leyendo?: unknown;
  rutaPDFActual?: unknown;
  textoEditandoActivo?: unknown;
  tutorialBloquearEspacio?: unknown;
  arrastre?: ArrastreHerramientasLegacy | null;
  corteVSeleccionado?: unknown;
  eel?: EelBridge;
  dibujar?: () => void;
  detenerLectura?: (resetUI?: boolean) => void;
  reproducirSecuencia?: (idx: number) => void;
  toggleLectura?: () => void;
  agregarCorteV?: () => void;
  eliminarCorteVPorIndice?: (index: number) => boolean;
  abrirBuscador?: () => Promise<boolean>;
  cambiarValorInput?: (id: string, delta: number) => void;
  cambiarPagina?: (delta: number) => void;
  cambiarVozLive?: () => void;
  toggleModoSubrayador?: (activo?: boolean) => void;
  toggleModoBorrador?: (activo?: boolean) => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void> | void;
  togglePanelNotaRapida?: () => void;
  toggleModalNotas?: () => void;
  toggleModoRecorteExtraccion?: () => void;
  cerrarBuscadorPDF?: () => void;
  cerrarModalesAbiertos?: () => boolean;
  abrirDiccionario?: () => void | Promise<void>;
  cerrarDiccionario?: () => void;
  guardarEstadoPaginaActual?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string, esTemporal?: boolean, esCaptura?: boolean, opciones?: OpcionesAbrirDocHerramientas) => Promise<void>;
  mostrarToast?: (msg: string, tipo?: string) => void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  liraAlert?: (msg: string, icono?: string) => Promise<unknown> | void;
  abrirLegalExterno?: (nombreArchivo: string, forzarExterno?: boolean) => void;
}
