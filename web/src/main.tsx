import { render } from 'preact';
import {
  registrarPuenteDiccionario,
  registrarPuenteModalNotas,
  registrarPuenteNotaRapida,
  registrarPuenteNotasDictadoIA,
  registrarPuenteTeatroMotor,
  registrarPuenteTeatroUi,
  registrarPuenteTiendaOllama,
  registrarPuenteTiendaVoces,
} from './compat/tutorialBridge';
import {
  abrirDiccionario,
  abrirDiccionarioConPalabra,
  abrirRenombrarSeccionActual,
  agregarTerminoDiccionario,
  borrarTerminoDiccionario,
  cambiarPestanaDiccionario,
  cerrarDiccionario,
  crearSeccionDiccionario,
  DiccionarioModal,
  eliminarSeccionDesdeMenu,
  eliminarSeccionDiccionario,
  filtrarTerminosDesdeDOM,
  guardarOrdenTerminosDesdeDOM,
  hidratarDiccionarioDesdeBackend,
  moverTerminoABloqueDiccionario,
  obtenerDiccionarioConsolidado,
  prepararEdicionTermino,
  refrescarDiccionarioDesdeGlobal,
  renombrarSeccionDiccionario,
  toggleSeccionDiccionario,
  toggleTerminoIndividualDiccionario,
} from './components/diccionario';
import {
  abrirCarpetaNotasExplorador,
  abrirModalNotas,
  abrirPanelNotaRapida,
  actualizarBusquedaNotasDebounced,
  aplicarFormatoNota,
  cambiarCarpetaNotasDialogo,
  cargarNotasDesdeBackend,
  cerrarModalNotas,
  cerrarPanelNotaRapida,
  crearNuevaNota,
  ejecutarAccionIANota,
  eliminarNotaActual,
  enviarNotaRapidaAIA,
  establecerFiltroNotasClasificacion,
  establecerFiltroNotasModo,
  guardarNotaActual,
  guardarNotaRapida,
  inicializarSelectorIdiomaDictado,
  NotaRapidaPanel,
  NotasModal,
  seleccionarNota,
  sincronizarListaDesdeTutorial,
  toggleDictadoVoz,
  toggleMenuIANota,
  toggleModalNotas,
  togglePanelNotaRapida,
  type NotaRegistro,
} from './components/notas';
import {
  abrirTiendaOllama,
  cerrarTiendaOllama,
  OllamaDescargasPanel,
  registrarBridgeEelOllama,
  TiendaOllamaModal,
} from './components/tiendaOllama';
import {
  abrirTeatro,
  agregarActorTeatro,
  borrarActorTeatro,
  cargarIdiomasTeatroDesdeDOM,
  cerrarTeatro,
  compilarLibroTeatroPagina,
  crearObraTeatro,
  eliminarObraTeatro,
  filtrarVocesTeatroDesdeDOM,
  guardarOrdenActoresDesdeDOM,
  hidratarTeatroDesdeBackend,
  inicializarListenersTeatroZen,
  mostrarAvisoModoTeatro,
  obtenerIntervencionesLibroTeatro,
  prepararEdicionActorTeatro,
  refrescarTeatroDesdeGlobal,
  reiniciarLibroTeatro,
  reordenarActoresTeatro,
  reproducirDesdeLibroTeatro,
  seleccionarObraTeatro,
  sincronizarIndicadorTeatroZen,
  sincronizarVocesLibroTeatro,
  TeatroAvisoZen,
  TeatroModal,
  toggleActorIndividualTeatro,
  type OracionTeatroInput,
} from './components/teatro';
import {
  abrirTiendaVoces,
  cerrarTiendaVoces,
  registrarBridgeEelTiendaVoces,
  TiendaVocesModal,
} from './components/tiendaVoces';

registrarBridgeEelOllama();
registrarPuenteTiendaOllama({
  abrir: abrirTiendaOllama,
  cerrar: cerrarTiendaOllama,
});

registrarBridgeEelTiendaVoces();
registrarPuenteTiendaVoces({
  abrir: abrirTiendaVoces,
  cerrar: cerrarTiendaVoces,
});

registrarPuenteNotaRapida({
  abrir: abrirPanelNotaRapida,
  cerrar: cerrarPanelNotaRapida,
  toggle: togglePanelNotaRapida,
  guardar: () => {
    const editor = document.getElementById('nota-rapida-editor-content');
    return guardarNotaRapida(editor?.innerHTML ?? '');
  },
});

