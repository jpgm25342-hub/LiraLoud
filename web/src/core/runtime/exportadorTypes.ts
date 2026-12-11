import type { DiccionarioData, EelBridge } from '../../types/bridge';

export interface DatosPaginaExportLegacy {
  oraciones?: unknown;
}

export interface ExportadorLegacyWindowView {
  totalPaginas?: number;
  cortesV?: unknown[];
  paginaActual?: number;
  datosPagina?: DatosPaginaExportLegacy | null;
  obraActualTeatro?: string | null;
  dbDiccionario?: DiccionarioData | null;
  cerrarOtrasFuncionesPrincipales?: (excepcion?: string) => void;
  compilarLibroTeatroPagina?: (numPagina: number, oracionesPag?: unknown) => unknown;
  obtenerIntervencionesLibroTeatro?: (
    pagIni?: number | null,
    pagFin?: number | null
  ) => unknown[];
  liraAlert?: (msg: string, tipo?: string) => Promise<unknown> | void;
  t?: (clave: string, fallback?: string) => string;
  eel?: Partial<EelBridge>;
  poblarSelectIdiomas?: (sel: HTMLSelectElement) => void;
}

export interface PuenteExportadorMP3Callbacks {
  abrirModalDescarga: (tabInicial?: 'mp3' | 'pdf') => void;
  cerrarModalDescarga: () => Promise<void>;
  cambiarTabModalDescarga: (modo?: 'mp3' | 'pdf') => void;
  cargarVocesSistemaMp3: () => void;
  filtrarVocesPorIdiomaMp3: () => void;
  abrirComboMp3: (tipo: 'idioma' | 'voz') => void;
  filtrarComboMp3: (tipo: 'idioma' | 'voz') => void;
  seleccionarComboMp3: (tipo: 'idioma' | 'voz') => void;
  actualizarUIControlesCorteMp3: () => void;
  actualizarUIControlesTraduccionMp3: () => void;
  inicializarOpcionesTraduccionMp3: () => void;
  actualizarUIControlesCortePdfExport: () => void;
  aplicarTodoRangoPdfExport: () => void;
  previsualizarPagina: (tipo: 'ini' | 'fin') => Promise<void>;
  previsualizarPaginaPdfExport: (tipo: 'ini' | 'fin') => Promise<void>;
  iniciarExportacionPdfConfigurado: () => Promise<void>;
  iniciarDescargaFinal: () => Promise<void>;
  actModalVel: () => void;
}
