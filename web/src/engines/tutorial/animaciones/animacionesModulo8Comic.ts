/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getTourText } from '../tutorialDatos';

export function renderAnimM8ComicPorque(): string {
  return `<div class="tour-anim-stage tour-anim-scenes tour-anim-m8-comic-porque">
  <div class="tour-anim-scene scene-active" data-scene-cues="libro-roto">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge">${getTourText('tour-anim-m8-book-mode', 'Modo Libro')}</div>
      <div class="tour-anim-m8-panels-row">
        <div class="tour-anim-m8-panel"><span>1</span></div>
        <div class="tour-anim-m8-panel"><span>2</span></div>
      </div>
      <div class="tour-anim-m8-scanline-h" data-cue="libro-roto"></div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="comic-detecta">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge tour-anim-m8-badge-ok">${getTourText('tour-anim-m8-comic-mode', 'Modo Cómic')}</div>
      <div class="tour-anim-m8-panels-row">
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok" data-cue="comic-detecta">
          <span>1</span>
          <div class="tour-anim-m8-bubble"></div>
        </div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok">
          <span>2</span>
          <div class="tour-anim-m8-bubble"></div>
        </div>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="comic-controles">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-dock" data-cue="comic-controles">
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-pill-comic', 'Cómic')}</span>
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-pill-direction', 'Dirección')}</span>
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-pill-panels', 'Viñetas')}</span>
      </div>
    </div>
  </div>
</div>`;
}

export function renderAnimM8ComicDireccion(): string {
  return `<div class="tour-anim-stage tour-anim-scenes tour-anim-m8-comic-direccion">
  <div class="tour-anim-scene scene-active" data-scene-cues="dir-ltr">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge">${getTourText('tour-anim-m8-pill-comic', 'Cómic')} →</div>
      <div class="tour-anim-m8-panels-row" data-cue="dir-ltr">
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>1</span></div>
        <div class="tour-anim-m8-arrow">→</div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>2</span></div>
        <div class="tour-anim-m8-arrow">→</div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>3</span></div>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="dir-rtl">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge tour-anim-m8-badge-ok">← Manga</div>
      <div class="tour-anim-m8-panels-row" data-cue="dir-rtl">
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>3</span></div>
        <div class="tour-anim-m8-arrow">←</div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>2</span></div>
        <div class="tour-anim-m8-arrow">←</div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>1</span></div>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="dir-toggle">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-dock" data-cue="dir-toggle">
        <span class="tour-anim-m8-pill tour-anim-m8-pill-active">${getTourText('tour-anim-m8-pill-comic', 'Cómic')} → / ← Manga</span>
      </div>
    </div>
  </div>
</div>`;
}

export function renderAnimComicVinietas(): string {
  return `<div class="tour-anim-stage tour-anim-scenes tour-anim-m8-vinietas">
  <div class="tour-anim-scene scene-active" data-scene-cues="vin-recorte">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-panel tour-anim-m8-panel-short" data-cue="vin-recorte">
        <span>1</span>
        <div class="tour-anim-m8-handle"></div>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="vin-barra">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-dock" data-cue="vin-barra">
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-tool-select', 'Seleccionar')}</span>
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-tool-panel', 'Viñeta')}</span>
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-tool-bubble', 'Globo')}</span>
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-tool-order', 'Orden')}</span>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="vin-ajuste">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-panels-row" data-cue="vin-ajuste">
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>1</span></div>
        <div class="tour-anim-m8-panel tour-anim-m8-panel-ok"><span>2</span></div>
      </div>
    </div>
  </div>
</div>`;
}

export function renderAnimComicTeatro(): string {
  return `<div class="tour-anim-stage tour-anim-scenes tour-anim-m8-teatro">
  <div class="tour-anim-scene scene-active" data-scene-cues="tea-secuencia">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge tour-anim-m8-badge-ok">${getTourText('tour-anim-m8-theater-sequence', 'Secuencia')}</div>
      <div class="tour-anim-m8-panel tour-anim-m8-panel-ok" data-cue="tea-secuencia">
        <span>1</span>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="tea-sfx">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-badge">SFX</div>
      <div class="tour-anim-m8-dock" data-cue="tea-sfx">
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-theater-audio', 'Audio')} / SFX</span>
      </div>
    </div>
  </div>
  <div class="tour-anim-scene" data-scene-cues="tea-guardar">
    <div class="tour-anim-m8-card">
      <div class="tour-anim-m8-dock" data-cue="tea-guardar">
        <span class="tour-anim-m8-pill">${getTourText('tour-anim-m8-theater-restore', 'Restaurar')}</span>
        <span class="tour-anim-m8-pill tour-anim-m8-pill-active">${getTourText('tour-anim-m8-theater-save', 'Guardar')}</span>
      </div>
    </div>
  </div>
</div>`;
}
