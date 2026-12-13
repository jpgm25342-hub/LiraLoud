/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

export type AppServiceFn = (...args: never[]) => unknown;
export type AppServicesRecord = Record<string, unknown>;

export interface ServicesExternalMirror {
  read: (key: string) => unknown;
  write: (parcial: AppServicesRecord) => void;
}

const serviciosApp: AppServicesRecord = {};
let servicesMirror: ServicesExternalMirror | null = null;

export function setServicesExternalMirror(mirror: ServicesExternalMirror | null): void {
  servicesMirror = mirror;
}

export function registrarServiciosApp(parcial: AppServicesRecord): void {
  for (const [k, v] of Object.entries(parcial)) {
    if (v !== undefined) serviciosApp[k] = v;
  }
  servicesMirror?.write(parcial);
}

export function getServicioApp<T = unknown>(key: string): T | undefined {
  if (servicesMirror) {
    const remoto = servicesMirror.read(key);
    if (remoto !== undefined) return remoto as T;
  }
  return serviciosApp[key] as T | undefined;
}

export function tieneServicioApp(key: string): boolean {
  return typeof getServicioApp(key) === 'function';
}

export function invocarServicioApp<R = unknown>(
  key: string,
  ...args: unknown[]
): R | undefined {
  const fn = getServicioApp<(...params: unknown[]) => R>(key);
  if (typeof fn !== 'function') return undefined;
  return fn(...args);
}

export function resetServiciosAppForTests(): void {
  for (const k of Object.keys(serviciosApp)) delete serviciosApp[k];
}
