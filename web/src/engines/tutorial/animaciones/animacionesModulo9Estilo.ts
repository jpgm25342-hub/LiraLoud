/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

/**
 * Animaciones modulares de 3 escenas a cuadro completo (.tour-anim-scenes)
 * para el Módulo 9: Estilo, Modo Zen y Preferencias.
 * Cero colores hardcodeados: exclusivamente variables --ui-* y clases semánticas.
 */

export function renderAnimM9TemasColores(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m9-temas">
      <div class="tour-anim-scene scene-active" data-scene-cues="m9_tema_problema">
        <div class="tour-anim-scene-head">1 · Lectura nocturna o prolongada</div>
        <div class="tour-anim-m9-page tour-anim-m9-page-glare">
          <div class="tour-anim-m9-line tour-anim-m9-line-lg"></div>
          <div class="tour-anim-m9-line"></div>
          <div class="tour-anim-m9-line tour-anim-m9-line-sm"></div>
          <div class="tour-anim-m9-badge-warn" data-cue="m9_tema_problema">Fatiga visual con fondo brillante</div>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_tema_paletas">
        <div class="tour-anim-scene-head">2 · 5 temas y Modo Noche</div>
        <div class="tour-anim-m9-swatches" data-cue="m9_tema_paletas">
          <span class="tour-anim-m9-swatch">Café</span>
          <span class="tour-anim-m9-swatch">Pizarra</span>
          <span class="tour-anim-m9-swatch">Salvia</span>
          <span class="tour-anim-m9-swatch">Tinta</span>
          <span class="tour-anim-m9-swatch tour-anim-m9-swatch-dark">Oscuro</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_tema_pdf">
        <div class="tour-anim-scene-head">3 · Apariencia del documento</div>
        <div class="tour-anim-m9-page tour-anim-m9-page-tuned" data-cue="m9_tema_pdf">
          <div class="tour-anim-m9-line tour-anim-m9-line-lg"></div>
          <div class="tour-anim-m9-line"></div>
          <div class="tour-anim-m9-badge-ok">Recorte · Zoom · Márgenes</div>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimModoZen(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m9-zen">
      <div class="tour-anim-scene scene-active" data-scene-cues="m9_zen_problema">
        <div class="tour-anim-scene-head">1 · Barra superior saturada</div>
        <div class="tour-anim-m9-toolbar" data-cue="m9_zen_problema">
          <span class="tour-anim-m9-pill">PDF</span>
          <span class="tour-anim-m9-pill">Voz</span>
          <span class="tour-anim-m9-pill">Filtros</span>
          <span class="tour-anim-m9-pill">Dicc</span>
          <span class="tour-anim-m9-pill">Teatro</span>
          <span class="tour-anim-m9-pill">IA</span>
          <span class="tour-anim-m9-pill">MP3</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_zen_dock">
        <div class="tour-anim-scene-head">2 · Modo Zen despeja la vista</div>
        <div class="tour-anim-m9-zen-stage" data-cue="m9_zen_dock">
          <span class="tour-anim-m9-dock-bubble">Zen</span>
          <span class="tour-anim-m9-dock-chip">Lectura limpia sin distracciones</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_zen_botones">
        <div class="tour-anim-scene-head">3 · Elige qué botones mostrar</div>
        <div class="tour-anim-m9-toggles" data-cue="m9_zen_botones">
          <span class="tour-anim-m9-toggle">Filtros ✓</span>
          <span class="tour-anim-m9-toggle">Abreviaturas ✓</span>
          <span class="tour-anim-m9-toggle">Teatro ✓</span>
          <span class="tour-anim-m9-toggle">MP3 ✓</span>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM9ResaltadoPalabras(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m9-resaltado">
      <div class="tour-anim-scene scene-active" data-scene-cues="m9_res_problema">
        <div class="tour-anim-scene-head">1 · Seguir la narración a tu ritmo</div>
        <div class="tour-anim-m9-karaoke-box" data-cue="m9_res_problema">
          <span>Cada palabra se ilumina al sonar</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_res_modo">
        <div class="tour-anim-scene-head">2 · Brinco o Llenado fluido</div>
        <div class="tour-anim-m9-karaoke-modes" data-cue="m9_res_modo">
          <span class="tour-anim-m9-pill">Brinco</span>
          <span class="tour-anim-m9-pill tour-anim-m9-pill-active">Llenado fluido</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_res_sub">
        <div class="tour-anim-scene-head">3 · Color, grosor y subtítulos</div>
        <div class="tour-anim-m9-sub-box" data-cue="m9_res_sub">
          <span class="tour-anim-m9-word-hl">Color</span>
          <span>· Grosor · Interlineado · Separación</span>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimEstiloPreferencias(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m9-prefs">
      <div class="tour-anim-scene scene-active" data-scene-cues="m9_pref_atajos">
        <div class="tour-anim-scene-head">1 · Atajos de teclado a tu medida</div>
        <div class="tour-anim-m9-keys" data-cue="m9_pref_atajos">
          <kbd class="tour-anim-m9-kbd">Espacio</kbd>
          <kbd class="tour-anim-m9-kbd">Alt + N</kbd>
          <kbd class="tour-anim-m9-kbd">Ctrl + F</kbd>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_pref_rendimiento">
        <div class="tour-anim-scene-head">2 · Privacidad offline y rendimiento</div>
        <div class="tour-anim-m9-perf" data-cue="m9_pref_rendimiento">
          <span class="tour-anim-m9-pill">100% Offline</span>
          <span class="tour-anim-m9-pill">Pre-renderizado</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="m9_pref_idioma">
        <div class="tour-anim-scene-head">3 · Idioma de la interfaz</div>
        <div class="tour-anim-m9-lang" data-cue="m9_pref_idioma">
          <span class="tour-anim-m9-pill tour-anim-m9-pill-active">ES</span>
          <span class="tour-anim-m9-pill">EN</span>
          <span class="tour-anim-m9-pill">FR</span>
          <span class="tour-anim-m9-pill">PT</span>
        </div>
      </div>
    </div>
  `;
}
