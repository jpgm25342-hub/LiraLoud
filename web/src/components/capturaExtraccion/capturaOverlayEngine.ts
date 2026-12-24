import {
  desactivarOtrasHerramientasParaRecorteLegacy, leerCapturaWindow,
  leerEstadoRecorteLegacy, notificarAvisoCapturaLegacy,
} from '../../core/runtime/capturaRuntime';
import { sincronizarEstadoCapturaLegacy } from '../../core/runtime/uiRuntimeOps';
import { t } from '../../i18n';
import { calcularInterseccionRecorteCanvas } from './capturaExtraccionPure';
import { abrirModalGuardarCaptura } from './capturaExtraccionStore';

const SVG_NS = 'http://www.w3.org/2000/svg';
let overlayAbortCtrl: AbortController | null = null;

function actualizarBotonesYCursorsRecorte(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('group-crop-extract')?.classList.toggle('active', activo);
  const btn = document.getElementById('btn-crop-extract');
  if (btn) { btn.classList.toggle('activo', activo); btn.classList.toggle('active', activo); }
  for (const id of ['btn-capturar-recorte', 'zen-btn-capturar-recorte', 'btn-crop-extract-zen']) {
    document.getElementById(id)?.classList.toggle('activo', activo);
  }
  document.querySelectorAll('.zen-item-recorte').forEach((el) => el.classList.toggle('tool-active-underline', activo));
  const cursor = activo ? 'crosshair' : '';
  const visor = document.getElementById('visor-container');
  const canvas = document.getElementById('lienzo-pdf');
  if (visor) visor.style.cursor = cursor;
  if (canvas) canvas.style.cursor = cursor;
}

export function toggleModoRecorteExtraccion(forzarEstado?: boolean): void {
  const actual = leerEstadoRecorteLegacy().modoRecorteActivo;
  const activo = typeof forzarEstado === 'boolean' ? forzarEstado : !actual;
  sincronizarEstadoCapturaLegacy({ modoRecorteActivo: activo });
  actualizarBotonesYCursorsRecorte(activo);
  if (activo) { desactivarOtrasHerramientasParaRecorteLegacy(); iniciarCapaSeleccionRecorte(); return; }
  removerCapaSeleccionRecorte();
}

function crearSvgCamaraBanner(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of [
    ['width', '15'], ['height', '15'], ['viewBox', '0 0 24 24'], ['fill', 'none'],
    ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'],
  ]) svg.setAttribute(k, v);
  svg.style.flexShrink = '0';
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z');
  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', '12'); circle.setAttribute('cy', '13'); circle.setAttribute('r', '4');
  svg.append(path, circle);
  return svg;
}

function crearBannerInstruccionRecorte(): HTMLDivElement {
  const banner = document.createElement('div');
  Object.assign(banner.style, {
    position: 'fixed', top: '70px', left: '50%', transform: 'translateX(-50%)',
    background: 'var(--ui-control-bg)', color: 'var(--ui-control-ink)', padding: '8px 18px', borderRadius: '20px',
    fontSize: '12px', fontWeight: '600', boxShadow: 'var(--ui-shadow-md)',
    pointerEvents: 'none', display: 'flex', alignItems: 'center', gap: '8px',
  });
  const msg = document.createElement('span');
  msg.setAttribute('data-i18n', 'captura-banner-arrastra');
  msg.textContent = t('captura-banner-arrastra', 'Arrastra un recuadro sobre el contenido que deseas guardar');
  const esc = document.createElement('span');
  Object.assign(esc.style, { opacity: '0.7', fontSize: '11px' });
  esc.setAttribute('data-i18n', 'captura-banner-esc');
  esc.textContent = t('captura-banner-esc', '(Esc para cancelar)');
  banner.append(crearSvgCamaraBanner(), msg, esc);
  return banner;
}

