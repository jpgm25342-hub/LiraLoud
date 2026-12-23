/**
 * Animaciones .tour-anim-scenes de 3 escenas a cuadro completo para el Módulo 7
 * (OCR y Exportación de Audio y PDF). Cero colores hardcodeados: solo var(--ui-*).
 */

export function renderAnimM7OcrEscaneo(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m7-escaneo">
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_problema">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_problema">
          <div class="tour-anim-m7-page tour-anim-m7-page-blur">
            <div class="tour-anim-m7-line tour-anim-m7-line-lg"></div>
            <div class="tour-anim-m7-line"></div>
            <div class="tour-anim-m7-line tour-anim-m7-line-sm"></div>
          </div>
          <span class="tour-anim-m7-badge-warn">Imagen sin texto seleccionable</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_rayo">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_rayo">
          <div class="tour-anim-m7-page tour-anim-m7-page-scan">
            <div class="tour-anim-m7-laser"></div>
            <div class="tour-anim-m7-line tour-anim-m7-line-lg"></div>
            <div class="tour-anim-m7-line"></div>
            <div class="tour-anim-m7-line tour-anim-m7-line-sm"></div>
          </div>
          <span class="tour-anim-m7-badge-ok">RapidOCR · Texto interactivo listo</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_auto">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_auto">
          <div class="tour-anim-m7-page-flip">
            <span class="tour-anim-m7-pill">p. 1</span>
            <span class="tour-anim-m7-arrow">→</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">p. 2</span>
          </div>
          <span class="tour-anim-m7-badge-ok">Auto-OCR · ON al navegar</span>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM7OcrModos(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m7-modos">
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_forzar">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_forzar">
          <div class="tour-anim-m7-page tour-anim-m7-page-scan">
            <div class="tour-anim-m7-line tour-anim-m7-line-lg"></div>
            <div class="tour-anim-m7-line"></div>
          </div>
          <span class="tour-anim-m7-pill tour-anim-m7-pill-active">↻ Forzar OCR · Página actual</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_rango">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_rango">
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill">p. 1–3</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">p. 4–12</span>
            <span class="tour-anim-m7-pill">Todo el documento</span>
          </div>
          <span class="tour-anim-m7-badge-ok">Escaneo por rango o en lote</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_precision">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_precision">
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill">Estándar · Rápido</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">Alta precisión · Texto pequeño o denso</span>
          </div>
          <span class="tour-anim-m7-badge-ok">Latino · Inglés · Chino · Cirílico...</span>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM7ExportarAudioPdf(): string {
  return `
    <div class="tour-anim-stage tour-anim-scenes tour-anim-m7-exportar">
      <div class="tour-anim-scene" data-scene-cues="cue_m7_exp_problema">
        <div class="tour-anim-m7-card" data-cue="cue_m7_exp_problema">
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill">🎧 Escuchar sin pantalla</span>
            <span class="tour-anim-m7-pill">📄 Guardar PDF editado</span>
          </div>
          <span class="tour-anim-m7-badge-ok">Exportar Audio y Documentos</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_exp_ubicacion">
        <div class="tour-anim-m7-card tour-anim-m7-mouse-walk" data-cue="cue_m7_exp_ubicacion">
          <div class="tour-anim-m7-walk-bar">
            <span class="tour-anim-m7-walk-btn tour-anim-m7-walk-menu">☰ Menú Principal</span>
          </div>
          <div class="tour-anim-m7-walk-dropdown">
            <span class="tour-anim-m7-walk-item">📂 Abrir PDF</span>
            <span class="tour-anim-m7-walk-item tour-anim-m7-walk-target">⬇ Descargar / Exportar</span>
          </div>
          <span class="tour-anim-m7-walk-cursor" aria-hidden="true">🖱️</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_exp_dos_pestanas">
        <div class="tour-anim-m7-card" data-cue="cue_m7_exp_dos_pestanas">
          <div class="tour-anim-m7-waves">
            <span class="tour-anim-m7-bar"></span>
            <span class="tour-anim-m7-bar"></span>
            <span class="tour-anim-m7-bar"></span>
            <span class="tour-anim-m7-bar"></span>
            <span class="tour-anim-m7-bar"></span>
          </div>
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">🎧 Audio (MP3 / WAV)</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">📄 Documentos (PDF)</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
