/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  deleteRuntimeField,
  getRuntimeField,
  patchRuntimeState,
} from '../../store/runtimeState';
import { invocarServicioApp, registrarServiciosApp } from '../appServices';
import { getEelBridge } from '../webviewBridge';

function detenerFuentesAudioActivas(): void {
  const fuentes = getRuntimeField<Array<{ stop: () => void }>>('activeAudioSources');
  if (!Array.isArray(fuentes) || fuentes.length === 0) return;
  for (const src of fuentes) {
    try { src.stop(); } catch { /* ignorar */ }
  }
  patchRuntimeState({ activeAudioSources: [] });
}

function detenerBackendYSintesis(): void {
  try {
    const fn = getEelBridge()?.detener_streaming_backend;
    if (typeof fn === 'function') void fn()();
  } catch { /* ignorar */ }
  try {
    const synth = getRuntimeField<{ cancel?: () => void }>('synth');
    synth?.cancel?.();
  } catch { /* ignorar */ }
}

export function registrarServiciosEngine(cb: object): void {
  registrarServiciosApp(cb as Record<string, unknown>);
}

export function sincronizarEstadoEngine(parcial: object): void {
  const rec = parcial as Record<string, unknown>;
  if ('_alphaLayoutIA' in rec && rec._alphaLayoutIA === null) {
    const { _alphaLayoutIA: _ignorado, ...resto } = rec;
    deleteRuntimeField('_alphaLayoutIA');
    patchRuntimeState(resto);
    return;
  }
  patchRuntimeState(rec);
}

export function invocarServicioPorNombre(nombre: string): void {
  invocarServicioApp(nombre);
}

export function detenerGuillotinaAudioRuntime(): void {
  const timer = getRuntimeField<ReturnType<typeof setInterval> | null>('piperQueueTimer');
  if (timer) clearInterval(timer);
  detenerBackendYSintesis();
  detenerFuentesAudioActivas();
  const sesion = getRuntimeField<number>('currentReadingSession');
  patchRuntimeState({
    piperQueueTimer: null,
    currentReadingSession: (typeof sesion === 'number' ? sesion : 0) + 1,
    _oracionRecortadaActivaIdx: -1,
    palabraPausada: null,
    leyendo: true,
  });
}

export function prepararGuillotinaFiltrosSnapshotRuntime(): void {
  const raf = getRuntimeField<number | null>('requestID_Karaoke');
  if (raf) cancelAnimationFrame(raf);
  const sesion = getRuntimeField<number>('currentReadingSession');
  patchRuntimeState({
    requestID_Karaoke: null,
    leyendo: false,
    currentReadingSession: (typeof sesion === 'number' ? sesion : 0) + 10,
  });
  detenerFuentesAudioActivas();
}

export function finalizarSnapshotFiltrosRuntime(oraciones?: unknown): void {
  const datos = getRuntimeField<Record<string, unknown>>('datosPagina');
  if (oraciones !== undefined && typeof datos === 'object' && datos !== null) {
    datos.oraciones = oraciones;
    patchRuntimeState({ vozActivaSnapshot: getRuntimeField('vozPredeterminada') });
  }
  patchRuntimeState({ palabraKaraoke: null });
}

export function detenerFuentesAudioActivasUiRuntime(limpiarColaPiper = false): void {
  if (limpiarColaPiper) {
    const timer = getRuntimeField<ReturnType<typeof setInterval> | null>('piperQueueTimer');
    if (timer) clearInterval(timer);
    patchRuntimeState({ piperQueueTimer: null, isPlayingPiper: false });
  }
  detenerFuentesAudioActivas();
}

export function prepararLecturaDesdePalabraUiRuntime(idx: number, oracion: unknown): void {
  const raf = getRuntimeField<number | null>('requestID_Karaoke');
  if (raf) cancelAnimationFrame(raf);
  const sesion = getRuntimeField<number>('currentReadingSession');
  patchRuntimeState({
    requestID_Karaoke: null,
    palabraPausada: null,
    leyendo: true,
    indiceOracion: idx,
    oracionActiva: oracion,
    currentReadingSession: (typeof sesion === 'number' ? sesion : 0) + 1,
    ultimoMomentoInicioPiper: 0,
    progresoFraccional: 0,
  });
}
