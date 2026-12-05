import { render } from 'preact';
import {
  registrarPuenteModalNotas,
  registrarPuenteNotaRapida,
  registrarPuenteNotasDictadoIA,
  registrarPuenteTiendaOllama,
  registrarPuenteTiendaVoces,
} from './compat/tutorialBridge';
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

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(
    <>
      <TiendaOllamaModal />
      <TiendaVocesModal />
      <NotaRapidaPanel />
      <NotasModal />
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
