/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { cerrarConfiguracion } from '../../components/config/configRendimientoStore';
import { establecerModoLecturaUI } from '../audio/karaokeControles';
import { cerrarTiendaVoces } from '../../components/tiendaVoces/tiendaVocesStore';
import { $modoCapturaTeatro } from '../../components/teatro/teatroState';
import {
  $inicioMarcajePendiente,
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
  $paginaInicioMarcaje,
} from '../../components/teatro/teatroMarcajeStore';
import { cerrarExploradorSimuladoTutorial } from './tutorialExploradorSimulado';
import { cerrarEditorVinietas } from '../comic/editorVinietasEngine';
import { cerrarSecuenciaVinietas } from '../audio/secuenciaVinietasEngine';
import { $modoLectura } from '../../store';
import { limpiarDemoComicTutorial } from './demosComic';
import { limpiarInterceptorPaso1 } from './pasos/pasosLecturaInicio';
import { tutorialHooks } from './tutorialHooks';
import { detenerStoryboardPaso } from './tutorialStoryboard';
import { desinstalarListenerScrollHintsTutorial } from './tutorialHintsScroll';
import {
  cerrarMenuOcrTour,
  cerrarModalDescargaTour,
  desactivarTraduccionYSubtitulosTour,
  ocultarPanelZenTour,
  setDetailsOpenTour,
} from './tutorialMotor';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  limpiarTimeoutsTutorial,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';

const PASOS_EDICION_TOUR = new Set([
  'paso_10l_subrayar_azul',
  'paso_10m_subrayar_rosa',
  'paso_10n_capturar_recorte',
  'paso_10o_abrir_gestor',
]);

const PASOS_CONFIG_TOUR = new Set([
  'paso_11b_tab_teclado',
  'paso_11c_tab_audio',
  'paso_11d_tab_estilo',
  'paso_11e_tab_rendimiento',
  'paso_11f_tab_idioma',
  'paso_m9_estilo_temas_vivo',
  'paso_m9_botones_vivo',
  'paso_m9_resaltado_vivo',
  'paso_m9_atajos_vivo',
  'paso_m9_rendimiento_vivo',
  'paso_estilo_temas_atajos',
]);

function limpiarTimersEIntervalosTutorial(): void {
  if (tutorialState.observerLanzadorPaso1) {
    tutorialState.observerLanzadorPaso1.disconnect();
    tutorialState.observerLanzadorPaso1 = null;
  }
  const ids = [
    tutorialState.intervalPaso2,
    tutorialState.intervalPaso3,
    tutorialState.timer5sPaso3,
    tutorialState.intervalPaso4,
    tutorialState.intervalPaso5,
    tutorialState.intervalPaso6,
    tutorialState.intervalPasoTraductor,
  ];
  ids.forEach((id) => { if (id) clearInterval(id); });
  tutorialState.intervalPaso2 = null;
  tutorialState.intervalPaso3 = null;
  tutorialState.timer5sPaso3 = null;
  tutorialState.intervalPaso4 = null;
  tutorialState.intervalPaso5 = null;
  tutorialState.intervalPaso6 = null;
  tutorialState.intervalPasoTraductor = null;
  if (tutorialState.timeoutMouseHintPaso3) { clearTimeout(tutorialState.timeoutMouseHintPaso3); tutorialState.timeoutMouseHintPaso3 = null; }
  if (tutorialState.timeoutSubEtapaPaso3) { clearTimeout(tutorialState.timeoutSubEtapaPaso3); tutorialState.timeoutSubEtapaPaso3 = null; }
}

