import { leerEstadoOcrLegacy } from '../../core/runtime/buscadorOcrRuntime';
import { MENSAJES_ROTATIVOS_OCR } from './ocrPure';

let timerMensajesOCR: ReturnType<typeof setInterval> | null = null;
let timerFadeTexto: ReturnType<typeof setTimeout> | null = null;
let timerOcultarOverlay: ReturnType<typeof setTimeout> | null = null;
let indiceMensajeOCR = 0;

function limpiarTimersMensajes(): void {
  if (timerMensajesOCR) {
    clearInterval(timerMensajesOCR);
    timerMensajesOCR = null;
  }
  if (timerFadeTexto) {
    clearTimeout(timerFadeTexto);
    timerFadeTexto = null;
  }
}

function limpiarTimerOcultar(): void {
  if (timerOcultarOverlay) {
    clearTimeout(timerOcultarOverlay);
    timerOcultarOverlay = null;
  }
}

function resolverNumeroPaginaHud(numPagina: number | null): number {
  if (typeof numPagina === 'number' && Number.isFinite(numPagina)) {
    return numPagina + 1;
  }
  return leerEstadoOcrLegacy().paginaActual + 1;
}

function rotarMensajeHud(txt: HTMLElement | null): void {
  indiceMensajeOCR = (indiceMensajeOCR + 1) % MENSAJES_ROTATIVOS_OCR.length;
  if (!txt) return;
  txt.style.opacity = '0';
  timerFadeTexto = setTimeout(() => {
    timerFadeTexto = null;
    if (!timerMensajesOCR) return;
    txt.textContent = MENSAJES_ROTATIVOS_OCR[indiceMensajeOCR];
    txt.style.opacity = '1';
  }, 250);
}

export function mostrarHUDScannerOCR(
  textoInicial: string | null = null,
  numPagina: number | null = null
): void {
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('ocr-scanner-overlay');
  const txt = document.getElementById('ocr-hud-texto');
  const titulo = document.getElementById('ocr-hud-titulo');

  limpiarTimersMensajes();
  limpiarTimerOcultar();

  if (titulo) titulo.textContent = `Procesando Página ${resolverNumeroPaginaHud(numPagina)}`;
  indiceMensajeOCR = 0;

  if (txt) {
    txt.textContent = textoInicial || MENSAJES_ROTATIVOS_OCR[0];
    txt.style.opacity = '1';
  }
  if (overlay) {
    overlay.style.display = 'flex';
    overlay.style.opacity = '1';
  }

  timerMensajesOCR = setInterval(() => rotarMensajeHud(txt), 3000);
}

export function ocultarHUDScannerOCR(): void {
  limpiarTimersMensajes();
  limpiarTimerOcultar();
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('ocr-scanner-overlay');
  if (!overlay) return;
  overlay.style.opacity = '0';
  timerOcultarOverlay = setTimeout(() => {
    timerOcultarOverlay = null;
    if (overlay.style.opacity === '0') overlay.style.display = 'none';
  }, 300);
}

export function destruirHudOcr(): void {
  limpiarTimersMensajes();
  limpiarTimerOcultar();
}
