/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  renderAnimAutoLayoutClicDerecho,
  renderAnimM4AbreviaturasIntro,
  renderAnimM4TeatroModos,
} from './animaciones/animacionesModulos3y4';
import {
  renderAnimM5IaMotores,
  renderAnimM5TradMotores,
  renderAnimM5TradDocumento,
} from './animaciones/animacionesModulo5';
import {
  renderAnimM6ExtraccionIntro,
  renderAnimM6NotasFlujo,
  renderAnimM6RecorteDrag,
} from './animaciones/animacionesModulo6';
import {
  renderAnimM7OcrEscaneo,
  renderAnimM7OcrModos,
  renderAnimM7ExportarAudioPdf,
} from './animaciones/animacionesModulo7Ocr';
import {
  renderAnimComicTeatro,
  renderAnimComicVinietas,
  renderAnimM8ComicDireccion,
  renderAnimM8ComicPorque,
} from './animaciones/animacionesModulo8Comic';
import {
  renderAnimEstiloPreferencias,
  renderAnimM9ResaltadoPalabras,
  renderAnimM9TemasColores,
  renderAnimModoZen,
} from './animaciones/animacionesModulo9Estilo';
import { getTourText } from './tutorialDatos';
import type { AnimacionTourId } from './types';

export const ANIMACIONES_TOUR_IDS: readonly AnimacionTourId[] = [
  'anim-que-es-liraloud',
  'anim-filtros-escenarios',
  'anim-modos-escenarios',
  'anim-modelos-nube-local',
  'anim-modelos-voz',
  'anim-modos-lectura',
  'anim-tienda-recorrido',
  'anim-eq-ducking',
  'anim-tienda-clonacion',
  'anim-auto-layout-clic-derecho',
  'anim-margenes-auto',
  'anim-m4-abreviaturas-intro',
  'anim-m4-teatro-modos',
  'anim-m5-ia-motores',
  'anim-m5-trad-motores',
  'anim-m5-trad-documento',
  'anim-m6-extraccion-intro',
  'anim-m6-recorte-drag',
  'anim-m6-notas-flujo',
  'anim-m7-ocr-escaneo',
  'anim-m7-ocr-modos',
  'anim-m7-exportar-audio-pdf',
  'anim-m9-temas-colores',
  'anim-m9-resaltado-palabras',
  'anim-modo-zen',
  'anim-estilo-preferencias',
  'anim-ocr-audiolibro',
  'anim-m8-comic-porque',
  'anim-m8-comic-direccion',
  'anim-comic-vinietas',
  'anim-comic-teatro',
] as const;

function renderAnimQueEsLiraLoud(): string {
  return `
    <div class="tour-anim tour-anim-que-es-liraloud" aria-hidden="true">
      <div class="tour-anim-ql-hero" data-cue="intro">
        <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
        </svg>
        <svg viewBox="0 0 64 20" class="tour-anim-ql-wave tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M2 10 Q 10 2, 18 10 T 34 10 T 50 10 T 62 10"/>
        </svg>
        <span class="tour-anim-ql-badge">LiraLoud</span>
      </div>
      <div class="tour-anim-ql-grid">
        <div class="tour-anim-ql-card" data-cue="pdf">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          <span>PDF</span>
        </div>
        <div class="tour-anim-ql-card" data-cue="word">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 4h16v16H4z"/>
            <path d="M8 9l2 6 2-4 2 4 2-6"/>
          </svg>
          <span>Word</span>
        </div>
        <div class="tour-anim-ql-card" data-cue="epub">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 5a2 2 0 0 1 2-2h5v16H6a2 2 0 0 0-2 2V5z"/>
            <path d="M20 5a2 2 0 0 0-2-2h-5v16h5a2 2 0 0 1 2 2V5z"/>
          </svg>
          <span>EPUB</span>
        </div>
        <div class="tour-anim-ql-card" data-cue="txt">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="5" y1="7" x2="19" y2="7"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
            <line x1="5" y1="17" x2="13" y2="17"/>
          </svg>
          <span>TXT</span>
        </div>
        <div class="tour-anim-ql-card" data-cue="imagenes">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="16" rx="2"/>
            <circle cx="8.5" cy="9.5" r="1.5"/>
            <polyline points="21 15 16 10 5 20"/>
          </svg>
          <span>${getTourText('tour-anim-ql-imagenes', 'Imágenes')}</span>
        </div>
        <div class="tour-anim-ql-card" data-cue="comics">
          <svg viewBox="0 0 24 24" class="tour-anim-svg tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="8" height="8" rx="1"/>
            <rect x="13" y="3" width="8" height="8" rx="1"/>
            <rect x="3" y="13" width="18" height="8" rx="1"/>
          </svg>
          <span>${getTourText('tour-anim-ql-comics', 'Cómics')}</span>
        </div>
      </div>
    </div>
  `.trim();
}

