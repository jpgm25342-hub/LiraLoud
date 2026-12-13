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
