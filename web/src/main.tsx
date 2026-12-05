import { render } from 'preact';
import { registrarPuenteTiendaOllama } from './compat/tutorialBridge';
import {
  abrirTiendaOllama,
  cerrarTiendaOllama,
  OllamaDescargasPanel,
  registrarBridgeEelOllama,
  TiendaOllamaModal,
} from './components/tiendaOllama';

registrarBridgeEelOllama();
registrarPuenteTiendaOllama({
  abrir: abrirTiendaOllama,
  cerrar: cerrarTiendaOllama,
});

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(<TiendaOllamaModal />, mountPoint);
}

const descargasPanel = document.getElementById('ollama-descargas-panel');
if (descargasPanel) {
  descargasPanel.removeAttribute('data-i18n');
  descargasPanel.replaceChildren();
  render(<OllamaDescargasPanel />, descargasPanel);
}
