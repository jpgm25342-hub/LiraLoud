import { crearVistaRuntime } from './runtimeProxy';
import type { DatosPaginaPdf } from '../../engines/pdf/types';
import {
  $ajustes,
  $ajustesHidratados,
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from '../../store';
import type {
  CoordenadaSubrayadoLegacy,
  RespuestaSubrayadosBackend,
  RespuestaVistaRapidaSubrayado,
  SubrayadorLegacyWindowView,
} from './subrayadorRuntimeTypes';

const runtimeView = crearVistaRuntime<SubrayadorLegacyWindowView>();
function getWin(): SubrayadorLegacyWindowView | null {
  return runtimeView;
}

function leerNum(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function leerEstadoSubrayadorLegacy(): {
  modoSubrayadorActivo: boolean;
  modoBorradorActivo: boolean;
  colorSubrayadorActual: string;
  startIndexSubrayado: number;
  currentIndexSubrayado: number;
  tabExtraccionActual: string;
  tutorialActivo: boolean;
} {
  const w = getWin();
  return {
    modoSubrayadorActivo: Boolean(w?.modoSubrayadorActivo),
    modoBorradorActivo: Boolean(w?.modoBorradorActivo),
    colorSubrayadorActual: typeof w?.colorSubrayadorActual === 'string' ? w.colorSubrayadorActual : '#FFFF00',
    startIndexSubrayado: leerNum(w?.startIndexSubrayado, -1),
    currentIndexSubrayado: leerNum(w?.currentIndexSubrayado, -1),
    tabExtraccionActual: typeof w?.tabExtraccionActual === 'string' && w.tabExtraccionActual ? w.tabExtraccionActual : 'todas',
    tutorialActivo: Boolean(w?.tutorialActivo),
  };
}

export function leerContextoDocumentoSubrayadoLegacy(): {
  rutaPDFActual: string;
  paginaActual: number | undefined;
  datosPagina: DatosPaginaPdf | null;
} {
  const w = getWin();
  const ruta = typeof w?.rutaPDFActual === 'string' ? w.rutaPDFActual : '';
  const pag = typeof w?.paginaActual === 'number' && Number.isFinite(w.paginaActual) ? w.paginaActual : undefined;
  const datos = w?.datosPagina && typeof w.datosPagina === 'object' ? w.datosPagina : null;
  return { rutaPDFActual: ruta, paginaActual: pag, datosPagina: datos };
}

function desactivarModoSiActivo(
  activo: unknown,
  fn: ((valor?: boolean) => void) | undefined
): void {
  if (activo && typeof fn === 'function') fn(false);
}

export function desactivarOtrosModosEdicionLegacy(): void {
  const w = getWin();
  if (!w) return;
  desactivarModoSiActivo(w.modoEditorTextoActivo, w.toggleModoEditorTexto);
  desactivarModoSiActivo(w.modoCuadroTextoActivo, w.activarModoCuadroTexto);
  desactivarModoSiActivo(w.modoRecorteActivo, w.toggleModoRecorteExtraccion);
  desactivarModoSiActivo(w.modoMoverElementosActivo, w.toggleModoMoverElementos);
}

export function actualizarCapaSoloLecturaSubrayadoLegacy(): void {
  const fn = getWin()?.actualizarEstadoInteractivoCapaSoloLectura;
  if (typeof fn === 'function') fn();
}

export function guardarColorSubrayadorLegacy(colorHex: string): void {
  const w = getWin();
  if (typeof w?.guardarTodosAjustes === 'function') {
    if ($ajustesHidratados.get()) {
      $ajustes.setKey('color_subrayador', colorHex);
    }
    void w.guardarTodosAjustes(false);
    return;
  }
  void persistirColorSubrayadorHidratado(colorHex);
}

async function persistirColorSubrayadorHidratado(colorHex: string): Promise<void> {
  try {
    if (!$ajustesHidratados.get()) {
      await hidratarAjustesDesdeBackend();
    }
    await guardarAjustesParciales({ color_subrayador: colorHex });
  } catch { /* ignorar error de persistencia en entorno sin puente */ }
}

export function notificarColorSubrayadorCambiadoLegacy(colorHex: string): void {
  const fn = getWin()?.onColorSubrayadorCambiado;
  if (typeof fn === 'function') fn(colorHex);
}

export function notificarTrazoSubrayadoTutorialLegacy(
  fullText: string,
  colorHex: string,
  coordList: CoordenadaSubrayadoLegacy[]
): boolean {
  const fn = getWin()?.onTrazoSubrayadoTutorial;
  if (typeof fn !== 'function') return false;
  fn(fullText, colorHex, coordList);
  return true;
}

export function redibujarCanvasSubrayadoLegacy(): void {
  const fn = getWin()?.dibujar;
  if (typeof fn === 'function') fn();
}

export function cargarPaginaSubrayadoLegacy(pagina: number): void {
  const fn = getWin()?.cargarPagina;
  if (typeof fn === 'function') void fn(pagina);
}

export function tieneCargaExtraccionesCompletasLegacy(): boolean {
  return typeof getWin()?.cargarExtraccionesCompletas === 'function';
}

export function cargarExtraccionesCompletasLegacy(): boolean {
  const fn = getWin()?.cargarExtraccionesCompletas;
  if (typeof fn !== 'function') return false;
  void fn();
  return true;
}

export async function obtenerVistaRapidaPaginaEel(pagina: number): Promise<RespuestaVistaRapidaSubrayado | null> {
  const fn = getWin()?.eel?.obtener_vista_rapida_pagina;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(pagina)();
    return res && typeof res === 'object' ? (res as RespuestaVistaRapidaSubrayado) : null;
  } catch {
    return null;
  }
}

export async function agregarSubrayadosLoteEel(
  rutaPdf: string,
  pagina: number,
  coords: CoordenadaSubrayadoLegacy[],
  colorHex: string,
  idAnotacion: string,
  textoExtraido: string
): Promise<RespuestaSubrayadosBackend | null> {
  const fn = getWin()?.eel?.agregar_subrayados_lote;
  if (typeof fn !== 'function') return null;
  try {
    const payload: Array<Record<string, unknown>> = coords.map((c) => ({
      x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1,
    }));
    const res = await fn(rutaPdf, pagina, payload, colorHex, idAnotacion, textoExtraido)();
    return res && typeof res === 'object' ? (res as RespuestaSubrayadosBackend) : null;
  } catch {
    return null;
  }
}

export async function eliminarSubrayadoPuntoEel(
  rutaPdf: string,
  pagina: number,
  x: number,
  y: number
): Promise<RespuestaSubrayadosBackend | null> {
  const fn = getWin()?.eel?.eliminar_subrayado_punto;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf, pagina, x, y)();
    return res && typeof res === 'object' ? (res as RespuestaSubrayadosBackend) : null;
  } catch {
    return null;
  }
}

export async function eliminarSubrayadosAreaEel(
  rutaPdf: string,
  pagina: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Promise<RespuestaSubrayadosBackend | null> {
  const fn = getWin()?.eel?.eliminar_subrayados_area;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf, pagina, x0, y0, x1, y1)();
    return res && typeof res === 'object' ? (res as RespuestaSubrayadosBackend) : null;
  } catch {
    return null;
  }
}

export async function obtenerTodosSubrayadosEel(rutaPdf: string): Promise<RespuestaSubrayadosBackend | null> {
  const fn = getWin()?.eel?.obtener_todos_subrayados;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf)();
    return res && typeof res === 'object' ? (res as RespuestaSubrayadosBackend) : null;
  } catch {
    return null;
  }
}
