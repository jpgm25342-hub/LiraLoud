import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers tipados de solo lectura e invocación para Buscador PDF / OCR.
 * Prohibido asignar propiedades en `window.*` aquí.
 */

import type { DiccionarioData, EelBridge, PdfBBox } from '../../types/bridge';
import type {
  BuscadorOcrLegacyWindowView,
  CoordsBusquedaPdf,
  DatosPaginaOcrLegacy,
  MapaResultadosPorPagina,
} from './buscadorOcrTypes';

const _rt_getWin = crearVistaRuntime<BuscadorOcrLegacyWindowView>();
function getWin(): BuscadorOcrLegacyWindowView | null {
  return _rt_getWin;
}

export async function eelBuscarTextoAvanzadoLegacy(
  query: string,
  paginaInicio = 0,
  offsetEnPagina = 0
): Promise<unknown> {
  const fn = getWin()?.eel?.buscar_texto_avanzado;
  if (typeof fn !== 'function') return null;
  return await fn(query, paginaInicio, offsetEnPagina)();
}

export function leerPaginaActualBuscadorLegacy(): number {
  const pag = getWin()?.paginaActual;
  return typeof pag === 'number' && Number.isFinite(pag) ? pag : 0;
}

export function leerDimensionesPaginaBuscadorLegacy(): {
  altoPdf: number | null;
  anchoPdf: number | null;
} {
  const datos = getWin()?.datosPagina;
  if (!datos || typeof datos !== 'object') {
    return { altoPdf: null, anchoPdf: null };
  }
  const alto = datos.alto_pagina_pdf;
  const ancho = datos.ancho_pagina_pdf;
  return {
    altoPdf: typeof alto === 'number' && alto > 0 ? alto : null,
    anchoPdf: typeof ancho === 'number' && ancho > 0 ? ancho : null,
  };
}

export function leerResaltadoBusquedaLegacy(): CoordsBusquedaPdf | null {
  const val = getWin()?.resaltadoBusqueda;
  return val ?? null;
}

export function leerResaltadoBBoxLegacy(): PdfBBox | null {
  const val = getWin()?.resaltadoBBox;
  return Array.isArray(val) && val.length >= 4 ? val : null;
}

