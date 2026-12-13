import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers tipados de solo lectura e invocación para LiraAI hacia el entorno legado.
 * Prohibido asignar propiedades en `window.*` aquí.
 */

import type { PartituraPalabraIA } from '../../engines/liraAIAudioText';
import type { DiccionarioData } from '../../types/bridge';

interface LiraAILegacyWindowView {
  notificarBloqueoPrivacidad?: (accion: string) => void;
  diccionario_usuario?: unknown;
  limpiarResaltadoBusqueda?: (silencioso?: boolean) => void;
  liraAIAudioState?: { activo?: boolean };
  liraDetenerLectura?: () => void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  mostrarToast?: (msg: string, tipo?: string) => void;
  limpiarTextoEmoji?: (msg: string) => { texto?: string } | null;
  currentLanguage?: unknown;
  configProveedores?: unknown;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  datosPagina?: { factor_zoom?: number };
  nivelZoomPDF?: unknown;
  cargarPagina?: (pagina: number) => Promise<unknown> | void;
  irAPaginaDirecta?: () => void;
  dibujar?: () => void;
  obtenerNombreLibroActivo?: () => string;
  hablarTexto?: (texto: string, cb?: () => void) => unknown;
  detenerLectura?: (resetUI?: boolean) => void;
  modoSoloLecturaActivo?: unknown;
  notificarBloqueoSoloLectura?: () => void;
  partituraActual?: unknown;
  _liraTextosMap?: Record<string, string>;
  _liraSnippetsMap?: Record<string, string>;
  modoSalidaIA?: unknown;
}

const _rt_getLiraAILegacyWin = crearVistaRuntime<LiraAILegacyWindowView>();
function getLiraAILegacyWin(): LiraAILegacyWindowView | null {
  return _rt_getLiraAILegacyWin;
}

export function notificarBloqueoPrivacidadLegacy(accion: string): void {
  const win = getLiraAILegacyWin();
  if (win && typeof win.notificarBloqueoPrivacidad === 'function') {
    win.notificarBloqueoPrivacidad(accion);
    return;
  }
  if (win && typeof win.mostrarToastLira === 'function') {
    win.mostrarToastLira(
      `Modo privacidad activo: función en línea bloqueada (${accion}).`,
      'advertencia'
    );
  }
}

export function leerDiccionarioUsuarioLegacy(): DiccionarioData {
  const raw = getLiraAILegacyWin()?.diccionario_usuario;
  return typeof raw === 'object' && raw !== null ? (raw as DiccionarioData) : {};
}

export function limpiarResaltadoBusquedaLegacy(silencioso = true): void {
  const win = getLiraAILegacyWin();
  if (win && typeof win.limpiarResaltadoBusqueda === 'function') {
    win.limpiarResaltadoBusqueda(silencioso);
  }
}

export function detenerLecturaAudioIALegacy(): void {
  const win = getLiraAILegacyWin();
  if (win?.liraAIAudioState?.activo && typeof win.liraDetenerLectura === 'function') {
    win.liraDetenerLectura();
  }
}

