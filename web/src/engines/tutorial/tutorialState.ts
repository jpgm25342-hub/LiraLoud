/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { crearVistaRuntime } from '../../core/runtime/runtimeProxy';
import { patchRuntimeState } from '../../store/runtimeState';
import type {
  DemoCapturaTutorial,
  DemoSubrayadoTutorial,
  ModoEjecucionTutorial,
  OpcionesKeyboardHint,
  TutorialEstadoLegacyParcial,
  TutorialHostWindowView,
} from './types';

export interface HintMouseSnapshot {
  tipo: 'elemento' | 'coordenadas';
  el?: HTMLElement | null;
  pdfX?: number;
  pdfY?: number;
  textoBadge: string | null;
  tipoClick: 'izquierdo' | 'derecho';
}

export interface HintKeyboardSnapshot {
  pdfX: number;
  pdfY: number;
  textoBadge: string | null;
  onClickCallback: (() => void) | null;
  opciones?: OpcionesKeyboardHint;
}

export interface HintDragSnapshot {
  pdfX0: number;
  pdfY0: number;
  pdfX1: number;
  pdfY1: number;
  textoBadge: string | null;
}

export interface TutorialRuntimeState {
  activo: boolean;
  completado: boolean;
  pasoActual: number;
  hubAbierto: boolean;
  cierreAbierto: boolean;
  modoEjecucion: ModoEjecucionTutorial;
  moduloActivoId: string | null;
  submoduloActivoId: string | null;
  moduloExpandidoId: string | null;
  pasoIdsCola: string[];
  indiceCola: number;
  progresoModulos: string[];
  progresoSubmodulos: string[];
  audioMuteado: boolean;
  pausado: boolean;
  renderToken: number;
  soloLecturaPrevio: boolean;
  prevIdiomaVal: string;
  prevIdiomaTxt: string;
  prevVozVal: string;
  prevVozTxt: string;
  demoSubrayadoAzulHecho: boolean;
  demoSubrayadoRosaHecho: boolean;
  demoCapturaHecha: boolean;
  demoSubrayados: DemoSubrayadoTutorial[];
  demoCapturas: DemoCapturaTutorial[];
  listenerCondicionalActivo: EventListener | null;
  listenerMouseDownActivo: EventListener | null;
  targetCondicionalActivo: EventTarget | null;
  observerLanzadorPaso1: MutationObserver | null;
  subEtapaPaso2: number;
  subEtapaPaso3: number;
  subEtapaPaso4a: number;
  subEtapaZenLimites: number;
  subEtapaZenDicc: number;
  subEtapaPaso7c: number;
  subEtapaPaso8b: number;
  subEtapaZenTeatro: number;
  subEtapaPaso9c: number;
  subEtapaZenIA: number;
  subEtapaZenTraductor: number;
  subEtapaZenNotaRapida: number;
  subEtapaZenCuaderno: number;
  subEtapaZenOCR: number;
  subEtapaZenDescarga: number;
  subEtapaEdicionAzul: number;
  subEtapaEdicionRosa: number;
  subEtapaEdicionRecorte: number;
  subEtapaEdicionGestor: number;
  intervalPaso2: ReturnType<typeof setInterval> | null;
  intervalPaso3: ReturnType<typeof setInterval> | null;
  timer5sPaso3: ReturnType<typeof setInterval> | null;
  intervalPaso4: ReturnType<typeof setInterval> | null;
  intervalPaso5: ReturnType<typeof setInterval> | null;
  intervalPaso6: ReturnType<typeof setInterval> | null;
  intervalPasoTraductor: ReturnType<typeof setInterval> | null;
  timeoutMouseHintPaso3: ReturnType<typeof setTimeout> | null;
  timeoutSubEtapaPaso3: ReturnType<typeof setTimeout> | null;
  timerResizeTour: ReturnType<typeof setTimeout> | null;
  ultimoHintMouse: HintMouseSnapshot | null;
  ultimoHintKbd: HintKeyboardSnapshot | null;
  ultimoHintDrag: HintDragSnapshot | null;
  listenerResizePaso3: (() => void) | null;
  listenerMouseMovePaso3: ((e: MouseEvent) => void) | null;
  listenerContextMenuPaso3: ((e: MouseEvent) => void) | null;
  listenerDocClickPaso3: ((e: MouseEvent) => void) | null;
  listenerKeydownPaso4: ((e: KeyboardEvent) => void) | null;
  timeouts: Array<ReturnType<typeof setTimeout>>;
}

