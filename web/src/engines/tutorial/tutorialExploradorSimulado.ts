/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

const ID_EXPLORADOR = 'tour-explorador-simulado';

export function cerrarExploradorSimuladoTutorial(): void {
  if (typeof document === 'undefined') return;
  const existente = document.getElementById(ID_EXPLORADOR);
  if (existente) existente.remove();
}

export function abrirExploradorSimuladoTutorial(onAbrirArchivoDemo: () => void): void {
  if (typeof document === 'undefined') return;
  cerrarExploradorSimuladoTutorial();

  const overlay = document.createElement('div');
  overlay.id = ID_EXPLORADOR;
  overlay.className = 'tour-exp-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Abrir');

  overlay.innerHTML = `
    <div class="tour-exp-dialog">
      <div class="tour-exp-header">
        <div class="tour-exp-title">
          <svg class="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
          </svg>
          <span>Abrir</span>
        </div>
        <button id="btn-tour-exp-cerrar" type="button" class="tour-exp-close" aria-label="Cerrar">✕</button>
      </div>
      <div class="tour-exp-toolbar">
        <div class="tour-exp-nav-btns" aria-hidden="true">
          <span class="tour-exp-nav-btn disabled">←</span>
          <span class="tour-exp-nav-btn disabled">→</span>
          <span class="tour-exp-nav-btn disabled">↑</span>
        </div>
        <div class="tour-exp-address-bar" aria-label="Ruta actual">
          <svg class="lira-svg-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <line x1="8" y1="21" x2="16" y2="21"></line>
            <line x1="12" y1="17" x2="12" y2="21"></line>
          </svg>
          <span>Este equipo &rsaquo; LiraLoud &rsaquo; Tutorial</span>
        </div>
        <div class="tour-exp-search-box">
          <input type="text" value="Buscar en Tutorial" readonly tabindex="-1" aria-label="Buscar en Tutorial" />
        </div>
      </div>
      <div class="tour-exp-body">
        <aside class="tour-exp-sidebar" aria-label="Acceso rápido">
          <div class="tour-exp-sidebar-group">Acceso rápido</div>
          <button type="button" class="tour-exp-dir activo" data-exp-dir="practica">
            <svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
            <span>Tutorial</span>
          </button>
          <button type="button" class="tour-exp-dir bloqueado" data-exp-dir="escritorio">
            <svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>Escritorio</span>
          </button>
          <button type="button" class="tour-exp-dir bloqueado" data-exp-dir="descargas">
            <svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>Descargas</span>
          </button>
          <button type="button" class="tour-exp-dir bloqueado" data-exp-dir="documentos">
            <svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>Documentos</span>
          </button>
          <button type="button" class="tour-exp-dir bloqueado" data-exp-dir="imagenes">
            <svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span>Imágenes</span>
          </button>
        </aside>
        <div class="tour-exp-main">
          <div id="tour-exp-aviso-bloqueo" class="tour-exp-aviso-bloqueo" hidden>
            Durante esta práctica del tutorial las demás carpetas están bloqueadas para que abras el documento de prueba preparado.
          </div>
          <div class="tour-exp-col-headers" aria-hidden="true">
            <span>Nombre</span>
            <span>Fecha de modificación</span>
            <span>Tipo</span>
            <span>Tamaño</span>
          </div>
          <div id="tour-exp-archivo-demo" class="tour-exp-file selected" role="option" aria-selected="true" tabindex="0">
            <div class="tour-exp-file-col-name">
              <svg class="lira-svg-icon tour-exp-pdf-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              <span class="tour-exp-file-name">Prueba_LiraLoud_Tutorial.pdf</span>
            </div>
            <span class="tour-exp-file-col">Hoy</span>
            <span class="tour-exp-file-col">Documento PDF</span>
            <span class="tour-exp-file-col">248 KB</span>
          </div>
        </div>
      </div>
      <div class="tour-exp-footer">
        <div class="tour-exp-footer-fields">
          <label class="tour-exp-field-label" for="tour-exp-input-nombre">Nombre:</label>
          <input id="tour-exp-input-nombre" type="text" class="tour-exp-field-input" value="Prueba_LiraLoud_Tutorial.pdf" readonly />
          <div class="tour-exp-filter-box" aria-label="Filtro de archivos">Documentos (*.pdf; *.docx)</div>
        </div>
        <div class="tour-exp-footer-actions">
          <button id="btn-tour-exp-abrir" type="button" class="tour-btn tour-btn-primary">Abrir</button>
          <button id="btn-tour-exp-cancelar" type="button" class="tour-btn tour-btn-secondary">Cancelar</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const avisoEl = overlay.querySelector<HTMLElement>('#tour-exp-aviso-bloqueo');
  const dirsBloqueados = overlay.querySelectorAll<HTMLElement>('.tour-exp-dir.bloqueado');
  dirsBloqueados.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!avisoEl) return;
      avisoEl.hidden = false;
      avisoEl.classList.remove('pulse');
      void avisoEl.offsetWidth;
      avisoEl.classList.add('pulse');
    });
  });

  const confirmarAbrir = () => {
    cerrarExploradorSimuladoTutorial();
    onAbrirArchivoDemo();
  };

  overlay.querySelector('#btn-tour-exp-cerrar')?.addEventListener('click', cerrarExploradorSimuladoTutorial);
  overlay.querySelector('#btn-tour-exp-cancelar')?.addEventListener('click', cerrarExploradorSimuladoTutorial);
  overlay.querySelector('#btn-tour-exp-abrir')?.addEventListener('click', confirmarAbrir);
  overlay.querySelector('#tour-exp-archivo-demo')?.addEventListener('dblclick', confirmarAbrir);
}