registrarPuenteModalNotas({
  abrir: abrirModalNotas,
  cerrar: cerrarModalNotas,
  toggle: toggleModalNotas,
  cargar: cargarNotasDesdeBackend,
  crearNueva: crearNuevaNota,
  guardar: () => {
    const editor = document.getElementById('nota-editor-content');
    return guardarNotaActual(editor?.innerHTML ?? '');
  },
  eliminar: eliminarNotaActual,
  filtrarModo: (modo) =>
    establecerFiltroNotasModo(
      modo === 'todo_libro' || modo === 'global' ? modo : 'pagina_actual'
    ),
  filtrarClasif: establecerFiltroNotasClasificacion,
  buscar: actualizarBusquedaNotasDebounced,
  abrirCarpeta: abrirCarpetaNotasExplorador,
  cambiarCarpeta: cambiarCarpetaNotasDialogo,
  aplicarFormato: aplicarFormatoNota,
  seleccionar: (nota) => {
    if (typeof nota === 'object' && nota !== null) {
      seleccionarNota(nota as NotaRegistro);
    }
  },
  sincronizarLista: sincronizarListaDesdeTutorial,
});

registrarPuenteNotasDictadoIA({
  toggleDictado: toggleDictadoVoz,
  inicializarIdiomaDictado: inicializarSelectorIdiomaDictado,
  toggleMenuIA: toggleMenuIANota,
  ejecutarAccionIA: ejecutarAccionIANota,
  enviarNotaRapidaAIA,
});

inicializarSelectorIdiomaDictado();

registrarPuenteDiccionario({
  abrir: abrirDiccionario,
  cerrar: cerrarDiccionario,
  obtenerConsolidado: obtenerDiccionarioConsolidado,
  abrirRenombrarActual: abrirRenombrarSeccionActual,
  eliminarDesdeMenu: eliminarSeccionDesdeMenu,
  renombrarSeccion: renombrarSeccionDiccionario,
  cambiarPestana: cambiarPestanaDiccionario,
  toggleSeccion: toggleSeccionDiccionario,
  crearSeccion: crearSeccionDiccionario,
  toggleTermino: toggleTerminoIndividualDiccionario,
  agregarTermino: agregarTerminoDiccionario,
  eliminarSeccion: eliminarSeccionDiccionario,
  moverTermino: moverTerminoABloqueDiccionario,
  borrarTermino: borrarTerminoDiccionario,
  filtrarTerminos: filtrarTerminosDesdeDOM,
  abrirConPalabra: abrirDiccionarioConPalabra,
  prepararEdicion: prepararEdicionTermino,
  refrescarDesdeGlobal: refrescarDiccionarioDesdeGlobal,
  guardarOrdenTerminos: guardarOrdenTerminosDesdeDOM,
});
void hidratarDiccionarioDesdeBackend();

registrarPuenteTeatroMotor({
  reiniciarLibro: reiniciarLibroTeatro,
  sincronizarVocesLibro: sincronizarVocesLibroTeatro,
  compilarLibroPagina: (numPagina, oracionesPag) =>
    compilarLibroTeatroPagina(
      numPagina,
      Array.isArray(oracionesPag) ? (oracionesPag as OracionTeatroInput[]) : null
    ),
  obtenerIntervenciones: obtenerIntervencionesLibroTeatro,
  reproducirDesdeLibro: reproducirDesdeLibroTeatro,
  seleccionarObra: seleccionarObraTeatro,
  crearObra: () => crearObraTeatro(),
  eliminarObra: eliminarObraTeatro,
  agregarActor: () => agregarActorTeatro(),
  toggleActor: toggleActorIndividualTeatro,
  borrarActor: borrarActorTeatro,
  reordenarActores: reordenarActoresTeatro,
  guardarOrdenActores: guardarOrdenActoresDesdeDOM,
  filtrarVocesClon: filtrarVocesTeatroDesdeDOM,
});
registrarPuenteTeatroUi({
  abrir: abrirTeatro,
  cerrar: cerrarTeatro,
  prepararEdicionActor: prepararEdicionActorTeatro,
  cargarIdiomas: cargarIdiomasTeatroDesdeDOM,
  sincronizarIndicadorZen: sincronizarIndicadorTeatroZen,
  mostrarAvisoModoTeatro,
  renderizarSidebar: refrescarTeatroDesdeGlobal,
  renderizarActores: refrescarTeatroDesdeGlobal,
});
inicializarListenersTeatroZen();
void hidratarTeatroDesdeBackend();

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(
    <>
      <TiendaOllamaModal />
      <TiendaVocesModal />
      <NotaRapidaPanel />
      <NotasModal />
      <DiccionarioModal />
      <TeatroModal />
      <TeatroAvisoZen />
    </>,
    mountPoint
  );
}

const descargasPanel = document.getElementById('ollama-descargas-panel');
if (descargasPanel) {
  descargasPanel.removeAttribute('data-i18n');
  descargasPanel.replaceChildren();
  render(<OllamaDescargasPanel />, descargasPanel);
}
