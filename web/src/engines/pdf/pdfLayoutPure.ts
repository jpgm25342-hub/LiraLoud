import type { PdfBBox } from '../../types/bridge';
import type {
  ContextoProyeccionPdf, CorteVertical, LayoutAutoDetectadoResponse, LayoutClonado,
  LayoutPaginaGuardado, LimiteHorizontalTuple, LimitesHorizontalesMapa, MemoriaLayoutLibro,
  RectCanvas, ZonaExcluida,
} from './types';

function esObjetoPlano(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function esParLimiteValido(pair: unknown): pair is LimiteHorizontalTuple {
  return (
    Array.isArray(pair) && pair.length === 2 &&
    typeof pair[0] === 'number' && typeof pair[1] === 'number'
  );
}

export function clonarCortesV(cortes: readonly CorteVertical[] | null | undefined): CorteVertical[] {
  return Array.isArray(cortes) && cortes.length > 0 ? structuredClone([...cortes]) : [];
}

export function clonarLimitesH(limH: LimitesHorizontalesMapa | null | undefined): LimitesHorizontalesMapa {
  return esObjetoPlano(limH) ? structuredClone(limH as LimitesHorizontalesMapa) : {};
}

export function clonarZonasExcluidas(zonas: readonly ZonaExcluida[] | null | undefined): ZonaExcluida[] {
  return Array.isArray(zonas) && zonas.length > 0 ? structuredClone([...zonas]) : [];
}

export function clonarLayoutIA(layoutIA: LayoutAutoDetectadoResponse | null | undefined): LayoutClonado {
  if (!layoutIA || typeof layoutIA !== 'object' || Array.isArray(layoutIA)) {
    return { cortesV: [], limitesH: {}, zonasExcluidas: [] };
  }
  return {
    cortesV: clonarCortesV(layoutIA.cortesV),
    limitesH: clonarLimitesH(layoutIA.limitesH),
    zonasExcluidas: clonarZonasExcluidas(layoutIA.zonasExcluidas),
  };
}

export function tieneLimitesHActivos(limH: LimitesHorizontalesMapa | null | undefined, altoPag?: number): boolean {
  if (!esObjetoPlano(limH)) return false;
  for (const pair of Object.values(limH)) {
    if (!esParLimiteValido(pair)) continue;
    const [yMin, yMax] = pair;
    if (yMin > 5) return true;
    if (typeof altoPag === 'number' && altoPag > 0 && altoPag - yMax > 5) return true;
  }
  return false;
}

function esMejorCandidato(dist: number, pagina: number, numObjetivo: number, mejorDist: number): boolean {
  return dist < mejorDist || (dist === mejorDist && pagina < numObjetivo);
}

function actualizarParidad(
  acc: { even: number | null; evenDist: number; odd: number | null; oddDist: number },
  p: number, num: number
): void {
  const dist = Math.abs(num - p);
  if (dist % 2 === 0 && esMejorCandidato(dist, p, num, acc.evenDist)) {
    acc.evenDist = dist;
    acc.even = p;
  } else if (dist % 2 !== 0 && esMejorCandidato(dist, p, num, acc.oddDist)) {
    acc.oddDist = dist;
    acc.odd = p;
  }
}

export function buscarPaginaReferenciaParidad(
  num: number, memoriaLayout: MemoriaLayoutLibro, filtroFn: (layout: LayoutPaginaGuardado | undefined) => boolean
): number | null {
  const acc = { even: null as number | null, evenDist: Infinity, odd: null as number | null, oddDist: Infinity };
  for (const rawKey of Object.keys(memoriaLayout)) {
    const p = Number(rawKey);
    if (Number.isFinite(p) && p !== num && filtroFn(memoriaLayout[rawKey])) {
      actualizarParidad(acc, p, num);
    }
  }
  return acc.even !== null ? acc.even : acc.odd;
}

export function calcularColumnaHeredada(
  sourceCol: LimiteHorizontalTuple | undefined, sourceAlto: number, curAlto: number
): LimiteHorizontalTuple | null {
  if (!esParLimiteValido(sourceCol)) return null;
  const topCut = sourceCol[0];
  const bottomMargin = sourceAlto > 0 ? Math.max(0, sourceAlto - sourceCol[1]) : 0;
  const bottomCut = curAlto > 0 ? Math.max(topCut + 15, curAlto - bottomMargin) : sourceCol[1];
  return [topCut, bottomCut];
}

function resolverAltoValido(primero: number | undefined, segundo: number, tercero = 0): number {
  return primero && primero > 0 ? primero : (segundo > 0 ? segundo : tercero);
}

export function heredarLimitesHDesdeReferencia(
  num: number, memoriaLayout: MemoriaLayoutLibro,
  cortesV: readonly CorteVertical[], altoDatosPagina: number, layoutActual?: LayoutPaginaGuardado
): LimitesHorizontalesMapa {
  const targetH = buscarPaginaReferenciaParidad(
    num, memoriaLayout, (l) => Boolean(l?.limitesH && tieneLimitesHActivos(l.limitesH, l.height))
  );
  const sourceLayout = targetH !== null ? memoriaLayout[targetH.toString()] : undefined;
  if (!sourceLayout?.limitesH) return {};
  const sourceH = sourceLayout.limitesH;
  const sourceAlto = resolverAltoValido(sourceLayout.height, altoDatosPagina);
  const curAlto = resolverAltoValido(layoutActual?.height, altoDatosPagina, sourceAlto);
  const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
  const res: LimitesHorizontalesMapa = {};
  for (let i = 0; i < numCols; i++) {
    const colKey = i.toString();
    const calc = calcularColumnaHeredada(sourceH[colKey] || sourceH['0'], sourceAlto, curAlto);
    if (calc) res[colKey] = calc;
  }
  return res;
}

export function resolverCortesVDesdeMemoria(
  num: number, clave: string, memoriaLayout: MemoriaLayoutLibro, yaConfigurado: boolean, usarAutoLayout: boolean
): CorteVertical[] {
  if (yaConfigurado) return clonarCortesV(memoriaLayout[clave]?.cortesV);
  if (usarAutoLayout) return [];
  const target = buscarPaginaReferenciaParidad(
    num, memoriaLayout, (l) => Boolean(l && Array.isArray(l.cortesV) && l.cortesV.length > 0)
  );
  return target !== null ? clonarCortesV(memoriaLayout[target.toString()]?.cortesV) : [];
}

function tieneLimitesHPropios(layout: LayoutPaginaGuardado | undefined): boolean {
  if (!layout?.limitesH || Object.keys(layout.limitesH).length === 0) return false;
  return Boolean(layout.limitesHManual || layout._autoDetectado || tieneLimitesHActivos(layout.limitesH, layout.height));
}

export function resolverLimitesHDesdeMemoria(
  num: number, clave: string, memoriaLayout: MemoriaLayoutLibro,
  cortesV: readonly CorteVertical[], altoDatosPagina: number, usarAutoLayout: boolean
): LimitesHorizontalesMapa {
  const layoutActual = memoriaLayout[clave];
  if (tieneLimitesHPropios(layoutActual)) return clonarLimitesH(layoutActual?.limitesH);
  if (num === 0 || usarAutoLayout) return clonarLimitesH(layoutActual?.limitesH);
  return heredarLimitesHDesdeReferencia(num, memoriaLayout, cortesV, altoDatosPagina, layoutActual);
}

export function normalizarLimitesHConAltoPagina(
  limitesH: LimitesHorizontalesMapa, cortesV: readonly CorteVertical[], altoPagina: number
): LimitesHorizontalesMapa {
  const res = clonarLimitesH(limitesH);
  const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
  for (let i = 0; i < numCols; i++) {
    const colKey = i.toString();
    const par = res[colKey];
    if (!esParLimiteValido(par)) {
      res[colKey] = [0, altoPagina];
    } else {
      const yMin = Math.max(0, Math.min(altoPagina - 15, par[0]));
      res[colKey] = [yMin, Math.max(yMin + 15, Math.min(altoPagina, par[1]))];
    }
  }
  return res;
}

export function calcularLimitesHInicializados(
  limitesH: LimitesHorizontalesMapa | null | undefined, cortesV: readonly CorteVertical[], altoPagina: number
): LimitesHorizontalesMapa {
  const prev0 = esParLimiteValido(limitesH?.['0']) ? limitesH['0'] : null;
  const res: LimitesHorizontalesMapa = {};
  const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
  for (let i = 0; i < numCols; i++) {
    res[i.toString()] = prev0 ? [prev0[0], prev0[1]] : [0, altoPagina];
  }
  return res;
}

export function construirLayoutsBloquePreRender(
  paginasAProcesar: readonly number[], memoriaLayout: MemoriaLayoutLibro, esTextoEscrito: boolean
): Record<string, LayoutClonado> {
  const layoutsPorPagina: Record<string, LayoutClonado> = {};
  if (esTextoEscrito) return layoutsPorPagina;
  for (const pIdx of paginasAProcesar) {
    const key = pIdx.toString();
    const lPag = memoriaLayout[key];
    if (!lPag) continue;
    layoutsPorPagina[key] = {
      cortesV: clonarCortesV(lPag.cortesV),
      limitesH: clonarLimitesH(lPag.limitesH),
      zonasExcluidas: clonarZonasExcluidas(lPag.zonasExcluidas),
    };
  }
  return layoutsPorPagina;
}

function resolverEscalaProyeccion(ctx: ContextoProyeccionPdf): number {
  const escala = Number.isFinite(ctx.escala) && ctx.escala > 0 ? ctx.escala : 1.5;
  const zoom = Number.isFinite(ctx.nivelZoom) && ctx.nivelZoom > 0 ? ctx.nivelZoom : 1.0;
  return Math.max(0.01, escala * zoom);
}

export function proyectarPdfACanvas(bboxPdf: PdfBBox, ctx: ContextoProyeccionPdf): RectCanvas {
  const sc = resolverEscalaProyeccion(ctx);
  const ox = ctx.originX ?? 0, oy = ctx.originY ?? 0;
  return {
    x: ox + bboxPdf[0] * sc,
    y: oy + bboxPdf[1] * sc,
    w: Math.max((bboxPdf[2] - bboxPdf[0]) * sc, 1),
    h: Math.max((bboxPdf[3] - bboxPdf[1]) * sc, 1),
  };
}

export function proyectarCanvasAPdf(rectVisual: RectCanvas, ctx: ContextoProyeccionPdf): PdfBBox {
  const sc = resolverEscalaProyeccion(ctx);
  const ox = ctx.originX ?? 0, oy = ctx.originY ?? 0;
  return [
    (rectVisual.x - ox) / sc,
    (rectVisual.y - oy) / sc,
    (rectVisual.x + rectVisual.w - ox) / sc,
    (rectVisual.y + rectVisual.h - oy) / sc,
  ];
}

export function proyectarBBoxPdfACanvas(bboxPdf: PdfBBox, ctx: ContextoProyeccionPdf): PdfBBox {
  const sc = resolverEscalaProyeccion(ctx);
  const ox = ctx.originX ?? 0, oy = ctx.originY ?? 0;
  return [ox + bboxPdf[0] * sc, oy + bboxPdf[1] * sc, ox + bboxPdf[2] * sc, oy + bboxPdf[3] * sc];
}