function enlazarEventosSeleccion(overlay: HTMLDivElement, signal: AbortSignal): void {
  let startX = 0; let startY = 0; let isDrawing = false; let selectionBox: HTMLDivElement | null = null;
  overlay.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDrawing = true; startX = e.clientX; startY = e.clientY;
    selectionBox = document.createElement('div');
    selectionBox.id = 'caja-seleccion-recorte';
    Object.assign(selectionBox.style, {
      position: 'fixed', border: '2px dashed var(--ui-hover-ink)', background: 'var(--ui-active-tint)',
      borderRadius: '4px', pointerEvents: 'none', zIndex: '99999', boxShadow: 'var(--ui-active-glow)',
    });
    overlay.appendChild(selectionBox);
  }, { signal });
  overlay.addEventListener('mousemove', (e) => {
    if (!isDrawing || !selectionBox) return;
    Object.assign(selectionBox.style, {
      left: `${Math.min(startX, e.clientX)}px`, top: `${Math.min(startY, e.clientY)}px`,
      width: `${Math.abs(e.clientX - startX)}px`, height: `${Math.abs(e.clientY - startY)}px`,
    });
  }, { signal });
  overlay.addEventListener('mouseup', (e) => {
    if (!isDrawing) return;
    isDrawing = false;
    const coords: [number, number, number, number] = [
      Math.min(startX, e.clientX), Math.min(startY, e.clientY),
      Math.max(startX, e.clientX), Math.max(startY, e.clientY),
    ];
    removerCapaSeleccionRecorte();
    toggleModoRecorteExtraccion(false);
    void procesarRecorteVisual(...coords);
  }, { signal });
}

export function iniciarCapaSeleccionRecorte(): void {
  removerCapaSeleccionRecorte();
  if (typeof document === 'undefined') return;
  if (!document.getElementById('visor-container') && !document.getElementById('visor-pdf')) return;
  const overlay = document.createElement('div');
  overlay.id = 'capa-seleccion-recorte';
  Object.assign(overlay.style, {
    position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
    zIndex: '99998', cursor: 'crosshair', userSelect: 'none', background: 'var(--ui-surface-tint)',
  });
  overlay.appendChild(crearBannerInstruccionRecorte());
  overlayAbortCtrl = new AbortController();
  const { signal } = overlayAbortCtrl;
  enlazarEventosSeleccion(overlay, signal);
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); e.stopPropagation();
      removerCapaSeleccionRecorte(); toggleModoRecorteExtraccion(false);
    }, { signal, capture: true });
  }
  document.body.appendChild(overlay);
}

export function removerCapaSeleccionRecorte(): void {
  overlayAbortCtrl?.abort();
  overlayAbortCtrl = null;
  if (typeof document === 'undefined') return;
  document.getElementById('capa-seleccion-recorte')?.remove();
  document.getElementById('capa-recorte-overlay')?.remove();
}

function obtenerCanvasVisorActivo(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const lienzo = document.getElementById('lienzo-pdf');
  if (lienzo instanceof HTMLCanvasElement) return lienzo;
  const alt = document.querySelector('#visor-pdf .pagina-pdf-wrapper canvas');
  return alt instanceof HTMLCanvasElement ? alt : null;
}

function cargarFuenteGrafica(canvas: HTMLCanvasElement, imgSrc: string | null): Promise<CanvasImageSource> {
  if (!imgSrc) return Promise.resolve(canvas);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(canvas);
    img.src = imgSrc;
    if (img.complete) resolve(img);
  });
}

export async function procesarRecorteVisual(
  boxLeft: number, boxTop: number, boxRight: number, boxBottom: number
): Promise<void> {
  const canvas = obtenerCanvasVisorActivo();
  if (!canvas) {
    await notificarAvisoCapturaLegacy('alerta', t('captura-err-sin-lienzo', 'No se encontró el lienzo del documento.'));
    return;
  }
  const rect = calcularInterseccionRecorteCanvas(
    { left: boxLeft, top: boxTop, right: boxRight, bottom: boxBottom },
    canvas.getBoundingClientRect(), canvas.width, canvas.height
  );
  if (!rect) return;
  const { imagenPagina, paginaActual, rutaPDFActual } = leerEstadoRecorteLegacy();
  const fuente = await cargarFuenteGrafica(canvas, imagenPagina);
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = rect.w; cropCanvas.height = rect.h;
  cropCanvas.getContext('2d')?.drawImage(fuente, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
  const dataUrl = cropCanvas.toDataURL('image/png');
  const win = leerCapturaWindow();
  if (win?.tutorialActivo && typeof win.onRecorteVisualTutorial === 'function') {
    win.onRecorteVisualTutorial(dataUrl); return;
  }
  sincronizarEstadoCapturaLegacy({ recorteDataTemp: { dataUrl, pagina: paginaActual, ruta: rutaPDFActual } });
  abrirModalGuardarCaptura(dataUrl, paginaActual);
}