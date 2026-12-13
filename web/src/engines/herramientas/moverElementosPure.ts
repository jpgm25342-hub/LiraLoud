import type {
  ElementoPdfMover,
  RectVisualPdf,
  SeleccionPendienteMover,
  TipoElementoPdfMover,
} from '../../core/runtime/moverFigurasTypes';
import { clampEditor } from './pdfEditorUtilsPure';

const TIPOS_MOVER_VALIDOS = new Set<string>(['imagen', 'freetext', 'figura']);

export function esTipoElementoMoverValido(el: unknown): el is ElementoPdfMover {
  if (!el || typeof el !== 'object') return false;
  const tipo = (el as { tipo?: unknown }).tipo;
  return typeof tipo === 'string' && TIPOS_MOVER_VALIDOS.has(tipo);
}

function esCandidatoSeleccionValido(el: ElementoPdfMover, tipo: TipoElementoPdfMover): boolean {
  return el.tipo === tipo && Array.isArray(el.bbox) && el.bbox.length >= 4;
}

function calcularDistanciaCandidato(el: ElementoPdfMover, pendiente: SeleccionPendienteMover): number {
  const pb = pendiente.bbox;
  const dist =
    Array.isArray(pb) && pb.length >= 4
      ? Math.abs(el.bbox[0] - pb[0]) +
        Math.abs(el.bbox[1] - pb[1]) +
        Math.abs(el.bbox[2] - pb[2]) +
        Math.abs(el.bbox[3] - pb[3])
      : 999999;
  const bonusXref = pendiente.xref && el.xref === pendiente.xref ? -0.5 : 0;
  return dist + bonusXref;
}

function buscarFallbackId(elementos: readonly ElementoPdfMover[], fallbackId: string | null): string | null {
  if (!fallbackId) return null;
  return elementos.some((el) => el.id === fallbackId) ? fallbackId : null;
}

export function resolverMejorCandidatoSeleccion(
  elementos: readonly ElementoPdfMover[],
  pendiente: SeleccionPendienteMover | null,
  fallbackId: string | null
): string | null {
  if (!pendiente) return buscarFallbackId(elementos, fallbackId);
  let mejor: ElementoPdfMover | null = null;
  let mejorDist = Infinity;
  for (const el of elementos) {
    if (!esCandidatoSeleccionValido(el, pendiente.tipo)) continue;
    const score = calcularDistanciaCandidato(el, pendiente);
    if (score < mejorDist) { mejorDist = score; mejor = el; }
  }
  return mejor ? mejor.id : null;
}

export function calcularDeltaMaximoRect(orig: RectVisualPdf, actual: RectVisualPdf): number {
  return Math.max(
    Math.abs(actual.x - orig.x),
    Math.abs(actual.y - orig.y),
    Math.abs(actual.w - orig.w),
    Math.abs(actual.h - orig.h)
  );
}

export function calcularPosicionBadgeAngulo(
  clientX: number | undefined,
  clientY: number | undefined,
  boxRect: { left: number; top: number; width: number } | null,
  viewportW: number,
  viewportH: number
): { left: number; top: number } {
  let left = 20;
  let top = 20;
  if (typeof clientX === 'number' && typeof clientY === 'number') {
    left = clientX + 16;
    top = clientY - 28;
  } else if (boxRect) {
    left = boxRect.left + boxRect.width / 2 - 20;
    top = Math.max(10, boxRect.top - 32);
  }
  return {
    left: clampEditor(left, 8, Math.max(8, viewportW - 70)),
    top: clampEditor(top, 8, Math.max(8, viewportH - 36)),
  };
}

export function esAtajoDeshacerMover(e: {
  ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean; key?: string;
}): boolean {
  const esUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey;
  return Boolean(esUndo && e.key && e.key.toLowerCase() === 'z');
}