function limpiarListenersPaso3Y4Tutorial(): void {
  if (tutorialState.listenerResizePaso3) { window.removeEventListener('resize', tutorialState.listenerResizePaso3); tutorialState.listenerResizePaso3 = null; }
  if (tutorialState.listenerMouseMovePaso3) { document.removeEventListener('mousemove', tutorialState.listenerMouseMovePaso3); tutorialState.listenerMouseMovePaso3 = null; }
  if (tutorialState.listenerContextMenuPaso3) { document.removeEventListener('contextmenu', tutorialState.listenerContextMenuPaso3); tutorialState.listenerContextMenuPaso3 = null; }
  if (tutorialState.listenerDocClickPaso3) { document.removeEventListener('click', tutorialState.listenerDocClickPaso3, true); tutorialState.listenerDocClickPaso3 = null; }
  if (tutorialState.listenerKeydownPaso4) { document.removeEventListener('keydown', tutorialState.listenerKeydownPaso4, true); tutorialState.listenerKeydownPaso4 = null; }
}

export function desvincularListenerCondicionalActivo(): void {
  if (tutorialState.listenerMouseDownActivo) {
    document.removeEventListener('mousedown', tutorialState.listenerMouseDownActivo);
    tutorialState.listenerMouseDownActivo = null;
  }
  if (tutorialState.targetCondicionalActivo && tutorialState.listenerCondicionalActivo) {
    tutorialState.targetCondicionalActivo.removeEventListener('click', tutorialState.listenerCondicionalActivo);
    tutorialState.targetCondicionalActivo.removeEventListener('change', tutorialState.listenerCondicionalActivo);
    tutorialState.targetCondicionalActivo.removeEventListener('input', tutorialState.listenerCondicionalActivo);
  }
  tutorialState.targetCondicionalActivo = null;
  tutorialState.listenerCondicionalActivo = null;
}

function resetearSubEtapasTutorial(): void {
  tutorialState.subEtapaPaso2 = 0;
  if (tutorialState.pasoActual !== 2) tutorialState.subEtapaPaso3 = 0;
  tutorialState.subEtapaPaso4a = 0;
  tutorialState.subEtapaZenLimites = 0;
  tutorialState.subEtapaZenDicc = 0;
  tutorialState.subEtapaZenTeatro = 0;
  tutorialState.subEtapaZenIA = 0;
  tutorialState.subEtapaZenNotaRapida = 0;
  tutorialState.subEtapaZenCuaderno = 0;
  tutorialState.subEtapaZenOCR = 0;
  tutorialState.subEtapaZenDescarga = 0;
  tutorialState.subEtapaEdicionAzul = 0;
  tutorialState.subEtapaEdicionRosa = 0;
  tutorialState.subEtapaEdicionRecorte = 0;
  tutorialState.subEtapaEdicionGestor = 0;
  tutorialState.subEtapaPaso7c = 0;
  tutorialState.subEtapaPaso8b = 0;
  tutorialState.subEtapaPaso9c = 0;
}

function cerrarPanelesNotasYGestorAjenos(pasoActualId: string): void {
  const win = getTutorialHostWindow();
  if (pasoActualId !== 'paso_10p_explorar_gestor') {
    document.body.classList.remove('tour-gestor-abierto');
    win?.cerrarPanelSubrayados?.();
  }
  if (pasoActualId !== 'paso_10q_nota_rapida') {
    document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
    win?.cerrarPanelNotaRapida?.();
  }
  if (pasoActualId !== 'paso_10r_cuaderno_apuntes') {
    document.body.classList.remove('tour-notas-abierto');
    win?.cerrarModalNotas?.();
  }
}

const PASOS_BROCHA_TEATRO_TOUR = new Set([
  'paso_m4_brocha_activar',
  'paso_m4_brocha_pintar',
  'paso_m4_brocha_probar',
  'paso_m8_practica_teatro_comic',
  'paso_m8_practica_secuencia',
]);

