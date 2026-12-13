import {
  cerrarMenuCtxMoverLegacy, leerMoverFigurasWin,
  mostrarAvisoToastEditorLegacy, recargarPaginaEditorLegacy,
} from '../../core/runtime/moverFigurasRuntime';
import type { ElementoPdfMover, RotacionLibreTarget, SeleccionPendienteMover } from '../../core/runtime/moverFigurasTypes';
import type { EelBridge, PdfBBox, RpcStatusResponse } from '../../types/bridge';
import { calcularPosicionBadgeAngulo } from './moverElementosPure';
import {
  getModoMoverElementosActivo, getMutacionEnCursoMover, getRotacionLibreTarget,
  setElementoSeleccionadoId, setMutacionEnCursoMover, setPendienteSeleccionMover,
  setRotacionLibreActiva, setRotacionLibreTarget,
} from './moverElementosState';
import { obtenerPaginaIdxEditor, obtenerRutaPdfEditor } from './pdfEditorUtilsEngine';

const LAYER_ID = 'lira-mover-elementos-layer';
const BADGE_ID = 'lira-mover-angulo-badge';

export interface AccionesCallbacksMover {
  seleccionarElementoMover?: (id: string | null) => void;
  cargarYRenderizarElementosMover?: () => Promise<void>;
  renderizarElementosDesdeCache?: () => void;
}

let callbacksMover: AccionesCallbacksMover = {};
export function registrarAccionesCallbacksMover(cb: AccionesCallbacksMover): void { callbacksMover = { ...callbacksMover, ...cb }; }

function estaActivoModoMover(): boolean {
  return getModoMoverElementosActivo() || Boolean(leerMoverFigurasWin()?.modoMoverElementosActivo);
}

export function setEstadoManipulacionMover(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.body?.classList.toggle('manipulando-elemento', activo);
  document.getElementById('popover-estilo-figura')?.classList.toggle('manipulando-figura', activo);
}

async function recargarPaginaTrasMutacion(pagIdx: number): Promise<void> {
  await recargarPaginaEditorLegacy(pagIdx);
  if (estaActivoModoMover()) await callbacksMover.cargarYRenderizarElementosMover?.();
}

interface ConfigMutacionElemento {
  el: ElementoPdfMover;
  soloImagen?: boolean;
  limpiarSeleccion?: boolean;
  redibujarEnError?: boolean;
  msgError: string;
  logError: string;
  invocar: (b: Partial<EelBridge>, ruta: string, pagIdx: number) => Promise<RpcStatusResponse | null | undefined> | null;
  construirSeleccion?: (res: RpcStatusResponse) => SeleccionPendienteMover;
}

function construirSelDesdeRes(el: ElementoPdfMover, res: RpcStatusResponse, fallbackBbox: PdfBBox): SeleccionPendienteMover {
  return {
    tipo: el.tipo,
    xref: typeof res.xref === 'number' ? res.xref : el.xref,
    bbox: Array.isArray(res.bbox) ? (res.bbox as PdfBBox) : fallbackBbox,
  };
}

async function procesarRespuestaMutacion(cfg: ConfigMutacionElemento, res: RpcStatusResponse | null | undefined, pagIdx: number): Promise<void> {
  if (!res || res.cancelado) return;
  if (res.success) {
    if (cfg.limpiarSeleccion) { setElementoSeleccionadoId(null); setPendienteSeleccionMover(null); }
    else if (cfg.construirSeleccion) setPendienteSeleccionMover(cfg.construirSeleccion(res));
    await recargarPaginaTrasMutacion(pagIdx);
    return;
  }
  mostrarAvisoToastEditorLegacy(res.error || cfg.msgError, 'error');
  if (cfg.redibujarEnError) callbacksMover.renderizarElementosDesdeCache?.();
}

async function ejecutarMutacionElementoPdf(cfg: ConfigMutacionElemento): Promise<void> {
  if (!cfg.el || getMutacionEnCursoMover()) return;
  if (cfg.soloImagen && cfg.el.tipo !== 'imagen') return;
  const eelBridge = leerMoverFigurasWin()?.eel;
  if (!eelBridge) return;
  const pagIdx = obtenerPaginaIdxEditor();
  const promesa = cfg.invocar(eelBridge, obtenerRutaPdfEditor(), pagIdx);
  if (!promesa) return;
  setMutacionEnCursoMover(true);
  try { await procesarRespuestaMutacion(cfg, await promesa, pagIdx); }
  catch (err) { console.error(cfg.logError, err); if (cfg.redibujarEnError) callbacksMover.renderizarElementosDesdeCache?.(); }
  finally { setMutacionEnCursoMover(false); }
}

