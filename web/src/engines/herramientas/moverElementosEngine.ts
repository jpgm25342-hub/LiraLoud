import {
  abrirPopoverFiguraLegacy, cerrarMenuCtxMoverLegacy, desactivarOtrosModosMoverLegacy,
  leerMoverFigurasWin, sincronizarCapaSoloLecturaMoverLegacy, sincronizarCursoresMoverLegacy,
} from '../../core/runtime/moverFigurasRuntime';
import type { ElementoPdfMover, HandleDireccionPdf, RectVisualPdf, SeleccionPendienteMover } from '../../core/runtime/moverFigurasTypes';
import * as acc from './moverElementosAcciones';
import { calcularDeltaMaximoRect, esAtajoDeshacerMover, esTipoElementoMoverValido, resolverMejorCandidatoSeleccion } from './moverElementosPure';
import * as st from './moverElementosState';
import * as utils from './pdfEditorUtilsEngine';
import { aplicarImanRotacion, calcularRectRedimensionado, clampEditor } from './pdfEditorUtilsPure';

const LAYER_ID = 'lira-mover-elementos-layer';
const HANDLES: readonly HandleDireccionPdf[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const MIN_PX = 8;

let globalController: AbortController | null = null;
let boxesController: AbortController | null = null;
let handlesController: AbortController | null = null;

function estaActivoModoMover(): boolean { return st.getModoMoverElementosActivo() || Boolean(leerMoverFigurasWin()?.modoMoverElementosActivo); }
function asegurarCapaMoverElementos(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const container = document.getElementById('visor-container'); if (!container) return null;
  let layer = document.getElementById(LAYER_ID);
  if (!layer) { layer = document.createElement('div'); layer.id = LAYER_ID; container.appendChild(layer); }
  return layer;
}
function ajustarDimensionesCapa(layer: HTMLElement | null): void {
  if (!layer || typeof document === 'undefined') return;
  const container = document.getElementById('visor-container'); if (!container) return;
  const wrapper = document.getElementById('pdf-crop-wrapper');
  const w = wrapper ? Math.max(container.clientWidth, wrapper.offsetLeft + wrapper.offsetWidth + 20) : container.clientWidth;
  const h = wrapper ? Math.max(container.clientHeight, wrapper.offsetTop + wrapper.offsetHeight + 20) : container.clientHeight;
  layer.style.width = `${w}px`; layer.style.height = `${h}px`;
}
function actualizarBotonesUI(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('group-mover-elementos')?.classList.toggle('active', activo);
  const btn = document.getElementById('btn-mover-elementos');
  if (btn) { btn.classList.toggle('activo', activo); btn.classList.toggle('active', activo); btn.setAttribute('aria-pressed', activo ? 'true' : 'false'); }
  document.getElementById('btn-mover-elementos-zen')?.setAttribute('aria-pressed', activo ? 'true' : 'false');
  document.querySelectorAll('.zen-item-mover-elementos').forEach((el) => el.classList.toggle('tool-active-underline', activo));
}
function esNodoEditableMover(node: Element | null): boolean {
  if (!(node instanceof HTMLElement)) return false;
  if (EDITABLE_TAGS.has(node.tagName.toUpperCase())) return true;
  if (node.isContentEditable || node.getAttribute('contenteditable') === 'true') return true;
  return Boolean(node.closest('[contenteditable="true"]'));
}
function esContextoEditableConFoco(e?: Event): boolean {
  if (typeof document === 'undefined') return false;
  if (leerMoverFigurasWin()?.textoEditandoActivo || document.getElementById('lira-editor-popup')) return true;
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return true;
  return [document.activeElement, e?.target instanceof Element ? e.target : null].some(esNodoEditableMover);
}
function leerNumEstilo(val: string, fallbackA: number | undefined, fallbackB: number): number {
  const parsed = Number.parseFloat(val);
  return Number.isFinite(parsed) ? parsed : (fallbackA ?? fallbackB);
}
function iniciarOperacionCajaMover(
  modo: 'move' | 'resize', el: ElementoPdfMover, box: HTMLElement,
  e: MouseEvent, fallback: Partial<RectVisualPdf>, handle: HandleDireccionPdf | null = null
): void {
  const origRect: RectVisualPdf = {
    x: leerNumEstilo(box.style.left, fallback.x, 0), y: leerNumEstilo(box.style.top, fallback.y, 0),
    w: leerNumEstilo(box.style.width, fallback.w, box.offsetWidth || MIN_PX), h: leerNumEstilo(box.style.height, fallback.h, box.offsetHeight || MIN_PX),
  };
  st.setOperacionActivaMover({
    modo, handle, el, boxEl: box, startClientX: e.clientX, startClientY: e.clientY,
    origRect, currentRect: { ...origRect }, bounds: utils.obtenerLimitesPaginaCanvasEditor(),
  });
  box.classList.add('manipulando'); acc.setEstadoManipulacionMover(true);
  sincronizarCursoresMoverLegacy(true, modo === 'resize' ? handle : null);
}
function agregarHandlesACaja(box: HTMLElement, el: ElementoPdfMover, signal: AbortSignal): void {
  for (const dir of HANDLES) {
    const handle = document.createElement('div');
    handle.className = 'mover-handle'; handle.dataset.dir = dir;
    handle.addEventListener('mousedown', (e: MouseEvent) => {
      if (e.button !== 0 || st.getRotacionLibreActiva() || st.getMutacionEnCursoMover()) return;
      e.preventDefault(); e.stopPropagation(); cerrarMenuCtxMoverLegacy();
      iniciarOperacionCajaMover('resize', el, box, e, {}, dir);
    }, { signal });
    box.appendChild(handle);
  }
}
function aplicarRectACaja(box: HTMLElement, rect: RectVisualPdf): void {
  box.style.left = `${rect.x.toFixed(2)}px`; box.style.top = `${rect.y.toFixed(2)}px`;
  box.style.width = `${rect.w.toFixed(2)}px`; box.style.height = `${rect.h.toFixed(2)}px`;
}
export function seleccionarElementoMover(id: string | null): void {
  st.setElementoSeleccionadoId(id || null);
  const layer = typeof document !== 'undefined' ? document.getElementById(LAYER_ID) : null;
  if (!layer) return;
  handlesController?.abort(); handlesController = new AbortController();
  const selId = st.getElementoSeleccionadoId();
  layer.querySelectorAll<HTMLElement>('.mover-el-box').forEach((box) => {
    const esSel = Boolean(selId && box.dataset.elId === selId);
    box.classList.toggle('seleccionado', esSel);
    box.querySelectorAll('.mover-handle').forEach((h) => h.remove());
    const el = esSel ? st.obtenerElementoMoverPorId(box.dataset.elId) : null;
    if (el) agregarHandlesACaja(box, el, handlesController!.signal);
  });
}
function esHandleTarget(e: MouseEvent): boolean { return e.target instanceof Element && e.target.classList.contains('mover-handle'); }
function actualizarCursorHoverCajaElemento(box: HTMLElement, el: ElementoPdfMover, e: MouseEvent): void {
  if (st.getOperacionActivaMover() || st.getRotacionLibreActiva() || esHandleTarget(e)) return;
  if (el.tipo === 'figura') { box.style.cursor = 'move'; return; }
  const cursores = leerMoverFigurasWin()?.LiraEditorCursores;
  if (typeof cursores?.aplicarCursorHoverBorde === 'function') {
    cursores.aplicarCursorHoverBorde(box, e.clientX, e.clientY, el.tipo === 'freetext' ? 'move' : 'grab', 8); return;
  }
  box.style.cursor = 'move';
}
function onMouseDownCajaElemento(box: HTMLElement, el: ElementoPdfMover, rectInicial: RectVisualPdf, e: MouseEvent): void {
  if (e.button !== 0 || st.getMutacionEnCursoMover() || esHandleTarget(e)) return;
  e.preventDefault(); e.stopPropagation(); cerrarMenuCtxMoverLegacy();
  const rotTarget = st.getRotacionLibreTarget();
  if (st.getRotacionLibreActiva() && rotTarget) { if (rotTarget.el.id === el.id) acc.iniciarArrastreRotacion(e); return; }
  seleccionarElementoMover(el.id); iniciarOperacionCajaMover('move', el, box, e, rectInicial);
}
function onContextMenuCajaElemento(el: ElementoPdfMover, e: MouseEvent): void {
  if (!estaActivoModoMover() || st.getMutacionEnCursoMover()) return;
  e.preventDefault(); e.stopPropagation();
  if (st.getRotacionLibreActiva()) acc.finalizarRotacionLibre(false);
  seleccionarElementoMover(el.id); leerMoverFigurasWin()?.abrirMenuContextualElemento?.(el, e.clientX, e.clientY);
}
function vincularEventosCajaElemento(box: HTMLElement, el: ElementoPdfMover, rectInicial: RectVisualPdf, signal: AbortSignal): void {
  box.addEventListener('mousemove', (e: MouseEvent) => actualizarCursorHoverCajaElemento(box, el, e), { signal });
  box.addEventListener('mouseleave', () => { if (!st.getOperacionActivaMover() && !st.getRotacionLibreActiva()) box.style.cursor = ''; }, { signal });
  box.addEventListener('dblclick', (e: MouseEvent) => { if (el.tipo === 'figura') { e.preventDefault(); e.stopPropagation(); abrirPopoverFiguraLegacy(el, box); } }, { signal });
  box.addEventListener('mousedown', (e: MouseEvent) => onMouseDownCajaElemento(box, el, rectInicial, e), { signal });
  box.addEventListener('contextmenu', (e: MouseEvent) => onContextMenuCajaElemento(el, e), { signal });
}
export function renderizarElementosDesdeCache(): void {
  if (!estaActivoModoMover()) return;
  const layer = asegurarCapaMoverElementos(); if (!layer) return;
  boxesController?.abort(); boxesController = new AbortController();
  handlesController?.abort(); handlesController = new AbortController();
  layer.classList.add('activo'); ajustarDimensionesCapa(layer); layer.replaceChildren();
  const selId = st.getElementoSeleccionadoId();
  for (const el of st.getElementosPaginaActual()) {
    if (!esTipoElementoMoverValido(el) || !Array.isArray(el.bbox) || el.bbox.length < 4) continue;
    const r = utils.proyectarPdfACanvasEditor(el.bbox);
    const box = document.createElement('div');
    box.className = 'mover-el-box editor-elemento-arrastrable'; box.dataset.elId = el.id; box.dataset.tipo = el.tipo;
    aplicarRectACaja(box, r);
    if (selId === el.id) { box.classList.add('seleccionado'); agregarHandlesACaja(box, el, handlesController.signal); }
    vincularEventosCajaElemento(box, el, r, boxesController.signal); layer.appendChild(box);
  }
}
export function reproyectarElementosMover(): void {
  if (!estaActivoModoMover() || st.getOperacionActivaMover() || st.getRotacionLibreActiva() || typeof document === 'undefined') return;
  const layer = document.getElementById(LAYER_ID); if (!layer) return;
  ajustarDimensionesCapa(layer);
  layer.querySelectorAll<HTMLElement>('.mover-el-box').forEach((box) => {
    const el = st.obtenerElementoMoverPorId(box.dataset.elId);
    if (el && Array.isArray(el.bbox) && el.bbox.length >= 4) aplicarRectACaja(box, utils.proyectarPdfACanvasEditor(el.bbox));
  });
}
export function limpiarCapaMoverElementos(): void {
  cerrarMenuCtxMoverLegacy(); acc.finalizarRotacionLibre(false); st.setOperacionActivaMover(null);
  boxesController?.abort(); boxesController = null; handlesController?.abort(); handlesController = null;
  if (typeof document !== 'undefined') document.getElementById(LAYER_ID)?.replaceChildren();
}
export function limpiarEstadoMoverElementos(): void {
  limpiarCapaMoverElementos(); st.setElementosPaginaActual([]); st.setElementoSeleccionadoId(null);
  st.setPendienteSeleccionMover(null); st.incrementarCargaTokenMover();
}
function extraerElementosDeRespuesta(res: unknown): ElementoPdfMover[] {
  if (!res || Array.isArray(res) || typeof res !== 'object') return [];
  const obj = res as { success?: unknown; elementos?: unknown };
  return obj.success && Array.isArray(obj.elementos) ? obj.elementos.filter(esTipoElementoMoverValido) : [];
}
export async function cargarYRenderizarElementosMover(): Promise<void> {
  if (!estaActivoModoMover()) return;
  const ruta = utils.obtenerRutaPdfEditor(); const win = leerMoverFigurasWin();
  if (!ruta || !win?.datosPagina) { limpiarCapaMoverElementos(); return; }
  const fnObtener = win.eel?.obtener_elementos_pagina;
  if (typeof fnObtener !== 'function') return;
  const miToken = st.incrementarCargaTokenMover();
  try {
    const res = await fnObtener(ruta, utils.obtenerPaginaIdxEditor())();
    if (miToken !== st.getCargaTokenMover() || !estaActivoModoMover()) return;
    const filtrados = extraerElementosDeRespuesta(res);
    st.setElementosPaginaActual(filtrados);
    st.setElementoSeleccionadoId(resolverMejorCandidatoSeleccion(filtrados, st.getPendienteSeleccionMover(), st.getElementoSeleccionadoId()));
    st.setPendienteSeleccionMover(null); renderizarElementosDesdeCache();
  } catch (err) { console.error('[MoverElementos] Error obteniendo elementos de página:', err); }
}
export function seleccionarElementoPendienteMover(sel: SeleccionPendienteMover | null): void { st.setPendienteSeleccionMover(sel || null); }

function onLayerMouseDownMover(e: MouseEvent, layer: HTMLElement): void {
  if (!estaActivoModoMover()) return;
  if (st.getRotacionLibreActiva() && st.getRotacionLibreTarget()) {
    if (e.button === 0) { e.preventDefault(); e.stopPropagation(); acc.iniciarArrastreRotacion(e); }
    return;
  }
  if (e.target === layer) { cerrarMenuCtxMoverLegacy(); seleccionarElementoMover(null); }
}
function actualizarRotacionLibreEnMove(e: MouseEvent): void {
  const t = st.getRotacionLibreTarget(); if (!t) return;
  const curAngle = Math.atan2(e.clientY - t.cy, e.clientX - t.cx) * (180 / Math.PI);
  const snap = aplicarImanRotacion(curAngle - t.startPointerAngle, Number(t.el?.angulo_rotacion) || 0, { shiftKey: Boolean(e.shiftKey) });
  t.currentDeg = snap.delta; t.totalDeg = snap.total; t.snapped = snap.snapped;
  if (t.boxEl) t.boxEl.style.transform = `rotate(${t.currentDeg}deg)`;
  acc.actualizarBadgeAngulo(t.totalDeg, e.clientX, e.clientY, t.snapped);
}
function aplicarMovimientoEnDrag(op: st.OperacionMoverActiva, e: MouseEvent): void {
  if (op.modo === 'move') {
    const newX = clampEditor(op.origRect.x + (e.clientX - op.startClientX), op.bounds.minX, Math.max(op.bounds.minX, op.bounds.maxX - op.origRect.w));
    const newY = clampEditor(op.origRect.y + (e.clientY - op.startClientY), op.bounds.minY, Math.max(op.bounds.minY, op.bounds.maxY - op.origRect.h));
    op.currentRect = { x: newX, y: newY, w: op.origRect.w, h: op.origRect.h };
  } else if (op.modo === 'resize') {
    op.currentRect = calcularRectRedimensionado({ ...op, handle: op.handle || '' }, e.clientX, e.clientY, e.shiftKey, MIN_PX);
  }
  aplicarRectACaja(op.boxEl, op.currentRect);
}
function onDocMouseMoveMover(e: MouseEvent): void {
  if (st.getRotacionLibreActiva() && st.getRotacionLibreTarget()?.arrastrando) { actualizarRotacionLibreEnMove(e); return; }
  const op = st.getOperacionActivaMover(); if (op) aplicarMovimientoEnDrag(op, e);
}
function onDocMouseUpMover(): void {
  if (st.getRotacionLibreActiva() && st.getRotacionLibreTarget()?.arrastrando) { acc.finalizarRotacionLibre(true); return; }
  const op = st.getOperacionActivaMover(); if (!op) return;
  st.setOperacionActivaMover(null); op.boxEl?.classList.remove('manipulando');
  acc.setEstadoManipulacionMover(false); sincronizarCursoresMoverLegacy(false);
  if (calcularDeltaMaximoRect(op.origRect, op.currentRect) <= 1.0) return;
  const nuevoBbox = utils.proyectarCanvasAPdfEditor(op.currentRect);
  if (op.modo === 'move') void acc.ejecutarMoverElemento(op.el, nuevoBbox);
  else if (op.modo === 'resize') void acc.ejecutarRedimensionarElemento(op.el, nuevoBbox);
}
function onDocKeyDownMover(e: KeyboardEvent): void {
  if (!estaActivoModoMover() || esContextoEditableConFoco(e)) return;
  if (e.key === 'Escape') {
    if (st.getRotacionLibreActiva()) { e.preventDefault(); e.stopPropagation(); acc.finalizarRotacionLibre(false); return; }
    cerrarMenuCtxMoverLegacy(); seleccionarElementoMover(null); return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    const elSel = st.obtenerElementoMoverPorId(st.getElementoSeleccionadoId());
    if (elSel) { e.preventDefault(); e.stopPropagation(); void acc.eliminarElementoMover(elSel); }
    return;
  }
  if (esAtajoDeshacerMover(e)) { e.preventDefault(); e.stopPropagation(); void acc.ejecutarDeshacerMoverElementos(); }
}
function registrarListenersGlobales(): void {
  if (globalController || typeof document === 'undefined') return;
  globalController = new AbortController(); const { signal } = globalController;
  const layer = asegurarCapaMoverElementos();
  layer?.addEventListener('mousedown', (e: MouseEvent) => onLayerMouseDownMover(e, layer), { signal });
  document.addEventListener('mousemove', onDocMouseMoveMover, { signal });
  for (const ev of ['mouseup', 'pointerup', 'pointercancel'] as const) document.addEventListener(ev, onDocMouseUpMover, { signal });
  document.addEventListener('keydown', onDocKeyDownMover, { signal });
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', () => { if (estaActivoModoMover()) reproyectarElementosMover(); }, { signal });
    window.addEventListener('lira:canvas-dibujado', () => { if (estaActivoModoMover()) requestAnimationFrame(() => reproyectarElementosMover()); }, { signal });
  }
}
export function toggleModoMoverElementos(activo?: boolean): void {
  acc.registrarAccionesCallbacksMover({ seleccionarElementoMover, cargarYRenderizarElementosMover, renderizarElementosDesdeCache });
  const nuevoEstado = typeof activo === 'boolean' ? activo : !st.getModoMoverElementosActivo();
  st.setModoMoverElementosActivo(nuevoEstado); actualizarBotonesUI(nuevoEstado);
  sincronizarCapaSoloLecturaMoverLegacy(); sincronizarCursoresMoverLegacy();
  if (nuevoEstado) {
    desactivarOtrosModosMoverLegacy(); registrarListenersGlobales();
    const layer = asegurarCapaMoverElementos();
    if (layer) { layer.classList.add('activo'); ajustarDimensionesCapa(layer); }
    if (utils.obtenerRutaPdfEditor() && leerMoverFigurasWin()?.datosPagina) void cargarYRenderizarElementosMover();
    return;
  }
  limpiarEstadoMoverElementos();
  const layer = typeof document !== 'undefined' ? document.getElementById(LAYER_ID) : null;
  if (layer) { layer.classList.remove('activo'); layer.style.width = ''; layer.style.height = ''; }
}
export function destruirMoverElementosListeners(): void {
  globalController?.abort(); globalController = null; limpiarEstadoMoverElementos();
}
acc.registrarAccionesCallbacksMover({ seleccionarElementoMover, cargarYRenderizarElementosMover, renderizarElementosDesdeCache });