function renderAnimFiltrosEscenarios(): string {
  return `
    <div class="tour-anim tour-anim-filtros-escenarios" aria-hidden="true">
      <div class="tour-anim-fe-row" data-cue="esc_parentesis">
        <span class="tour-anim-fe-label">${getTourText('tour-anim-fe-parentesis', 'Paréntesis')}</span>
        <div class="tour-anim-fe-line">
          <span>${getTourText('tour-anim-fe-teoria', 'La teoría')}</span>
          <span class="tour-anim-fe-skip">${getTourText('tour-anim-fe-ver-pag', '(ver pág. 42) [12]')}</span>
          <span>${getTourText('tour-anim-fe-explica', 'explica...')}</span>
          <svg viewBox="0 0 40 16" class="tour-anim-fe-arc tour-anim-draw-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M2 12 Q 20 1, 38 12"/>
          </svg>
        </div>
      </div>
      <div class="tour-anim-fe-row" data-cue="esc_enlaces">
        <span class="tour-anim-fe-label">${getTourText('tour-anim-fe-enlaces', 'Enlaces')}</span>
        <div class="tour-anim-fe-line">
          <span>${getTourText('tour-anim-fe-consulta', 'Consulta')}</span>
          <span class="tour-anim-fe-skip">${getTourText('tour-anim-fe-url', 'https://ejemplo.com/guia')}</span>
          <span>${getTourText('tour-anim-fe-para-seguir', 'para seguir')}</span>
        </div>
      </div>
      <div class="tour-anim-fe-row" data-cue="esc_superindices">
        <span class="tour-anim-fe-label">${getTourText('tour-anim-fe-citas', 'Citas')}</span>
        <div class="tour-anim-fe-line">
          <span>${getTourText('tour-anim-fe-estudio', 'Estudio moderno')}<sup class="tour-anim-fe-skip">12</sup> ${getTourText('tour-anim-fe-comprobado', 'comprobado')}</span>
        </div>
      </div>
      <div class="tour-anim-fe-pill" data-cue="esc_filtros">
        ${getTourText('tour-anim-fe-pill', 'Filtros de Lectura · Solo texto limpio ✓')}
      </div>
    </div>
  `.trim();
}

function renderAnimModelosNubeLocal(): string {
  return `
    <div class="tour-anim tour-anim-modelos-nube-local" aria-hidden="true">
      <div class="tour-anim-mnl-header" data-cue="cue_motores">
        <span class="tour-anim-track-node">${getTourText('tour-anim-mnl-texto', 'Texto')}</span>
        <span class="tour-anim-track-arrow">→</span>
        <span class="tour-anim-track-pill">${getTourText('tour-anim-mnl-motor', '⚙️ Motor de voz')}</span>
        <span class="tour-anim-track-arrow">→</span>
        <span class="tour-anim-track-node">${getTourText('tour-anim-mnl-audio', 'Audio')}</span>
      </div>
      <div class="tour-anim-track-row" data-cue="cue_nube">
        <span class="tour-anim-track-pill tour-anim-track-nube">${getTourText('tour-anim-mnl-nube', '🌐 Nube (Edge TTS) · Cientos de voces · Requiere internet')}</span>
      </div>
      <div class="tour-anim-track-row" data-cue="cue_local">
        <span class="tour-anim-track-pill tour-anim-track-local">${getTourText('tour-anim-mnl-local', '💻 Local (Tu PC) · Sin internet · Privacidad total · Usa CPU')}</span>
      </div>
    </div>
  `.trim();
}

