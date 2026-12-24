/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  avanzarPasoTutorial,
  repetirAudioTutorial,
  retrocederPasoTutorial,
  saltarTutorial,
  toggleAudioTutorial,
  togglePausaTutorial,
  volverAlHubDesdeTour,
} from '../../engines/tutorial/tutorialLazy';

export function TourGuia() {
  return (
    <>
      <div id="tour-hub-overlay" class="tour-hub-overlay" style={{ display: 'none' }} />
      <div id="tour-cierre-overlay" class="tour-cierre-overlay" style={{ display: 'none' }} />
      <div id="tour-guia-overlay" style={{ display: 'none' }} />
      <div
        id="tour-card"
        class="tour-card"
        style={{ display: 'none' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div class="tour-card-header">
          <span id="tour-step-badge" class="tour-step-badge" data-i18n="tut-progreso">
            Paso 1 de 8
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              id="btn-tour-repeat"
              class="tour-btn-skip"
              onClick={() => repetirAudioTutorial()}
              title="Repetir audio del paso"
              data-i18n-title="tour-btn-repetir-title"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <svg
                class="lira-svg-icon"
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <polyline points="1 4 1 10 7 10" />
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              <span data-i18n="tour-btn-repetir">Repetir</span>
            </button>
            <button
              id="btn-tour-pause"
              class="tour-btn-skip"
              onClick={() => togglePausaTutorial()}
              title="Pausar el tutorial"
              data-i18n-title="tour-btn-pausa-title"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <svg
                class="lira-svg-icon"
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
              <span id="tour-btn-pausa-texto" data-i18n="tour-btn-pausa">
                Pausa
              </span>
            </button>
            <button
              id="btn-tour-audio-toggle"
              class="tour-btn-skip"
              onClick={() => toggleAudioTutorial()}
              title="Voz del tutorial"
              data-i18n-title="tour-btn-voz-title"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <svg
                class="lira-svg-icon"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
              <span id="tour-btn-voz-texto" data-i18n="tour-btn-voz">
                Voz
              </span>
            </button>
            <button
              id="btn-tour-hub"
              class="tour-btn-skip"
              onClick={() => volverAlHubDesdeTour()}
              title="Menú de módulos"
              data-i18n-title="tour-btn-hub-title"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <span data-i18n="tour-btn-hub">Módulos</span>
            </button>
            <button
              id="btn-tour-skip"
              class="tour-btn-skip"
              onClick={() => {
                void saltarTutorial();
              }}
              title="Saltar guía"
              data-i18n-title="btn-saltar-tutorial"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <svg
                class="lira-svg-icon"
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              <span data-i18n="btn-saltar-tutorial">Saltar Guía</span>
            </button>
          </div>
        </div>
        <h3
          id="tour-card-title"
          class="tour-card-title"
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <svg
            class="lira-svg-icon"
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3l1.91 5.09L19 10l-5.09 1.91L12 17l-1.91-5.09L5 10l5.09-1.91L12 3z" />
          </svg>
          <span id="tour-card-title-texto" data-i18n="tour-paso1-titulo">
            Bienvenido a LiraLoud
          </span>
        </h3>
        <div id="tour-card-body" class="tour-card-body" />
        <div class="tour-card-footer">
          <button
            id="btn-tour-prev"
            class="tour-btn tour-btn-secondary"
            onClick={() => retrocederPasoTutorial()}
          >
            <svg
              class="lira-svg-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span data-i18n="btn-tut-anterior">Anterior</span>
          </button>
          <div style={{ flex: 1 }} />
          <button
            id="btn-tour-next"
            class="tour-btn tour-btn-primary"
            onClick={() => avanzarPasoTutorial()}
          >
            <span id="btn-tour-next-texto" data-i18n="btn-tut-siguiente">
              Siguiente
            </span>
            <svg
              class="lira-svg-icon"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