function cerrarPanelesAjenosAlPasoTutorial(pasoActualId: string): void {
  const estaEnTraductor = pasoActualId.includes('trad') || pasoActualId === 'paso_10k_probar_traductor';
  if (!estaEnTraductor) {
    document.body.classList.remove('tour-traductor-abierto');
    tutorialState.subEtapaZenTraductor = 0;
    desactivarTraduccionYSubtitulosTour();
  }
  cerrarPanelesNotasYGestorAjenos(pasoActualId);
  const saliendo = !esTutorialActivo() || tutorialState.hubAbierto;
  if (saliendo || (pasoActualId !== 'paso_m7_ocr_modos' && pasoActualId !== 'paso_10s_reconocimiento_ocr')) {
    cerrarMenuOcrTour();
  }
  if (saliendo || pasoActualId !== 'paso_10t_descargar_audio') {
    cerrarModalDescargaTour();
  }
  if (!PASOS_EDICION_TOUR.has(pasoActualId)) setDetailsOpenTour('zen-details-edicion-bar', false);
  if (!PASOS_CONFIG_TOUR.has(pasoActualId)) {
    document.body.classList.remove('tour-config-abierto');
    cerrarConfiguracion();
    const modalCfg = document.getElementById('modalConfig');
    if (modalCfg) modalCfg.style.display = 'none';
  }
  if (!esTutorialActivo() || tutorialState.hubAbierto || !PASOS_BROCHA_TEATRO_TOUR.has(pasoActualId)) {
    limpiarEstadoBrochaTeatroTutorial();
  }
}

export function limpiarEstadoComicTutorial(): void {
  cerrarSecuenciaVinietas();
  cerrarEditorVinietas();
  limpiarDemoComicTutorial();
  if ($modoLectura.get() === 'comic') {
    establecerModoLecturaUI('libro', { silencioso: true, persistirPreferencia: false });
  }
  document.body.classList.remove('modo-comic-activo');
  const seq = document.getElementById('secuencia-vinietas-overlay');
  if (seq) seq.style.display = 'none';
}

export function limpiarEstadoBrochaTeatroTutorial(): void {
  $modoMarcajeTeatroActivo.set(false);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $marcasTeatroBorrador.set({});
  $marcasTeatroGuardadas.set({});
  $modoCapturaTeatro.set('dos_puntos');
}

export function limpiarListenersCondicionales(): void {
  tutorialHooks.detenerAudioTutorial();
  detenerStoryboardPaso();
  limpiarInterceptorPaso1();
  cerrarExploradorSimuladoTutorial();
  cerrarTiendaVoces();
  limpiarTimeoutsTutorial();
  limpiarTimersEIntervalosTutorial();
  limpiarListenersPaso3Y4Tutorial();
  tutorialHooks.removerMouseHintPaso3();
  tutorialHooks.removerKeyboardHint();
  tutorialHooks.removerDragHint();
  desinstalarListenerScrollHintsTutorial();
  if (!esTutorialActivo() || tutorialState.hubAbierto) {
    limpiarEstadoComicTutorial();
  }
  syncTutorialLegacy({
    tutorialGuiaCorteV: null,
    tutorialGuiaLimiteH: null,
    tutorialGuiaZonaExcluida: null,
    tutorialBloquearEspacio: false,
    onTrazoSubrayadoTutorial: null,
    onColorSubrayadorCambiado: null,
    onRecorteVisualTutorial: null,
  });
  document.getElementById('opcion-leer')?.classList.remove('tour-spotlight-active');
  const btnSig = document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente');
  if (btnSig) {
    btnSig.style.opacity = '1';
    btnSig.style.pointerEvents = 'auto';
  }
  document.body.classList.remove(
    'tour-paso-lectura',
    'tour-activo-zen-menu',
    'tour-diccionario-abierto',
    'tour-teatro-abierto',
    'tour-ia-abierto',
    'tour-tienda-abierta'
  );
  resetearSubEtapasTutorial();
  cerrarPanelesAjenosAlPasoTutorial(tutorialHooks.getPasosTour()[tutorialState.pasoActual]?.id || '');
  if (!esTutorialActivo()) ocultarPanelZenTour('zen-panel-menu');
  desvincularListenerCondicionalActivo();
}
