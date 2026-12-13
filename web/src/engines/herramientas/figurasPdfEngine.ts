import { desactivarOtrosModosFigurasLegacy, leerMoverFigurasWin, mostrarAvisoToastEditorLegacy, recargarPaginaEditorLegacy } from '../../core/runtime/moverFigurasRuntime';
import type { ElementoPdfMover, TipoFiguraPdf } from '../../core/runtime/moverFigurasTypes';
import type { PdfBBox, RpcStatusResponse } from '../../types/bridge';
import { aplicarModoCursorEditor } from './editorCursoresEngine';
import {
  destruirMarcoFiguraListeners, getFiguraRecienCreada, getUiCallbacksFiguras, inicializarMarcoFiguraListeners,
  limpiarSeleccionFiguraRecienCreada, mostrarMarcoFiguraRecienCreada, notificarImagenCreadaParaMover, reposicionarMarcoFiguraRecienCreada,
} from './figurasPdfMarco';
import { actualizarPreviewFigura, removerPreviewFigura } from './figurasPdfPreviewDom';
import { calcularPuntoSnapFlecha, calcularRectPreviewForma, resolverEstiloFiguraCambios, type CambiosEstiloFigura, type ContextoEstiloFiguraActual } from './figurasPdfPure';
import { emitirSyncMoverFigurasLegacy } from './moverElementosState';
import { obtenerPaginaIdxEditor, obtenerRutaPdfEditor, proyectarCanvasAPdfEditor, proyectarPuntoCanvasAPdfEditor } from './pdfEditorUtilsEngine';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const SELECTOR_UI_FIGURAS = '#toolbar-figuras-pdf, #popover-estilo-figura, #figura-recien-creada-box';
interface DibujoFiguraActivo { startX: number; startY: number; currentX: number; currentY: number; tipo: TipoFiguraPdf; }
const estado = { modoFigurasActivo: false, tipoFiguraSeleccionada: 'rect' as TipoFiguraPdf, colorBordeFigura: '#e74c3c', colorRellenoFigura: 'none', grosorBordeFigura: 2 };
let dibujoActivo: DibujoFiguraActivo | null = null;
let dibujoController: AbortController | null = null;
let globalController: AbortController | null = null;
let observerZen: MutationObserver | null = null;

