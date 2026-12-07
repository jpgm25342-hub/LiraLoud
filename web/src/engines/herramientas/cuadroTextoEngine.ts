import {
  desactivarOtrosModosParaCuadroTextoLegacy, leerEditorHerramientasWin,
  leerRutaYPaginaCuadroTextoLegacy, notificarCambioCuadroTextoLegacy,
  proyectarRectCuadroTextoLegacy, recargarPaginaTrasGuardarCuadroLegacy,
} from '../../compat/editorHerramientasLegacyHelpers';
import { sincronizarEstadoCuadroTextoLegacy } from '../../compat/tutorialBridge';
import {
  calcularPosicionToolbarFormato, construirConfigFuenteFreeText, esFuenteNegrita,
} from './cuadroTextoPure';
import { aplicarCursorHoverBorde } from './editorCursoresEngine';

const CURSOR_CUADRO_TEXTO_SVG =
  'url("data:image/svg+xml;utf8,<svg width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'none\' xmlns=\'http://www.w3.org/2000/svg\'><path fill-rule=\'evenodd\' clip-rule=\'evenodd\' d=\'M8.25 9C8.25 8.58579 8.58579 8.25 9 8.25H15C15.4142 8.25 15.75 8.58579 15.75 9C15.75 9.41421 15.4142 9.75 15 9.75H12.75V15C12.75 15.4142 12.4142 15.75 12 15.75C11.5858 15.75 11.25 15.4142 11.25 15V9.75H9C8.58579 9.75 8.25 9.41421 8.25 9Z\' fill=\'%232980b9\'></path><path fill-rule=\'evenodd\' clip-rule=\'evenodd\' d=\'M5.85986 3.26307C5.56645 2.5232 4.84432 2 4 2C2.89543 2 2 2.89543 2 4C2 4.84433 2.5232 5.56645 3.26307 5.85986C3.25449 5.90526 3.25 5.9521 3.25 6L3.25 18C3.25 18.0479 3.25449 18.0947 3.26307 18.1401C2.5232 18.4335 2 19.1557 2 20C2 21.1046 2.89543 22 4 22C4.84433 22 5.56645 21.4768 5.85986 20.7369C5.90526 20.7455 5.9521 20.75 6 20.75H18C18.0479 20.75 18.0947 20.7455 18.1401 20.7369C18.4335 21.4768 19.1557 22 20 22C21.1046 22 22 21.1046 22 20C22 19.1557 21.4768 18.4335 20.7369 18.1401C20.7455 18.0947 20.75 18.0479 20.75 18L20.75 6C20.75 5.9521 20.7455 5.90526 20.7369 5.85986C21.4768 5.56645 22 4.84433 22 4C22 2.89543 21.1046 2 20 2C19.1557 2 18.4335 2.5232 18.1401 3.26307C18.0947 3.25449 18.0479 3.25 18 3.25H6C5.9521 3.25 5.90526 3.25449 5.85986 3.26307ZM4.73693 5.85986C4.74551 5.90526 4.75 5.9521 4.75 6L4.75 18C4.75 18.0479 4.74551 18.0947 4.73693 18.1401C5.24875 18.3431 5.65689 18.7512 5.85986 19.2631C5.90526 19.2545 5.9521 19.25 6 19.25H18C18.0479 19.25 18.0947 19.2545 18.1401 19.2631C18.3431 18.7512 18.7512 18.3431 19.2631 18.1401C19.2545 18.0947 19.25 18.0479 19.25 18V6C19.25 5.9521 19.2545 5.90526 19.2631 5.85986C18.7512 5.65689 18.3431 5.24875 18.1401 4.73693C18.0947 4.74551 18.0479 4.75 18 4.75H6C5.9521 4.75 5.90526 4.74551 5.85986 4.73693C5.65689 5.24875 5.24875 5.65689 4.73693 5.85986Z\' fill=\'%232980b9\'></path></svg>") 12 12, crosshair';
const BORDER_MARGIN = 8;

let modoCuadroTextoActivo = false;
let cuadroTextoActivoUI: HTMLDivElement | null = null;
let dragController: AbortController | null = null;
let globalController: AbortController | null = null;
const boxControllers = new WeakMap<HTMLDivElement, AbortController>();
const activeBoxControllers = new Set<AbortController>();