export function leerResaltadoPaginaLegacy(): number | null {
  const val = getWin()?.resaltadoPagina;
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export function leerBusquedaResultadosPorPaginaLegacy(): MapaResultadosPorPagina | null {
  const mapa = getWin()?.busquedaResultadosPorPagina;
  return mapa && typeof mapa === 'object' ? mapa : null;
}

export function dibujarBuscadorLegacy(): void {
  const fn = getWin()?.dibujar;
  if (typeof fn === 'function') fn();
}

export function irAPaginaDirectaBuscadorLegacy(): void {
  const fn = getWin()?.irAPaginaDirecta;
  if (typeof fn === 'function') fn();
}

export function traducirBuscadorLegacy(
  key: string,
  fallback: string,
  params?: Record<string, string | number>
): string {
  const fn = getWin()?.t;
  if (typeof fn !== 'function') return fallback;
  const res = fn(key, fallback, params);
  return typeof res === 'string' && res.length > 0 ? res : fallback;
}

export function limpiarTextoEmojiBuscadorLegacy(texto: string): string {
  const fn = getWin()?.limpiarTextoEmoji;
  if (typeof fn !== 'function') return texto;
  const res = fn(texto);
  return typeof res?.texto === 'string' ? res.texto : texto;
}

const numO = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const boolO = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const strO = (v: unknown, def: string): string => (typeof v === 'string' ? v : def);
const arrO = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function leerEstadoOcrLegacy() {
  const w = getWin();
  const datos = w?.datosPagina;
  const lim = w?.limitesH;
  return {
    rutaPDFActual: strO(w?.rutaPDFActual, ''),
    paginaActual: numO(w?.paginaActual, 0),
    totalPaginas: numO(w?.totalPaginas, 0),
    datosPagina: datos && typeof datos === 'object' ? datos : null,
    cortesV: arrO<number>(w?.cortesV),
    limitesH: lim && typeof lim === 'object' ? (lim as Record<string, unknown> | number[]) : null,
    zonasExcluidas: arrO<Record<string, unknown>>(w?.zonasExcluidas),
    autoOCRActivo: boolO(w?.autoOCRActivo, true),
    autoLayoutActivo: boolO(w?.autoLayoutActivo, true),
    ocrAltaPrecisionActivo: boolO(w?.ocrAltaPrecisionActivo, false),
    ocrIdiomaActual: strO(w?.ocrIdiomaActual, 'latin') || 'latin',
  };
}

export function obtenerEelOcrLegacy(): Partial<EelBridge> | null {
  const eelObj = getWin()?.eel;
  return eelObj && typeof eelObj === 'object' ? eelObj : null;
}

export function eelEstablecerIdiomaOcrLegacy(idioma: string): void {
  const fn = obtenerEelOcrLegacy()?.establecer_idioma_ocr_rpc;
  if (typeof fn !== 'function') return;
  try { void fn(idioma)(); } catch (e) { console.warn('⚠️ [OCR] No se pudo sincronizar idioma OCR con backend:', e); }
}

export function eelEstablecerModoOcrPrecisionLegacy(activo: boolean): void {
  const fn = obtenerEelOcrLegacy()?.establecer_modo_ocr_precision;
  if (typeof fn !== 'function') return;
  try { void fn(activo)(); } catch (e) { console.warn('⚠️ [OCR] No se pudo sincronizar modo Alta Precisión con backend:', e); }
}

export async function eelObtenerMiniaturaPaginaLegacy(num: number): Promise<string | null> {
  const fn = obtenerEelOcrLegacy()?.obtener_miniatura_pagina;
  if (typeof fn !== 'function') return null;
  const res = await fn(num)();
  return typeof res === 'string' && res.length > 0 ? res : null;
}

export async function eelEjecutarBatchOcrLegacy(inicio: number, fin: number | null): Promise<unknown> {
  const fn = obtenerEelOcrLegacy()?.ejecutar_batch_ocr;
  if (typeof fn !== 'function') return null;
  return await fn(inicio, fin)();
}

export function eelCancelarBatchOcrLegacy(): void {
  const fn = obtenerEelOcrLegacy()?.cancelar_batch_ocr;
  if (typeof fn === 'function') void fn()();
}

export async function eelForzarOcrPaginaActualLegacy(
  pag: number,
  cortesV: number[] | null,
  limitesH: Record<string, unknown> | number[] | null,
  dict: DiccionarioData | null,
  zonas: Array<Record<string, unknown>>,
  recorte: number
): Promise<{ exito?: boolean; data?: DatosPaginaOcrLegacy; error?: string } | null> {
  const fn = obtenerEelOcrLegacy()?.forzar_ocr_pagina_actual;
  if (typeof fn !== 'function') return null;
  const res = await fn(pag, cortesV, limitesH, dict, zonas, recorte)();
  return res && typeof res === 'object' ? (res as { exito?: boolean; data?: DatosPaginaOcrLegacy; error?: string }) : null;
}

export function guardarAjustesOcrLegacy(todos: boolean, forceRamReload = false): void {
  const w = getWin(); const fn = todos ? w?.guardarTodosAjustes : w?.guardarAjustes;
  if (typeof fn === 'function') void fn(forceRamReload);
}
export function cargarPaginaOcrLegacy(pag: number): void { const fn = getWin()?.cargarPagina; if (typeof fn === 'function') void fn(pag); }
export function obtenerDiccionarioConsolidadoOcrLegacy(): DiccionarioData | null { const fn = getWin()?.obtenerDiccionarioConsolidado; return typeof fn === 'function' ? fn() : null; }
export function detenerLecturaOcrLegacy(): void { const fn = getWin()?.detenerLectura; if (typeof fn === 'function') fn(); }
export function guardarEstadoPaginaActualOcrLegacy(): void { const fn = getWin()?.guardarEstadoPaginaActual; if (typeof fn === 'function') fn(); }
export function destruirBienvenidaOcrLegacy(): void { const fn = getWin()?._destruirBienvenida; if (typeof fn === 'function') fn(); }
export function cerrarLanzadorOcrLegacy(): void { const fn = getWin()?.cerrarLanzador; if (typeof fn === 'function') fn(); }
export async function abrirDocumentoDesdeRutaOcrLegacy(
  ruta: string, esTemporal: boolean, esCaptura: boolean, opciones: { tipoDocumento?: string }
): Promise<void> { const fn = getWin()?.abrirDocumentoDesdeRuta; if (typeof fn === 'function') await fn(ruta, esTemporal, esCaptura, opciones); }
export function mostrarToastOcrLegacy(msg: string, tipo?: string): void { const fn = getWin()?.mostrarToastLira; if (typeof fn === 'function') fn(msg, tipo); }
export function obtenerCanvasOcrLegacy(): HTMLCanvasElement | null {
  const c = getWin()?.canvas;
  if (c instanceof HTMLCanvasElement) return c;
  const dom = typeof document !== 'undefined' ? document.getElementById('lienzo-pdf') : null;
  return dom instanceof HTMLCanvasElement ? dom : null;
}
