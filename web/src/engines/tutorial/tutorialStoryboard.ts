/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { limpiarTextoParaLocucionTour } from './tutorialAudio';
import type { StoryboardCueDef } from './types';

export interface StoryboardCueResuelto {
  id: string;
  atPct: number;
}

export function normalizarTextoBusquedaTour(txt: string): string {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function calcularProgresoPalabraPure(
  textoPlano: string,
  palabraClave: string,
  adelantoPct = 0.03,
  fallbackPct = 0
): number {
  const textoNorm = normalizarTextoBusquedaTour(textoPlano);
  const claveNorm = normalizarTextoBusquedaTour(palabraClave).trim();
  if (!textoNorm || !claveNorm) {
    return Math.max(0, Math.min(0.95, fallbackPct));
  }
  const idx = textoNorm.indexOf(claveNorm);
  if (idx < 0) {
    return Math.max(0, Math.min(0.95, fallbackPct));
  }
  const raw = idx / Math.max(1, textoNorm.length) - adelantoPct;
  return Math.max(0, Math.min(0.95, raw));
}

export function resolverCuesActivosPure(
  cues: Array<{ id: string; atPct: number }>,
  progreso: number
): { revelados: string[]; actualId: string | null } {
  const revelados: string[] = [];
  let actualId: string | null = null;
  for (const cue of cues) {
    if (progreso >= cue.atPct) {
      revelados.push(cue.id);
      actualId = cue.id;
    }
  }
  return { revelados, actualId };
}

export function resolverIndiceEscenaActivaPure(
  escenasCues: string[][],
  actualId: string | null
): number {
  if (!Array.isArray(escenasCues) || escenasCues.length === 0) return -1;
  if (actualId) {
    const idx = escenasCues.findIndex((cues) => Array.isArray(cues) && cues.includes(actualId));
    if (idx >= 0) return idx;
  }
  return 0;
}

interface StoryboardRuntimeState {
  stageEl: HTMLElement | null;
  cues: StoryboardCueResuelto[];
  fallbackTimer: ReturnType<typeof setInterval> | null;
  fallbackStartMs: number;
  fallbackDurationMs: number;
  audioSyncActive: boolean;
  progresoActual: number;
  lastCueId: string | null;
  onCueChange: ((cueId: string) => void) | null;
}

const state: StoryboardRuntimeState = {
  stageEl: null,
  cues: [],
  fallbackTimer: null,
  fallbackStartMs: 0,
  fallbackDurationMs: 8000,
  audioSyncActive: false,
  progresoActual: 0,
  lastCueId: null,
  onCueChange: null,
};

function limpiarFallbackTimer(): void {
  if (state.fallbackTimer !== null) {
    clearInterval(state.fallbackTimer);
    state.fallbackTimer = null;
  }
}

function sincronizarEscenasDOM(stage: HTMLElement, actualId: string | null): void {
  const sceneEls = stage.querySelectorAll<HTMLElement>('.tour-anim-scene[data-scene-cues]');
  if (sceneEls.length === 0) return;

  const escenasCues = Array.from(sceneEls).map((el) =>
    (el.getAttribute('data-scene-cues') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
  const idxActivo = resolverIndiceEscenaActivaPure(escenasCues, actualId);

  sceneEls.forEach((el, idx) => {
    if (idx === idxActivo) {
      el.classList.add('scene-active');
    } else {
      el.classList.remove('scene-active');
    }
  });
}

function aplicarProgresoDOM(progreso01: number): void {
  const stage = state.stageEl;
  if (!stage || !stage.isConnected) return;
  const p = Math.max(0, Math.min(1, progreso01));
  state.progresoActual = p;

  const { revelados, actualId } = resolverCuesActivosPure(state.cues, p);
  const reveladosSet = new Set(revelados);

  const cueEls = stage.querySelectorAll<HTMLElement>('[data-cue]');
  cueEls.forEach((el) => {
    const id = el.getAttribute('data-cue') || '';
    if (reveladosSet.has(id)) {
      el.classList.add('cue-revealed');
    } else {
      el.classList.remove('cue-revealed');
    }
    if (actualId && id === actualId && p < 1) {
      el.classList.add('cue-current');
    } else {
      el.classList.remove('cue-current');
    }
  });

  sincronizarEscenasDOM(stage, actualId);

  if (actualId && actualId !== state.lastCueId) {
    state.lastCueId = actualId;
    if (state.onCueChange) {
      try {
        state.onCueChange(actualId);
      } catch {
        // Ignorar errores de DOM si el modal/menú aún no está montado
      }
    }
  }
}

function iniciarFallbackClock(): void {
  limpiarFallbackTimer();
  state.fallbackStartMs = Date.now();
  state.fallbackTimer = setInterval(() => {
    if (state.audioSyncActive || !state.stageEl || !state.stageEl.isConnected) {
      limpiarFallbackTimer();
      return;
    }
    const elapsed = Date.now() - state.fallbackStartMs;
    const p = Math.min(1, elapsed / Math.max(1, state.fallbackDurationMs));
    aplicarProgresoDOM(p);
    if (p >= 1) {
      limpiarFallbackTimer();
    }
  }, 80);
}

export function iniciarStoryboardPaso(
  stageEl: HTMLElement | null,
  textoLocucionHtml: string,
  cueDefs: StoryboardCueDef[],
  onCueChange?: (cueId: string) => void
): void {
  detenerStoryboardPaso();
  if (!stageEl || !Array.isArray(cueDefs) || cueDefs.length === 0) return;

  const textoPlano = limpiarTextoParaLocucionTour(textoLocucionHtml);
  const palabras = textoPlano ? textoPlano.split(/\s+/).length : 10;
  const durationMs = Math.max(4000, Math.min(28000, Math.round((palabras / 2.3) * 1000)));

  state.stageEl = stageEl;
  state.audioSyncActive = false;
  state.fallbackDurationMs = durationMs;
  state.lastCueId = null;
  state.onCueChange = onCueChange ?? null;
  state.cues = cueDefs.map((def, idx) => ({
    id: def.id,
    atPct: calcularProgresoPalabraPure(
      textoPlano,
      def.palabraClave,
      def.adelantoPct ?? 0.03,
      def.fallbackPct ?? (idx / Math.max(1, cueDefs.length)) * 0.85
    ),
  }));

  aplicarProgresoDOM(0);
  iniciarFallbackClock();
}

export function sincronizarProgresoStoryboardAudio(progreso01: number): void {
  if (!state.stageEl || !state.stageEl.isConnected) return;
  if (!state.audioSyncActive) {
    state.audioSyncActive = true;
    limpiarFallbackTimer();
  }
  aplicarProgresoDOM(progreso01);
}

export function completarStoryboardPaso(): void {
  if (!state.stageEl) return;
  limpiarFallbackTimer();
  aplicarProgresoDOM(1);
}

export function reiniciarStoryboardPaso(): void {
  if (!state.stageEl || !state.stageEl.isConnected || state.cues.length === 0) return;
  state.audioSyncActive = false;
  state.lastCueId = null;
  aplicarProgresoDOM(0);
  iniciarFallbackClock();
}

export function pausarStoryboardPaso(): void {
  limpiarFallbackTimer();
}

export function reanudarStoryboardPaso(): void {
  if (!state.stageEl || !state.stageEl.isConnected || state.cues.length === 0) return;
  if (state.audioSyncActive || state.progresoActual >= 1) return;
  limpiarFallbackTimer();
  const elapsedAlready = state.progresoActual * state.fallbackDurationMs;
  state.fallbackStartMs = Date.now() - elapsedAlready;
  state.fallbackTimer = setInterval(() => {
    if (state.audioSyncActive || !state.stageEl || !state.stageEl.isConnected) {
      limpiarFallbackTimer();
      return;
    }
    const elapsed = Date.now() - state.fallbackStartMs;
    const p = Math.min(1, elapsed / Math.max(1, state.fallbackDurationMs));
    aplicarProgresoDOM(p);
    if (p >= 1) {
      limpiarFallbackTimer();
    }
  }, 80);
}

export function detenerStoryboardPaso(): void {
  limpiarFallbackTimer();
  state.stageEl = null;
  state.cues = [];
  state.audioSyncActive = false;
  state.progresoActual = 0;
  state.lastCueId = null;
  state.onCueChange = null;
}