async function mutarBboxElemento(el: ElementoPdfMover, nuevoBbox: PdfBBox, esResize: boolean): Promise<void> {
  await ejecutarMutacionElementoPdf({
    el, redibujarEnError: true,
    msgError: esResize ? 'No se pudo redimensionar el elemento.' : 'No se pudo mover el elemento.',
    logError: esResize ? '[MoverElementos] Error redimensionando elemento:' : '[MoverElementos] Error moviendo elemento:',
    invocar: (b, ruta, pagIdx) => {
      const fn = esResize ? b.redimensionar_elemento_pdf : b.mover_elemento_pdf;
      return typeof fn === 'function' ? fn(ruta, pagIdx, el, nuevoBbox)() : null;
    },
    construirSeleccion: (res) => construirSelDesdeRes(el, res, nuevoBbox),
  });
}

export async function ejecutarMoverElemento(el: ElementoPdfMover, nuevoBbox: PdfBBox): Promise<void> { await mutarBboxElemento(el, nuevoBbox, false); }
export async function ejecutarRedimensionarElemento(el: ElementoPdfMover, nuevoBbox: PdfBBox): Promise<void> { await mutarBboxElemento(el, nuevoBbox, true); }

export async function reemplazarImagenElementoMover(el: ElementoPdfMover): Promise<void> {
  await ejecutarMutacionElementoPdf({
    el, soloImagen: true, msgError: 'No se pudo reemplazar la imagen.', logError: '[MoverElementos] Error reemplazando imagen:',
    invocar: (b, ruta, pagIdx) => {
      if (typeof b.reemplazar_imagen_pdf !== 'function') return null;
      return (async () => {
        const rutaImg = typeof b.seleccionar_imagen_reemplazo === 'function' ? await b.seleccionar_imagen_reemplazo()() : null;
        if (typeof b.seleccionar_imagen_reemplazo === 'function' && !rutaImg) return { cancelado: true };
        return b.reemplazar_imagen_pdf!(ruta, pagIdx, el, rutaImg)();
      })();
    },
    construirSeleccion: (res) => construirSelDesdeRes(el, res, el.bbox),
  });
}

export async function rotarImagenElementoMover(el: ElementoPdfMover, anguloGrados: number, absoluto = false): Promise<void> {
  await ejecutarMutacionElementoPdf({
    el, soloImagen: true, msgError: 'No se pudo rotar la imagen.', logError: '[MoverElementos] Error rotando imagen:', redibujarEnError: true,
    invocar: (b, ruta, pagIdx) => (typeof b.rotar_imagen_pdf === 'function' ? b.rotar_imagen_pdf(ruta, pagIdx, el, anguloGrados, Boolean(absoluto))() : null),
    construirSeleccion: (res) => construirSelDesdeRes(el, res, el.bbox),
  });
}

export async function restablecerRotacionImagenMover(el: ElementoPdfMover): Promise<void> { await rotarImagenElementoMover(el, 0, true); }

export async function eliminarElementoMover(el: ElementoPdfMover): Promise<void> {
  await ejecutarMutacionElementoPdf({
    el, limpiarSeleccion: true, msgError: 'No se pudo eliminar el elemento.', logError: '[MoverElementos] Error eliminando elemento:',
    invocar: (b, ruta, pagIdx) => (typeof b.eliminar_elemento_pdf === 'function' ? b.eliminar_elemento_pdf(ruta, pagIdx, el)() : null),
  });
}

export async function cambiarCapaElementoMover(el: ElementoPdfMover, accion: string): Promise<void> {
  await ejecutarMutacionElementoPdf({
    el, msgError: 'No se pudo cambiar la capa del elemento.', logError: '[MoverElementos] Error cambiando capa:',
    invocar: (b, ruta, pagIdx) => (typeof b.cambiar_capa_elemento_rpc === 'function' ? b.cambiar_capa_elemento_rpc(ruta, pagIdx, el, accion)() : null),
    construirSeleccion: (res) => construirSelDesdeRes(el, res, el.bbox),
  });
}

async function procesarRespuestaDeshacerMover(res: RpcStatusResponse | null | undefined): Promise<void> {
  if (res?.success) {
    setElementoSeleccionadoId(null); setPendienteSeleccionMover(null);
    const pagDestino = typeof res.pagina_idx === 'number' && res.pagina_idx >= 0 ? res.pagina_idx : obtenerPaginaIdxEditor();
    await recargarPaginaTrasMutacion(pagDestino);
    return;
  }
  if (res?.error) mostrarAvisoToastEditorLegacy(res.error, 'info');
}