function renderAnimModelosVoz(): string {
  return `
    <div class="tour-anim tour-anim-modelos-voz" aria-hidden="true">
      <div class="tour-anim-bench-row" data-cue="bench_edge">
        <div class="tour-anim-bench-label"><span>🌐</span><span>Edge TTS</span></div>
        <div class="tour-anim-barra-track"><div class="tour-anim-barra-fill tour-anim-fill-rapido"></div></div>
        <span class="tour-anim-badge">${getTourText('tour-anim-mv-nube-instantaneo', 'Nube · instantáneo')}</span>
      </div>
      <div class="tour-anim-bench-row" data-cue="bench_rapidos">
        <div class="tour-anim-bench-label"><span>🐱 🪈 ⚡</span><span>Kitten / Piper / Supertonic</span></div>
        <div class="tour-anim-barra-track"><div class="tour-anim-barra-fill tour-anim-fill-medio"></div></div>
        <span class="tour-anim-badge">${getTourText('tour-anim-mv-local-rapido', 'Local rápido · fluido')}</span>
      </div>
      <div class="tour-anim-bench-row" data-cue="bench_pesados">
        <div class="tour-anim-bench-label"><span>❤️ 👝</span><span>Kokoro / Pocket</span></div>
        <div class="tour-anim-barra-track"><div class="tour-anim-barra-fill tour-anim-fill-neuronal"></div></div>
        <span class="tour-anim-badge">${getTourText('tour-anim-mv-neuronal-cpu', 'Neuronal · más CPU')}</span>
      </div>
      <div class="tour-anim-caption" data-cue="bench_consejo">${getTourText('tour-anim-mv-consejo', '💡 Si una voz va lenta, elige un motor más arriba en esta escala.')}</div>
    </div>
  `.trim();
}

function renderAnimModosLectura(): string {
  return `
    <div class="tour-anim tour-anim-modos-lectura" aria-hidden="true">
      <div class="tour-anim-switcher">
        <div class="tour-anim-modo tour-anim-modo-1" data-cue="modo_libro">
          <svg viewBox="0 0 24 24" class="tour-anim-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 5a2 2 0 0 1 2-2h5v16H6a2 2 0 0 0-2 2V5z"/>
            <path d="M20 5a2 2 0 0 0-2-2h-5v16h5a2 2 0 0 1 2 2V5z"/>
          </svg>
          <span>${getTourText('tour-anim-ml-libro', 'Libro')}</span>
        </div>
        <div class="tour-anim-modo tour-anim-modo-2" data-cue="modo_sin_lectura">
          <svg viewBox="0 0 24 24" class="tour-anim-svg" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
          <span>${getTourText('tour-anim-ml-sin-lectura', 'Sin lectura')}</span>
        </div>
        <div class="tour-anim-modo tour-anim-modo-3" data-cue="modo_comic">
          <svg viewBox="0 0 24 24" class="tour-anim-svg" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="8" height="8" rx="1"/>
            <rect x="13" y="3" width="8" height="8" rx="1"/>
            <rect x="3" y="13" width="18" height="8" rx="1"/>
          </svg>
          <span>${getTourText('tour-anim-ml-comic', 'Cómic')}</span>
        </div>
      </div>
    </div>
  `.trim();
}

function renderAnimTiendaRecorrido(): string {
  return `
    <div class="tour-anim tour-anim-tienda-recorrido" aria-hidden="true">
      <div class="tour-anim-recorrido-pasos">
        <span class="tour-anim-paso-ui tour-anim-paso-ui-1">${getTourText('tour-anim-tr-paso1', '1. Voz')}</span>
        <span class="tour-anim-track-arrow">→</span>
        <span class="tour-anim-paso-ui tour-anim-paso-ui-2">${getTourText('tour-anim-tr-paso2', '2. Panel de voz')}</span>
        <span class="tour-anim-track-arrow">→</span>
        <span class="tour-anim-paso-ui tour-anim-paso-ui-3">${getTourText('tour-anim-tr-paso3', '3. 🛒 Tienda de Voces')}</span>
        <span class="tour-anim-track-arrow">→</span>
        <span class="tour-anim-paso-ui tour-anim-paso-ui-4">${getTourText('tour-anim-tr-paso4', '4. Descargar')}</span>
      </div>
      <div class="tour-anim-recorrido-puntero" aria-hidden="true">👆</div>
    </div>
  `.trim();
}

