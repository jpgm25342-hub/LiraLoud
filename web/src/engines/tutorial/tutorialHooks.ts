/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import type { OpcionesKeyboardHint, PasoTour } from './types';

export interface TutorialHooksRegistry {
  getPasosTour: () => PasoTour[];
  avanzarPasoTutorial: () => void;
  retrocederPasoTutorial: () => void;
  renderizarPasoTour: () => void;
  cerrarTutorial: (completado?: boolean) => Promise<void>;
  limpiarListenersCondicionales: () => void;
  quitarResaltadoTour: () => void;
  sincronizarSpotlightPaso1: () => void;
  asegurarModalConfigAbiertoEnTab: (tabId?: string) => void;
  actualizarBotonAudioTour: (btnAudio: HTMLElement | null) => void;
  renderizarTituloTour: (titleEl: HTMLElement | null, tituloRaw: string, defaultClave?: string) => void;
  posicionarMouseHintEnElemento: (
    el: HTMLElement | null,
    textoBadge?: string | null,
    tipoClick?: 'izquierdo' | 'derecho'
  ) => void;
  posicionarMouseHintEnCoordenadas: (
    pdfX: number,
    pdfY: number,
    textoBadge?: string | null,
    tipoClick?: 'izquierdo' | 'derecho'
  ) => void;
  posicionarMouseHintPaso3: (
    palabraBuscar?: string,
    textoBadge?: string | null,
    tipoClick?: 'izquierdo' | 'derecho'
  ) => void;
  posicionarKeyboardHint: (
    pdfX?: number,
    pdfY?: number,
    textoBadge?: string | null,
    onClickCallback?: (() => void) | null,
    opciones?: OpcionesKeyboardHint
  ) => void;
  removerKeyboardHint: () => void;
  posicionarDragHintEnCoordenadas: (
    pdfX0: number,
    pdfY0: number,
    pdfX1: number,
    pdfY1: number,
    textoBadge?: string | null
  ) => void;
  removerDragHint: () => void;
  removerMouseHintPaso3: () => void;
  detenerAudioTutorial: () => void;
  narrarPasoTutorial: (textoHTML: string, autoAvanzar?: boolean) => Promise<void>;
  obtenerParVocesTeatroTutorial: (langIso?: string) => { vozNarrador: string; vozPersonaje: string };
  asegurarEstadoTeatroTutorial: (incluirActorEjemplo?: boolean, eliminarActorEjemplo?: boolean) => void;
  asegurarEstadoDiccionarioTutorial: (activarEjemplo?: boolean, eliminarEjemplo?: boolean) => void;
  configurarOracionDemoAbreviaturas: (expandirEjemplo?: boolean) => void;
  cargarTextoDemoEnVisor: (
    textoOpcional?: string | null,
    tituloOpcional?: string | null,
    subtituloOpcional?: string | null
  ) => void;
  cargarDemoPaso4Limites: (fase?: 'columnas' | 'horizontales' | 'excluir') => void;
  cargarDemoAbreviaturas: () => void;
  cargarDemoTeatro: () => void;
  activarMocksTutorialExtraccion: () => void;
  desactivarMocksTutorialExtraccion: () => void;
  cargarDemoExtraccion: (subAzul?: boolean, subRosa?: boolean) => void;
  simularSubrayadoDemo: (color: string, siguiente?: () => void) => void;
  simularCapturaDemo: (siguiente?: () => void, customDataUrl?: string) => void;
  configurarTraduccionTutorial: (activa?: boolean, origen?: string, destino?: string, modo?: string) => void;
  cargarDemoTraduccion: () => void;
  generarImagenBase64Demo: (
    ancho: number,
    alto: number,
    lineasTexto: Array<{ texto: string; x: number; y: number; color?: string; font?: string }>
  ) => string;
}

const noop = (): void => {};

export const tutorialHooks: TutorialHooksRegistry = {
  getPasosTour: () => [],
  avanzarPasoTutorial: noop,
  retrocederPasoTutorial: noop,
  renderizarPasoTour: noop,
  cerrarTutorial: async () => {},
  limpiarListenersCondicionales: noop,
  quitarResaltadoTour: noop,
  sincronizarSpotlightPaso1: noop,
  asegurarModalConfigAbiertoEnTab: noop,
  actualizarBotonAudioTour: noop,
  renderizarTituloTour: noop,
  posicionarMouseHintEnElemento: noop,
  posicionarMouseHintEnCoordenadas: noop,
  posicionarMouseHintPaso3: noop,
  posicionarKeyboardHint: noop,
  removerKeyboardHint: noop,
  posicionarDragHintEnCoordenadas: noop,
  removerDragHint: noop,
  removerMouseHintPaso3: noop,
  detenerAudioTutorial: noop,
  narrarPasoTutorial: async () => {},
  obtenerParVocesTeatroTutorial: () => ({ vozNarrador: '', vozPersonaje: '' }),
  asegurarEstadoTeatroTutorial: noop,
  asegurarEstadoDiccionarioTutorial: noop,
  configurarOracionDemoAbreviaturas: noop,
  cargarTextoDemoEnVisor: noop,
  cargarDemoPaso4Limites: noop,
  cargarDemoAbreviaturas: noop,
  cargarDemoTeatro: noop,
  activarMocksTutorialExtraccion: noop,
  desactivarMocksTutorialExtraccion: noop,
  cargarDemoExtraccion: noop,
  simularSubrayadoDemo: noop,
  simularCapturaDemo: noop,
  configurarTraduccionTutorial: noop,
  cargarDemoTraduccion: noop,
  generarImagenBase64Demo: () => '',
};

export function registrarTutorialHooks(parcial: Partial<TutorialHooksRegistry>): void {
  Object.assign(tutorialHooks, parcial);
}
