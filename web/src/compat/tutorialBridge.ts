/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

import type { LegacyWindowReadView } from './legacyWindowHelpers';

export {
  abrirCuadernoDesdeNotaRapidaLegacy,
  abrirModalIAConPromptLegacy,
  actualizarFiltrosSnapshotLegacy,
  cargarPaginaSiDifiereLegacy,
  cerrarOtrasFuncionesPrincipalesLegacy,
  confirmarAccionLegacy,
  detenerLecturaLegacy,
  dibujarCanvasLegacy,
  esTutorialActivoLegacy,
  guardarTodosAjustesLegacy,
  hayDatosPaginaLegacy,
  leerContextoDocumentoNotasLegacy,
  leerContextoLecturaTeatroLegacy,
  leerDbDiccionarioLegacy,
  leerDbTeatroLegacy,
  leerIdiomaDictadoLegacy,
  leerObraActualTeatroLegacy,
  leerPreferenciasNotasLegacy,
  leerPrivacidadLegacyDOM,
  leerProveedorIAActivoLegacy,
  leerRutaNotasPersonalizadaLegacy,
  leerSeccionActualDiccionarioLegacy,
  mostrarAlertaLegacy,
  mostrarToastLegacy,
  poblarSelectIdiomasLegacy,
  poblarSelectVocesSimplesLegacy,
  recargarPaginaActualLegacy,
  recolectarVocesDisponiblesLegacy,
  refrescarUiTeatroLegacy,
  reproducirSecuenciaLegacy,
  solicitarTextoLegacy,
  traducirTextoLegacy,
} from './legacyWindowHelpers';

interface LegacyWindowExtensions extends LegacyWindowReadView {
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
  obtenerIntervencionesLibroTeatro?: (pagIni?: number | null, pagFin?: number | null) => unknown[];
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
  vocesPython?: unknown[];
  llenarTodosLosSelectores?: () => void;
  actualizarListaVocesUI?: () => void;
}

function getLegacyWindow(): LegacyWindowExtensions | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window as unknown as LegacyWindowExtensions;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export interface PuenteTiendaOllamaCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
}

export function registrarPuenteTiendaOllama(
  callbacks: PuenteTiendaOllamaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTiendaOllama = callbacks.abrir;
  win.cerrarTiendaOllama = callbacks.cerrar;
}

export function registrarPuenteTiendaVoces(
  callbacks: PuenteTiendaOllamaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTiendaVoces = callbacks.abrir;
  win.cerrarTiendaVoces = callbacks.cerrar;
}

export interface PuenteNotaRapidaCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  guardar: () => Promise<boolean> | void;
}