function renderAnimEqDucking(): string {
  return `
    <div class="tour-anim tour-anim-eq-ducking" aria-hidden="true">
      <div class="tour-anim-eq-box" data-cue="cue_eq">
        <div class="tour-anim-eq-title">${getTourText('tour-anim-eq-titulo', '🎛️ Ecualizador (5 bandas)')}</div>
        <div class="tour-anim-eq-sliders">
          <div class="tour-anim-eq-band"><span class="tour-anim-eq-bar tour-anim-eq-b1"></span><small>60</small></div>
          <div class="tour-anim-eq-band"><span class="tour-anim-eq-bar tour-anim-eq-b2"></span><small>250</small></div>
          <div class="tour-anim-eq-band"><span class="tour-anim-eq-bar tour-anim-eq-b3"></span><small>1k</small></div>
          <div class="tour-anim-eq-band"><span class="tour-anim-eq-bar tour-anim-eq-b4"></span><small>4k</small></div>
          <div class="tour-anim-eq-band"><span class="tour-anim-eq-bar tour-anim-eq-b5"></span><small>12k</small></div>
        </div>
        <div class="tour-anim-eq-pills">
          <span class="tour-anim-eq-pill">${getTourText('tour-anim-eq-cristalino', 'Cristalino')}</span>
          <span class="tour-anim-eq-pill">${getTourText('tour-anim-eq-radio', 'Radio')}</span>
          <span class="tour-anim-eq-pill">${getTourText('tour-anim-eq-estudio', 'Estudio')}</span>
        </div>
      </div>
      <div class="tour-anim-duck-box" data-cue="cue_ducking">
        <div class="tour-anim-eq-title">${getTourText('tour-anim-duck-titulo', '🔉 Audio Ducking')}</div>
        <svg viewBox="0 0 180 48" class="tour-anim-duck-svg" fill="none">
          <path d="M4 14 H52 L66 34 H116 L130 14 H176" class="tour-anim-duck-music" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M58 38 Q74 10 91 26 T124 26" class="tour-anim-duck-voice" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
        <div class="tour-anim-duck-legend">
          <span>${getTourText('tour-anim-duck-musica', '🎵 Música baja al hablar')}</span>
          <span>${getTourText('tour-anim-duck-voz', '🗣️ Voz clara')}</span>
        </div>
      </div>
    </div>
  `.trim();
}

function renderAnimTiendaClonacion(): string {
  return `
    <div class="tour-anim tour-anim-tienda-clonacion" aria-hidden="true">
      <div class="tour-anim-clon-card" data-cue="cue_voicelab">
        <span class="tour-anim-clon-icon">🧪</span>
        <div class="tour-anim-clon-body">
          <strong>VoiceLab (Kokoro)</strong>
          <small>${getTourText('tour-anim-tc-voicelab-desc', 'Voz A (60%) + Voz B (40%) → Timbre propio')}</small>
        </div>
      </div>
      <div class="tour-anim-clon-card" data-cue="cue_pocket">
        <span class="tour-anim-clon-icon">🎙️</span>
        <div class="tour-anim-clon-body">
          <strong>${getTourText('tour-anim-tc-pocket-titulo', 'Clonación Pocket')}</strong>
          <small>${getTourText('tour-anim-tc-pocket-desc', 'Audio 5s → Clon de voz sin internet')}</small>
        </div>
      </div>
      <div class="tour-anim-caption" data-cue="cue_cpu_nota">${getTourText('tour-anim-tc-cpu-nota', '⚙️ Modelos locales neuronales · mayor uso de CPU')}</div>
    </div>
  `.trim();
}

function renderAnimMargenesAuto(): string {
  return `
    <div class="tour-anim-stage tour-anim tour-anim-margenes-auto" aria-hidden="true">
      <svg viewBox="0 0 180 96" class="tour-anim-svg-escena" fill="none">
        <rect x="24" y="6" width="132" height="84" rx="6" class="tour-anim-hoja" stroke="currentColor" stroke-width="1.5"/>
        <rect x="34" y="10" width="112" height="7" rx="2" class="tour-anim-margen-omitido" data-cue="cue_margen_header"/>
        <line x1="32" y1="22" x2="148" y2="22" class="tour-anim-linea-margen-top" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" data-cue="cue_margen_bajar"/>
        <line x1="32" y1="76" x2="148" y2="76" class="tour-anim-linea-margen-bot" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" data-cue="cue_margen_bajar"/>
        <rect x="38" y="30" width="104" height="8" rx="2" class="tour-anim-texto-bloque"/>
        <rect x="38" y="44" width="96" height="8" rx="2" class="tour-anim-texto-bloque"/>
        <rect x="38" y="58" width="84" height="8" rx="2" class="tour-anim-texto-bloque"/>
        <circle cx="90" cy="22" r="4" class="tour-anim-handle" data-cue="cue_margen_shift"/>
        <circle cx="90" cy="76" r="4" class="tour-anim-handle" data-cue="cue_margen_shift"/>
      </svg>
      <div class="tour-anim-caption" data-cue="cue_margen_shift">${getTourText('tour-anim-ma-caption', 'Shift + Clic izquierdo: baja todas las columnas juntas')}</div>
    </div>
  `.trim();
}

function renderAnimOcrAudiolibro(): string {
  return `
    <div class="tour-anim tour-anim-ocr-audiolibro" aria-hidden="true">
      <div class="tour-anim-ocr-split">
        <div class="tour-anim-ocr-doc">
          <div class="tour-anim-scan-beam"></div>
          <span>IMG → OCR</span>
        </div>
        <div class="tour-anim-ocr-waves">
          <span class="tour-anim-wave"></span>
          <span class="tour-anim-wave"></span>
          <span class="tour-anim-wave"></span>
          <span class="tour-anim-wave"></span>
          <small>MP3</small>
        </div>
      </div>
    </div>
  `.trim();
}

