import {
  eelAbrirDocumentoLegalUiLegacy, eelSystemMediaPlayPauseUiLegacy, eelSystemMediaStatusUiLegacy,
  ejecutarBusquedaPDFUiLegacy, invocarAbrirModalCreditosUiLegacy,
  invocarActualizarCursorSubrayadorUiLegacy, leerEstadoCanvasAltUiLegacy,
  leerPalabraContextualOHoverUiLegacy,
} from '../../compat/uiControlesLegacyHelpers';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATH_PLAY = 'M8 5v14l11-7z';
const PATH_PAUSE = 'M6 19h4V5H6v14zm8-14v14h4V5h-4z';

let intervalMediaFondo: ReturnType<typeof setInterval> | null = null;
let timerConfirmMediaFondo: ReturnType<typeof setTimeout> | null = null;
let listenersAltRegistrados = false;

function renderIconoFondo(svg: Element, pausar: boolean): void {
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pausar ? PATH_PAUSE : PATH_PLAY);
  svg.replaceChildren(path);
}

function svgMuestraPlay(svg: Element): boolean {
  const d = svg.querySelector('path')?.getAttribute('d') ?? '';
  return d.includes('M8 5');
}

export function buscarEnPDF(): void {
  const menu = document.getElementById('menu-contextual');
  if (menu) menu.style.display = 'none';
  const panel = document.getElementById('panel-busqueda');
  if (!panel) return;
  panel.style.display = 'block';
  const input = document.getElementById('input-busqueda-pdf');
  if (!(input instanceof HTMLInputElement)) return;
  const palabra = leerPalabraContextualOHoverUiLegacy();
  if (palabra?.texto) {
    input.value = palabra.texto.trim();
    ejecutarBusquedaPDFUiLegacy();
  }
  input.focus();
  input.select();
}

export function toggleMediaFondoPlayPause(): void {
  if (!eelSystemMediaPlayPauseUiLegacy()) return;
  const svg = document.getElementById('icono-fondo-play');
  if (svg) renderIconoFondo(svg, svgMuestraPlay(svg));
  if (timerConfirmMediaFondo) clearTimeout(timerConfirmMediaFondo);
  timerConfirmMediaFondo = setTimeout(() => {
    timerConfirmMediaFondo = null;
    void actualizarIconoMediaFondo();
  }, 500);
}

export async function actualizarIconoMediaFondo(): Promise<void> {
  try {
    const status = await eelSystemMediaStatusUiLegacy();
    if (status === null) return;
    const isPlaying = typeof status === 'boolean' ? status : Boolean(status.playing);
    const svg = document.getElementById('icono-fondo-play');
    if (svg) renderIconoFondo(svg, isPlaying);
  } catch { /* ignorar error al consultar estado multimedia */ }
}

export function toggleOpcionesSegmentacion(): void {
  const chk = document.getElementById('chk-usar-bloques');
  if (!(chk instanceof HTMLInputElement)) return;
  const usarBloques = chk.checked;
  const panel = document.getElementById('panel-segmentacion-manual');
  if (panel) panel.style.display = usarBloques ? 'none' : 'block';
  const barraMain = document.getElementById('barra-segmentacion-manual-main');
  if (barraMain) barraMain.style.display = usarBloques ? 'none' : 'inline-flex';
  const lblSangria = document.getElementById('lbl-sangria-main');
  if (lblSangria) lblSangria.style.display = usarBloques ? 'none' : 'inline-block';
}

export function toggleSidebarIzquierda(colapsar?: boolean): void {
  const sidebar = document.getElementById('sidebar-izquierda');
  const flecha = document.getElementById('icono-flecha-sidebar');
  if (!sidebar) return;
  const estaColapsado = colapsar !== undefined ? colapsar : !sidebar.classList.contains('colapsado');
  sidebar.classList.toggle('colapsado', estaColapsado);
  if (flecha) flecha.style.transform = estaColapsado ? 'rotate(180deg)' : 'rotate(0deg)';
}

export function abrirLegalExterno(nombreArchivo: string, forzarExterno = false): void {
  if (!forzarExterno && nombreArchivo === 'CREDITS.txt' && invocarAbrirModalCreditosUiLegacy()) return;
  if (eelAbrirDocumentoLegalUiLegacy(nombreArchivo)) return;
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(nombreArchivo, '_blank');
  }
}

function onAltKeyDown(e: KeyboardEvent): void {
  if (e.key !== 'Alt') return;
  const st = leerEstadoCanvasAltUiLegacy();
  if (!st.canvas || st.bloqueado) return;
  st.canvas.style.cursor = 'crosshair';
}

function onAltKeyUp(e: KeyboardEvent): void {
  if (e.key !== 'Alt') return;
  const st = leerEstadoCanvasAltUiLegacy();
  if (!st.canvas || st.bloqueado) return;
  if (st.modoSubrayadorOborrador && invocarActualizarCursorSubrayadorUiLegacy()) return;
  st.canvas.style.cursor = 'default';
}

export function inicializarUiControles(): void {
  if (typeof window === 'undefined') return;
  if (!intervalMediaFondo) {
    intervalMediaFondo = setInterval(() => { void actualizarIconoMediaFondo(); }, 2000);
  }
  if (!listenersAltRegistrados) {
    window.addEventListener('keydown', onAltKeyDown);
    window.addEventListener('keyup', onAltKeyUp);
    listenersAltRegistrados = true;
  }
}

export function destruirUiControles(): void {
  if (intervalMediaFondo) { clearInterval(intervalMediaFondo); intervalMediaFondo = null; }
  if (timerConfirmMediaFondo) { clearTimeout(timerConfirmMediaFondo); timerConfirmMediaFondo = null; }
  if (listenersAltRegistrados && typeof window !== 'undefined') {
    window.removeEventListener('keydown', onAltKeyDown);
    window.removeEventListener('keyup', onAltKeyUp);
    listenersAltRegistrados = false;
  }
}
