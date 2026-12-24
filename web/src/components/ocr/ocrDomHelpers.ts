import { t } from '../../i18n';
import {
  dibujarBuscadorLegacy,
  obtenerCanvasOcrLegacy,
  mostrarToastOcrLegacy,
} from '../../core/runtime/buscadorOcrRuntime';
import type { DatosPaginaOcrLegacy } from '../../core/runtime/buscadorOcrTypes';
import { sincronizarEstadoOcrLegacy } from '../../core/runtime/uiRuntimeOps';
import { IDIOMAS_OCR_CATALOGO } from './ocrPure';

export function guardarPreferenciaOcrRecordada(modo: string): void {
  if (typeof document === 'undefined' || typeof localStorage === 'undefined') return;
  const chk = document.getElementById('chk-ocr-recordar-decision');
  if (chk instanceof HTMLInputElement && chk.checked) {
    localStorage.setItem('lira_preferencia_ocr', modo);
  }
}

export function sincronizarPrecisionDom(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-ocr-precision-toggle]').forEach((el) => {
    if (el instanceof HTMLInputElement && el.checked !== activo) el.checked = activo;
  });
  document.querySelectorAll('[data-ocr-precision-btn]').forEach((btn) => {
    btn.classList.toggle('tool-active-underline', activo);
    btn.setAttribute('aria-pressed', activo ? 'true' : 'false');
  });
}

export function sincronizarAutoLayoutDom(activo: boolean): void {
  if (typeof document === 'undefined') return;
  const chk = document.getElementById('chk-auto-layout');
  if (chk instanceof HTMLInputElement && chk.checked !== activo) chk.checked = activo;
  const btn = document.getElementById('btn-auto-layout');
  if (!btn) return;
  btn.classList.toggle('tool-active-auto-layout', activo);
  btn.title = activo
    ? 'Auto-Layout IA: ACTIVO al navegar (clic para desactivar o ejecutar)'
    : 'Auto-Layout IA: Desactivado (clic para auto-detectar o activar)';
}

export function sincronizarAutoOcrDom(activo: boolean): void {
  if (typeof document === 'undefined') return;
  const chk = document.getElementById('chk-auto-ocr');
  if (chk instanceof HTMLInputElement && chk.checked !== activo) chk.checked = activo;
  document.getElementById('btn-toggle-auto-ocr')?.classList.toggle('tool-active-underline', activo);
  document.getElementById('zen-btn-toggle-auto-ocr')?.classList.toggle('tool-active-underline', activo);
}

let listenerIdiomaOcrRegistrado = false;

function actualizarEtiquetasSelectoresIdiomaDom(): void {
  if (typeof document === 'undefined') return;
  const etiquetasPorId = new Map(
    IDIOMAS_OCR_CATALOGO.map((item) => [item.id, t(item.i18nKey, item.nombre)])
  );
  document.querySelectorAll('[data-ocr-idioma-select]').forEach((sel) => {
    if (!(sel instanceof HTMLSelectElement)) return;
    const valorActual = sel.value;
    Array.from(sel.options).forEach((opt) => {
      const etiqueta = etiquetasPorId.get(opt.value);
      if (etiqueta) opt.textContent = etiqueta;
    });
    if (valorActual) sel.value = valorActual;
  });
}

export function poblarSelectoresIdiomaDom(idioma: string): void {
  if (typeof document === 'undefined') return;
  if (typeof window !== 'undefined' && !listenerIdiomaOcrRegistrado) {
    listenerIdiomaOcrRegistrado = true;
    window.addEventListener('lira:idioma-cambiado', () => {
      actualizarEtiquetasSelectoresIdiomaDom();
    });
  }
  document.querySelectorAll('[data-ocr-idioma-select]').forEach((sel) => {
    if (!(sel instanceof HTMLSelectElement)) return;
    if (sel.dataset.ocrPopulated === '1') {
      actualizarEtiquetasSelectoresIdiomaDom();
      sel.value = idioma;
      return;
    }
    const opciones = IDIOMAS_OCR_CATALOGO.map((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = t(item.i18nKey, item.nombre);
      return opt;
    });
    sel.replaceChildren(...opciones);
    sel.dataset.ocrPopulated = '1';
    sel.value = idioma;
  });
}

export function cerrarMenuOCR(): void {
  if (typeof document === 'undefined') return;
  document.getElementById('dropdown-ocr-menu')?.classList.remove('activo');
  const flecha = document.getElementById('flecha-dropdown-ocr');
  if (flecha) flecha.style.transform = 'rotate(0deg)';
}

export function toggleMenuOCR(event?: Event): void {
  event?.stopPropagation();
  if (typeof document === 'undefined') return;
  const menu = document.getElementById('dropdown-ocr-menu');
  const flecha = document.getElementById('flecha-dropdown-ocr');
  if (!menu) return;
  const abierto = menu.classList.toggle('activo');
  if (flecha) flecha.style.transform = abierto ? 'rotate(180deg)' : 'rotate(0deg)';
}

export function setEstadoBtnForzarOcr(deshabilitado: boolean): void {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-menu-ocr') || document.getElementById('btn-forzar-ocr');
  if (btn instanceof HTMLButtonElement) {
    btn.disabled = deshabilitado;
    btn.style.opacity = deshabilitado ? '0.5' : '1';
  }
}

export function leerRecortePdfOcrDom(): number {
  if (typeof document === 'undefined') return 0;
  const el = document.getElementById('rng-recorte-pdf');
  if (!(el instanceof HTMLInputElement)) return 0;
  const parsed = Number.parseInt(el.value || '0', 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function aplicarResultadoForzarOcr(
  res: { exito?: boolean; data?: DatosPaginaOcrLegacy; error?: string } | null
): void {
  if (!res?.exito || !res.data) {
    mostrarToastOcrLegacy(res?.error || 'No se pudo procesar OCR', 'error');
    return;
  }
  const data = res.data;
  sincronizarEstadoOcrLegacy({ datosPagina: data, totalPaginas: data.total_paginas, indiceOracion: -1 });
  const canvas = obtenerCanvasOcrLegacy();
  if (canvas && data.ancho_img && data.alto_img) {
    canvas.width = data.ancho_img;
    canvas.height = data.alto_img;
  }
  dibujarBuscadorLegacy();
  const totalPalabras = Array.isArray(data.palabras) ? data.palabras.length : 0;
  mostrarToastOcrLegacy(`OCR completado: ${totalPalabras} palabras reconocidas`, 'exito');
}