export function getModoFigurasActivo(): boolean { return estado.modoFigurasActivo; }
export function getEstadoEstiloFiguras(): { tipo: TipoFiguraPdf; colorBorde: string; colorRelleno: string; grosor: number } {
  return { tipo: estado.tipoFiguraSeleccionada, colorBorde: estado.colorBordeFigura, colorRelleno: estado.colorRellenoFigura, grosor: estado.grosorBordeFigura };
}
function esContextoEditableFiguras(e?: Event): boolean {
  if (typeof document === 'undefined') return false;
  if (leerMoverFigurasWin()?.textoEditandoActivo) return true;
  const el = document.activeElement || (e?.target instanceof Element ? e.target : null);
  return el instanceof HTMLElement && (EDITABLE_TAGS.has(el.tagName.toUpperCase()) || el.isContentEditable);
}
function actualizarBotonesUI(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('group-anadir-figura')?.classList.toggle('active', activo);
  const btn = document.getElementById('btn-anadir-figura');
  if (btn) { btn.classList.toggle('activo', activo); btn.classList.toggle('active', activo); btn.setAttribute('aria-pressed', activo ? 'true' : 'false'); }
  document.getElementById('btn-anadir-figura-zen')?.setAttribute('aria-pressed', activo ? 'true' : 'false');
  document.querySelectorAll('.zen-item-anadir-figura').forEach((el) => el.classList.toggle('tool-active-underline', activo));
}
export function seleccionarTipoFiguraPdf(tipo: TipoFiguraPdf): void {
  estado.tipoFiguraSeleccionada = tipo; emitirSyncMoverFigurasLegacy({ tipoFiguraSeleccionada: tipo }); getUiCallbacksFiguras().sincronizarEstiloToolbar?.({ tipo });
}
export function actualizarEstiloToolbarFiguras(cambios: { colorBorde?: string; colorRelleno?: string; grosor?: number }): void {
  if (cambios.colorBorde !== undefined) estado.colorBordeFigura = cambios.colorBorde;
  if (cambios.colorRelleno !== undefined) estado.colorRellenoFigura = cambios.colorRelleno;
  if (cambios.grosor !== undefined) estado.grosorBordeFigura = cambios.grosor;
  emitirSyncMoverFigurasLegacy({ colorBordeFigura: estado.colorBordeFigura, colorRellenoFigura: estado.colorRellenoFigura, grosorBordeFigura: estado.grosorBordeFigura });
  getUiCallbacksFiguras().sincronizarEstiloToolbar?.(cambios);
}
export function posicionarToolbarFiguras(): void {
  if (!estado.modoFigurasActivo || typeof document === 'undefined') return;
  const rect = document.getElementById('banner-container')?.getBoundingClientRect();
  getUiCallbacksFiguras().posicionarToolbar?.(rect && rect.bottom > 0 ? Math.round(rect.bottom + 8) : 54);
}
function construirFiguraCreada(res: RpcStatusResponse, tipo: TipoFiguraPdf, colorBorde: string, colorRelleno: string | null, grosor: number): ElementoPdfMover {
  const rellenoFallback = tipo === 'arrow' ? colorBorde : colorRelleno;
  const figura: ElementoPdfMover = {
    id: `figura-${String(res.xref ?? '')}`, tipo: 'figura', tipo_figura: typeof res.tipo_figura === 'string' ? res.tipo_figura : tipo,
    xref: typeof res.xref === 'number' ? res.xref : undefined, bbox: res.bbox as PdfBBox,
    color_borde: typeof res.color_borde === 'string' ? res.color_borde : colorBorde,
    color_relleno: typeof res.color_relleno === 'string' ? res.color_relleno : rellenoFallback,
    grosor: typeof res.grosor === 'number' ? res.grosor : grosor,
  };
  if (Array.isArray(res.vertices)) figura.vertices = res.vertices as number[];
  return figura;
}
async function invocarCrearFiguraRpc(
  ruta: string, pagIdx: number, coords: [number, number, number, number], tipo: TipoFiguraPdf, relleno: string | null
): Promise<void> {
  const fnCrear = leerMoverFigurasWin()?.eel?.crear_figura_pdf_rpc;
  if (typeof fnCrear !== 'function') return;
  try {
    const res = await fnCrear(ruta, pagIdx, coords[0], coords[1], coords[2], coords[3], tipo, estado.colorBordeFigura, relleno, estado.grosorBordeFigura, 1.0)();
    if (!res?.success) { if (tipo !== 'arrow') console.error('[FigurasPdf] Error al crear figura:', res?.error); return; }
    await recargarPaginaEditorLegacy(pagIdx);
    mostrarMarcoFiguraRecienCreada(construirFiguraCreada(res, tipo, estado.colorBordeFigura, relleno, estado.grosorBordeFigura));
  } catch (err) { console.error('[FigurasPdf] Error al crear figura:', err); }
}
async function recortarZonaComoImagenPdf(finalDibujo: DibujoFiguraActivo, shiftKey: boolean, ruta: string, pagIdx: number): Promise<void> {
  const rect = calcularRectPreviewForma(finalDibujo.startX, finalDibujo.startY, finalDibujo.currentX, finalDibujo.currentY, 'crop_img', shiftKey);
  removerPreviewFigura();
  const fnRecortar = leerMoverFigurasWin()?.eel?.recortar_zona_como_imagen_rpc;
  if (rect.w < 10 || rect.h < 10 || typeof fnRecortar !== 'function') return;
  const p1 = proyectarPuntoCanvasAPdfEditor(rect.x, rect.y), p2 = proyectarPuntoCanvasAPdfEditor(rect.x + rect.w, rect.y + rect.h);
  try {
    const res = await fnRecortar(ruta, pagIdx, p1[0], p1[1], p2[0], p2[1], Boolean(shiftKey))();
    if (res?.success) await notificarImagenCreadaParaMover(res, pagIdx, toggleModoFiguras);
    else if (res?.error) mostrarAvisoToastEditorLegacy(res.error, 'error');
  } catch (err) { console.error('[FigurasPdf] Error recortando zona como imagen:', err); }
}
function onContainerMouseDownFiguras(e: MouseEvent, container: HTMLElement): void {
  if (!estado.modoFigurasActivo || e.button !== 0) return;
  if (e.target instanceof Element && e.target.closest(SELECTOR_UI_FIGURAS)) return;
  if (getFiguraRecienCreada()) limpiarSeleccionFiguraRecienCreada(); else getUiCallbacksFiguras().cerrarPopoverEstilo?.();
  const rect = container.getBoundingClientRect();
  const startX = e.clientX - rect.left + container.scrollLeft, startY = e.clientY - rect.top + container.scrollTop;
  dibujoActivo = { startX, startY, currentX: startX, currentY: startY, tipo: estado.tipoFiguraSeleccionada };
  actualizarPreviewFigura(startX, startY, startX, startY, dibujoActivo.tipo, e.shiftKey, { colorBorde: estado.colorBordeFigura, colorRelleno: estado.colorRellenoFigura, grosor: estado.grosorBordeFigura });
  e.preventDefault();
}
function onWindowMouseMoveFiguras(e: MouseEvent): void {
  if (!estado.modoFigurasActivo || !dibujoActivo || typeof document === 'undefined') return;
  const container = document.getElementById('visor-container'); if (!container) return;
  const rect = container.getBoundingClientRect();
  dibujoActivo.currentX = e.clientX - rect.left + container.scrollLeft; dibujoActivo.currentY = e.clientY - rect.top + container.scrollTop;
  actualizarPreviewFigura(dibujoActivo.startX, dibujoActivo.startY, dibujoActivo.currentX, dibujoActivo.currentY, dibujoActivo.tipo, e.shiftKey, { colorBorde: estado.colorBordeFigura, colorRelleno: estado.colorRellenoFigura, grosor: estado.grosorBordeFigura });
}
async function crearFlechaDesdeDibujo(fd: DibujoFiguraActivo, shiftKey: boolean, ruta: string, pagIdx: number): Promise<void> {
  const pt = calcularPuntoSnapFlecha(fd.startX, fd.startY, fd.currentX, fd.currentY, shiftKey);
  removerPreviewFigura();
  if (Math.hypot(pt.x - fd.startX, pt.y - fd.startY) < 8) return;
  const p1 = proyectarPuntoCanvasAPdfEditor(fd.startX, fd.startY), p2 = proyectarPuntoCanvasAPdfEditor(pt.x, pt.y);
  await invocarCrearFiguraRpc(ruta, pagIdx, [p1[0], p1[1], p2[0], p2[1]], 'arrow', estado.colorBordeFigura);
}
async function crearRectOCirculoDesdeDibujo(fd: DibujoFiguraActivo, shiftKey: boolean, ruta: string, pagIdx: number): Promise<void> {
  const rect = calcularRectPreviewForma(fd.startX, fd.startY, fd.currentX, fd.currentY, fd.tipo, shiftKey);
  removerPreviewFigura();
  if (rect.w < 6 || rect.h < 6) return;
  await invocarCrearFiguraRpc(ruta, pagIdx, proyectarCanvasAPdfEditor(rect), fd.tipo, estado.colorRellenoFigura === 'none' ? null : estado.colorRellenoFigura);
}
async function onWindowMouseUpFiguras(e: MouseEvent): Promise<void> {
  if (!estado.modoFigurasActivo || !dibujoActivo) return;
  const fd = dibujoActivo; dibujoActivo = null;
  const ruta = obtenerRutaPdfEditor();
  if (!ruta || typeof document === 'undefined' || !document.getElementById('visor-container')) { removerPreviewFigura(); return; }
  const pagIdx = obtenerPaginaIdxEditor();
  if (fd.tipo === 'arrow') { await crearFlechaDesdeDibujo(fd, e.shiftKey, ruta, pagIdx); return; }
  if (fd.tipo === 'crop_img') { await recortarZonaComoImagenPdf(fd, e.shiftKey, ruta, pagIdx); return; }
  await crearRectOCirculoDesdeDibujo(fd, e.shiftKey, ruta, pagIdx);
}
export function registrarListenersDibujoFiguras(): void {
  if (dibujoController || typeof document === 'undefined' || typeof window === 'undefined') return;
  const container = document.getElementById('visor-container'); if (!container) return;
  dibujoController = new AbortController(); const { signal } = dibujoController;
  container.addEventListener('mousedown', (e: MouseEvent) => onContainerMouseDownFiguras(e, container), { signal });
  window.addEventListener('mousemove', onWindowMouseMoveFiguras, { signal });
  window.addEventListener('mouseup', (e: MouseEvent) => void onWindowMouseUpFiguras(e), { signal });
}
export function resetDibujoFiguras(): void { removerPreviewFigura(); dibujoActivo = null; }
export async function eliminarFiguraActivaPdf(el: ElementoPdfMover | null, usarFallbackMover = false): Promise<void> {
  if (!el) return; limpiarSeleccionFiguraRecienCreada();
  const ruta = obtenerRutaPdfEditor(), pagIdx = obtenerPaginaIdxEditor(), fnEliminar = leerMoverFigurasWin()?.eel?.eliminar_elemento_pdf;
  if (ruta && typeof fnEliminar === 'function') {
    try { const res = await fnEliminar(ruta, pagIdx, el)(); if (res?.success) await recargarPaginaEditorLegacy(pagIdx); }
    catch (err) { console.error('[FigurasPdf] Error al eliminar figura:', err); }
    return;
  }
  if (usarFallbackMover) leerMoverFigurasWin()?.eliminarElementoMover?.(el);
}
export async function insertarImagenDesdeToolbarFiguras(): Promise<void> {
  const fnInsertar = leerMoverFigurasWin()?.eel?.insertar_imagen_pdf_rpc, rutaPdf = obtenerRutaPdfEditor();
  if (!rutaPdf || typeof fnInsertar !== 'function') return;
  const pagIdx = obtenerPaginaIdxEditor(); getUiCallbacksFiguras().sincronizarEstiloToolbar?.({ insertandoImagen: true });
  try {
    const res = await fnInsertar(rutaPdf, pagIdx, null, null)();
    if (res?.cancelado) return;
    if (res?.success) await notificarImagenCreadaParaMover(res, pagIdx, toggleModoFiguras);
    else if (res?.error) mostrarAvisoToastEditorLegacy(res.error, 'error');
  } catch (err) { console.error('[FigurasPdf] Error insertando imagen:', err); }
  finally { getUiCallbacksFiguras().sincronizarEstiloToolbar?.({ insertandoImagen: false }); }
}
function sincronizarFiguraConRes(target: ElementoPdfMover | null, res: RpcStatusResponse, colorBorde: string, rellenoParam: string, grosor: number): void {
  if (!target) return;
  target.color_borde = typeof res.color_borde === 'string' ? res.color_borde : colorBorde;
  target.color_relleno = typeof res.color_relleno === 'string' ? res.color_relleno : (rellenoParam === 'none' ? null : rellenoParam);
  target.grosor = typeof res.grosor === 'number' ? res.grosor : grosor;
  if (typeof res.xref === 'number') target.xref = res.xref;
  if (Array.isArray(res.bbox)) target.bbox = res.bbox as PdfBBox;
}
export async function aplicarCambioEstiloFiguraPdf(
  elemento: ElementoPdfMover, cambios: CambiosEstiloFigura, ctxActual: Omit<ContextoEstiloFiguraActual, 'tipoFigura'>
): Promise<ElementoPdfMover | null> {
  const ruta = obtenerRutaPdfEditor(), pagIdx = obtenerPaginaIdxEditor(), fnEditar = leerMoverFigurasWin()?.eel?.editar_figura_pdf_rpc;
  if (!ruta || typeof fnEditar !== 'function') return null;
  const { colorBorde, rellenoParam, grosor } = resolverEstiloFiguraCambios({ ...ctxActual, tipoFigura: elemento.tipo_figura }, cambios);
  try {
    const res = await fnEditar(ruta, pagIdx, elemento, colorBorde, rellenoParam, grosor)();
    if (!res?.success) return null;
    sincronizarFiguraConRes(elemento, res, colorBorde, rellenoParam, grosor);
    sincronizarFiguraConRes(getFiguraRecienCreada(), res, colorBorde, rellenoParam, grosor);
    await recargarPaginaEditorLegacy(pagIdx); reposicionarMarcoFiguraRecienCreada(); return elemento;
  } catch (err) { console.error('[FigurasPdf] Error actualizando figura:', err); return null; }
}
export function toggleModoFiguras(activo?: boolean): void {
  const nuevoEstado = typeof activo === 'boolean' ? activo : !estado.modoFigurasActivo;
  estado.modoFigurasActivo = nuevoEstado; emitirSyncMoverFigurasLegacy({ modoFigurasActivo: nuevoEstado }); actualizarBotonesUI(nuevoEstado);
  const container = typeof document !== 'undefined' ? document.getElementById('visor-container') : null;
  if (nuevoEstado) {
    desactivarOtrosModosFigurasLegacy(); getUiCallbacksFiguras().mostrarToolbar?.(true); posicionarToolbarFiguras();
    limpiarSeleccionFiguraRecienCreada(); container?.classList.add('modo-figuras-activo');
    aplicarModoCursorEditor('figura', container); registrarListenersDibujoFiguras(); inicializarMarcoFiguraListeners(getModoFigurasActivo);
    return;
  }
  getUiCallbacksFiguras().mostrarToolbar?.(false); limpiarSeleccionFiguraRecienCreada();
  container?.classList.remove('modo-figuras-activo'); aplicarModoCursorEditor('navegacion', container); resetDibujoFiguras();
}
async function ejecutarDeshacerFiguras(): Promise<void> {
  limpiarSeleccionFiguraRecienCreada();
  const ruta = obtenerRutaPdfEditor(), pagIdx = obtenerPaginaIdxEditor(), fnUndo = leerMoverFigurasWin()?.eel?.deshacer_edicion_pdf;
  if (!ruta || typeof fnUndo !== 'function') return;
  try { const res = await fnUndo(ruta)(); if (res?.success) await recargarPaginaEditorLegacy(pagIdx); }
  catch (err) { console.error('[FigurasPdf] Error al deshacer en modo figuras:', err); }
}
function esTeclaBorrarFigura(e: KeyboardEvent): boolean { return e.key === 'Delete' || e.key === 'Backspace'; }
function esAtajoDeshacerFiguras(e: KeyboardEvent): boolean { return (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey; }
function onDocKeyDownFiguras(e: KeyboardEvent): void {
  if (!estado.modoFigurasActivo) return;
  if (e.key === 'Escape') { limpiarSeleccionFiguraRecienCreada(); return; }
  if (esContextoEditableFiguras(e)) return;
  const fig = getFiguraRecienCreada();
  if (esTeclaBorrarFigura(e) && fig) { e.preventDefault(); void eliminarFiguraActivaPdf(fig, false); return; }
  if (esAtajoDeshacerFiguras(e) && !leerMoverFigurasWin()?.modoMoverElementosActivo) { e.preventDefault(); void ejecutarDeshacerFiguras(); }
}
export function inicializarFigurasPdfListeners(): void {
  inicializarMarcoFiguraListeners(getModoFigurasActivo);
  if (globalController || typeof document === 'undefined' || typeof window === 'undefined') return;
  globalController = new AbortController(); const { signal } = globalController;
  document.addEventListener('keydown', onDocKeyDownFiguras, { signal });
  window.addEventListener('resize', () => { posicionarToolbarFiguras(); reposicionarMarcoFiguraRecienCreada(); }, { signal });
  if (typeof MutationObserver === 'function' && document.body) {
    observerZen = new MutationObserver(() => { if (estado.modoFigurasActivo) setTimeout(posicionarToolbarFiguras, 50); });
    observerZen.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
}
export function destruirFigurasPdfListeners(): void {
  globalController?.abort(); globalController = null; dibujoController?.abort(); dibujoController = null;
  observerZen?.disconnect(); observerZen = null; destruirMarcoFiguraListeners(); resetDibujoFiguras();
}
