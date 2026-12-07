import {
  leerContextoProyeccionPdfLegacy,
  leerMoverFigurasWin,
  traducirEditorLegacy,
} from '../../compat/moverFigurasLegacyHelpers';
import type {
  LayoutPaginaProyeccionLegacy,
  LimitesCanvasPdf,
  LiraPdfEditorUtilsApi,
  RectVisualPdf,
} from '../../compat/moverFigurasLegacyTypes';
import type { PdfBBox } from '../../types/bridge';
import {
  aplicarImanRotacion,
  calcularRectRedimensionado,
  clampEditor,
} from './pdfEditorUtilsPure';

interface ContextoEscalaOrigen {
  canvas: HTMLCanvasElement | null;
  memPag: LayoutPaginaProyeccionLegacy | null;
  datosPagina: { factor_zoom?: number; ancho_pagina_pdf?: number; alto_pagina_pdf?: number } | null;
  baseEscala: number;
  sc: number;
  originX: number;
  originY: number;
}

export function obtenerPaginaIdxEditor(): number {
  return leerContextoProyeccionPdfLegacy().paginaActual;
}

export function obtenerRutaPdfEditor(): string {
  const ruta = leerMoverFigurasWin()?.rutaPDFActual;
  return typeof ruta === 'string' && ruta ? ruta : '';
}

function resolverContextoEscalaOrigen(): ContextoEscalaOrigen {
  const ctx = leerContextoProyeccionPdfLegacy();
  const memPag = ctx.memoriaLayout ? ctx.memoriaLayout[ctx.paginaActual.toString()] ?? null : null;
  const baseEscala = memPag?.escala || ctx.datosPagina?.factor_zoom || 1.5;
  const sc = baseEscala * ctx.nivelZoomPDF;
  const originX = (ctx.wrapper?.offsetLeft || 0) + (ctx.canvas?.offsetLeft || 0);
  const originY = (ctx.wrapper?.offsetTop || 0) + (ctx.canvas?.offsetTop || 0);
  return { canvas: ctx.canvas, memPag, datosPagina: ctx.datosPagina, baseEscala, sc, originX, originY };
}

export function proyectarPdfACanvasEditor(bboxPdf: PdfBBox): RectVisualPdf {
  const ctxLegacy = leerContextoProyeccionPdfLegacy();
  if (ctxLegacy.calcRectCanvas) return ctxLegacy.calcRectCanvas(bboxPdf);
  const { sc, originX, originY } = resolverContextoEscalaOrigen();
  return {
    x: originX + bboxPdf[0] * sc,
    y: originY + bboxPdf[1] * sc,
    w: Math.max((bboxPdf[2] - bboxPdf[0]) * sc, 1),
    h: Math.max((bboxPdf[3] - bboxPdf[1]) * sc, 1),
  };
}

export function proyectarCanvasAPdfEditor(rectVisual: RectVisualPdf): PdfBBox {
  const ctxLegacy = leerContextoProyeccionPdfLegacy();
  if (ctxLegacy.pdfRectFromCanvas) return ctxLegacy.pdfRectFromCanvas(rectVisual);
  const { sc, originX, originY } = resolverContextoEscalaOrigen();
  return [
    (rectVisual.x - originX) / sc,
    (rectVisual.y - originY) / sc,
    (rectVisual.x + rectVisual.w - originX) / sc,
    (rectVisual.y + rectVisual.h - originY) / sc,
  ];
}

export function proyectarPuntoCanvasAPdfEditor(pxCanvas: number, pyCanvas: number): [number, number] {
  const { sc, originX, originY } = resolverContextoEscalaOrigen();
  return [(pxCanvas - originX) / sc, (pyCanvas - originY) / sc];
}

export function obtenerLimitesPaginaCanvasEditor(): LimitesCanvasPdf {
  const { canvas, memPag, datosPagina, baseEscala, sc, originX, originY } = resolverContextoEscalaOrigen();
  const anchoPdf = memPag?.width || datosPagina?.ancho_pagina_pdf || (canvas?.width || 600) / baseEscala;
  const altoPdf = memPag?.height || datosPagina?.alto_pagina_pdf || (canvas?.height || 800) / baseEscala;
  return {
    minX: originX,
    minY: originY,
    maxX: originX + anchoPdf * sc,
    maxY: originY + altoPdf * sc,
  };
}

export function construirApiPdfEditorUtils(): LiraPdfEditorUtilsApi {
  return {
    clamp: clampEditor,
    txt: traducirEditorLegacy,
    obtenerPaginaIdx: obtenerPaginaIdxEditor,
    obtenerRutaPdf: obtenerRutaPdfEditor,
    proyectarPdfACanvas: proyectarPdfACanvasEditor,
    proyectarCanvasAPdf: proyectarCanvasAPdfEditor,
    proyectarPuntoCanvasAPdf: proyectarPuntoCanvasAPdfEditor,
    obtenerLimitesPaginaCanvas: obtenerLimitesPaginaCanvasEditor,
    calcularRectRedimensionado,
    aplicarImanRotacion,
  };
}
