export interface Punto2DFigura { x: number; y: number; }
export interface RectFiguraPreview { x: number; y: number; w: number; h: number; }
export interface RectAnclaPopover { left: number; top: number; right: number; }
export interface PosicionPopoverEstilo { left: number; top: number; centered: boolean; }
export interface CambiosEstiloFigura { color_borde?: string; color_relleno?: string; grosor?: number; }
export interface ContextoEstiloFiguraActual {
  tipoFigura?: string;
  colorBordeActual: string;
  colorRellenoActual: string;
  sinRellenoActual: boolean;
  grosorActual: number;
}
export interface EstiloFiguraResuelto { colorBorde: string; rellenoParam: string; grosor: number; }

export function calcularPuntoSnapFlecha(
  startX: number, startY: number, curX: number, curY: number, shiftKey: boolean
): Punto2DFigura {
  if (!shiftKey) return { x: curX, y: curY };
  const dx = curX - startX;
  const dy = curY - startY;
  const dist = Math.hypot(dx, dy);
  const snap = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: startX + dist * Math.cos(snap), y: startY + dist * Math.sin(snap) };
}

export function calcularRectPreviewForma(
  startX: number, startY: number, currentX: number, currentY: number, tipo: string, shiftKey: boolean
): RectFiguraPreview {
  let w = currentX - startX;
  let h = currentY - startY;
  if (shiftKey && tipo !== 'crop_img') {
    const lado = Math.max(Math.abs(w), Math.abs(h));
    w = (w >= 0 ? 1 : -1) * lado;
    h = (h >= 0 ? 1 : -1) * lado;
  }
  return {
    x: w >= 0 ? startX : startX + w,
    y: h >= 0 ? startY : startY + h,
    w: Math.abs(w),
    h: Math.abs(h),
  };
}

export function calcularPosicionPopoverEstilo(
  targetRect: RectAnclaPopover | null, popW: number, popH: number, viewportW: number, viewportH: number
): PosicionPopoverEstilo {
  if (!targetRect) return { left: 0, top: 100, centered: true };
  let left = targetRect.right + 12;
  let top = targetRect.top;
  if (left + popW > viewportW - 12) left = Math.max(12, targetRect.left - popW - 12);
  if (top + popH > viewportH - 12) top = Math.max(12, viewportH - popH - 12);
  return { left: Math.round(left), top: Math.round(top), centered: false };
}

export function obtenerNombreTipoFigura(
  tipoFigura: string | undefined, traductor: (key: string, fallback: string) => string
): string {
  if (tipoFigura === 'arrow') return traductor('ttl-figura-flecha', 'Flecha');
  if (tipoFigura === 'circle') return traductor('ttl-figura-circulo', 'Círculo / Óvalo');
  return traductor('ttl-figura-rect', 'Rectángulo');
}

function resolverGrosorFigura(nuevoGrosor: number | undefined, grosorActual: number): number {
  if (nuevoGrosor !== undefined && Number.isFinite(nuevoGrosor) && nuevoGrosor > 0) return nuevoGrosor;
  return Number.isFinite(grosorActual) && grosorActual > 0 ? grosorActual : 2;
}

export function resolverEstiloFiguraCambios(
  ctx: ContextoEstiloFiguraActual, cambios: CambiosEstiloFigura
): EstiloFiguraResuelto {
  const colorBorde = cambios.color_borde !== undefined ? cambios.color_borde : ctx.colorBordeActual;
  let rellenoParam = colorBorde;
  if (ctx.tipoFigura !== 'arrow') {
    rellenoParam = cambios.color_relleno !== undefined
      ? cambios.color_relleno
      : (ctx.sinRellenoActual ? 'none' : ctx.colorRellenoActual);
  }
  return { colorBorde, rellenoParam, grosor: resolverGrosorFigura(cambios.grosor, ctx.grosorActual) };
}
