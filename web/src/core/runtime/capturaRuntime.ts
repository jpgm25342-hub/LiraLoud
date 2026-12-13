import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers tipados de solo lectura e invocación para Captura de Recortes y Extracciones.
 * Prohibido asignar propiedades en `window.*` aquí.
 */

import type { EelBridge } from '../../types/bridge';
import type {
  CapturaLegacyWindowView,
  RecorteDataTemp,
  TabExtraccionTipo,
} from './capturaTypes';

const _rt_leerCapturaWindow = crearVistaRuntime<CapturaLegacyWindowView>();
export function leerCapturaWindow(): CapturaLegacyWindowView | null {
  return _rt_leerCapturaWindow;
}

function normalizarTabLegacy(tab: unknown): TabExtraccionTipo {
  if (tab === 'textos' || tab === 'capturas') return tab;
  return 'todas';
}

export function leerEstadoRecorteLegacy(): {
  modoRecorteActivo: boolean;
  recorteDataTemp: RecorteDataTemp | null;
  tabExtraccionActual: TabExtraccionTipo;
  rutaPDFActual: string;
  paginaActual: number;
  imagenPagina: string | null;
  tutorialActivo: boolean;
} {
  const w = leerCapturaWindow();
  const pag = w?.paginaActual;
  const img = w?.datosPagina?.imagen;
  return {
    modoRecorteActivo: Boolean(w?.modoRecorteActivo),
    recorteDataTemp: w?.recorteDataTemp ?? null,
    tabExtraccionActual: normalizarTabLegacy(w?.tabExtraccionActual),
    rutaPDFActual: typeof w?.rutaPDFActual === 'string' ? w.rutaPDFActual : '',
    paginaActual: typeof pag === 'number' && Number.isFinite(pag) ? pag : 0,
    imagenPagina: typeof img === 'string' && img.length > 0 ? img : null,
    tutorialActivo: Boolean(w?.tutorialActivo),
  };
}

function apagarModoSiActivo(activo: unknown, fn?: (v?: boolean) => void): void {
  if (activo && typeof fn === 'function') fn(false);
}

export function desactivarOtrasHerramientasParaRecorteLegacy(): void {
  const w = leerCapturaWindow();
  if (!w) return;
  apagarModoSiActivo(w.modoSubrayadorActivo, w.toggleModoSubrayador);
  apagarModoSiActivo(w.modoBorradorActivo, w.toggleModoBorrador);
  apagarModoSiActivo(w.modoEditorTextoActivo, w.toggleModoEditorTexto);
  apagarModoSiActivo(w.modoCuadroTextoActivo, w.activarModoCuadroTexto);
  apagarModoSiActivo(w.modoMoverElementosActivo, w.toggleModoMoverElementos);
}

export async function notificarAvisoCapturaLegacy(
  tipo: 'toast' | 'alerta',
  mensaje: string,
  icono?: string
): Promise<void> {
  const w = leerCapturaWindow();
  if (!w) return;
  if (tipo === 'alerta') {
    if (typeof w.liraAlert === 'function') await w.liraAlert(mensaje, icono);
    return;
  }
  if (typeof w.mostrarToast === 'function') {
    w.mostrarToast(mensaje, icono);
    return;
  }
  if (typeof w.mostrarToastLira === 'function') {
    w.mostrarToastLira(mensaje, icono);
  }
}

export async function confirmarAccionCapturaLegacy(
  mensaje: string,
  tipo = 'borrar'
): Promise<boolean> {
  const fn = leerCapturaWindow()?.liraConfirm;
  if (typeof fn !== 'function') return false;
  return Boolean(await fn(mensaje, tipo));
}

export function invocarRenderTarjetaSubrayadoLegacy(
  texto: string,
  color: string,
  id: string,
  pagina?: number
): void {
  const w = leerCapturaWindow();
  if (!w) return;
  if (typeof w.renderizarTarjetaSubrayado === 'function') {
    w.renderizarTarjetaSubrayado(texto, color, id, pagina);
    return;
  }
  if (typeof w.appendExtractedText === 'function') {
    w.appendExtractedText(texto, color, id, pagina);
  }
}

export function leerEelCapturaLegacy(): Partial<EelBridge> | null {
  const eelObj = leerCapturaWindow()?.eel;
  return eelObj && typeof eelObj === 'object' ? eelObj : null;
}

export function irAPaginaCapturaLegacy(pagina?: number): void {
  const w = leerCapturaWindow();
  if (!w || typeof pagina !== 'number' || !Number.isFinite(pagina)) return;
  if (typeof w.cargarPagina === 'function') void w.cargarPagina(pagina);
  if (typeof w.cerrarPanelSubrayados === 'function') w.cerrarPanelSubrayados();
}
