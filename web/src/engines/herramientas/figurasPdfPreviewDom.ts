import { calcularPuntoSnapFlecha, calcularRectPreviewForma } from './figurasPdfPure';

const PREVIEW_ID = 'figura-preview-overlay';
const SVG_NS = 'http://www.w3.org/2000/svg';
const MARKER_ID = 'arrow-marker-preview-live';

export interface EstiloPreviewFigura { colorBorde: string; colorRelleno: string; grosor: number; }
export type ResultadoPreviewFigura =
  | { startX: number; startY: number; currentX: number; currentY: number }
  | { x: number; y: number; w: number; h: number };

export function asegurarPreviewFigura(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let prev = document.getElementById(PREVIEW_ID);
  if (!prev) {
    prev = document.createElement('div');
    prev.id = PREVIEW_ID;
    prev.className = 'figura-preview-overlay';
    document.getElementById('visor-container')?.appendChild(prev);
  }
  return prev;
}

export function removerPreviewFigura(): void {
  if (typeof document !== 'undefined') document.getElementById(PREVIEW_ID)?.remove();
}

function crearSvgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function crearSvgFlechaPreview(
  startX: number, startY: number, endX: number, endY: number, colorBorde: string, grosor: number
): SVGElement {
  const svg = crearSvgEl('svg', {});
  Object.assign(svg.style, { width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' });
  const defs = crearSvgEl('defs', {});
  const marker = crearSvgEl('marker', {
    id: MARKER_ID, viewBox: '0 0 10 10', refX: '7', refY: '5',
    markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse',
  });
  marker.appendChild(crearSvgEl('path', { d: 'M 0 1.5 L 8 5 L 0 8.5 z', fill: colorBorde }));
  defs.appendChild(marker);
  const line = crearSvgEl('line', {
    x1: String(startX), y1: String(startY), x2: String(endX), y2: String(endY),
    stroke: colorBorde, 'stroke-width': String(grosor),
    'marker-end': `url(#${MARKER_ID})`, 'stroke-linecap': 'round',
  });
  svg.append(defs, line);
  return svg;
}

function aplicarEstiloPreviewForma(prev: HTMLElement, tipo: string, estilo: EstiloPreviewFigura): void {
  if (tipo === 'crop_img') {
    Object.assign(prev.style, { border: '2px dashed var(--ui-hover-ink)', backgroundColor: 'var(--ui-active-tint)', borderRadius: '2px' });
    return;
  }
  Object.assign(prev.style, {
    border: `${estilo.grosor}px solid ${estilo.colorBorde}`,
    backgroundColor: estilo.colorRelleno === 'none' ? 'transparent' : estilo.colorRelleno,
    borderRadius: tipo === 'circle' ? '50%' : '2px',
  });
}

export function actualizarPreviewFigura(
  startX: number, startY: number, currentX: number, currentY: number,
  tipo: string, shiftKey: boolean, estilo: EstiloPreviewFigura
): ResultadoPreviewFigura | null {
  const prev = asegurarPreviewFigura();
  if (!prev) return null;
  if (tipo === 'arrow') {
    const snapped = calcularPuntoSnapFlecha(startX, startY, currentX, currentY, shiftKey);
    Object.assign(prev.style, {
      border: 'none', backgroundColor: 'transparent', borderRadius: '0',
      left: '0px', top: '0px', width: '100%', height: '100%', display: 'block',
    });
    prev.replaceChildren(crearSvgFlechaPreview(startX, startY, snapped.x, snapped.y, estilo.colorBorde, estilo.grosor));
    return { startX, startY, currentX: snapped.x, currentY: snapped.y };
  }
  prev.replaceChildren();
  const rect = calcularRectPreviewForma(startX, startY, currentX, currentY, tipo, shiftKey);
  Object.assign(prev.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px`, display: 'block' });
  aplicarEstiloPreviewForma(prev, tipo, estilo);
  return rect;
}
