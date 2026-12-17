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

const ESTILOS_SELECTOR_IDIOMA = `
  #lira-modal-idioma-inicial {
    position: fixed; inset: 0; z-index: 98000; display: flex;
    align-items: center; justify-content: center;
    background: rgba(15, 23, 42, 0.62); backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px); animation: liraFadeInIdioma 0.22s ease-out;
  }
  @keyframes liraFadeInIdioma {
    from { opacity: 0; transform: scale(0.97); }
    to { opacity: 1; transform: scale(1); }
  }
  .lira-idioma-card {
    width: 500px; max-width: calc(100vw - 32px); background: #ffffff; color: var(--ui-ink);
    border-radius: 14px; border: 1px solid #e2e8f0; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    padding: 24px; display: flex; flex-direction: column; gap: 16px;
  }
  .lira-idioma-header { display: flex; align-items: center; gap: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
  .lira-idioma-icon { width: 40px; height: 40px; border-radius: 10px; background: var(--ui-subcard); color: var(--ui-ink); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .lira-idioma-title { margin: 0; font-size: 17px; font-weight: 700; color: var(--ui-ink); }
  .lira-idioma-desc { margin: 3px 0 0 0; font-size: 12px; color: var(--ui-ink-muted); line-height: 1.4; }
  .lira-idioma-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-height: 310px; overflow-y: auto; padding-right: 2px; }
  .lira-idioma-item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background: var(--ui-card); color: var(--ui-ink); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.16s ease; user-select: none; }
  .lira-idioma-item:hover { background: var(--ui-subcard); border-color: var(--ui-ink-muted); }
  .lira-idioma-item.activo { background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.25); }
  .lira-idioma-radio-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid #94a3b8; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .lira-idioma-item.activo .lira-idioma-radio-dot { border-color: #2563eb; }
  .lira-idioma-item.activo .lira-idioma-radio-dot::after { content: ''; width: 8px; height: 8px; border-radius: 50%; background: #2563eb; }
  .lira-idioma-footer { display: flex; justify-content: flex-end; padding-top: 8px; border-top: 1px solid #e2e8f0; }
  .lira-idioma-btn-continuar { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 22px; border-radius: 8px; border: 1px solid transparent; background: #2563eb; color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer; transition: all 0.18s ease; }
  .lira-idioma-btn-continuar:hover { background: #1d4ed8; transform: translateY(-1px); }
  body.ui-dark-mode .lira-idioma-card { background: #161b22; color: #e6edf3; border-color: #30363d; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7); }
  body.ui-dark-mode .lira-idioma-header, body.ui-dark-mode .lira-idioma-footer { border-color: #30363d; }
  body.ui-dark-mode .lira-idioma-icon { background: #21262d; color: #e6edf3; border: 1px solid #30363d; }
  body.ui-dark-mode .lira-idioma-title { color: #f0f6fc; }
  body.ui-dark-mode .lira-idioma-desc { color: #8b949e; }
  body.ui-dark-mode .lira-idioma-item { background: #0d1117; border-color: #30363d; color: #c9d1d9; }
  body.ui-dark-mode .lira-idioma-item:hover { background: #21262d; border-color: #484f58; color: #f0f6fc; }
  body.ui-dark-mode .lira-idioma-item.activo { background: #21262d; border-color: #58a6ff; color: #ffffff; box-shadow: 0 0 0 1px rgba(88, 166, 255, 0.3); }
  body.ui-dark-mode .lira-idioma-item.activo .lira-idioma-radio-dot { border-color: #58a6ff; }
  body.ui-dark-mode .lira-idioma-item.activo .lira-idioma-radio-dot::after { background: #58a6ff; }
  body.ui-dark-mode .lira-idioma-btn-continuar { background: #21262d; color: #f0f6fc; border-color: #484f58; }
  body.ui-dark-mode .lira-idioma-btn-continuar:hover { background: #30363d; border-color: #8b949e; color: #ffffff; }
`;

function obtenerListaIdiomasSelectorInicial(): IdiomaOpcionTour[] {
  const radiosMenu = Array.from(document.querySelectorAll<HTMLInputElement>('#tab-idioma input[name="radio-idioma"]'));
  if (radiosMenu.length === 0) return IDIOMAS_DISPONIBLES_TOUR;
  return radiosMenu.map((r) => ({
    code: r.value,
    label: (r.parentElement ? r.parentElement.textContent : r.value)?.trim() || r.value,
  }));
}

function inyectarEstilosSelectorIdiomaInicial(): void {
  if (document.getElementById('lira-idioma-inicial-styles')) return;
  const st = document.createElement('style');
  st.id = 'lira-idioma-inicial-styles';
  st.textContent = ESTILOS_SELECTOR_IDIOMA;
  document.head.appendChild(st);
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
  onConfirmarAbrir?: (pasoInicial: number, opts: OpcionesAbrirTutorial) => void
): void {
  if (esTutorialCompletado() || esTutorialActivo()) return;
  if (document.getElementById('lira-modal-idioma-inicial')) return;

  const listaIdiomas = obtenerListaIdiomasSelectorInicial();
  const checkedRadio = document.querySelector<HTMLInputElement>('input[name="radio-idioma"]:checked');
  let idiomaSeleccionado = getTutorialHostWindow()?.currentLanguage || checkedRadio?.value || 'es';

  inyectarEstilosSelectorIdiomaInicial();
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
  const btnConfirmar = overlay.querySelector('#lira-idioma-btn-confirmar');
  btnConfirmar?.addEventListener('click', () => {
    aplicarIdiomaEnSelectorInicial(overlay, idiomaSeleccionado);
    overlay.remove();
    onConfirmarAbrir?.(0, { auto: true, desdeSelectorIdioma: true });
  });
}
