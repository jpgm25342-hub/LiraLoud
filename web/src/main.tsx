import { render, type ComponentChild } from 'preact';
import { AppModals } from './AppModals';
import { registrarPuentesUiMigrados } from './bootstrapPuentes';
import { poblarSelectoresIdiomaOCR } from './components/ocr';
import {
  BarraSuperior,
  CuerpoPrincipal,
  DialogoOverlay,
  PantallaBienvenida,
  PantallaCarga,
} from './components/shell';
import { TourGuia } from './components/tutorial';
import {
  cargarComponentesHTML,
  inicializarEstadoCore,
  inicializarWebviewBridge,
} from './core';
import { inicializarBootstrap } from './core/bootstrap';
import { inicializarDialogos } from './core/dialogos';
import { inicializarMotorAudioKaraoke } from './engines/audio';
import { inicializarMotorEditorTexto } from './engines/editor';
import {
  inicializarHerramientasBase,
  inicializarZenModeListeners,
} from './engines/herramientas';
import { inicializarMotorPdf } from './engines/pdf';
import { inicializarMotorSubrayador } from './engines/subrayador';
import { inicializarMotorTutorial } from './engines/tutorial';
import { inicializarMotorVisor } from './engines/visor';
import { applyTranslations, inicializarI18n } from './i18n';

function montarEnSlot(idSlot: string, vista: ComponentChild): void {
  const slot = document.getElementById(idSlot);
  if (slot) render(vista, slot);
}

// Orden crítico: la pantalla de carga se monta primero; el bootstrap la retira al terminar.
montarEnSlot('v3-slot-pantalla-carga', <PantallaCarga />);
montarEnSlot('v3-slot-dialogo', <DialogoOverlay />);
montarEnSlot('v3-slot-tour-guia', <TourGuia />);
montarEnSlot('v3-slot-barra-superior', <BarraSuperior />);
montarEnSlot('v3-slot-bienvenida', <PantallaBienvenida />);
montarEnSlot('v3-slot-cuerpo-principal', <CuerpoPrincipal />);
inicializarWebviewBridge();
cargarComponentesHTML();
inicializarEstadoCore();
inicializarI18n();
inicializarDialogos();

inicializarMotorAudioKaraoke();
registrarPuentesUiMigrados();
inicializarMotorPdf();
inicializarMotorVisor();
inicializarMotorEditorTexto();
inicializarHerramientasBase();

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(<AppModals />, mountPoint);
}
inicializarMotorSubrayador();
poblarSelectoresIdiomaOCR();
inicializarZenModeListeners();
applyTranslations();
inicializarMotorTutorial();
inicializarBootstrap();
