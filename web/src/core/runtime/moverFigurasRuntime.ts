import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers de solo lectura e invocación sobre `window` y DOM para
 * `pdfEditorUtils`, `moverElementos*` y `figurasPdf*`. Prohibido asignar en `window.*`.
 */
import type { PdfBBox } from '../../types/bridge';
import type {
  DatosPaginaProyeccionLegacy, ElementoPdfMover, LayoutPaginaProyeccionLegacy,
  MoverFigurasLegacyWindowView, RectVisualPdf, TipoFiguraPdf,
} from './moverFigurasTypes';

export interface ContextoProyeccionPdfLegacy {
  wrapper: HTMLElement | null; canvas: HTMLCanvasElement | null;
  memoriaLayout: Record<string, LayoutPaginaProyeccionLegacy> | null;
  datosPagina: DatosPaginaProyeccionLegacy | null; nivelZoomPDF: number; paginaActual: number;
  calcRectCanvas?: (bboxPdf: PdfBBox) => RectVisualPdf; pdfRectFromCanvas?: (rectVisual: RectVisualPdf) => PdfBBox;
}

export interface EstadoEstiloFigurasLegacy {
  tipoFiguraSeleccionada: TipoFiguraPdf; colorBordeFigura: string;
  colorRellenoFigura: string; grosorBordeFigura: number;
}

const runtimeView = crearVistaRuntime<MoverFigurasLegacyWindowView>();
export function leerMoverFigurasWin(): MoverFigurasLegacyWindowView | null {
  return runtimeView;
}
function leerNumFinito(val: unknown, def: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : def;
}
function leerDomEl<T extends HTMLElement>(id: string): T | null {
  return typeof document === 'undefined' ? null : (document.getElementById(id) as T | null);
}

export function leerContextoProyeccionPdfLegacy(): ContextoProyeccionPdfLegacy {
  const w = leerMoverFigurasWin();
  return {
    wrapper: leerDomEl<HTMLElement>('pdf-crop-wrapper'), canvas: leerDomEl<HTMLCanvasElement>('lienzo-pdf'),
    memoriaLayout: w?.memoriaLayout || null, datosPagina: w?.datosPagina || null,
    nivelZoomPDF: leerNumFinito(w?.nivelZoomPDF, 1.0), paginaActual: leerNumFinito(w?.paginaActual, 0),
    calcRectCanvas: typeof w?.calcRectCanvas === 'function' ? w.calcRectCanvas : undefined,
    pdfRectFromCanvas: typeof w?.pdfRectFromCanvas === 'function' ? w.pdfRectFromCanvas : undefined,
  };
}

export function leerEstadoRotacionFigurasLegacy(): EstadoEstiloFigurasLegacy {
  const w = leerMoverFigurasWin();
  const t = w?.tipoFiguraSeleccionada;
  const tipoValido: TipoFiguraPdf = t === 'rect' || t === 'circle' || t === 'arrow' || t === 'crop_img' ? t : 'rect';
  const grosor = Number(w?.grosorBordeFigura);
  return {
    tipoFiguraSeleccionada: tipoValido,
    colorBordeFigura: typeof w?.colorBordeFigura === 'string' ? w.colorBordeFigura : '#e74c3c',
    colorRellenoFigura: typeof w?.colorRellenoFigura === 'string' ? w.colorRellenoFigura : 'none',
    grosorBordeFigura: Number.isFinite(grosor) && grosor > 0 ? grosor : 2,
  };
}

function apagarModoSiActivo(activo: unknown, fn?: (v?: boolean) => void): void { if (activo && typeof fn === 'function') fn(false); }

function limpiarControlesLimitesDOMLegacy(w: MoverFigurasLegacyWindowView, incluirDetails: boolean): void {
  const chkLimites = leerDomEl<HTMLInputElement>('chk-dibujar-limites');
  if (chkLimites?.checked) { chkLimites.checked = false; w.toggleDibujoLimites?.(false); }
  if (!incluirDetails) return;
  const detailsLimites = leerDomEl<HTMLDetailsElement>('zen-details-limites');
  if (detailsLimites?.open) detailsLimites.open = false;
}

function apagarModosComunesEdicion(w: MoverFigurasLegacyWindowView): void {
  apagarModoSiActivo(w.modoEditorTextoActivo, w.toggleModoEditorTexto);
  apagarModoSiActivo(w.modoCuadroTextoActivo, w.activarModoCuadroTexto);
  apagarModoSiActivo(w.modoSubrayadorActivo, w.toggleModoSubrayador);
  apagarModoSiActivo(w.modoBorradorActivo, w.toggleModoBorrador);
  apagarModoSiActivo(w.modoRecorteActivo, w.toggleModoRecorteExtraccion);
  apagarModoSiActivo(w.capturandoCorte, w.toggleCapturaCorte);
}

export function desactivarOtrosModosMoverLegacy(): void {
  const w = leerMoverFigurasWin(); if (!w) return;
  apagarModosComunesEdicion(w); apagarModoSiActivo(w.modoFigurasActivo, w.toggleModoFiguras);
  limpiarControlesLimitesDOMLegacy(w, true);
}

export function desactivarOtrosModosFigurasLegacy(): void {
  const w = leerMoverFigurasWin(); if (!w) return;
  apagarModosComunesEdicion(w); apagarModoSiActivo(w.modoMoverElementosActivo, w.toggleModoMoverElementos);
  limpiarControlesLimitesDOMLegacy(w, false);
}

export function mostrarAvisoToastEditorLegacy(msg: string, tipo = 'info'): void {
  const w = leerMoverFigurasWin(); if (!w) return;
  if (typeof w.mostrarNotificacionToast === 'function') { w.mostrarNotificacionToast(msg, tipo); return; }
  w.mostrarToastLira?.(msg, tipo);
}

export async function recargarPaginaEditorLegacy(pagIdx: number, soloSiRuta = false): Promise<void> {
  const w = leerMoverFigurasWin(); if (!w) return;
  if (soloSiRuta && (typeof w.rutaPDFActual !== 'string' || !w.rutaPDFActual)) return;
  if (typeof w.cargarPagina === 'function') await w.cargarPagina(pagIdx);
}

export function abrirPopoverFiguraLegacy(el: ElementoPdfMover, anchorEl?: HTMLElement | null): void {
  leerMoverFigurasWin()?.abrirPopoverEstiloFigura?.(el, anchorEl);
}
export function cerrarMenuCtxMoverLegacy(): void { leerMoverFigurasWin()?.cerrarMenuContextualElementos?.(); }

export function sincronizarCursoresMoverLegacy(soloModoHoverOrArrastre?: boolean, dirResize?: string | null): void {
  const cursores = leerMoverFigurasWin()?.LiraEditorCursores; if (!cursores) return;
  if (typeof soloModoHoverOrArrastre === 'boolean') {
    cursores.setEstadoArrastreCursorEditor?.(soloModoHoverOrArrastre, dirResize ?? null);
    return;
  }
  cursores.sincronizarCursorVisor?.();
}

export function sincronizarCapaSoloLecturaMoverLegacy(): void { leerMoverFigurasWin()?.actualizarEstadoInteractivoCapaSoloLectura?.(); }

export function traducirEditorLegacy(key: string, fallback: string): string {
  const w = leerMoverFigurasWin();
  if (w && typeof w.t === 'function') {
    const res = w.t(key, fallback);
    if (typeof res === 'string' && res.length > 0) return res;
  }
  return fallback;
}