export const tutorialState: TutorialRuntimeState = {
  activo: false,
  completado: false,
  pasoActual: 0,
  hubAbierto: false,
  cierreAbierto: false,
  modoEjecucion: 'lineal',
  moduloActivoId: null,
  submoduloActivoId: null,
  moduloExpandidoId: null,
  pasoIdsCola: [],
  indiceCola: 0,
  progresoModulos: [],
  progresoSubmodulos: [],
  audioMuteado: false,
  pausado: false,
  renderToken: 0,
  soloLecturaPrevio: false,
  prevIdiomaVal: '',
  prevIdiomaTxt: '',
  prevVozVal: '',
  prevVozTxt: '',
  demoSubrayadoAzulHecho: false,
  demoSubrayadoRosaHecho: false,
  demoCapturaHecha: false,
  demoSubrayados: [],
  demoCapturas: [],
  listenerCondicionalActivo: null,
  listenerMouseDownActivo: null,
  targetCondicionalActivo: null,
  observerLanzadorPaso1: null,
  subEtapaPaso2: 0,
  subEtapaPaso3: 0,
  subEtapaPaso4a: 0,
  subEtapaZenLimites: 0,
  subEtapaZenDicc: 0,
  subEtapaPaso7c: 0,
  subEtapaPaso8b: 0,
  subEtapaZenTeatro: 0,
  subEtapaPaso9c: 0,
  subEtapaZenIA: 0,
  subEtapaZenTraductor: 0,
  subEtapaZenNotaRapida: 0,
  subEtapaZenCuaderno: 0,
  subEtapaZenOCR: 0,
  subEtapaZenDescarga: 0,
  subEtapaEdicionAzul: 0,
  subEtapaEdicionRosa: 0,
  subEtapaEdicionRecorte: 0,
  subEtapaEdicionGestor: 0,
  intervalPaso2: null,
  intervalPaso3: null,
  timer5sPaso3: null,
  intervalPaso4: null,
  intervalPaso5: null,
  intervalPaso6: null,
  intervalPasoTraductor: null,
  timeoutMouseHintPaso3: null,
  timeoutSubEtapaPaso3: null,
  timerResizeTour: null,
  ultimoHintMouse: null,
  ultimoHintKbd: null,
  ultimoHintDrag: null,
  listenerResizePaso3: null,
  listenerMouseMovePaso3: null,
  listenerContextMenuPaso3: null,
  listenerDocClickPaso3: null,
  listenerKeydownPaso4: null,
  timeouts: [],
};

const tutorialHostView = crearVistaRuntime<TutorialHostWindowView>();

export function getTutorialHostWindow(): TutorialHostWindowView | null {
  return tutorialHostView;
}

export function syncTutorialLegacy(parcial: TutorialEstadoLegacyParcial): void {
  patchRuntimeState(parcial as Record<string, unknown>);
}

export function esTutorialActivo(): boolean {
  const w = getTutorialHostWindow();
  return tutorialState.activo || Boolean(w?.tutorialActivo);
}

export function esTutorialCompletado(): boolean {
  const w = getTutorialHostWindow();
  return tutorialState.completado || Boolean(w?.tutorialCompletado);
}

export function setTutorialActivo(activo: boolean): void {
  tutorialState.activo = activo;
  syncTutorialLegacy({ tutorialActivo: activo });
}

export function setTutorialCompletado(completado: boolean): void {
  tutorialState.completado = completado;
  syncTutorialLegacy({ tutorialCompletado: completado });
}

export function setTutorialPasoActual(paso: number): void {
  tutorialState.pasoActual = paso;
  syncTutorialLegacy({ tutorialPasoActual: paso });
}

export function setTutorialAudioMuteado(muteado: boolean): void {
  tutorialState.audioMuteado = muteado;
  syncTutorialLegacy({ tutorialAudioMuteado: muteado });
}

export function setTimeoutTutorial(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
  const id = setTimeout(() => {
    tutorialState.timeouts = tutorialState.timeouts.filter((t) => t !== id);
    fn();
  }, ms);
  tutorialState.timeouts.push(id);
  return id;
}

export function limpiarTimeoutsTutorial(): void {
  tutorialState.timeouts.forEach((id) => clearTimeout(id));
  tutorialState.timeouts = [];
}

export function esModoPrivacidadTutorial(): boolean {
  return Boolean(getTutorialHostWindow()?.esModoPrivacidadEstrictaActivo?.());
}
