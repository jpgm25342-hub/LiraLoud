import type { PalabraPdf } from '../../core/runtime/visorRuntimeTypes';
import type { PdfBBox } from '../../types/bridge';
import type { CorteVertical, CorteVerticalObjeto, LimitesHorizontalesMapa, ZonaExcluida } from '../pdf/types';
import type { HitCorteV, HitLimiteH, RectVisibleCanvas, ResultadoInteraccionZona } from './types';

export function hexToRGBA(hex: string, alpha: number): string {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function normalizarObjCorteV(cv: unknown, altoPagina: number): { x: number; yMin: number; yMax: number } {
  if (typeof cv === 'object' && cv !== null) {
    const obj = cv as Partial<CorteVerticalObjeto>;
    const x = typeof obj.x === 'number' ? obj.x : Number(obj.x);
    return { x, yMin: typeof obj.yMin === 'number' ? obj.yMin : 0, yMax: typeof obj.yMax === 'number' ? obj.yMax : altoPagina };
  }
  return { x: Number(cv), yMin: 0, yMax: altoPagina };
}

export function calcularAnchoKaraoke(
  anchoTotal: number, modoLlenado: boolean, subI: number, subT: number, progreso: number
): number {
  if (!modoLlenado) return anchoTotal;
  const safeSubT = subT > 0 ? subT : 1;
  const paso = anchoTotal / safeSubT;
  return (subI * paso) + (paso * progreso);
}

function evaluarCorteVEnPunto(
  x: number, y: number, z: number, vis: RectVisibleCanvas, cv: CorteVertical, index: number, altoPagina: number
): HitCorteV | null {
  const obj = normalizarObjCorteV(cv, altoPagina);
  if (Math.abs(x - obj.x * z) >= 18) return null;
  const y0Vis = Math.max(vis.minY, obj.yMin * z);
  const y1Vis = Math.min(vis.maxY, obj.yMax * z);
  if (Math.abs(y - y0Vis) < 16) return { tipo: 'V_TOP', index, cursor: 'row-resize' };
  if (Math.abs(y - y1Vis) < 16) return { tipo: 'V_BOTTOM', index, cursor: 'row-resize' };
  return (y >= y0Vis - 5 && y <= y1Vis + 5) ? { tipo: 'V', index, cursor: 'col-resize' } : null;
}

export function detectarHitCorteV(
  x: number, y: number, z: number, vis: RectVisibleCanvas, cortesV: readonly CorteVertical[], altoPagina: number
): HitCorteV | null {
  for (let i = 0; i < cortesV.length; i++) {
    const hit = evaluarCorteVEnPunto(x, y, z, vis, cortesV[i], i, altoPagina);
    if (hit) return hit;
  }
  return null;
}

function evaluarLimiteHColumna(
  x: number, y: number, z: number, vis: RectVisibleCanvas, x0Col: number, x1Col: number, limits: readonly [number, number], colKey: string
): HitLimiteH | null {
  const xMinVis = Math.max(x0Col * z, vis.minX);
  const xMaxVis = Math.min(x1Col * z, vis.maxX);
  if (xMaxVis <= xMinVis || x < xMinVis - 10 || x > xMaxVis + 10) return null;
  const yTopVis = Math.max(vis.minY, limits[0] * z);
  const yBotVis = Math.min(vis.maxY, limits[1] * z);
  const handleTopY = Math.max(vis.minY, Math.min(vis.maxY - 20, yTopVis - 10));
  const handleBotY = Math.min(vis.maxY - 20, Math.max(vis.minY, yBotVis - 10));
  if (Math.abs(y - yTopVis) < 18 || Math.abs(y - (handleTopY + 10)) < 22) return { tipo: 'H', colKey, cual: 0 };
  if (Math.abs(y - yBotVis) < 18 || Math.abs(y - (handleBotY + 10)) < 22) return { tipo: 'H', colKey, cual: 1 };
  return null;
}

export function detectarHitLimiteH(
  x: number, y: number, z: number, vis: RectVisibleCanvas, cortesV: readonly CorteVertical[], limitesH: LimitesHorizontalesMapa, anchoPagina: number
): HitLimiteH | null {
  const sortedV = [0, ...cortesV.map((c) => normalizarObjCorteV(c, 0).x).sort((a, b) => a - b), anchoPagina];
  const numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
  for (let i = 0; i < numCols; i++) {
    const colKey = i.toString();
    const limits = limitesH[colKey];
    if (!limits) continue;
    const hit = evaluarLimiteHColumna(x, y, z, vis, sortedV[i], sortedV[i + 1], limits, colKey);
    if (hit) return hit;
  }
  return null;
}

function puntoDentroDeCajaPdf(px: number, py: number, zBox: ZonaExcluida | undefined): boolean {
  if (!zBox || zBox.length < 4) return false;
  const [x0, x1] = [Math.min(zBox[0], zBox[2]), Math.max(zBox[0], zBox[2])];
  const [y0, y1] = [Math.min(zBox[1], zBox[3]), Math.max(zBox[1], zBox[3])];
  return px >= x0 && px <= x1 && py >= y0 && py <= y1;
}

export function buscarIndiceZonaExcluidaEnPunto(pdfX: number, pdfY: number, zonas: readonly ZonaExcluida[]): number {
  if (!Array.isArray(zonas)) return -1;
  for (let i = zonas.length - 1; i >= 0; i--) {
    if (puntoDentroDeCajaPdf(pdfX, pdfY, zonas[i])) return i;
  }
  return -1;
}

function resolverHandleYCursors(
  vEdge: string, hEdge: string, enX: boolean, enY: boolean
): { tipo: 'resize'; handle: string; cursor: string } | null {
  if (vEdge && hEdge) {
    const handle = vEdge + hEdge;
    return { tipo: 'resize', handle, cursor: handle === 'nw' || handle === 'se' ? 'nwse-resize' : 'nesw-resize' };
  }
  if (vEdge && enX) return { tipo: 'resize', handle: vEdge, cursor: 'ns-resize' };
  if (hEdge && enY) return { tipo: 'resize', handle: hEdge, cursor: 'ew-resize' };
  return null;
}

export function detectarHandleResizeZona(
  xCanvas: number, yCanvas: number, bx0: number, by0: number, bx1: number, by1: number, tol: number
): { tipo: 'resize'; handle: string; cursor: string } | null {
  const vEdge = Math.abs(yCanvas - by0) <= tol ? 'n' : (Math.abs(yCanvas - by1) <= tol ? 's' : '');
  const hEdge = Math.abs(xCanvas - bx0) <= tol ? 'w' : (Math.abs(xCanvas - bx1) <= tol ? 'e' : '');
  return resolverHandleYCursors(vEdge, hEdge, xCanvas >= bx0 - tol && xCanvas <= bx1 + tol, yCanvas >= by0 - tol && yCanvas <= by1 + tol);
}

function esPuntoDentroInteriorZona(
  xCanvas: number, yCanvas: number, bx0: number, by0: number, bx1: number, by1: number, tol: number
): boolean {
  return xCanvas > bx0 + tol && xCanvas < bx1 - tol && yCanvas > by0 + tol && yCanvas < by1 - tol;
}

function evaluarInteraccionZonaIndividual(
  i: number, xCanvas: number, yCanvas: number, zBox: ZonaExcluida, z: number, tol: number
): ResultadoInteraccionZona | null {
  const [bx0, bx1] = [Math.min(zBox[0], zBox[2]) * z, Math.max(zBox[0], zBox[2]) * z];
  const [by0, by1] = [Math.min(zBox[1], zBox[3]) * z, Math.max(zBox[1], zBox[3]) * z];
  const distBtn = Math.hypot(xCanvas - (bx1 - 11), yCanvas - (by0 + 11));
  if (bx1 - bx0 >= 24 && by1 - by0 >= 18 && distBtn <= 13) return { index: i, tipo: 'delete', cursor: 'pointer' };
  const resize = detectarHandleResizeZona(xCanvas, yCanvas, bx0, by0, bx1, by1, tol);
  if (resize) return { index: i, ...resize };
  return esPuntoDentroInteriorZona(xCanvas, yCanvas, bx0, by0, bx1, by1, tol)
    ? { index: i, tipo: 'move', handle: 'move', cursor: 'move' } : null;
}

export function evaluarInteraccionZonaExcluida(
  xCanvas: number, yCanvas: number, z: number, zonas: readonly ZonaExcluida[], tol = 8
): ResultadoInteraccionZona | null {
  if (!Array.isArray(zonas)) return null;
  for (let i = zonas.length - 1; i >= 0; i--) {
    const zBox = zonas[i];
    if (!zBox || zBox.length < 4) continue;
    const inter = evaluarInteraccionZonaIndividual(i, xCanvas, yCanvas, zBox, z, tol);
    if (inter) return inter;
  }
  return null;
}

function calcularCajaResizeZona(
  minX: number, minY: number, maxX: number, maxY: number, handle: string, dx: number, dy: number, maxPdfW: number, maxPdfH: number
): PdfBBox {
  const nx0 = handle.includes('w') ? Math.max(0, Math.min(maxX - 8, minX + dx)) : minX;
  const nx1 = handle.includes('e') ? Math.max(minX + 8, Math.min(maxPdfW, maxX + dx)) : maxX;
  const ny0 = handle.includes('n') ? Math.max(0, Math.min(maxY - 8, minY + dy)) : minY;
  const ny1 = handle.includes('s') ? Math.max(minY + 8, Math.min(maxPdfH, maxY + dy)) : maxY;
  return [nx0, ny0, nx1, ny1];
}

export function calcularNuevaCajaArrastreZona(
  origBox: PdfBBox, tipo: 'move' | 'resize', handle: string, dx: number, dy: number, maxPdfW: number, maxPdfH: number
): PdfBBox {
  const [minX, maxX] = [Math.min(origBox[0], origBox[2]), Math.max(origBox[0], origBox[2])];
  const [minY, maxY] = [Math.min(origBox[1], origBox[3]), Math.max(origBox[1], origBox[3])];
  if (tipo === 'move') {
    const [bw, bh] = [maxX - minX, maxY - minY];
    const [nx, ny] = [Math.max(0, Math.min(maxPdfW - bw, minX + dx)), Math.max(0, Math.min(maxPdfH - bh, minY + dy))];
    return [nx, ny, nx + bw, ny + bh];
  }
  return tipo === 'resize' ? calcularCajaResizeZona(minX, minY, maxX, maxY, handle, dx, dy, maxPdfW, maxPdfH) : [minX, minY, maxX, maxY];
}

function distanciaEnBBox(x: number, y: number, z: number, bbox: PdfBBox): number | null {
  const [bx0, bx1, by0, by1] = [bbox[0] * z, bbox[2] * z, bbox[1] * z, bbox[3] * z];
  if (x < bx0 || x > bx1 || y < by0 || y > by1) return null;
  const dist = Math.hypot(x - (bx0 + bx1) / 2, y - (by0 + by1) / 2);
  return dist < 50 ? dist : null;
}

export function buscarPalabraHoverEnPunto(x: number, y: number, z: number, palabras: readonly PalabraPdf[]): PalabraPdf | null {
  if (!Array.isArray(palabras)) return null;
  let mejor: PalabraPdf | null = null;
  let distMin = 9999;
  for (const p of palabras) {
    if (!p?.bbox) continue;
    const d = distanciaEnBBox(x, y, z, p.bbox);
    if (d !== null && d < distMin) { distMin = d; mejor = p; }
  }
  return mejor;
}
