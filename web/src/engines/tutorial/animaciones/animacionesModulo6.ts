/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getTourText } from '../tutorialDatos';

export function renderAnimM6ExtraccionIntro(): string {
  return `
    <div class="tour-anim-stage tour-anim-stage-scenes" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_m6_ext_problema">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">📖</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-ext-doc-types', 'Libro · Informe · Manual')}</span>
            </div>
            <div class="tour-anim-m6-doc">
              <div class="tour-anim-m6-line"></div>
              <div class="tour-anim-m6-line tour-anim-m6-line-hl" data-cue="cue_m6_ext_problema">${getTourText('tour-anim-m6-ext-key-idea', 'Idea clave en la página 14')}</div>
              <div class="tour-anim-m6-line"></div>
              <div class="tour-anim-m6-line tour-anim-m6-line-short"></div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_ext_colores">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">🎨</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-ext-color-title', 'Organiza por color')}</span>
            </div>
            <div class="tour-anim-m6-tags" data-cue="cue_m6_ext_colores">
              <div class="tour-anim-m6-tag tour-anim-m6-tag-primary">
                <span class="tour-anim-m6-dot"></span>
                <span>${getTourText('tour-anim-m6-ext-main-ideas', 'Ideas principales')}</span>
              </div>
              <div class="tour-anim-m6-tag tour-anim-m6-tag-secondary">
                <span class="tour-anim-m6-dot"></span>
                <span>${getTourText('tour-anim-m6-ext-quotes-review', 'Citas y datos por revisar')}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_ext_gestor">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">🗂️</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-ext-manager-title', 'Gestor de Extracción')}</span>
            </div>
            <div class="tour-anim-m6-gestor" data-cue="cue_m6_ext_gestor">
              <div class="tour-anim-m6-item"><span>${getTourText('tour-anim-m6-ext-page-14', 'Pág. 14')}</span><span>${getTourText('tour-anim-m6-ext-main-idea', 'Idea principal')}</span></div>
              <div class="tour-anim-m6-item"><span>${getTourText('tour-anim-m6-ext-page-28', 'Pág. 28')}</span><span>${getTourText('tour-anim-m6-ext-data-review', 'Dato para revisar')}</span></div>
              <div class="tour-anim-m6-pill">${getTourText('tour-anim-m6-ext-ready-ai', 'Listo para consultar con Lira AI')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM6RecorteDrag(): string {
  return `
    <div class="tour-anim-stage tour-anim-stage-scenes" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_m6_rec_problema">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">📊</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-rec-media-types', 'Gráficas · Tablas · Imágenes')}</span>
            </div>
            <div class="tour-anim-m6-diagram" data-cue="cue_m6_rec_problema">
              <div class="tour-anim-m6-bars">
                <span class="tour-anim-m6-bar"></span>
                <span class="tour-anim-m6-bar"></span>
                <span class="tour-anim-m6-bar"></span>
              </div>
              <span class="tour-anim-m6-caption">${getTourText('tour-anim-m6-rec-no-highlight', 'No se puede subrayar como texto')}</span>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_rec_gesto,cue_m6_rec_soltar">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-drag-steps" data-cue="cue_m6_rec_gesto">
              <span>${getTourText('tour-anim-m6-rec-step-hold', '1. Mantén clic')}</span>
              <span>${getTourText('tour-anim-m6-rec-step-drag', '2. Arrastra')}</span>
              <span data-cue="cue_m6_rec_soltar">${getTourText('tour-anim-m6-rec-step-release', '3. Suelta')}</span>
            </div>
            <div class="tour-anim-m6-canvas">
              <div class="tour-anim-m6-target-img">
                <div class="tour-anim-m6-bars">
                  <span class="tour-anim-m6-bar"></span>
                  <span class="tour-anim-m6-bar"></span>
                  <span class="tour-anim-m6-bar"></span>
                </div>
              </div>
              <div class="tour-anim-m6-drag-box"></div>
              <div class="tour-anim-m6-drag-cursor">
                <span class="tour-anim-m6-drag-ripple"></span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 9-6.5 1.8L9.8 20z" fill="currentColor"/></svg>
              </div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_rec_gestor">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">🖼️</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-rec-saved-title', 'Captura guardada')}</span>
            </div>
            <div class="tour-anim-m6-gestor" data-cue="cue_m6_rec_gestor">
              <div class="tour-anim-m6-item"><span>${getTourText('tour-anim-m6-rec-page-chart', 'Pág. 1 · Gráfica')}</span><span>${getTourText('tour-anim-m6-rec-high-res', 'Alta resolución')}</span></div>
              <div class="tour-anim-m6-pill">${getTourText('tour-anim-m6-rec-saved-manager', 'Guardada en el Gestor de Extracción')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM6NotasFlujo(): string {
  return `
    <div class="tour-anim-stage tour-anim-stage-scenes" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_m6_nota_problema">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">💡</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-nota-ideas-title', 'Ideas y pendientes al leer')}</span>
            </div>
            <div class="tour-anim-m6-doc" data-cue="cue_m6_nota_problema">
              <div class="tour-anim-m6-line"></div>
              <div class="tour-anim-m6-line tour-anim-m6-line-short"></div>
              <div class="tour-anim-m6-pill">${getTourText('tour-anim-m6-nota-no-lose-page', 'Anota sin perder tu página')}</div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_nota_rapida">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">📝</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-nota-quick-title', 'Nota Rápida')} (Alt + N)</span>
            </div>
            <div class="tour-anim-m6-gestor" data-cue="cue_m6_nota_rapida">
              <div class="tour-anim-m6-item"><span>${getTourText('tour-anim-m6-nota-current-page', 'Pág. actual')}</span><span>${getTourText('tour-anim-m6-nota-auto-link', 'Se vincula sola')}</span></div>
              <div class="tour-anim-m6-line tour-anim-m6-line-short"></div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_m6_nota_cuaderno">
          <div class="tour-anim-m6-card">
            <div class="tour-anim-m6-head">
              <span class="tour-anim-m6-chip">📓</span>
              <span class="tour-anim-m6-title">${getTourText('tour-anim-m6-nota-notebook-title', 'Cuaderno de Notas')} (N)</span>
            </div>
            <div class="tour-anim-m6-gestor" data-cue="cue_m6_nota_cuaderno">
              <div class="tour-anim-m6-item"><span>${getTourText('tour-anim-m6-nota-markdown', 'Formato Markdown')}</span><span>${getTourText('tour-anim-m6-nota-searchable', 'Buscable y ordenado')}</span></div>
              <div class="tour-anim-m6-pill">${getTourText('tour-anim-m6-nota-obsidian', 'Compatible con Obsidian')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
