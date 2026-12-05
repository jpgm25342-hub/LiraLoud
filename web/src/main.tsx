import { render } from 'preact';
import {
  registrarPuenteNotaRapida,
  registrarPuenteTiendaOllama,
  registrarPuenteTiendaVoces,
} from './compat/tutorialBridge';
import {
  abrirPanelNotaRapida,
  cerrarPanelNotaRapida,
  guardarNotaRapida,
  NotaRapidaPanel,
  togglePanelNotaRapida,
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

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(
    <>
      <TiendaOllamaModal />
      <TiendaVocesModal />
      <NotaRapidaPanel />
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
