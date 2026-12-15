import type { TabExtraccionTipo } from '../../core/runtime/capturaTypes';

export interface CajaRectInput {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CanvasRectInput extends CajaRectInput {
  width: number;
  height: number;
}

export interface RecorteCanvasResultado {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SVG_FALLBACK_RAW =
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="90" viewBox="0 0 300 90">' +
  '<rect width="300" height="90" fill="var(--ui-card)" stroke="var(--ui-divider)" stroke-width="1.5" rx="6"/>' +
  '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="600" fill="#0284c7">' +
  'Diagrama Conceptual: Flujo de Aprendizaje</text></svg>';

export function calcularInterseccionRecorteCanvas(
  boxRect: CajaRectInput,
  canvasRect: CanvasRectInput,
  canvasWidth: number,
  canvasHeight: number
): RecorteCanvasResultado | null {
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return null;
  if (canvasWidth <= 0 || canvasHeight <= 0) return null;

  const intersectLeft = Math.max(boxRect.left, canvasRect.left);
  const intersectTop = Math.max(boxRect.top, canvasRect.top);
  const intersectRight = Math.min(boxRect.right, canvasRect.right);
  const intersectBottom = Math.min(boxRect.bottom, canvasRect.bottom);

  const intersectW = intersectRight - intersectLeft;
  const intersectH = intersectBottom - intersectTop;
  if (intersectW < 5 || intersectH < 5) return null;

  const scaleX = canvasWidth / canvasRect.width;
  const scaleY = canvasHeight / canvasRect.height;
  return {
    x: (intersectLeft - canvasRect.left) * scaleX,
    y: (intersectTop - canvasRect.top) * scaleY,
    w: intersectW * scaleX,
    h: intersectH * scaleY,
  };
}

export function generarSvgFallbackMiniatura(): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SVG_FALLBACK_RAW)}`;
}

export function resolverSrcImagenCapturaPure(
  item?: { data_url?: string; img_src?: string } | null
): string {
  if (item?.data_url && String(item.data_url).startsWith('data:image')) {
    return item.data_url;
  }
  if (item?.img_src && String(item.img_src).startsWith('data:image')) {
    return item.img_src;
  }
  return generarSvgFallbackMiniatura();
}

export function clasificarVisibilidadTarjetaPorTab(
  esCaptura: boolean,
  tabActual: TabExtraccionTipo
): 'flex' | 'block' | 'none' {
  if (tabActual === 'todas') return esCaptura ? 'flex' : 'block';
  if (tabActual === 'textos') return esCaptura ? 'none' : 'block';
  if (tabActual === 'capturas') return esCaptura ? 'flex' : 'none';
  return 'none';
}

export function formatearEtiquetaPaginaCaptura(
  paginaIdx: number | null | undefined,
  prefijo = 'Página'
): string {
  if (typeof paginaIdx !== 'number' || !Number.isFinite(paginaIdx)) return '';
  return `${prefijo} ${Math.max(1, Math.trunc(paginaIdx) + 1)}`;
}

export function normalizarTituloCaptura(
  tituloRaw: string | null | undefined,
  fallback = 'Captura'
): string {
  const limpio = typeof tituloRaw === 'string' ? tituloRaw.trim() : '';
  return limpio.length > 0 ? limpio : fallback;
}

export function filtrarListaPorTabPure<T extends { esCaptura: boolean }>(
  items: ReadonlyArray<T>,
  tabActual: TabExtraccionTipo
): T[] {
  if (tabActual === 'todas') return [...items];
  if (tabActual === 'textos') return items.filter((item) => !item.esCaptura);
  if (tabActual === 'capturas') return items.filter((item) => item.esCaptura);
  return [...items];
}

export function calcularContadoresExtraccionPure(
  numTextos: number,
  numCapturas: number
): { todas: number; textos: number; capturas: number } {
  const textos = Number.isFinite(numTextos) && numTextos > 0 ? Math.trunc(numTextos) : 0;
  const capturas = Number.isFinite(numCapturas) && numCapturas > 0 ? Math.trunc(numCapturas) : 0;
  return { todas: textos + capturas, textos, capturas };
}
