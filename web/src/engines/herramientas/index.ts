import { registrarPuenteAtajosWebReader } from '../../compat/tutorialBridge';
import {
  agregarTerminoRapido, aplicarAtajosAlNavegador, ciclarVoz,
  destruirAtajos, navegarOracion, toggleDiccionarioModal,
} from './atajosEngine';
import {
  _destruirBienvenida, _mostrarBienvenida, abrirLanzador, cerrarLanzador, destruirWebReader,
  ejecutarImportarTexto, ejecutarImportarURL, inicializarWebReader, lanzarAbrirPDF,
  lanzarAbrirTexto, lanzarAbrirURL, lanzarCaptura, mostrarVistaGrid,
} from './webReaderEngine';

export {
  construirComboTeclado, esAtajoBloqueadoEnCambioPagina,
  esElementoEditableTeclado, type EventoTecladoCombo,
} from './atajosPure';
export {
  agregarTerminoRapido, aplicarAtajosAlNavegador, ciclarVoz,
  destruirAtajos, navegarOracion, toggleDiccionarioModal,
} from './atajosEngine';
export {
  _destruirBienvenida, _mostrarBienvenida, abrirLanzador, cerrarLanzador, destruirWebReader,
  ejecutarImportarTexto, ejecutarImportarURL, inicializarWebReader, lanzarAbrirPDF,
  lanzarAbrirTexto, lanzarAbrirURL, lanzarCaptura, mostrarVistaGrid,
} from './webReaderEngine';
export {
  CLASES_RESIZE, MAPA_CLASES_MODO_EDITOR, MAPA_CURSORES_EDITOR, MAPA_CURSORES_HANDLE,
  estaEnBordeElemento, resolverCursorEditor, resolverCursorElementoEditable, resolverCursorHandle,
  type RectBordeSimple,
} from './editorCursoresPure';
export {
  aplicarCursorHoverBorde, aplicarModoCursorEditor, construirApiEditorCursores,
  resolverModoCursorActivo, setEstadoArrastreCursorEditor, sincronizarCursorVisor,
} from './editorCursoresEngine';
export {
  calcularPosicionToolbarFormato, construirConfigFuenteFreeText,
  esFuenteNegrita, extraerNombreFuentePrimaria, rgbToHexCuadroTexto,
  type ConfigFuenteFreeText, type EstiloInlineCuadroTexto,
} from './cuadroTextoPure';
export {
  activarModoCuadroTexto, actualizarAjustesCuadroTexto, aplicarColorCuadroTextoActivo,
  aplicarFuenteCuadroTextoActivo, aplicarTamanoCuadroTextoActivo, crearCajaTextoFlotante,
  destruirCuadroTextoListeners, eliminarCuadroTextoActual, guardarCuadroTextoActual,
  inicializarCuadroTextoListeners, iniciarCreacionCuadroTexto, posicionarToolbar,
  seleccionarCuadroTexto, toggleFmtBold, toggleFmtItalic, toggleFmtUnderline,
} from './cuadroTextoEngine';

export function inicializarHerramientasBase(): void {
  registrarPuenteAtajosWebReader({
    abrirLanzador, cerrarLanzador, mostrarVistaGrid, lanzarAbrirPDF,
    lanzarAbrirURL, ejecutarImportarURL, lanzarAbrirTexto, ejecutarImportarTexto,
    lanzarCaptura, aplicarAtajosAlNavegador, navegarOracion, ciclarVoz,
    toggleDiccionarioModal, agregarTerminoRapido, _destruirBienvenida, _mostrarBienvenida,
  });
  inicializarWebReader();
  aplicarAtajosAlNavegador();
}

export function destruirHerramientasBase(): void {
  destruirAtajos();
  destruirWebReader();
}