export async function ejecutarDeshacerMoverElementos(): Promise<void> {
  if (!estaActivoModoMover() || getMutacionEnCursoMover()) return;
  const fnUndo = leerMoverFigurasWin()?.eel?.deshacer_edicion_pdf;
  if (typeof fnUndo !== 'function') return;
  setMutacionEnCursoMover(true);
  try {
    cerrarMenuCtxMoverLegacy(); finalizarRotacionLibre(false);
    await procesarRespuestaDeshacerMover(await fnUndo(obtenerRutaPdfEditor() || null)());
  } catch (err) { console.error('[MoverElementos] Error al deshacer:', err); }
  finally { setMutacionEnCursoMover(false); }
}

export function actualizarBadgeAngulo(deg: number, clientX?: number, clientY?: number, snapped = false): void {
  if (typeof document === 'undefined' || !document.body) return;
  let badge = document.getElementById(BADGE_ID);
  if (!badge) { badge = document.createElement('div'); badge.id = BADGE_ID; badge.className = 'mover-angulo-badge'; document.body.appendChild(badge); }
  badge.textContent = `${Math.round(deg)}°`;
  badge.classList.toggle('snap-activo', Boolean(snapped));
  const boxRect = getRotacionLibreTarget()?.boxEl?.getBoundingClientRect() ?? null;
  const pos = calcularPosicionBadgeAngulo(clientX, clientY, boxRect, window.innerWidth, window.innerHeight);
  badge.style.left = `${pos.left}px`; badge.style.top = `${pos.top}px`;
}

export function removerBadgeAngulo(): void {
  if (typeof document !== 'undefined') document.getElementById(BADGE_ID)?.remove();
}

export function iniciarArrastreRotacion(e: MouseEvent): void {
  const target = getRotacionLibreTarget();
  if (!target?.boxEl) return;
  const rect = target.boxEl.getBoundingClientRect();
  target.arrastrando = true;
  target.cx = rect.left + rect.width / 2; target.cy = rect.top + rect.height / 2;
  target.startPointerAngle = Math.atan2(e.clientY - target.cy, e.clientX - target.cx) * (180 / Math.PI);
  target.currentDeg = 0;
  target.boxEl.classList.add('manipulando');
  setEstadoManipulacionMover(true);
  actualizarBadgeAngulo(0, e.clientX, e.clientY);
}

function buscarCajaRotacionElemento(elId: string): { layer: HTMLElement; boxEl: HTMLElement } | null {
  if (typeof document === 'undefined') return null;
  const layer = document.getElementById(LAYER_ID);
  if (!layer) return null;
  const esc = typeof CSS !== 'undefined' && typeof CSS.escape === 'function' ? CSS.escape(elId) : elId;
  const boxEl = layer.querySelector(`.mover-el-box[data-el-id="${esc}"]`) as HTMLElement | null;
  return boxEl ? { layer, boxEl } : null;
}

export function iniciarRotacionLibreElemento(el: ElementoPdfMover): void {
  if (!el || el.tipo !== 'imagen' || !estaActivoModoMover()) return;
  finalizarRotacionLibre(false);
  callbacksMover.seleccionarElementoMover?.(el.id);
  const refs = buscarCajaRotacionElemento(el.id);
  if (!refs) return;
  setRotacionLibreActiva(true);
  refs.layer.classList.add('mover-rotacion-libre-activa');
  document.getElementById('visor-container')?.classList.add('mover-rotacion-libre-activa');
  const baseDeg = Number(el.angulo_rotacion) || 0;
  setRotacionLibreTarget({
    el, boxEl: refs.boxEl, arrastrando: false, cx: 0, cy: 0,
    startPointerAngle: 0, currentDeg: 0, totalDeg: baseDeg, snapped: false,
  });
  actualizarBadgeAngulo(baseDeg);
}

function aplicarResultadoRotacionLibre(target: RotacionLibreTarget, confirmar: boolean): void {
  if (target.boxEl) { target.boxEl.classList.remove('manipulando'); setEstadoManipulacionMover(false); }
  if (confirmar && Math.abs(target.currentDeg) >= 0.5) {
    const soloReset = target.snapped && target.totalDeg === 0;
    void rotarImagenElementoMover(target.el, soloReset ? 0 : target.currentDeg, soloReset);
    return;
  }
  if (target.boxEl) target.boxEl.style.transform = '';
}

export function finalizarRotacionLibre(confirmar: boolean): void {
  const target = getRotacionLibreTarget();
  setRotacionLibreActiva(false); setRotacionLibreTarget(null);
  if (typeof document !== 'undefined') {
    document.getElementById(LAYER_ID)?.classList.remove('mover-rotacion-libre-activa');
    document.getElementById('visor-container')?.classList.remove('mover-rotacion-libre-activa');
  }
  removerBadgeAngulo();
  if (!target) { setEstadoManipulacionMover(false); return; }
  aplicarResultadoRotacionLibre(target, confirmar);
}
