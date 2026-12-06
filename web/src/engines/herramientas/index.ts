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
