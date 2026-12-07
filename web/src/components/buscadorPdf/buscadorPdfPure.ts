import type {
  CoordsBusquedaPdf,
  RespuestaBusquedaAvanzada,
  ResultadoBusquedaItem,
} from '../../compat/buscadorOcrLegacyTypes';
import type { PdfBBox } from '../../types/bridge';

export interface LoteBusquedaNormalizado {
  resultados: ResultadoBusquedaItem[];
  hayMas: boolean;
  siguientePagina: number | null;
  siguienteOffset: number;
}

export interface MetricsVisorScroll {
  altoPdf?: number | null;
  anchoPdf?: number | null;
  offsetHeight: number;
  offsetWidth: number;
  offsetTop: number;
  offsetLeft: number;
  clientHeight: number;
  clientWidth: number;
}

export function extraerRectPrincipalBusqueda(
  coords: CoordsBusquedaPdf | null | undefined
): PdfBBox | null {
  if (!coords) return null;
  if (Array.isArray(coords)) {
    if (Array.isArray(coords[0])) return coords[0];
    return coords.length >= 4 ? (coords as PdfBBox) : null;
  }
  if (Array.isArray(coords.rects) && coords.rects.length > 0) {
    return coords.rects[0];
  }
  return null;
}

export function normalizarRespuestaBusqueda(resp: unknown): LoteBusquedaNormalizado {
  if (Array.isArray(resp)) {
    return {
      resultados: resp as ResultadoBusquedaItem[],
      hayMas: false,
      siguientePagina: null,
      siguienteOffset: 0,
    };
  }
  if (resp && typeof resp === 'object') {
    const data = resp as RespuestaBusquedaAvanzada;
    if (Array.isArray(data.resultados)) {
      return {
        resultados: data.resultados,
        hayMas: Boolean(data.hay_mas),
        siguientePagina: typeof data.siguiente_pagina === 'number' ? data.siguiente_pagina : null,
        siguienteOffset: Number(data.siguiente_offset) || 0,
      };
    }
  }
  return { resultados: [], hayMas: false, siguientePagina: null, siguienteOffset: 0 };
}

export function claveCoincidenciaBusqueda(
  res: ResultadoBusquedaItem | null | undefined
): string {
  const pag = Number.parseInt(String(res?.pagina ?? 0), 10) || 0;
  const coords = Array.isArray(res?.coords)
    ? res.coords.map((n) => Math.round(Number(n) * 10)).join(',')
    : '';
  return `${pag}|${coords}|${String(res?.frase ?? '').slice(0, 40)}`;
}

export function calcularScrollVisorARect(
  rect: PdfBBox,
  metrics: MetricsVisorScroll
): { top: number; left: number } {
  const altoPdf = metrics.altoPdf || metrics.offsetHeight;
  const anchoPdf = metrics.anchoPdf || metrics.offsetWidth;
  const scaleY = altoPdf > 0 ? metrics.offsetHeight / altoPdf : 1;
  const scaleX = anchoPdf > 0 ? metrics.offsetWidth / anchoPdf : 1;
  const top = Math.max(0, metrics.offsetTop + rect[1] * scaleY - metrics.clientHeight * 0.35);
  const left = Math.max(0, metrics.offsetLeft + rect[0] * scaleX - metrics.clientWidth * 0.35);
  return { top, left };
}

export function calcularIndiceNavegacionBusqueda(
  idxActual: number,
  total: number,
  delta: number
): number {
  if (total <= 0) return -1;
  const base = Number.isFinite(idxActual) ? idxActual + delta : 0;
  if (base < 0) return total - 1;
  if (base >= total) return 0;
  return base;
}

function extraerRectsDesdeFuente(
  fuente: CoordsBusquedaPdf | null | undefined
): PdfBBox[] {
  if (!fuente) return [];
  if (Array.isArray(fuente)) {
    if (fuente.length > 0 && Array.isArray(fuente[0])) return fuente as PdfBBox[];
    return fuente.length >= 4 && typeof fuente[0] === 'number' ? [fuente as PdfBBox] : [];
  }
  return Array.isArray(fuente.rects) ? fuente.rects : [];
}

export function extraerRectsResaltadoBuscador(
  fuente: CoordsBusquedaPdf | null | undefined,
  bboxDirecto?: PdfBBox | null
): { rects: PdfBBox[]; bbox: PdfBBox | null } {
  const rects = extraerRectsDesdeFuente(fuente);
  const bboxFuente = fuente && !Array.isArray(fuente) && Array.isArray(fuente.bbox) ? fuente.bbox : null;
  const bbox = Array.isArray(bboxDirecto) && bboxDirecto.length >= 4 ? bboxDirecto : bboxFuente;
  return { rects, bbox };
}
