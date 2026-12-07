import type {
  LimitesCanvasPdf,
  OpcionesImanRotacion,
  OperacionRedimensionadoPdf,
  RectVisualPdf,
  ResultadoSnapRotacion,
} from '../../compat/moverFigurasLegacyTypes';

const ANGULOS_SNAP_CARDINALES = [0, 90, 180, 270, 360];
const TOLERANCIA_SNAP_ROTACION = 4;
const ESQUINAS_RESIZE = new Set(['nw', 'ne', 'sw', 'se']);

export function clampEditor(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizarDeltaAngulo(delta: number): number {
  let d = Number(delta) || 0;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function ajustarDimensionesProporcionales(
  initW: number, initH: number, aspect: number, maxAvailW: number, maxAvailH: number, minPx: number
): { newW: number; newH: number } {
  let newW = initW;
  let newH = initH;
  if (newW > maxAvailW) { newW = maxAvailW; newH = newW / aspect; }
  if (newH > maxAvailH) { newH = maxAvailH; newW = newH * aspect; }
  if (newW < minPx) { newW = minPx; newH = Math.max(minPx, newW / aspect); }
  if (newH < minPx) { newH = minPx; newW = Math.max(minPx, newH * aspect); }
  return { newW, newH };
}

function calcularEjeProporcional(
  origin: number, size: number, delta: number, minB: number, maxB: number, esInicio: boolean
): { anchor: number; raw: number; maxAvail: number } {
  if (esInicio) {
    const anchor = origin + size;
    return { anchor, raw: size - delta, maxAvail: anchor - minB };
  }
  return { anchor: origin, raw: size + delta, maxAvail: maxB - origin };
}

function calcularRectProporcional(
  o: RectVisualPdf, b: LimitesCanvasPdf, dir: string, dx: number, dy: number, minPx: number
): { x0: number; y0: number; x1: number; y1: number } {
  const aspect = o.w / Math.max(1, o.h);
  const esOeste = dir.includes('w');
  const esNorte = dir.includes('n');
  const ejeX = calcularEjeProporcional(o.x, o.w, dx, b.minX, b.maxX, esOeste);
  const ejeY = calcularEjeProporcional(o.y, o.h, dy, b.minY, b.maxY, esNorte);
  const scale = Math.max(Math.max(minPx, ejeX.raw) / Math.max(1, o.w), Math.max(minPx, ejeY.raw) / Math.max(1, o.h));
  const { newW, newH } = ajustarDimensionesProporcionales(
    o.w * scale, (o.w * scale) / aspect, aspect, ejeX.maxAvail, ejeY.maxAvail, minPx
  );
  return {
    x0: esOeste ? ejeX.anchor - newW : ejeX.anchor,
    x1: esOeste ? ejeX.anchor : ejeX.anchor + newW,
    y0: esNorte ? ejeY.anchor - newH : ejeY.anchor,
    y1: esNorte ? ejeY.anchor : ejeY.anchor + newH,
  };
}

function calcularRectLibre(
  o: RectVisualPdf, b: LimitesCanvasPdf, dir: string, dx: number, dy: number, minPx: number
): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = o.x;
  let y0 = o.y;
  let x1 = o.x + o.w;
  let y1 = o.y + o.h;
  if (dir.includes('w')) x0 = clampEditor(o.x + dx, b.minX, x1 - minPx);
  if (dir.includes('e')) x1 = clampEditor(o.x + o.w + dx, x0 + minPx, b.maxX);
  if (dir.includes('n')) y0 = clampEditor(o.y + dy, b.minY, y1 - minPx);
  if (dir.includes('s')) y1 = clampEditor(o.y + o.h + dy, y0 + minPx, b.maxY);
  return { x0, y0, x1, y1 };
}

export function calcularRectRedimensionado(
  op: OperacionRedimensionadoPdf, clientX: number, clientY: number, shiftKey: boolean, minPx = 8
): RectVisualPdf {
  const dx = clientX - op.startClientX;
  const dy = clientY - op.startClientY;
  const esEsquina = ESQUINAS_RESIZE.has(op.handle);
  const { x0, y0, x1, y1 } =
    shiftKey && esEsquina
      ? calcularRectProporcional(op.origRect, op.bounds, op.handle, dx, dy, minPx)
      : calcularRectLibre(op.origRect, op.bounds, op.handle, dx, dy, minPx);
  return { x: x0, y: y0, w: Math.max(minPx, x1 - x0), h: Math.max(minPx, y1 - y0) };
}

function calcularSnapShift(base: number, delta: number, pasoShift: number): ResultadoSnapRotacion {
  const totalShift = Math.round((base + delta) / pasoShift) * pasoShift;
  const deltaSnap = normalizarDeltaAngulo(totalShift - base);
  return { delta: Math.round(deltaSnap * 10) / 10, total: ((totalShift % 360) + 360) % 360, snapped: true };
}

function calcularSnapCardinal(base: number, delta: number, tolerancia: number): ResultadoSnapRotacion | null {
  const totalRaw = (((base + delta) % 360) + 360) % 360;
  const objetivo = ANGULOS_SNAP_CARDINALES.find((ang) => Math.abs(totalRaw - ang) <= tolerancia);
  if (typeof objetivo !== 'number') return null;
  const totalSnap = objetivo % 360;
  const deltaSnap = normalizarDeltaAngulo(totalSnap - base);
  return { delta: Math.round(deltaSnap * 10) / 10, total: totalSnap, snapped: true };
}

export function aplicarImanRotacion(
  deltaGrados: number, anguloBase = 0, opciones: OpcionesImanRotacion = {}
): ResultadoSnapRotacion {
  const base = (((Number(anguloBase) || 0) % 360) + 360) % 360;
  const delta = normalizarDeltaAngulo(deltaGrados);
  const pasoShift = Number(opciones.pasoShift) || 15;
  const tolerancia = typeof opciones.tolerancia === 'number' ? opciones.tolerancia : TOLERANCIA_SNAP_ROTACION;

  if (opciones.shiftKey) return calcularSnapShift(base, delta, pasoShift);
  const snapCardinal = calcularSnapCardinal(base, delta, tolerancia);
  if (snapCardinal) return snapCardinal;

  const deltaRedondeado = Math.round(delta * 10) / 10;
  const totalNorm = (((base + deltaRedondeado) % 360) + 360) % 360;
  return { delta: deltaRedondeado, total: Math.round(totalNorm * 10) / 10, snapped: false };
}