function renderAnimModosEscenarios(): string {
  return `<div class="tour-anim-stage tour-anim-escenarios" aria-hidden="true">
    <div class="tour-esc-grid">
      <div class="tour-esc-card" data-cue="esc_ojear">
        <div class="tour-esc-visual">
          <span class="tour-esc-icon">👁️</span>
          <span class="tour-esc-tag">${getTourText('tour-anim-me-silencio', 'Silencio')}</span>
        </div>
        <div class="tour-esc-label">${getTourText('tour-anim-me-ojear', '¿Solo dar una ojeada o subrayar sin voz?')}</div>
      </div>
      <div class="tour-esc-card" data-cue="esc_comic">
        <div class="tour-esc-visual">
          <span class="tour-esc-icon">💬</span>
          <span class="tour-esc-tag">${getTourText('tour-anim-me-vinetas', 'Viñetas')}</span>
        </div>
        <div class="tour-esc-label">${getTourText('tour-anim-me-comic', '¿Leer un cómic o manga viñeta a viñeta?')}</div>
      </div>
      <div class="tour-esc-card" data-cue="esc_libro">
        <div class="tour-esc-visual">
          <span class="tour-esc-icon">📖</span>
          <span class="tour-esc-tag">${getTourText('tour-anim-me-voz-continua', 'Voz continua')}</span>
        </div>
        <div class="tour-esc-label">${getTourText('tour-anim-me-libro', '¿Escuchar un libro y aprovechar la audiolectura sin tocar nada?')}</div>
      </div>
    </div>
    <div class="tour-esc-solucion" data-cue="esc_modos_solucion">
      ${getTourText('tour-anim-me-solucion-prefix', 'Cada momento necesita herramientas distintas')} &rarr; <strong>${getTourText('tour-anim-me-solucion-strong', 'Para eso existen los 3 Modos')}</strong>
    </div>
  </div>`;
}

const RENDER_ANIMACION_MAP: Record<AnimacionTourId, () => string> = {
  'anim-que-es-liraloud': renderAnimQueEsLiraLoud,
  'anim-filtros-escenarios': renderAnimFiltrosEscenarios,
  'anim-modos-escenarios': renderAnimModosEscenarios,
  'anim-modelos-nube-local': renderAnimModelosNubeLocal,
  'anim-modelos-voz': renderAnimModelosVoz,
  'anim-modos-lectura': renderAnimModosLectura,
  'anim-tienda-recorrido': renderAnimTiendaRecorrido,
  'anim-eq-ducking': renderAnimEqDucking,
  'anim-tienda-clonacion': renderAnimTiendaClonacion,
  'anim-auto-layout-clic-derecho': renderAnimAutoLayoutClicDerecho,
  'anim-margenes-auto': renderAnimMargenesAuto,
  'anim-m4-abreviaturas-intro': renderAnimM4AbreviaturasIntro,
  'anim-m4-teatro-modos': renderAnimM4TeatroModos,
  'anim-m5-ia-motores': renderAnimM5IaMotores,
  'anim-m5-trad-motores': renderAnimM5TradMotores,
  'anim-m5-trad-documento': renderAnimM5TradDocumento,
  'anim-m6-extraccion-intro': renderAnimM6ExtraccionIntro,
  'anim-m6-recorte-drag': renderAnimM6RecorteDrag,
  'anim-m6-notas-flujo': renderAnimM6NotasFlujo,
  'anim-m7-ocr-escaneo': renderAnimM7OcrEscaneo,
  'anim-m7-ocr-modos': renderAnimM7OcrModos,
  'anim-m7-exportar-audio-pdf': renderAnimM7ExportarAudioPdf,
  'anim-m9-temas-colores': renderAnimM9TemasColores,
  'anim-m9-resaltado-palabras': renderAnimM9ResaltadoPalabras,
  'anim-modo-zen': renderAnimModoZen,
  'anim-estilo-preferencias': renderAnimEstiloPreferencias,
  'anim-ocr-audiolibro': renderAnimOcrAudiolibro,
  'anim-m8-comic-porque': renderAnimM8ComicPorque,
  'anim-m8-comic-direccion': renderAnimM8ComicDireccion,
  'anim-comic-vinietas': renderAnimComicVinietas,
  'anim-comic-teatro': renderAnimComicTeatro,
};

export function renderizarAnimacionTourHtml(id: AnimacionTourId): string {
  return RENDER_ANIMACION_MAP[id]?.() ?? '';
}