function obtenerCuadroActivo(): HTMLDivElement | null { return cuadroTextoActivoUI ?? leerEditorHerramientasWin()?.cuadroTextoActivoUI ?? null; }
function limpiarArrastreActivo(): void { if (dragController) { dragController.abort(); dragController = null; } }
function limpiarCajaControlador(div: HTMLDivElement): void {
  const ctrl = boxControllers.get(div); if (!ctrl) return;
  ctrl.abort(); boxControllers.delete(div); activeBoxControllers.delete(ctrl);
}
function sincronizarBotonesCuadroTexto(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('group-text-box')?.classList.toggle('active', activo);
  const btn = document.getElementById('btn-text-box');
  if (btn) { btn.classList.toggle('activo', activo); btn.classList.toggle('active', activo); }
  document.querySelectorAll('.zen-item-cuadro-texto').forEach((el) => el.classList.toggle('tool-active-underline', activo));
}
function aplicarInteraccionVisorCuadroTexto(activo: boolean): void {
  if (typeof document === 'undefined') return;
  const container = document.getElementById('visor-container');
  const canvas = document.getElementById('lienzo-pdf');
  const wrapper = document.getElementById('pdf-crop-wrapper') || container;
  if (container) { container.classList.toggle('modo-cuadro-texto-activo', activo); container.style.cursor = activo ? CURSOR_CUADRO_TEXTO_SVG : ''; }
  if (canvas) canvas.style.cursor = activo ? CURSOR_CUADRO_TEXTO_SVG : '';
  if (!wrapper) return;
  wrapper.removeEventListener('mousedown', iniciarCreacionCuadroTexto);
  if (activo) wrapper.addEventListener('mousedown', iniciarCreacionCuadroTexto);
}
export function activarModoCuadroTexto(activo?: boolean): void {
  modoCuadroTextoActivo = typeof activo === 'undefined' ? !modoCuadroTextoActivo : Boolean(activo);
  sincronizarEstadoCuadroTextoLegacy({ modoCuadroTextoActivo, textoEditandoActivo: modoCuadroTextoActivo });
  sincronizarBotonesCuadroTexto(modoCuadroTextoActivo);
  if (modoCuadroTextoActivo) desactivarOtrosModosParaCuadroTextoLegacy();
  aplicarInteraccionVisorCuadroTexto(modoCuadroTextoActivo);
  notificarCambioCuadroTextoLegacy(true);
}
export function iniciarCreacionCuadroTexto(e: MouseEvent): void {
  if (!modoCuadroTextoActivo || typeof document === 'undefined') return;
  const target = e.target instanceof Element ? e.target : null;
  if (target?.closest('.caja-texto-flotante') || target?.closest('#toolbar-formato-texto')) return;
  const container = document.getElementById('visor-container');
  if (!container) return;
  const rect = container.getBoundingClientRect();
  crearCajaTextoFlotante(e.clientX - rect.left + container.scrollLeft, e.clientY - rect.top + container.scrollTop);
}
function iniciarArrastreCuadro(div: HTMLDivElement, e: MouseEvent): void {
  limpiarArrastreActivo();
  dragController = new AbortController();
  const { signal } = dragController;
  const offsetX = e.clientX - div.offsetLeft;
  const offsetY = e.clientY - div.offsetTop;
  document.addEventListener('mousemove', (ev: MouseEvent) => {
    div.style.left = `${ev.clientX - offsetX}px`; div.style.top = `${ev.clientY - offsetY}px`;
    posicionarToolbar(div);
  }, { signal });
  document.addEventListener('mouseup', (ev: MouseEvent) => {
    limpiarArrastreActivo();
    aplicarCursorHoverBorde(div, ev.clientX, ev.clientY, 'text', BORDER_MARGIN);
  }, { signal });
}
function vincularEventosArrastreCuadroTexto(div: HTMLDivElement): void {
  const ctrl = new AbortController();
  boxControllers.set(div, ctrl); activeBoxControllers.add(ctrl);
  const { signal } = ctrl;
  let arrastrando = false;
  div.addEventListener('mousemove', (e: MouseEvent) => {
    if (!arrastrando) aplicarCursorHoverBorde(div, e.clientX, e.clientY, 'text', BORDER_MARGIN);
  }, { signal });
  div.addEventListener('mouseleave', () => { if (!arrastrando) div.style.cursor = ''; }, { signal });
  div.addEventListener('mousedown', (e: MouseEvent) => {
    e.stopPropagation();
    if (aplicarCursorHoverBorde(div, e.clientX, e.clientY, 'text', BORDER_MARGIN) === 'move') {
      arrastrando = true; e.preventDefault(); iniciarArrastreCuadro(div, e);
      document.addEventListener('mouseup', () => { arrastrando = false; }, { once: true, signal });
    }
    seleccionarCuadroTexto(div);
  }, { signal });
}
function leerEstilosInicialesCaja(): { color: string; fontFamily: string; fontSize: string } {
  const selColor = document.getElementById('fmt-color') as HTMLInputElement | null;
  const selFuente = document.getElementById('fmt-fuente') as HTMLSelectElement | null;
  const selTamano = document.getElementById('fmt-tamano') as HTMLInputElement | null;
  const oscuro = document.body.classList.contains('ui-dark-mode');
  return {
    color: selColor?.value || (oscuro ? '#ffffff' : '#000000'),
    fontFamily: selFuente?.value || 'Arial, sans-serif',
    fontSize: `${selTamano?.value || '16'}px`,
  };
}
export function crearCajaTextoFlotante(x: number, y: number): void {
  if (typeof document === 'undefined') return;
  const container = document.getElementById('visor-container');
  if (!container) return;
  const div = document.createElement('div');
  div.className = 'caja-texto-flotante caja-texto-activa';
  div.contentEditable = 'true';
  div.style.position = 'absolute'; div.style.left = `${x}px`; div.style.top = `${y}px`;
  Object.assign(div.style, leerEstilosInicialesCaja());
  container.appendChild(div);
  setTimeout(() => { div.focus(); sincronizarEstadoCuadroTextoLegacy({ textoEditandoActivo: true }); }, 10);
  seleccionarCuadroTexto(div);
  vincularEventosArrastreCuadroTexto(div);
  const sig = boxControllers.get(div)?.signal;
  div.addEventListener('focus', () => { sincronizarEstadoCuadroTextoLegacy({ textoEditandoActivo: true }); seleccionarCuadroTexto(div); }, { signal: sig });
  div.addEventListener('blur', () => { sincronizarEstadoCuadroTextoLegacy({ textoEditandoActivo: false }); }, { signal: sig });
  div.addEventListener('input', () => { posicionarToolbar(div); }, { signal: sig });
}
export function seleccionarCuadroTexto(div: HTMLDivElement): void {
  const prev = obtenerCuadroActivo();
  if (prev && prev !== div) prev.classList.remove('caja-texto-activa');
  cuadroTextoActivoUI = div;
  sincronizarEstadoCuadroTextoLegacy({ cuadroTextoActivoUI: div });
  div.classList.add('caja-texto-activa');
  const toolbar = document.getElementById('toolbar-formato-texto');
  if (!toolbar) return;
  toolbar.classList.remove('oculto');
  document.getElementById('btn-fmt-bold')?.classList.toggle('activo', esFuenteNegrita(div.style.fontWeight));
  document.getElementById('btn-fmt-italic')?.classList.toggle('activo', div.style.fontStyle === 'italic');
  document.getElementById('btn-fmt-underline')?.classList.toggle('activo', Boolean(div.style.textDecoration?.includes('underline')));
  posicionarToolbar(div);
}
function calcularMinTopToolbar(): number {
  const barra = document.querySelector('.zen-pill, #zen-pill, #barra-superior');
  if (!barra) return 10;
  const bRect = barra.getBoundingClientRect();
  return bRect.height > 0 && bRect.bottom > 0 && bRect.bottom < window.innerHeight * 0.4
    ? Math.max(10, Math.round(bRect.bottom + 8)) : 10;
}
export function posicionarToolbar(div: HTMLDivElement): void {
  if (typeof document === 'undefined' || !div) return;
  const toolbar = document.getElementById('toolbar-formato-texto');
  if (!toolbar || toolbar.classList.contains('oculto')) return;
  const pos = calcularPosicionToolbarFormato(
    div.getBoundingClientRect(), toolbar.offsetWidth || 320, toolbar.offsetHeight || 38,
    calcularMinTopToolbar(), window.innerWidth, window.innerHeight
  );
  toolbar.style.top = `${pos.top}px`; toolbar.style.left = `${pos.left}px`;
}
export function aplicarFuenteCuadroTextoActivo(val: string): void { const div = obtenerCuadroActivo(); if (div) div.style.fontFamily = val; actualizarAjustesCuadroTexto(); }
export function aplicarTamanoCuadroTextoActivo(val: string): void { const div = obtenerCuadroActivo(); if (div) div.style.fontSize = `${val}px`; actualizarAjustesCuadroTexto(); }
export function aplicarColorCuadroTextoActivo(val: string): void { const div = obtenerCuadroActivo(); if (div) div.style.color = val; actualizarAjustesCuadroTexto(); }
export function toggleFmtBold(): void {
  const div = obtenerCuadroActivo(); if (!div) return;
  const nuevo = !esFuenteNegrita(div.style.fontWeight);
  div.style.fontWeight = nuevo ? 'bold' : 'normal'; document.getElementById('btn-fmt-bold')?.classList.toggle('activo', nuevo);
}
export function toggleFmtItalic(): void {
  const div = obtenerCuadroActivo(); if (!div) return;
  const nuevo = div.style.fontStyle !== 'italic';
  div.style.fontStyle = nuevo ? 'italic' : 'normal'; document.getElementById('btn-fmt-italic')?.classList.toggle('activo', nuevo);
}
export function toggleFmtUnderline(): void {
  const div = obtenerCuadroActivo(); if (!div) return;
  const nuevo = !div.style.textDecoration?.includes('underline');
  div.style.textDecoration = nuevo ? 'underline' : 'none'; document.getElementById('btn-fmt-underline')?.classList.toggle('activo', nuevo);
}
export function actualizarAjustesCuadroTexto(): void {}
export function eliminarCuadroTextoActual(): void {
  const div = obtenerCuadroActivo(); if (!div) return;
  limpiarArrastreActivo(); limpiarCajaControlador(div); div.remove();
  cuadroTextoActivoUI = null;
  sincronizarEstadoCuadroTextoLegacy({ cuadroTextoActivoUI: null, textoEditandoActivo: false });
  document.getElementById('toolbar-formato-texto')?.classList.add('oculto');
}
function aplicarErrorGuardadoCuadro(div: HTMLDivElement, error: unknown): void {
  console.error('[CuadroTexto] Error al guardar:', error);
  div.style.border = '2px solid red';
  cuadroTextoActivoUI = div;
  sincronizarEstadoCuadroTextoLegacy({ cuadroTextoActivoUI: div });
  document.getElementById('toolbar-formato-texto')?.classList.remove('oculto');
}
export async function guardarCuadroTextoActual(): Promise<void> {
  const div = obtenerCuadroActivo(); if (!div) return;
  const texto = (div.innerText || div.textContent || '').trim();
  if (!texto) { eliminarCuadroTextoActual(); return; }
  const configFuente = construirConfigFuenteFreeText(div.style);
  const bboxPdf = proyectarRectCuadroTextoLegacy({ x: div.offsetLeft, y: div.offsetTop, w: div.offsetWidth, h: div.offsetHeight });
  document.getElementById('toolbar-formato-texto')?.classList.add('oculto');
  div.style.border = 'none'; div.style.background = 'transparent'; div.contentEditable = 'false';
  const { rutaPDFActual, paginaActual } = leerRutaYPaginaCuadroTextoLegacy();
  const fnEel = leerEditorHerramientasWin()?.eel?.agregar_anotacion_freetext;
  if (typeof fnEel !== 'function') return;
  try {
    const res = await fnEel(rutaPDFActual, paginaActual, bboxPdf, texto, configFuente)();
    if (res?.success) {
      recargarPaginaTrasGuardarCuadroLegacy(paginaActual);
      limpiarArrastreActivo(); limpiarCajaControlador(div);
      cuadroTextoActivoUI = null;
      sincronizarEstadoCuadroTextoLegacy({ cuadroTextoActivoUI: null, textoEditandoActivo: false });
      div.remove();
      return;
    }
    aplicarErrorGuardadoCuadro(div, res?.error);
  } catch (err) { console.error('[CuadroTexto] Exception al guardar:', err); }
}
export function inicializarCuadroTextoListeners(): void {
  if (typeof document === 'undefined' || globalController) return;
  globalController = new AbortController();
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const activo = obtenerCuadroActivo();
    const target = e.target instanceof Node ? e.target : null;
    if (!activo || !target) return;
    const elTarget = target instanceof Element ? target : null;
    if (activo.contains(target) || elTarget?.closest('#toolbar-formato-texto')) return;
    activo.classList.remove('caja-texto-activa');
    document.getElementById('toolbar-formato-texto')?.classList.add('oculto');
  }, { signal: globalController.signal });
}
export function destruirCuadroTextoListeners(): void {
  globalController?.abort(); globalController = null;
  limpiarArrastreActivo();
  for (const ctrl of activeBoxControllers) ctrl.abort();
  activeBoxControllers.clear();
  aplicarInteraccionVisorCuadroTexto(false);
  modoCuadroTextoActivo = false; cuadroTextoActivoUI = null;
  sincronizarEstadoCuadroTextoLegacy({ modoCuadroTextoActivo: false, cuadroTextoActivoUI: null, textoEditandoActivo: false });
}
