/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { registrarPuenteTutorial } from '../../compat/tutorialBridge';
import {
  CALIBRACION_POR_IDIOMA,
  DEMO_ABREVIATURAS_POR_IDIOMA,
  DEMO_EXTRACCION_POR_IDIOMA,
  DEMO_IA_POR_IDIOMA,
  DEMO_PASO4_POR_IDIOMA,
  DEMO_TEATRO_POR_IDIOMA,
  DEMO_TRADUCCION_POR_IDIOMA,
} from './datos';
import {
  cargarDemoAbreviaturas,
  cargarDemoPaso4Limites,
  cargarDemoTeatro,
  cargarTextoDemoEnVisor,
} from './demosCanvasVisor';
import {
  activarMocksTutorialExtraccion,
  cargarDemoExtraccion,
  cargarDemoTraduccion,
  configurarTraduccionTutorial,
  desactivarMocksTutorialExtraccion,
  generarImagenBase64Demo,
  generarMiniaturaDiagramaDemo,
  simularCapturaDemo,
  simularSubrayadoDemo,
} from './demosExtraccion';
import {
  asegurarEstadoDiccionarioTutorial,
  asegurarEstadoTeatroTutorial,
  configurarOracionDemoAbreviaturas,
  obtenerParVocesTeatroTutorial,
} from './demosTeatroDicc';
import {
  PASOS_HERRAMIENTAS,
  PASOS_HERR_OCR_CONFIG,
  PASOS_LECTURA,
  PASOS_TOUR_GUI,
} from './pasos';
import {
  destruirAudioTutorialListeners,
  detenerAudioTutorial,
  inicializarAudioTutorialListeners,
  limpiarTextoParaLocucionTour,
  narrarPasoTutorial,
  repetirAudioTutorial,
  toggleAudioTutorial,
} from './tutorialAudio';
import {
  abrirTutorial,
  cerrarTutorial,
  finalizarTutorial,
  saltarTutorial,
} from './tutorialCicloVida';
import {
  aplicarAtajoEnTexto,
  aplicarAtajoEnTextoPure,
  atajoLegibleAgregarLimite,
  comboDesdeEvento,
  detectarIdiomaTutorialActivo,
  getTourText,
  interpolarPlantillaTourPure,
  obtenerAtajoAgregarLimite,
  teclasDelAtajo,
  teclasDelAtajoPure,
} from './tutorialDatos';
import {
  posicionarKeyboardHint,
  posicionarMouseHintEnCoordenadas,
  posicionarMouseHintEnElemento,
  posicionarMouseHintPaso3,
  removerKeyboardHint,
  removerMouseHintPaso3,
} from './tutorialHints';
import { registrarTutorialHooks } from './tutorialHooks';
import {
  asegurarModalConfigAbiertoEnTab,
  destruirResizeTutorialListener,
  inicializarResizeTutorialListener,
  posicionarCardTour,
  quitarResaltadoTour,
  sincronizarSpotlightPaso1,
} from './tutorialMotor';
import {
  avanzarPasoTutorial,
  limpiarListenersCondicionales,
  retrocederPasoTutorial,
} from './tutorialNavegacion';
import {
  calcularPosicionRelativaTour,
  calcularTopModalDerecho,
  esPosicionAdaptableTour,
  esPosicionTopLeftTourPure,
  resolverClaseModalDerechoTour,
} from './tutorialPosicionPure';
import {
  actualizarBotonAudioTour,
  claveIconoPasoTour,
  limpiarEmojisTourHtml,
  renderizarPasoTour,
  renderizarTituloTour,
} from './tutorialRender';
import { mostrarSelectorIdiomaInicial } from './tutorialSelectorIdioma';
import {
  getTutorialHostWindow,
  limpiarTimeoutsTutorial,
  setTimeoutTutorial,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';

export {
  CALIBRACION_POR_IDIOMA,
  DEMO_ABREVIATURAS_POR_IDIOMA,
  DEMO_EXTRACCION_POR_IDIOMA,
  DEMO_IA_POR_IDIOMA,
  DEMO_PASO4_POR_IDIOMA,
  DEMO_TEATRO_POR_IDIOMA,
  DEMO_TRADUCCION_POR_IDIOMA,
  PASOS_HERRAMIENTAS,
  PASOS_HERR_OCR_CONFIG,
  PASOS_LECTURA,
  PASOS_TOUR_GUI,
  abrirTutorial,
  activarMocksTutorialExtraccion,
  actualizarBotonAudioTour,
  aplicarAtajoEnTexto,
  aplicarAtajoEnTextoPure,
  asegurarEstadoDiccionarioTutorial,
  asegurarEstadoTeatroTutorial,
  asegurarModalConfigAbiertoEnTab,
  atajoLegibleAgregarLimite,
  avanzarPasoTutorial,
  calcularPosicionRelativaTour,
  calcularTopModalDerecho,
  cargarDemoAbreviaturas,
  cargarDemoExtraccion,
  cargarDemoPaso4Limites,
  cargarDemoTeatro,
  cargarDemoTraduccion,
  cargarTextoDemoEnVisor,
  cerrarTutorial,
  claveIconoPasoTour,
  comboDesdeEvento,
  configurarOracionDemoAbreviaturas,
  configurarTraduccionTutorial,
  desactivarMocksTutorialExtraccion,
  detectarIdiomaTutorialActivo,
  detenerAudioTutorial,
  esPosicionAdaptableTour,
  esPosicionTopLeftTourPure,
  finalizarTutorial,
  generarImagenBase64Demo,
  generarMiniaturaDiagramaDemo,
  getTourText,
  interpolarPlantillaTourPure,
  limpiarEmojisTourHtml,
  limpiarListenersCondicionales,
  limpiarTextoParaLocucionTour,
  limpiarTimeoutsTutorial,
  mostrarSelectorIdiomaInicial,
  narrarPasoTutorial,
  obtenerAtajoAgregarLimite,
  obtenerParVocesTeatroTutorial,
  posicionarCardTour,
  posicionarKeyboardHint,
  posicionarMouseHintEnCoordenadas,
  posicionarMouseHintEnElemento,
  posicionarMouseHintPaso3,
  quitarResaltadoTour,
  removerKeyboardHint,
  removerMouseHintPaso3,
  renderizarPasoTour,
  renderizarTituloTour,
  repetirAudioTutorial,
  resolverClaseModalDerechoTour,
  retrocederPasoTutorial,
  saltarTutorial,
  setTimeoutTutorial,
  simularCapturaDemo,
  simularSubrayadoDemo,
  sincronizarSpotlightPaso1,
  teclasDelAtajo,
  teclasDelAtajoPure,
  toggleAudioTutorial,
};

function vincularHooksInternosTutorial(): void {
  registrarTutorialHooks({
    getPasosTour: () => PASOS_TOUR_GUI,
    avanzarPasoTutorial,
    retrocederPasoTutorial,
    renderizarPasoTour,
    cerrarTutorial,
    limpiarListenersCondicionales,
    quitarResaltadoTour,
    sincronizarSpotlightPaso1,
    asegurarModalConfigAbiertoEnTab,
    actualizarBotonAudioTour,
    renderizarTituloTour,
    posicionarMouseHintEnElemento,
    posicionarMouseHintEnCoordenadas,
    posicionarMouseHintPaso3,
    posicionarKeyboardHint,
    removerKeyboardHint,
    removerMouseHintPaso3,
    detenerAudioTutorial,
    narrarPasoTutorial,
    obtenerParVocesTeatroTutorial,
    asegurarEstadoTeatroTutorial,
    asegurarEstadoDiccionarioTutorial,
    configurarOracionDemoAbreviaturas,
    cargarTextoDemoEnVisor,
    cargarDemoPaso4Limites,
    cargarDemoAbreviaturas,
    cargarDemoTeatro,
    activarMocksTutorialExtraccion,
    desactivarMocksTutorialExtraccion,
    cargarDemoExtraccion,
    simularSubrayadoDemo,
    simularCapturaDemo,
    configurarTraduccionTutorial,
    cargarDemoTraduccion,
    generarImagenBase64Demo,
  });
}

export function inicializarMotorTutorial(): void {
  vincularHooksInternosTutorial();
  const win = getTutorialHostWindow();
  tutorialState.completado = Boolean(win?.tutorialCompletado);
  syncTutorialLegacy({
    tutorialCompletado: tutorialState.completado,
    tutorialActivo: false,
    tutorialPasoActual: 0,
    tutorialAudioMuteado: false,
  });

  registrarPuenteTutorial({
    CALIBRACION_POR_IDIOMA,
    DEMO_PASO4_POR_IDIOMA,
    DEMO_ABREVIATURAS_POR_IDIOMA,
    DEMO_TEATRO_POR_IDIOMA,
    DEMO_IA_POR_IDIOMA,
    DEMO_TRADUCCION_POR_IDIOMA,
    DEMO_EXTRACCION_POR_IDIOMA,
    PASOS_LECTURA,
    PASOS_HERRAMIENTAS,
    PASOS_HERR_OCR_CONFIG,
    PASOS_TOUR_GUI,
    obtenerAtajoAgregarLimite,
    teclasDelAtajo,
    atajoLegibleAgregarLimite,
    aplicarAtajoEnTexto,
    comboDesdeEvento,
    detectarIdiomaTutorialActivo,
    getTourText,
    detenerAudioTutorial,
    toggleAudioTutorial,
    repetirAudioTutorial,
    narrarPasoTutorial,
    obtenerParVocesTeatroTutorial,
    asegurarEstadoTeatroTutorial,
    asegurarEstadoDiccionarioTutorial,
    configurarOracionDemoAbreviaturas,
    cargarTextoDemoEnVisor,
    cargarDemoPaso4Limites,
    cargarDemoAbreviaturas,
    cargarDemoTeatro,
    generarMiniaturaDiagramaDemo,
    generarImagenBase64Demo,
    activarMocksTutorialExtraccion,
    desactivarMocksTutorialExtraccion,
    cargarDemoExtraccion,
    simularSubrayadoDemo,
    simularCapturaDemo,
    configurarTraduccionTutorial,
    cargarDemoTraduccion,
    setTimeoutTutorial,
    limpiarTimeoutsTutorial,
    sincronizarSpotlightPaso1,
    asegurarModalConfigAbiertoEnTab,
    quitarResaltadoTour,
    posicionarMouseHintEnElemento,
    posicionarMouseHintEnCoordenadas,
    posicionarMouseHintPaso3,
    posicionarKeyboardHint,
    removerKeyboardHint,
    removerMouseHintPaso3,
    mostrarSelectorIdiomaInicial: () => mostrarSelectorIdiomaInicial(abrirTutorial),
    abrirTutorial,
    cerrarTutorial,
    finalizarTutorial,
    saltarTutorial,
    renderizarPasoTour,
    _renderizarTituloTour: renderizarTituloTour,
    _actualizarBotonAudioTour: actualizarBotonAudioTour,
    avanzarPasoTutorial,
    retrocederPasoTutorial,
    limpiarListenersCondicionales,
    _posicionarCardTour: posicionarCardTour,
  });

  inicializarAudioTutorialListeners();
  inicializarResizeTutorialListener();
}

export function destruirMotorTutorial(): void {
  limpiarListenersCondicionales();
  quitarResaltadoTour();
  destruirAudioTutorialListeners();
  destruirResizeTutorialListener();
}
