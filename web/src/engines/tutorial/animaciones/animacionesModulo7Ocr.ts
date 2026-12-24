/**
 * Animaciones .tour-anim-scenes de 3 escenas a cuadro completo para el Módulo 7
 * (OCR y Exportación de Audio y PDF). Cero colores hardcodeados: solo var(--ui-*).
 */

import { getTourText } from '../tutorialDatos';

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
          <span class="tour-anim-m7-badge-warn">${getTourText('tour-anim-m7-ocr-no-text', 'Imagen sin texto seleccionable')}</span>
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
          <span class="tour-anim-m7-badge-ok">RapidOCR · ${getTourText('tour-anim-m7-ocr-ready', 'Texto interactivo listo')}</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_auto">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_auto">
          <div class="tour-anim-m7-page-flip">
            <span class="tour-anim-m7-pill">${getTourText('tour-anim-m7-ocr-p1', 'p. 1')}</span>
            <span class="tour-anim-m7-arrow">→</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">${getTourText('tour-anim-m7-ocr-p2', 'p. 2')}</span>
          </div>
          <span class="tour-anim-m7-badge-ok">Auto-OCR · ${getTourText('tour-anim-m7-ocr-auto-on', 'ON al navegar')}</span>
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
          <span class="tour-anim-m7-pill tour-anim-m7-pill-active">↻ ${getTourText('tour-anim-m7-ocr-force-current', 'Forzar OCR · Página actual')}</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_rango">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_rango">
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill">${getTourText('tour-anim-m7-ocr-range-1-3', 'p. 1–3')}</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">${getTourText('tour-anim-m7-ocr-range-4-12', 'p. 4–12')}</span>
            <span class="tour-anim-m7-pill">${getTourText('tour-anim-m7-ocr-full-doc', 'Todo el documento')}</span>
          </div>
          <span class="tour-anim-m7-badge-ok">${getTourText('tour-anim-m7-ocr-batch-scan', 'Escaneo por rango o en lote')}</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_ocr_precision">
        <div class="tour-anim-m7-card" data-cue="cue_m7_ocr_precision">
          <div class="tour-anim-m7-strip">
            <span class="tour-anim-m7-pill">${getTourText('tour-anim-m7-ocr-standard-fast', 'Estándar · Rápido')}</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">${getTourText('tour-anim-m7-ocr-high-precision', 'Alta precisión · Texto pequeño o denso')}</span>
          </div>
          <span class="tour-anim-m7-badge-ok">${getTourText('tour-anim-m7-ocr-languages', 'Latino · Inglés · Chino · Cirílico...')}</span>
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
            <span class="tour-anim-m7-pill">🎧 ${getTourText('tour-anim-m7-exp-listen-offscreen', 'Escuchar sin pantalla')}</span>
            <span class="tour-anim-m7-pill">📄 ${getTourText('tour-anim-m7-exp-save-edited-pdf', 'Guardar PDF editado')}</span>
          </div>
          <span class="tour-anim-m7-badge-ok">${getTourText('tour-anim-m7-exp-audio-docs', 'Exportar Audio y Documentos')}</span>
        </div>
      </div>
      <div class="tour-anim-scene" data-scene-cues="cue_m7_exp_ubicacion">
        <div class="tour-anim-m7-card tour-anim-m7-mouse-walk" data-cue="cue_m7_exp_ubicacion">
          <div class="tour-anim-m7-walk-bar">
            <span class="tour-anim-m7-walk-btn tour-anim-m7-walk-menu">☰ ${getTourText('tour-anim-m7-exp-main-menu', 'Menú Principal')}</span>
          </div>
          <div class="tour-anim-m7-walk-dropdown">
            <span class="tour-anim-m7-walk-item">📂 ${getTourText('tour-anim-m7-exp-open-pdf', 'Abrir PDF')}</span>
            <span class="tour-anim-m7-walk-item tour-anim-m7-walk-target">⬇ ${getTourText('tour-anim-m7-exp-download-export', 'Descargar / Exportar')}</span>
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
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">🎧 ${getTourText('tour-anim-m7-exp-tab-audio', 'Audio')} (MP3 / WAV)</span>
            <span class="tour-anim-m7-pill tour-anim-m7-pill-active">📄 ${getTourText('tour-anim-m7-exp-tab-docs', 'Documentos')} (PDF)</span>
          </div>
        </div>
      </div>
    </div>
  `;
}
