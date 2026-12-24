/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  esTutorialActivo,
  esTutorialCompletado,
  getTutorialHostWindow,
} from './tutorialState';
import type { OpcionesAbrirTutorial } from './types';

interface IdiomaOpcionTour {
  code: string;
  label: string;
}

const IDIOMAS_DISPONIBLES_TOUR: IdiomaOpcionTour[] = [
  { code: 'es', label: 'Español (América Latina)' },
  { code: 'en', label: 'English (United States)' },
  { code: 'fr', label: 'Français (France)' },
  { code: 'de', label: 'Deutsch (Deutschland)' },
  { code: 'pt', label: 'Português (Brasil)' },
  { code: 'zh', label: '中文 (China)' },
  { code: 'ru', label: 'Русский (Россия)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
];

function obtenerListaIdiomasSelectorInicial(): IdiomaOpcionTour[] {
  const radiosMenu = Array.from(document.querySelectorAll<HTMLInputElement>('#tab-idioma input[name="radio-idioma"]'));
  if (radiosMenu.length === 0) return IDIOMAS_DISPONIBLES_TOUR;
  return radiosMenu.map((r) => ({
    code: r.value,
    label: (r.parentElement ? r.parentElement.textContent : r.value)?.trim() || r.value,
  }));
}

function actualizarTextosModalIdiomaInicial(overlay: HTMLElement): void {
  const tFn = getTutorialHostWindow()?.t || ((_k: string, fb?: string) => fb || '');
  const limpiarEmoji = (txt: string): string =>
    String(txt || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '').trim();
  const elTitulo = overlay.querySelector('#lira-idioma-inicial-titulo');
  const elDesc = overlay.querySelector('#lira-idioma-inicial-desc');
  const elBtnTxt = overlay.querySelector('#lira-idioma-btn-texto');
  if (elTitulo) elTitulo.textContent = limpiarEmoji(tFn('lbl-idioma-titulo', 'Idioma de la Interfaz')) || 'Idioma de la Interfaz';
  if (elDesc) elDesc.textContent = tFn('lbl-idioma-desc', 'Selecciona el idioma con el que deseas utilizar la aplicación.');
  if (elBtnTxt) elBtnTxt.textContent = tFn('btn-listo', 'Listo');
}

function aplicarIdiomaEnSelectorInicial(overlay: HTMLElement, code: string): void {
  const radio = document.querySelector<HTMLInputElement>(`input[name="radio-idioma"][value="${code}"]`);
  if (radio) radio.checked = true;
  const win = getTutorialHostWindow();
  win?.toggleIdiomaDrop?.(code);
  win?.sincronizarVozConIdiomaUI?.(code);
  overlay.querySelectorAll<HTMLElement>('.lira-idioma-item').forEach((btn) => {
    btn.classList.toggle('activo', btn.dataset.lang === code);
  });
  actualizarTextosModalIdiomaInicial(overlay);
}

function crearOverlaySelectorIdioma(): HTMLElement {
  const overlay = document.createElement('div');
  overlay.id = 'lira-modal-idioma-inicial';
  overlay.innerHTML = `
    <div class="lira-idioma-card" role="dialog" aria-modal="true">
      <div class="lira-idioma-header">
        <div class="lira-idioma-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
        </div>
        <div>
          <h3 id="lira-idioma-inicial-titulo" class="lira-idioma-title">Idioma de la Interfaz</h3>
          <p id="lira-idioma-inicial-desc" class="lira-idioma-desc">Selecciona el idioma con el que deseas utilizar la aplicación.</p>
        </div>
      </div>
      <div id="lira-idioma-inicial-grid" class="lira-idioma-grid"></div>
      <div class="lira-idioma-footer">
        <button type="button" id="lira-idioma-btn-confirmar" class="lira-idioma-btn-continuar">
          <span id="lira-idioma-btn-texto">Listo</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </button>
      </div>
    </div>
  `;
  return overlay;
}

export function mostrarSelectorIdiomaInicial(
  onConfirmarAbrir?: (pasoInicial: number, opts: OpcionesAbrirTutorial) => void,
  permitirSiCompletado = false
): void {
  if (!permitirSiCompletado && (esTutorialCompletado() || esTutorialActivo())) return;
  if (document.getElementById('lira-modal-idioma-inicial')) return;

  const listaIdiomas = obtenerListaIdiomasSelectorInicial();
  const checkedRadio = document.querySelector<HTMLInputElement>('input[name="radio-idioma"]:checked');
  let idiomaSeleccionado = getTutorialHostWindow()?.currentLanguage || checkedRadio?.value || 'es';

  const overlay = crearOverlaySelectorIdioma();
  document.body.appendChild(overlay);

  const grid = overlay.querySelector('#lira-idioma-inicial-grid');
  if (grid) {
    for (const item of listaIdiomas) {
      const btn = document.createElement('div');
      btn.className = `lira-idioma-item${item.code === idiomaSeleccionado ? ' activo' : ''}`;
      btn.dataset.lang = item.code;
      btn.innerHTML = `<span class="lira-idioma-radio-dot"></span><span>${item.label}</span>`;
      btn.addEventListener('click', () => {
        idiomaSeleccionado = item.code;
        aplicarIdiomaEnSelectorInicial(overlay, item.code);
      });
      grid.appendChild(btn);
    }
  }

  actualizarTextosModalIdiomaInicial(overlay);
  const cerrarYContinuar = (aplicar: boolean): void => {
    window.removeEventListener('keydown', onEscape);
    if (aplicar) aplicarIdiomaEnSelectorInicial(overlay, idiomaSeleccionado);
    overlay.remove();
    onConfirmarAbrir?.(0, { auto: true, desdeSelectorIdioma: true });
  };
  const onEscape = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') cerrarYContinuar(false);
  };
  window.addEventListener('keydown', onEscape);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) cerrarYContinuar(false);
  });
  const btnConfirmar = overlay.querySelector('#lira-idioma-btn-confirmar');
  btnConfirmar?.addEventListener('click', () => cerrarYContinuar(true));
}
