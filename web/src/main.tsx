import { render } from 'preact';
import { AppModals } from './AppModals';
import { registrarPuentesUiMigrados } from './bootstrapPuentes';
import {
  cargarComponentesHTML,
  inicializarEstadoCore,
  inicializarWebviewBridge,
} from './core';
import { inicializarBootstrap } from './core/bootstrap';
import { inicializarDialogos } from './core/dialogos';
import { inicializarMotorAudioKaraoke } from './engines/audio';
import { inicializarMotorEditorTexto } from './engines/editor';
import { inicializarHerramientasBase } from './engines/herramientas';
import { inicializarMotorPdf } from './engines/pdf';
import { inicializarMotorSubrayador } from './engines/subrayador';
import { inicializarMotorVisor } from './engines/visor';
import { applyTranslations, inicializarI18n } from './i18n';

inicializarWebviewBridge();
cargarComponentesHTML();
inicializarEstadoCore();
inicializarI18n();
inicializarDialogos();

inicializarMotorAudioKaraoke();
registrarPuentesUiMigrados();
inicializarMotorPdf();
inicializarMotorVisor();
inicializarMotorSubrayador();
inicializarMotorEditorTexto();
inicializarHerramientasBase();

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(<AppModals />, mountPoint);
}
applyTranslations();
inicializarBootstrap();
