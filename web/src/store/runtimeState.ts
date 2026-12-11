/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  $leyendo,
  $modoPrivacidad,
  $paginaActual,
  $rutaPDFActual,
  $totalPaginas,
} from './appStore';

export type RuntimeStateRecord = Record<string, unknown>;

export interface RuntimeExternalMirror {
  read: (key: string) => unknown;
  write: (parcial: RuntimeStateRecord) => void;
  remove?: (key: string) => void;
}

const estadoRuntime: RuntimeStateRecord = {};
let mirrorExterno: RuntimeExternalMirror | null = null;

function sincronizarAtomosReactivos(parcial: RuntimeStateRecord): void {
  if (typeof parcial.leyendo === 'boolean') $leyendo.set(parcial.leyendo);
  if (typeof parcial.paginaActual === 'number') $paginaActual.set(parcial.paginaActual);
  if (typeof parcial.totalPaginas === 'number') $totalPaginas.set(parcial.totalPaginas);
  if (typeof parcial.rutaPDFActual === 'string' || parcial.rutaPDFActual === null) {
    $rutaPDFActual.set(parcial.rutaPDFActual || null);
  }
  if (typeof parcial.modoPrivacidadEstricta === 'boolean') {
    $modoPrivacidad.set(parcial.modoPrivacidadEstricta);
  }
}

export function setRuntimeExternalMirror(mirror: RuntimeExternalMirror | null): void {
  mirrorExterno = mirror;
}

export function getRuntimeField<T = unknown>(key: string): T | undefined {
  if (mirrorExterno) {
    const remoto = mirrorExterno.read(key);
    if (remoto !== undefined) return remoto as T;
  }
  return estadoRuntime[key] as T | undefined;
}

export function patchRuntimeState(parcial: RuntimeStateRecord): void {
  for (const [k, v] of Object.entries(parcial)) {
    if (v !== undefined) estadoRuntime[k] = v;
  }
  sincronizarAtomosReactivos(parcial);
  mirrorExterno?.write(parcial);
}

export function initRuntimeDefaults(
  inicial: RuntimeStateRecord,
  forzar: ReadonlyArray<string> = []
): void {
  const forzarSet = new Set(forzar);
  const aplicado: RuntimeStateRecord = {};
  for (const [k, v] of Object.entries(inicial)) {
    const actual = getRuntimeField(k);
    if (actual === undefined || forzarSet.has(k)) {
      estadoRuntime[k] = v;
      aplicado[k] = v;
    }
  }
  if (Object.keys(aplicado).length > 0) {
    sincronizarAtomosReactivos(aplicado);
    mirrorExterno?.write(aplicado);
  }
}

export function deleteRuntimeField(key: string): void {
  delete estadoRuntime[key];
  mirrorExterno?.remove?.(key);
}

export function resetRuntimeStateForTests(): void {
  for (const k of Object.keys(estadoRuntime)) delete estadoRuntime[k];
}
