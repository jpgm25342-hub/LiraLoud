/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

interface LegacyEstadoIA {
  modeloChatSeleccionado?: string;
  modeloEmbedSeleccionado?: string;
}

interface LegacyConfigProveedores {
  proveedorActivo?: string;
}

interface LegacyWindowExtensions {
  abrirTiendaOllama?: () => void | Promise<void>;
  cerrarTiendaOllama?: () => void;
  t?: (key: string, fallback?: string) => unknown;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  estadoIA?: LegacyEstadoIA;
  configProveedores?: LegacyConfigProveedores;
  modoPrivacidadEstricta?: unknown;
}

function getLegacyWindow(): LegacyWindowExtensions | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window as unknown as LegacyWindowExtensions;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export interface PuenteTiendaOllamaCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
}

/**
 * Expone `window.abrirTiendaOllama` y `window.cerrarTiendaOllama` como puente
 * temporal hasta migrar `liraAI` y los botones inline de `lira-ai.html`.
 */
export function registrarPuenteTiendaOllama(
  callbacks: PuenteTiendaOllamaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTiendaOllama = callbacks.abrir;
  win.cerrarTiendaOllama = callbacks.cerrar;
}

export function traducirTextoLegacy(key: string, fallback: string): string {
  const win = getLegacyWindow();
  if (win && typeof win.t === 'function') {
    const res = win.t(key, fallback);
    if (typeof res === 'string' && res.length > 0) {
      return res;
    }
  }
  return fallback;
}

export function mostrarToastLegacy(msg: string, tipo?: string): void {
  const win = getLegacyWindow();
  if (win && typeof win.mostrarToastLira === 'function') {
    win.mostrarToastLira(msg, tipo);
  }
}

export function sincronizarEstadoIALegacy(
  nombre: string,
  tipo: 'chat' | 'embed'
): void {
  const win = getLegacyWindow();
  if (win) {
    if (isObjectRecord(win.estadoIA)) {
      if (tipo === 'embed') {
        win.estadoIA.modeloEmbedSeleccionado = nombre;
      } else {
        win.estadoIA.modeloChatSeleccionado = nombre;
      }
    }
    if (isObjectRecord(win.configProveedores)) {
      win.configProveedores.proveedorActivo = 'ollama';
    }
  }

  if (typeof document !== 'undefined' && tipo === 'chat') {
    const selectEl = document.getElementById('ia-select-modelo-chat');
    if (selectEl instanceof HTMLSelectElement) {
      const hasOption = Array.from(selectEl.options).some(
        (opt) => opt.value === nombre
      );
      if (hasOption) {
        selectEl.value = nombre;
      }
    }
  }
}

export function leerPrivacidadLegacyDOM(): boolean {
  if (typeof document !== 'undefined') {
    const chk = document.getElementById('chk-modo-privacidad') as HTMLInputElement | null;
    if (chk?.checked) {
      return true;
    }
  }
  const win = getLegacyWindow();
  return win?.modoPrivacidadEstricta === true;
}
