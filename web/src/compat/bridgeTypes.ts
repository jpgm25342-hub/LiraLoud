/**
 * Contratos TypeScript puros para el puente temporal con `window.*` y `tutorial.js`.
 * Sin código de ejecución ni asignaciones globales.
 */

import type { LegacyWindowReadView } from './legacyWindowHelpers';

export interface LegacyWindowExtensions extends LegacyWindowReadView {
  abrirTiendaOllama?: () => void | Promise<void>;
  cerrarTiendaOllama?: () => void;
  abrirTiendaVoces?: () => void | Promise<void>;
  cerrarTiendaVoces?: () => void;
  abrirPanelNotaRapida?: () => void;
  cerrarPanelNotaRapida?: () => void;
  togglePanelNotaRapida?: () => void;
  guardarNotaRapida?: () => Promise<boolean> | void;
  abrirModalNotas?: () => void;
  cerrarModalNotas?: () => void;
  toggleModalNotas?: () => void;
  seleccionarNota?: (nota: unknown) => void;
  renderizarListaNotas?: () => void;
  crearNuevaNota?: () => void;
  guardarNotaActual?: () => Promise<boolean> | void;
  eliminarNotaActual?: () => Promise<boolean> | void;
  filtrarNotasPorModo?: (modo: string) => void;
  filtrarNotasPorClasificacion?: (clasif: string) => void;
  onBuscarNotasInput?: (valor: string) => void;
  abrirCarpetaNotasExplorador?: () => Promise<void> | void;
  cambiarCarpetaNotasDialogo?: () => Promise<boolean> | void;
  cargarNotasDesdeBackend?: () => Promise<void> | void;
  aplicarFormatoNota?: (cmd: string, val?: string | null, editorId?: string) => void;
  toggleDictadoVoz?: (editorId?: string, btnId?: string) => Promise<void> | void;
  inicializarSelectorIdiomaDictado?: (valorInicial?: string | null) => void;
  toggleMenuIANota?: (tipo?: 'rapida' | 'general') => void;
  ejecutarAccionIANota?: (
    accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom',
    editorId: string,
    tituloId?: string
  ) => Promise<boolean> | void;
  enviarNotaRapidaAIA?: () => Promise<boolean> | void;
  abrirDiccionario?: () => void | Promise<void>;
  cerrarDiccionario?: () => void;
  obtenerDiccionarioConsolidado?: () => Record<string, string>;
  abrirRenombrarSeccionActual?: () => Promise<void> | void;
  eliminarSeccionDesdeMenu?: () => Promise<void> | void;
  renombrarSeccion?: (viejo: string, nuevo: string) => Promise<void> | void;
  ['cambiarPestañaDiccionario']?: (nombreSec: string) => void;
  toggleSeccion?: (nombre: string, estado: boolean) => Promise<void> | void;
  crearSeccion?: () => Promise<void> | void;
  toggleTerminoIndividual?: (sigla: string, estado: boolean) => Promise<void> | void;
  agregarTermino?: () => Promise<void> | void;
  eliminarSeccion?: (nombre: string) => Promise<void> | void;
  moverTerminoABloque?: (sigla: string, destino: string) => Promise<void> | void;
  borrarTermino?: (sigla: string) => Promise<void> | void;
  filtrarTerminosUI?: () => void;
  abrirDiccionarioConPalabra?: (palabra: string) => void | Promise<void>;
  prepararEdicion?: (sigla: string) => void;
  renderizarSidebar?: () => void;
  renderizarTerminos?: () => void;
  guardarOrdenTrasDeslizamiento?: () => Promise<void> | void;
  modoEdicionDiccionario?: boolean;
  libroTeatro?: unknown;
  leyendo?: boolean;
  reiniciarLibroTeatro?: (rutaDoc?: string) => void;
  sincronizarVocesLibroTeatro?: () => void;
  compilarLibroTeatroPagina?: (numPagina: number, oracionesPag?: unknown) => unknown;
  obtenerIntervencionesLibroTeatro?: (
    pagIni?: number | null,
    pagFin?: number | null
  ) => unknown[];
  reproducirDesdeLibroTeatro?: (numPagina: number, indiceOrac?: number) => Promise<void>;
  seleccionarObraTeatro?: (nombre: string) => void;
  crearObraTeatro?: () => Promise<void>;
  eliminarObraTeatro?: (nombre: string) => Promise<void>;
  agregarActor?: () => Promise<void>;
  toggleActorIndividual?: (personaje: string, estado: boolean) => Promise<void>;
  borrarActor?: (personaje: string) => Promise<void>;
  reordenarActoresTeatro?: (origen: string, destino: string, antes: boolean) => void;
  guardarOrdenActoresTeatro?: () => Promise<void>;
  filtrarVocesTeatroClon?: () => void;
  abrirTeatro?: () => void | Promise<void>;
  cerrarTeatro?: () => void;
  prepararEdicionActor?: (personaje: string) => void;
  cargarIdiomasTeatro?: () => void;
  sincronizarIndicadorTeatroZen?: () => void;
  mostrarAvisoModoTeatro?: () => void;
  vocesPython?: unknown[];
  llenarTodosLosSelectores?: () => void;
  actualizarListaVocesUI?: () => void;
}

export interface PuenteTiendaOllamaCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
}

export interface PuenteNotaRapidaCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  guardar: () => Promise<boolean> | void;
}

export interface PuenteNotasDictadoIACallbacks {
  toggleDictado: (editorId?: string, btnId?: string) => Promise<void>;
  inicializarIdiomaDictado: (valorInicial?: string | null) => void;
  toggleMenuIA: (tipo?: 'rapida' | 'general') => void;
  ejecutarAccionIA: (
    accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom',
    editorId: string,
    tituloId?: string
  ) => Promise<boolean>;
  enviarNotaRapidaAIA: () => Promise<boolean>;
}

export interface PuenteModalNotasCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  cargar: () => Promise<void>;
  crearNueva: () => void;
  guardar: () => Promise<boolean>;
  eliminar: () => Promise<boolean>;
  filtrarModo: (modo: string) => void;
  filtrarClasif: (clasif: string) => void;
  buscar: (valor: string) => void;
  abrirCarpeta: () => Promise<void>;
  cambiarCarpeta: () => Promise<boolean>;
  aplicarFormato: (cmd: string, val?: string | null, editorId?: string) => void;
  seleccionar: (nota: unknown) => void;
  sincronizarLista: (lista: unknown[]) => void;
}

export interface PuenteDiccionarioCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
  obtenerConsolidado: () => Record<string, string>;
  abrirRenombrarActual: () => Promise<void>;
  eliminarDesdeMenu: () => Promise<void>;
  renombrarSeccion: (viejo: string, nuevo: string) => Promise<void>;
  cambiarPestana: (nombreSec: string) => void;
  toggleSeccion: (nombre: string, estado: boolean) => Promise<void>;
  crearSeccion: () => Promise<void>;
  toggleTermino: (sigla: string, estado: boolean) => Promise<void>;
  agregarTermino: () => Promise<void>;
  eliminarSeccion: (nombre: string) => Promise<void>;
  moverTermino: (sigla: string, destino: string) => Promise<void>;
  borrarTermino: (sigla: string) => Promise<void>;
  filtrarTerminos: () => void;
  abrirConPalabra: (palabra: string) => void | Promise<void>;
  prepararEdicion: (sigla: string) => void;
  refrescarDesdeGlobal: () => void;
  guardarOrdenTerminos: () => Promise<void>;
}

export interface PuenteTeatroMotorCallbacks {
  reiniciarLibro: (rutaDoc?: string) => void;
  sincronizarVocesLibro: () => void;
  compilarLibroPagina: (numPagina: number, oracionesPag?: unknown) => unknown;
  obtenerIntervenciones: (pagIni?: number | null, pagFin?: number | null) => unknown[];
  reproducirDesdeLibro: (numPagina: number, indiceOrac?: number) => Promise<void>;
  seleccionarObra: (nombre: string) => void;
  crearObra: () => Promise<void>;
  eliminarObra: (nombre: string) => Promise<void>;
  agregarActor: () => Promise<void>;
  toggleActor: (personaje: string, estado: boolean) => Promise<void>;
  borrarActor: (personaje: string) => Promise<void>;
  reordenarActores: (origen: string, destino: string, antes: boolean) => void;
  guardarOrdenActores: () => Promise<void>;
  filtrarVocesClon: () => void;
}

export interface PuenteTeatroUiCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
  prepararEdicionActor: (personaje: string) => void;
  cargarIdiomas: () => void;
  sincronizarIndicadorZen: () => void;
  mostrarAvisoModoTeatro: () => void;
  renderizarSidebar: () => void;
  renderizarActores: () => void;
}
