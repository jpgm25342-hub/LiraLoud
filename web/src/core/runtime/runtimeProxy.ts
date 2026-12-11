/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getRuntimeField } from '../../store/runtimeState';
import { getServicioApp } from '../appServices';
import { getEelBridge } from '../webviewBridge';

export function crearVistaRuntime<T extends object>(): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === 'eel') return getEelBridge() ?? undefined;
      const val = getRuntimeField(prop);
      return val !== undefined ? val : getServicioApp(prop);
    },
  });
}

export function detenerGuillotinaAudioRuntime(): void {
  const timer = getRuntimeField<ReturnType<typeof setInterval> | null>('piperQueueTimer');
  if (timer) clearInterval(timer);
  const fuentes = getRuntimeField<Array<{ stop: () => void }>>('activeAudioSources');
  if (Array.isArray(fuentes)) {
    for (const src of fuentes) {
      try { src.stop(); } catch { /* ignorar */ }
    }
  }
  try {
    const fn = getEelBridge()?.detener_streaming_backend;
    if (typeof fn === 'function') void fn()();
  } catch { /* ignorar */ }
  try {
    const synth = getRuntimeField<{ cancel?: () => void }>('synth');
    synth?.cancel?.();
  } catch { /* ignorar */ }
}
