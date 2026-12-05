/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

import type {
  LegacyWindowExtensions,
  PuenteDiccionarioCallbacks,
  PuenteModalNotasCallbacks,
  PuenteNotaRapidaCallbacks,
  PuenteNotasDictadoIACallbacks,
  PuenteTeatroMotorCallbacks,
  PuenteTeatroUiCallbacks,
  PuenteTiendaOllamaCallbacks,
} from './bridgeTypes';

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
  guardarAjustesTeatroLegacy,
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

export type {
  PuenteDiccionarioCallbacks,
  PuenteModalNotasCallbacks,
  PuenteNotaRapidaCallbacks,
  PuenteNotasDictadoIACallbacks,
  PuenteTeatroMotorCallbacks,
  PuenteTeatroUiCallbacks,
  PuenteTiendaOllamaCallbacks,
} from './bridgeTypes';

function getLegacyWindow(): LegacyWindowExtensions | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as LegacyWindowExtensions;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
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
  const win = getLegacyWindow();
  if (win) {
    win.modoEdicionDiccionario = false;
  }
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

export function registrarPuenteTeatroUi(
  callbacks: PuenteTeatroUiCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTeatro = callbacks.abrir;
  win.cerrarTeatro = callbacks.cerrar;
  win.prepararEdicionActor = callbacks.prepararEdicionActor;
  win.cargarIdiomasTeatro = callbacks.cargarIdiomas;
  win.sincronizarIndicadorTeatroZen = callbacks.sincronizarIndicadorZen;
  win.mostrarAvisoModoTeatro = callbacks.mostrarAvisoModoTeatro;
  win.renderizarSidebarTeatro = callbacks.renderizarSidebar;
  win.renderizarActores = callbacks.renderizarActores;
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