export function registrarPuenteNotaRapida(
  callbacks: PuenteNotaRapidaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirPanelNotaRapida = callbacks.abrir;
  win.cerrarPanelNotaRapida = callbacks.cerrar;
  win.togglePanelNotaRapida = callbacks.toggle;
  win.guardarNotaRapida = callbacks.guardar;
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

export function registrarPuenteNotasDictadoIA(
  callbacks: PuenteNotasDictadoIACallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.toggleDictadoVoz = callbacks.toggleDictado;
  win.inicializarSelectorIdiomaDictado = callbacks.inicializarIdiomaDictado;
  win.toggleMenuIANota = callbacks.toggleMenuIA;
  win.ejecutarAccionIANota = callbacks.ejecutarAccionIA;
  win.enviarNotaRapidaAIA = callbacks.enviarNotaRapidaAIA;
}

export function sincronizarIdiomaDictadoLegacy(val: string): void {
  const win = getLegacyWindow();
  if (win) {
    win.idiomaDictadoActual = val;
  }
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

export function registrarPuenteModalNotas(
  callbacks: PuenteModalNotasCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirModalNotas = callbacks.abrir;
  win.cerrarModalNotas = callbacks.cerrar;
  win.toggleModalNotas = callbacks.toggle;
  win.cargarNotasDesdeBackend = callbacks.cargar;
  win.crearNuevaNota = callbacks.crearNueva;
  win.guardarNotaActual = callbacks.guardar;
  win.eliminarNotaActual = callbacks.eliminar;
  win.filtrarNotasPorModo = callbacks.filtrarModo;
  win.filtrarNotasPorClasificacion = callbacks.filtrarClasif;
  win.onBuscarNotasInput = callbacks.buscar;
  win.abrirCarpetaNotasExplorador = callbacks.abrirCarpeta;
  win.cambiarCarpetaNotasDialogo = callbacks.cambiarCarpeta;
  win.aplicarFormatoNota = callbacks.aplicarFormato;
  win.seleccionarNota = callbacks.seleccionar;
  win.renderizarListaNotas = () => {
    if (Array.isArray(win.notasLista)) {
      callbacks.sincronizarLista(win.notasLista);
    }
  };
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

/**
 * Expone los handlers globales de `#modal-diccionario` como puente temporal
 * para `canvasEventos.js`, `ocrManager.js`, `exportadorMP3.js`, `filtrosLectura.js` y `tutorial/`.
 */
export function registrarPuenteDiccionario(
  callbacks: PuenteDiccionarioCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirDiccionario = callbacks.abrir;
  win.cerrarDiccionario = callbacks.cerrar;
  win.obtenerDiccionarioConsolidado = callbacks.obtenerConsolidado;
  win.abrirRenombrarSeccionActual = callbacks.abrirRenombrarActual;
  win.eliminarSeccionDesdeMenu = callbacks.eliminarDesdeMenu;
  win.renombrarSeccion = callbacks.renombrarSeccion;
  win['cambiarPestañaDiccionario'] = callbacks.cambiarPestana;
  win.toggleSeccion = callbacks.toggleSeccion;
  win.crearSeccion = callbacks.crearSeccion;
  win.toggleTerminoIndividual = callbacks.toggleTermino;
  win.agregarTermino = callbacks.agregarTermino;
  win.eliminarSeccion = callbacks.eliminarSeccion;
  win.moverTerminoABloque = callbacks.moverTermino;
  win.borrarTermino = callbacks.borrarTermino;
  win.filtrarTerminosUI = callbacks.filtrarTerminos;
  win.abrirDiccionarioConPalabra = callbacks.abrirConPalabra;
  win.prepararEdicion = callbacks.prepararEdicion;
  win.renderizarSidebar = callbacks.refrescarDesdeGlobal;
  win.renderizarTerminos = callbacks.refrescarDesdeGlobal;
  win.guardarOrdenTrasDeslizamiento = callbacks.guardarOrdenTerminos;
}

export function sincronizarDbDiccionarioLegacy(
  db: unknown,
  seccionActiva?: string | null
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.dbDiccionario = db;
  if (seccionActiva !== undefined) {
    win.seccionActual = seccionActiva;
  }
}

export function desactivarModoEdicionDiccionarioLegacy(): void {
  const win = getLegacyReadAsMutable();
  if (win) {
    win.modoEdicionDiccionario = false;
  }
}

function getLegacyReadAsMutable(): LegacyWindowExtensions | null {
  return getLegacyWindow();
}

export function sincronizarPreferenciasNotasLegacy(prefs: {
  ruta: string;
  modo: string;
  clasif: string;
}): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.rutaNotasPersonalizada = prefs.ruta;
  win.filtroNotasModo = prefs.modo;
  win.filtroNotasClasificacion = prefs.clasif;
}

export function sincronizarNotaSeleccionadaLegacy(nota: unknown): void {
  const win = getLegacyWindow();
  if (win) {
    win.notaSeleccionadaActual = nota;
  }
}

export async function recargarCatalogoVocesLegacy(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof window.eel?.obtener_voces_disponibles !== 'function') return;
  try {
    const nuevasVoces = await window.eel.obtener_voces_disponibles()();
    if (!Array.isArray(nuevasVoces)) return;
    const win = getLegacyWindow();
    if (win) {
      win.vocesPython = nuevasVoces;
      if (typeof win.llenarTodosLosSelectores === 'function') {
        win.llenarTodosLosSelectores();
      }
      if (typeof win.actualizarListaVocesUI === 'function') {
        win.actualizarListaVocesUI();
      }
    }
  } catch {
    // Ignorar error al refrescar selectores legados
  }
}

export function sincronizarEstadoIALegacy(
  nombre: string,
  tipo: 'chat' | 'embed'
): void {
  const win = getLegacyWindow();
  if (win) {
    if (isObjectRecord(win.estadoIA)) {
      if (tipo === 'embed') {
        win.estadoIA.modeloEmbedSeleccionado = nombre;
      } else {
        win.estadoIA.modeloChatSeleccionado = nombre;
      }
    }
    if (isObjectRecord(win.configProveedores)) {
      win.configProveedores.proveedorActivo = 'ollama';
    }
  }

  if (typeof document !== 'undefined' && tipo === 'chat') {
    const selectEl = document.getElementById('ia-select-modelo-chat');
    if (selectEl instanceof HTMLSelectElement) {
      const hasOption = Array.from(selectEl.options).some(
        (opt) => opt.value === nombre
      );
      if (hasOption) {
        selectEl.value = nombre;
      }
    }
  }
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

/**
 * Expone el motor y acciones CRUD de Modo Teatro para compatibilidad con
 * `exportadorMP3.js`, `karaoke.js`, `teatro.html` y `tutorial/`.
 */
export function registrarPuenteTeatroMotor(
  callbacks: PuenteTeatroMotorCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.reiniciarLibroTeatro = callbacks.reiniciarLibro;
  win.sincronizarVocesLibroTeatro = callbacks.sincronizarVocesLibro;
  win.compilarLibroTeatroPagina = callbacks.compilarLibroPagina;
  win.obtenerIntervencionesLibroTeatro = callbacks.obtenerIntervenciones;
  win.reproducirDesdeLibroTeatro = callbacks.reproducirDesdeLibro;
  win.seleccionarObraTeatro = callbacks.seleccionarObra;
  win.crearObraTeatro = callbacks.crearObra;
  win.eliminarObraTeatro = callbacks.eliminarObra;
  win.agregarActor = callbacks.agregarActor;
  win.toggleActorIndividual = callbacks.toggleActor;
  win.borrarActor = callbacks.borrarActor;
  win.reordenarActoresTeatro = callbacks.reordenarActores;
  win.guardarOrdenActoresTeatro = callbacks.guardarOrdenActores;
  win.filtrarVocesTeatroClon = callbacks.filtrarVocesClon;
}

export function sincronizarEstadoTeatroLegacy(
  db: unknown,
  obra: string | null,
  libro: unknown
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.dbTeatro = db;
  win.obraActualTeatro = obra;
  win.libroTeatro = libro;
}

export function establecerLeyendoLegacy(activo: boolean): void {
  const win = getLegacyWindow();
  if (win) {
    win.leyendo = activo;
  }
}
