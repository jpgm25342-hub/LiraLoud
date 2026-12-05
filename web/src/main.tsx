import { render } from 'preact';
import {
  registrarPuenteTiendaOllama,
  registrarPuenteTiendaVoces,
} from './compat/tutorialBridge';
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

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(
    <>
      <TiendaOllamaModal />
      <TiendaVocesModal />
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