function extraerMapaStrings(raw: unknown): Record<string, string> {
  if (typeof raw !== 'object' || raw === null) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

export function leerConfigProveedoresLegacy(): {
  proveedorActivo?: string;
  keys: Record<string, string>;
  modelos: Record<string, string>;
} | null {
  const raw = getLiraAILegacyWin()?.configProveedores;
  if (typeof raw !== 'object' || raw === null) return null;
  const rec = raw as Record<string, unknown>;
  return {
    proveedorActivo:
      typeof rec.proveedorActivo === 'string' ? rec.proveedorActivo : undefined,
    keys: extraerMapaStrings(rec.keys),
    modelos: extraerMapaStrings(rec.modelos),
  };
}

export function leerEstadoVisorPdfLegacy(): {
  rutaPDFActual: string;
  paginaActual: number | undefined;
  factorZoom: number;
  cssZoom: number;
} {
  const win = getLiraAILegacyWin();
  const pag = Number(win?.paginaActual);
  const fz = Number(win?.datosPagina?.factor_zoom);
  const cz = Number(win?.nivelZoomPDF);
  return {
    rutaPDFActual: typeof win?.rutaPDFActual === 'string' ? win.rutaPDFActual : '',
    paginaActual: Number.isFinite(pag) ? pag : undefined,
    factorZoom: Number.isFinite(fz) && fz > 0 ? fz : 1.0,
    cssZoom: Number.isFinite(cz) && cz > 0 ? cz : 1.0,
  };
}

export async function navegarPaginaVisorLegacy(
  numPag: number,
  pagObjetivo: number
): Promise<boolean> {
  const win = getLiraAILegacyWin();
  if (typeof win?.paginaActual === 'number' && win.paginaActual === pagObjetivo) {
    return false;
  }
  if (win && typeof win.cargarPagina === 'function') {
    await win.cargarPagina(pagObjetivo);
  } else {
    const inputPag = document.getElementById('input-pagina-actual');
    if (inputPag instanceof HTMLInputElement) inputPag.value = String(numPag);
    if (win && typeof win.irAPaginaDirecta === 'function') {
      win.irAPaginaDirecta();
    }
  }
  await new Promise((r) => setTimeout(r, 120));
  return true;
}

export function leerNombreLibroActivoLegacy(): string | null {
  const win = getLiraAILegacyWin();
  if (win && typeof win.obtenerNombreLibroActivo === 'function') {
    return win.obtenerNombreLibroActivo() || null;
  }
  return null;
}

export function leerSnippetMapaLegacy(key: string): string | null {
  const map = getLiraAILegacyWin()?._liraSnippetsMap;
  if (map && Object.prototype.hasOwnProperty.call(map, key)) {
    return map[key];
  }
  return null;
}

export function mostrarToastExternoLegacy(mensaje: string, icono?: string): boolean {
  const win = getLiraAILegacyWin();
  if (win && typeof win.mostrarToast === 'function') {
    win.mostrarToast(mensaje, icono);
    return true;
  }
  return false;
}

export function limpiarTextoEmojiLegacy(mensaje: string): string {
  const win = getLiraAILegacyWin();
  if (win && typeof win.limpiarTextoEmoji === 'function') {
    return win.limpiarTextoEmoji(mensaje)?.texto ?? String(mensaje || '');
  }
  return String(mensaje || '');
}

export function hablarTextoLegacy(texto: string, onEnd: () => void): boolean {
  const win = getLiraAILegacyWin();
  if (win && typeof win.hablarTexto === 'function') {
    win.hablarTexto(texto, onEnd);
    return true;
  }
  return false;
}

export function detenerLecturaConFlagLegacy(resetUI = true): void {
  const win = getLiraAILegacyWin();
  if (win && typeof win.detenerLectura === 'function') {
    win.detenerLectura(resetUI);
  }
}

export function esModoSoloLecturaLegacy(): boolean {
  return Boolean(getLiraAILegacyWin()?.modoSoloLecturaActivo);
}

export function notificarBloqueoSoloLecturaLegacy(): void {
  const win = getLiraAILegacyWin();
  if (win && typeof win.notificarBloqueoSoloLectura === 'function') {
    win.notificarBloqueoSoloLectura();
  }
}

export function obtenerPartituraActualLegacy(): PartituraPalabraIA[] {
  const raw = getLiraAILegacyWin()?.partituraActual;
  if (!Array.isArray(raw)) return [];
  return raw as PartituraPalabraIA[];
}

export function obtenerTextoMensajeLegacy(msgId: string): string | null {
  const mapa = getLiraAILegacyWin()?._liraTextosMap;
  if (mapa && typeof mapa[msgId] === 'string') return mapa[msgId];
  return null;
}

export function mostrarAlertaAudioIALegacy(msg: string, tipo?: string): void {
  const win = getLiraAILegacyWin() as unknown as {
    liraAlert?: (m: string, t?: string) => unknown;
  } | null;
  if (win && typeof win.liraAlert === 'function') {
    void win.liraAlert(msg, tipo);
  }
}

export function obtenerModoSalidaLegacy(fallback = 'trazabilidad'): string {
  const raw = getLiraAILegacyWin()?.modoSalidaIA;
  return typeof raw === 'string' && raw ? raw : fallback;
}

export function leerIdiomaUIGlobalLegacy(): string {
  const win = getLiraAILegacyWin();
  return typeof win?.currentLanguage === 'string' ? win.currentLanguage : '';
}

export function notificarNotasActualizadasLegacy(): void {
  const win = getLiraAILegacyWin() as unknown as {
    cargarNotasDesdeBackend?: () => void;
  } | null;
  if (win && typeof win.cargarNotasDesdeBackend === 'function') {
    win.cargarNotasDesdeBackend();
  }
}
