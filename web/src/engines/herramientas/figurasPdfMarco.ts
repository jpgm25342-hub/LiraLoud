import { abrirPopoverFiguraLegacy, leerMoverFigurasWin, recargarPaginaEditorLegacy } from '../../compat/moverFigurasLegacyHelpers';
import type { ElementoPdfMover, HandleDireccionPdf, LimitesCanvasPdf, RectVisualPdf, TipoFiguraPdf } from '../../compat/moverFigurasLegacyTypes';
import type { PdfBBox, RpcStatusResponse } from '../../types/bridge';
import { seleccionarElementoPendienteMover, toggleModoMoverElementos } from './moverElementosEngine';
import { obtenerLimitesPaginaCanvasEditor, obtenerPaginaIdxEditor, obtenerRutaPdfEditor, proyectarCanvasAPdfEditor, proyectarPdfACanvasEditor } from './pdfEditorUtilsEngine';
import { calcularRectRedimensionado, clampEditor } from './pdfEditorUtilsPure';

const MARCO_TEMPORAL_ID = 'figura-recien-creada-box';
const MIN_PX = 10;
const HANDLES: readonly HandleDireccionPdf[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export interface UiCallbacksFiguras {
  mostrarToolbar?: (mostrar: boolean) => void;
  posicionarToolbar?: (topPx: number) => void;
  sincronizarEstiloToolbar?: (cambios: { tipo?: TipoFiguraPdf; colorBorde?: string; colorRelleno?: string; grosor?: number; insertandoImagen?: boolean }) => void;
  abrirPopoverEstilo?: (elemento: ElementoPdfMover, anchorEl?: HTMLElement | null) => void;
  cerrarPopoverEstilo?: () => void;
  setManipulandoPopover?: (activo: boolean) => void;
  toggleModoFiguras?: (activo?: boolean) => void;
}
interface OperacionMarcoFigura {
  handle: HandleDireccionPdf | null; startClientX: number; startClientY: number;
  origRect: RectVisualPdf; currentRect: RectVisualPdf; bounds: LimitesCanvasPdf;
}

let figuraRecienCreada: ElementoPdfMover | null = null;
let uiCallbacks: UiCallbacksFiguras = {};
let marcoController: AbortController | null = null;
let dragController: AbortController | null = null;
let canvasController: AbortController | null = null;

export function registrarUiCallbacksFiguras(cb: UiCallbacksFiguras): void { uiCallbacks = { ...uiCallbacks, ...cb }; }
export function getUiCallbacksFiguras(): UiCallbacksFiguras { return uiCallbacks; }
export function getFiguraRecienCreada(): ElementoPdfMover | null { return figuraRecienCreada; }
export function setFiguraRecienCreada(f: ElementoPdfMover | null): void { figuraRecienCreada = f; }

function abrirPopoverDesdeMarco(figura: ElementoPdfMover, box: HTMLElement): void {
  if (uiCallbacks.abrirPopoverEstilo) { uiCallbacks.abrirPopoverEstilo(figura, box); return; }
  abrirPopoverFiguraLegacy(figura, box);
}
function cerrarPopoverDesdeMarco(): void {
  if (uiCallbacks.cerrarPopoverEstilo) { uiCallbacks.cerrarPopoverEstilo(); return; }
  leerMoverFigurasWin()?.cerrarPopoverEstiloFigura?.();
}
export function limpiarSeleccionFiguraRecienCreada(): void {
  marcoController?.abort(); marcoController = null; dragController?.abort(); dragController = null;
  if (typeof document !== 'undefined') document.getElementById(MARCO_TEMPORAL_ID)?.remove();
  cerrarPopoverDesdeMarco(); figuraRecienCreada = null;
}
function aplicarRectACajaFigura(box: HTMLElement, r: RectVisualPdf): void {
  box.style.left = `${r.x.toFixed(2)}px`; box.style.top = `${r.y.toFixed(2)}px`;
  box.style.width = `${r.w.toFixed(2)}px`; box.style.height = `${r.h.toFixed(2)}px`;
}
export function reposicionarMarcoFiguraRecienCreada(): void {
  if (!figuraRecienCreada || !Array.isArray(figuraRecienCreada.bbox) || typeof document === 'undefined') return;
  const box = document.getElementById(MARCO_TEMPORAL_ID);
  if (box) aplicarRectACajaFigura(box, proyectarPdfACanvasEditor(figuraRecienCreada.bbox));
}
function leerRectDeCajaFigura(box: HTMLElement): RectVisualPdf {
  return {
    x: Number.parseFloat(box.style.left) || 0, y: Number.parseFloat(box.style.top) || 0,
    w: Number.parseFloat(box.style.width) || box.offsetWidth || MIN_PX, h: Number.parseFloat(box.style.height) || box.offsetHeight || MIN_PX,
  };
}
function setManipulacionMarcoFigura(box: HTMLElement, activo: boolean): void {
  box.classList.toggle('manipulando', activo); uiCallbacks.setManipulandoPopover?.(activo);
  if (typeof document !== 'undefined') document.getElementById('popover-estilo-figura')?.classList.toggle('manipulando-figura', activo);
}
function actualizarFiguraConRes(target: ElementoPdfMover, res: RpcStatusResponse): void {
  if (Array.isArray(res.bbox)) target.bbox = res.bbox as PdfBBox;
  if (typeof res.xref === 'number') target.xref = res.xref;
  if (Array.isArray(res.vertices)) target.vertices = res.vertices as number[];
}
async function persistirTransformacionFigura(
  rpcName: 'redimensionar_elemento_pdf' | 'mover_elemento_pdf', nuevoBbox: PdfBBox, box: HTMLElement, labelErr: string
): Promise<void> {
  const ruta = obtenerRutaPdfEditor(), pagIdx = obtenerPaginaIdxEditor(), fn = leerMoverFigurasWin()?.eel?.[rpcName];
  if (!ruta || typeof fn !== 'function' || !figuraRecienCreada) return;
  try {
    const res = await fn(ruta, pagIdx, figuraRecienCreada, nuevoBbox)();
    if (!res?.success || !figuraRecienCreada) return;
    actualizarFiguraConRes(figuraRecienCreada, res);
    await recargarPaginaEditorLegacy(pagIdx);
    reposicionarMarcoFiguraRecienCreada();
    abrirPopoverDesdeMarco(figuraRecienCreada, box);
  } catch (err) { console.error(`[FigurasPdf] Error al ${labelErr} figura:`, err); }
}
function actualizarDragMarcoFigura(op: OperacionMarcoFigura, box: HTMLElement, ev: MouseEvent): void {
  if (op.handle) {
    op.currentRect = calcularRectRedimensionado({ ...op, handle: op.handle }, ev.clientX, ev.clientY, ev.shiftKey, MIN_PX);
    aplicarRectACajaFigura(box, op.currentRect);
    return;
  }
  const newX = clampEditor(op.origRect.x + (ev.clientX - op.startClientX), op.bounds.minX, op.bounds.maxX - op.origRect.w);
  const newY = clampEditor(op.origRect.y + (ev.clientY - op.startClientY), op.bounds.minY, op.bounds.maxY - op.origRect.h);
  op.currentRect.x = newX; op.currentRect.y = newY;
  box.style.left = `${newX.toFixed(2)}px`; box.style.top = `${newY.toFixed(2)}px`;
}
function calcularDeltaDragMarco(op: OperacionMarcoFigura): number {
  if (!op.handle) return Math.hypot(op.currentRect.x - op.origRect.x, op.currentRect.y - op.origRect.y);
  return Math.max(Math.abs(op.currentRect.x - op.origRect.x), Math.abs(op.currentRect.y - op.origRect.y), Math.abs(op.currentRect.w - op.origRect.w), Math.abs(op.currentRect.h - op.origRect.h));
}
function vincularInteraccionMarcoFigura(target: HTMLElement, box: HTMLElement, dir: HandleDireccionPdf | null, signal: AbortSignal): void {
  target.addEventListener('mousedown', (e: MouseEvent) => {
    if (e.button !== 0 || (!dir && e.target instanceof Element && e.target.classList.contains('mover-handle'))) return;
    e.preventDefault(); e.stopPropagation();
    const origRect = leerRectDeCajaFigura(box);
    const op: OperacionMarcoFigura = { handle: dir, startClientX: e.clientX, startClientY: e.clientY, origRect, currentRect: { ...origRect }, bounds: obtenerLimitesPaginaCanvasEditor() };
    setManipulacionMarcoFigura(box, true);
    dragController?.abort(); dragController = new AbortController();
    const dragSig = dragController.signal;
    window.addEventListener('mousemove', (ev: MouseEvent) => actualizarDragMarcoFigura(op, box, ev), { signal: dragSig });
    window.addEventListener('mouseup', () => {
      dragController?.abort(); dragController = null; setManipulacionMarcoFigura(box, false);
      if (calcularDeltaDragMarco(op) <= 1.0) return;
      void persistirTransformacionFigura(dir ? 'redimensionar_elemento_pdf' : 'mover_elemento_pdf', proyectarCanvasAPdfEditor(op.currentRect), box, dir ? 'redimensionar' : 'mover');
    }, { signal: dragSig });
  }, { signal });
}
export function mostrarMarcoFiguraRecienCreada(figura: ElementoPdfMover): void {
  limpiarSeleccionFiguraRecienCreada();
  if (!figura || !Array.isArray(figura.bbox) || typeof document === 'undefined') return;
  figuraRecienCreada = figura;
  const container = document.getElementById('visor-container');
  if (!container) return;
  marcoController = new AbortController();
  const box = document.createElement('div');
  box.id = MARCO_TEMPORAL_ID; box.className = 'mover-el-box seleccionado'; box.dataset.tipo = 'figura';
  aplicarRectACajaFigura(box, proyectarPdfACanvasEditor(figura.bbox));
  for (const dir of HANDLES) {
    const handle = document.createElement('div');
    handle.className = 'mover-handle'; handle.dataset.dir = dir;
    vincularInteraccionMarcoFigura(handle, box, dir, marcoController.signal); box.appendChild(handle);
  }
  vincularInteraccionMarcoFigura(box, box, null, marcoController.signal);
  container.appendChild(box); abrirPopoverDesdeMarco(figuraRecienCreada, box);
}
export async function notificarImagenCreadaParaMover(
  res: RpcStatusResponse, pagIdx: number, toggleFigurasFn?: (activo?: boolean) => void
): Promise<void> {
  if (toggleFigurasFn) toggleFigurasFn(false);
  else uiCallbacks.toggleModoFiguras?.(false);
  seleccionarElementoPendienteMover({
    tipo: 'imagen', xref: typeof res.xref === 'number' ? res.xref : undefined,
    bbox: Array.isArray(res.bbox) ? (res.bbox as PdfBBox) : undefined,
  });
  await recargarPaginaEditorLegacy(pagIdx);
  toggleModoMoverElementos(true);
}
export function inicializarMarcoFiguraListeners(isActivoFn: () => boolean): void {
  if (canvasController || typeof window === 'undefined') return;
  canvasController = new AbortController();
  window.addEventListener('lira:canvas-dibujado', () => {
    if (isActivoFn() && figuraRecienCreada) requestAnimationFrame(() => reposicionarMarcoFiguraRecienCreada());
  }, { signal: canvasController.signal });
}
export function destruirMarcoFiguraListeners(): void {
  canvasController?.abort(); canvasController = null; limpiarSeleccionFiguraRecienCreada();
}
