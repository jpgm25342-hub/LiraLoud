/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { estaNarrandoAudioTutorial } from '../tutorialAudio';
import { tutorialHooks } from '../tutorialHooks';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';

export function esMinimalistaDom(): boolean {
  return document.body.classList.contains('modo-minimalista');
}

export function estaReproduciendoLecturaTour(): boolean {
  const win = getTutorialHostWindow();
  return Boolean(win?.leyendo)
    || Boolean(win?.isPlayingPiper)
    || (win?.palabraKaraoke !== undefined && win.palabraKaraoke !== null);
}

export function detenerLecturaActivaTour(): void {
  const win = getTutorialHostWindow();
  const nextSession = (typeof win?.currentReadingSession === 'number' ? win.currentReadingSession : 0) + 1;
  syncTutorialLegacy({ currentReadingSession: nextSession, leyendo: false, isPlayingPiper: false, palabraKaraoke: null });
  win?.detenerLectura?.(true);
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try { window.speechSynthesis.cancel(); } catch { /* ignorar */ }
  }
}

export function actualizarBurbujaCardTour(html: string): void {
  const bubble = document.getElementById('tour-card-body')?.querySelector('.tutorial-speech-bubble');
  if (bubble) bubble.innerHTML = html;
}

export function setBotonSiguienteHabilitadoTour(habilitado: boolean): void {
  const btn = document.getElementById('btn-tour-next') || document.getElementById('tour-btn-siguiente');
  if (!btn) return;
  btn.style.opacity = habilitado ? '1' : '0.35';
  btn.style.pointerEvents = habilitado ? 'auto' : 'none';
}

export function esPasoActivoTour(pasoId: string): boolean {
  if (!esTutorialActivo()) return false;
  return tutorialHooks.getPasosTour()[tutorialState.pasoActual]?.id === pasoId;
}

export function registrarListenerUnicoTour(el: HTMLElement | null, fn: () => void, evento = 'click'): void {
  if (!el) return;
  tutorialState.targetCondicionalActivo = el;
  tutorialState.listenerCondicionalActivo = fn;
  el.addEventListener(evento, fn, { once: true });
}

export function esperarFinNarracionYEjecutar(
  tokenGuard: () => boolean,
  fn: () => void,
  retardoMinMs = 280,
  maxEsperaMs = 20000
): void {
  if (!estaNarrandoAudioTutorial()) {
    const t = setTimeout(() => { if (tokenGuard()) fn(); }, retardoMinMs);
    tutorialState.timeouts.push(t);
    return;
  }
  const inicio = Date.now();
  const iv = setInterval(() => {
    if (!tokenGuard()) {
      clearInterval(iv);
      return;
    }
    if (!estaNarrandoAudioTutorial() || Date.now() - inicio >= maxEsperaMs) {
      clearInterval(iv);
      const t = setTimeout(() => { if (tokenGuard()) fn(); }, 350);
      tutorialState.timeouts.push(t);
    }
  }, 250);
}

export function abrirZenPanelMenuSiCerrado(): void {
  const pMenu = document.getElementById('zen-panel-menu');
  if (pMenu && pMenu.style.display !== 'block') {
    pMenu.style.display = 'block';
    pMenu.classList.add('zen-active');
  }
}

function limpiarIntervaloMonitor(key: 'intervalPaso5' | 'intervalPaso6' | 'intervalPasoTraductor'): void {
  const cur = tutorialState[key];
  if (cur) clearInterval(cur);
  tutorialState[key] = null;
}

export function iniciarMonitorLecturaDemoTour(opts: {
  pasoId: string;
  intervalKey: 'intervalPaso5' | 'intervalPaso6' | 'intervalPasoTraductor';
  minTicksLeyendo: number;
  getUmbralSilencio: () => number;
  onRestaurarSiVacio: () => void;
  onPrimerTickLectura: () => void;
  onTickLectura?: () => void;
  onCompletado: () => void;
}): void {
  const estado = { empezo: false, ticksLeyendo: 0, ticksSilencio: 0, completado: false };
  limpiarIntervaloMonitor(opts.intervalKey);

  const manejarSilencio = (): void => {
    if (!estado.empezo || estado.ticksLeyendo < opts.minTicksLeyendo) return;
    estado.ticksSilencio += 1;
    if (estado.ticksSilencio >= opts.getUmbralSilencio() && !estado.completado) {
      estado.completado = true;
      limpiarIntervaloMonitor(opts.intervalKey);
      opts.onCompletado();
    }
  };

  tutorialState[opts.intervalKey] = setInterval(() => {
    if (!esPasoActivoTour(opts.pasoId)) {
      limpiarIntervaloMonitor(opts.intervalKey);
      return;
    }
    const rep = estaReproduciendoLecturaTour();
    if (!rep && !getTutorialHostWindow()?.datosPagina?.oraciones?.[0]) opts.onRestaurarSiVacio();
    if (rep) {
      if (!estado.empezo) { estado.empezo = true; opts.onPrimerTickLectura(); }
      opts.onTickLectura?.();
      estado.ticksLeyendo += 1;
      estado.ticksSilencio = 0;
    } else {
      manejarSilencio();
    }
  }, 200);
}

export function vincularAperturaModalDesdeZenONormal(opts: {
  esSubEtapaMenu: boolean;
  onAbrirMenuZen: () => void;
  btnZenSelector: string;
  btnZenId: string;
  btnNormalId: string;
  onAbrirModal: () => void;
}): void {
  if (esMinimalistaDom()) {
    document.body.classList.add('tour-activo-zen-menu');
    if (opts.esSubEtapaMenu) {
      registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
        setTimeout(opts.onAbrirMenuZen, 180);
      });
      return;
    }
    const btnZen = (document.getElementById(opts.btnZenId)
      || document.querySelector(opts.btnZenSelector)) as HTMLElement | null;
    registrarListenerUnicoTour(btnZen, () => {
      document.body.classList.remove('tour-activo-zen-menu');
      opts.onAbrirModal();
    });
    return;
  }
  registrarListenerUnicoTour(document.getElementById(opts.btnNormalId), opts.onAbrirModal);
}
