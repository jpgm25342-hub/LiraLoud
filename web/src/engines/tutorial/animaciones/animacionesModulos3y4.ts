/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getTourText } from '../tutorialDatos';

export function renderAnimAutoLayoutClicDerecho(): string {
  return `
    <div class="tour-anim-stage tour-anim tour-anim-auto-layout-clic-derecho" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_columnas,cue_encabezado,cue_pie">
          <svg viewBox="0 0 320 124" class="tour-anim-scene-svg" fill="none">
            <rect x="18" y="6" width="284" height="112" rx="8" class="tour-anim-hoja" stroke="currentColor" stroke-width="1.6"/>
            <rect x="28" y="12" width="264" height="14" rx="4" class="tour-anim-al-band-header" data-cue="cue_encabezado"/>
            <line x1="26" y1="29" x2="294" y2="29" class="tour-anim-linea-margen-top" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3" data-cue="cue_encabezado"/>
            <rect x="28" y="98" width="264" height="14" rx="4" class="tour-anim-al-band-footer" data-cue="cue_pie"/>
            <line x1="26" y1="95" x2="294" y2="95" class="tour-anim-linea-margen-bot" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 3" data-cue="cue_pie"/>
            <rect x="30" y="36" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="30" y="49" width="72" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="30" y="62" width="74" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="30" y="75" width="60" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="36" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="49" width="70" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="62" width="75" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="75" width="64" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="36" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="49" width="68" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="62" width="74" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="75" width="58" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <line x1="114" y1="32" x2="114" y2="92" class="tour-anim-al-corte-v" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" data-cue="cue_columnas"/>
            <line x1="206" y1="32" x2="206" y2="92" class="tour-anim-al-corte-v" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3" data-cue="cue_columnas"/>
          </svg>
          <div class="tour-anim-scene-badges">
            <span class="tour-anim-scene-badge" data-cue="cue_columnas">${getTourText('tour-anim-al-columnas', 'Bordes verticales (columnas)')}</span>
            <span class="tour-anim-scene-badge" data-cue="cue_encabezado">${getTourText('tour-anim-al-encabezado', 'Encabezado repetitivo')}</span>
            <span class="tour-anim-scene-badge" data-cue="cue_pie">${getTourText('tour-anim-al-pie', 'Pie de página / notas')}</span>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_auto_scan">
          <svg viewBox="0 0 320 124" class="tour-anim-scene-svg" fill="none">
            <rect x="18" y="6" width="284" height="112" rx="8" class="tour-anim-hoja" stroke="currentColor" stroke-width="1.6"/>
            <rect x="28" y="12" width="264" height="13" rx="3" class="tour-anim-al-noise-fade"/>
            <rect x="28" y="99" width="264" height="13" rx="3" class="tour-anim-al-noise-fade"/>
            <line x1="26" y1="29" x2="294" y2="29" class="tour-anim-linea-margen-top" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>
            <line x1="26" y1="95" x2="294" y2="95" class="tour-anim-linea-margen-bot" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>
            <line x1="114" y1="31" x2="114" y2="93" class="tour-anim-al-corte-v" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>
            <line x1="206" y1="31" x2="206" y2="93" class="tour-anim-al-corte-v" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>
            <rect x="30" y="38" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="30" y="54" width="70" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="30" y="70" width="74" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="38" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="54" width="68" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="122" y="70" width="72" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="38" width="76" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="54" width="66" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="214" y="70" width="72" height="8" rx="2.5" class="tour-anim-texto-bloque"/>
            <rect x="22" y="8" width="276" height="16" rx="4" class="tour-anim-al-scan-beam" data-cue="cue_auto_scan"/>
          </svg>
          <div class="tour-anim-scene-badges">
            <span class="tour-anim-scene-badge tour-anim-scene-badge-accent" data-cue="cue_auto_scan">${getTourText('tour-anim-al-auto-activo', 'Auto-Layout IA · ACTIVO al navegar')}</span>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_lento_manual,cue_clic_derecho">
          <div class="tour-anim-al-control-wrap">
            <div class="tour-anim-al-note" data-cue="cue_lento_manual">
              <strong>${getTourText('tour-anim-al-lento-nota', '¿Te va lento o prefieres delimitar manualmente?')}</strong>
            </div>
            <div class="tour-anim-al-control-row">
              <div class="tour-anim-al-robot-btn" data-cue="cue_lento_manual">
                <svg viewBox="0 0 24 24" class="tour-anim-al-robot-svg" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="3" x2="12" y2="6"/>
                  <circle cx="12" cy="2.5" r="1"/>
                  <rect x="5" y="6" width="14" height="12" rx="3"/>
                  <circle cx="9.5" cy="11.5" r="1.2" fill="currentColor"/>
                  <circle cx="14.5" cy="11.5" r="1.2" fill="currentColor"/>
                  <line x1="9" y1="15" x2="15" y2="15"/>
                  <line x1="2.5" y1="11" x2="5" y2="11"/>
                  <line x1="19" y1="11" x2="21.5" y2="11"/>
                </svg>
                <span>Auto-Layout</span>
              </div>
              <div class="tour-anim-al-rclick" data-cue="cue_clic_derecho">
                <div class="tour-mouse-icon tour-mouse-icon-compact click-derecho">
                  <div class="tour-click-ripple"></div>
                  <div class="tour-mouse-left-btn"></div>
                  <div class="tour-mouse-right-btn"></div>
                  <div class="tour-mouse-divider"></div>
                  <div class="tour-mouse-wheel"></div>
                </div>
                <div class="tour-anim-al-rclick-txt">
                  <strong>${getTourText('tour-anim-al-clic-derecho', 'Clic derecho')}</strong>
                  <small>${getTourText('tour-anim-al-auto-manual', 'AUTO ON → MANUAL')}</small>
                </div>
              </div>
            </div>
            <div class="tour-anim-scene-badges" data-cue="cue_clic_derecho">
              <span class="tour-anim-scene-badge">${getTourText('tour-anim-al-clic-izq', 'Clic izquierdo: solo esta hoja')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `.trim();
}

export function renderAnimM4AbreviaturasIntro(): string {
  return `
    <div class="tour-anim-stage tour-anim tour-anim-m4-abrev-intro" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_abrev_problema,cue_abrev_diccionario">
          <div class="tour-anim-m4-card">
            <div class="tour-anim-m4-row" data-cue="cue_abrev_problema">
              <span class="tour-anim-m4-sigla">${getTourText('tour-anim-m4-sigla-dr', 'Dr.')}</span>
              <span class="tour-anim-m4-arrow">→</span>
              <span class="tour-anim-m4-spoken">${getTourText('tour-anim-m4-spoken-dr', 'Doctor')}</span>
            </div>
            <div class="tour-anim-m4-row" data-cue="cue_abrev_diccionario">
              <span class="tour-anim-m4-sigla">${getTourText('tour-anim-m4-sigla-onu', 'ONU')}</span>
              <span class="tour-anim-m4-arrow">→</span>
              <span class="tour-anim-m4-spoken">${getTourText('tour-anim-m4-spoken-onu', 'Organización de las Naciones Unidas')}</span>
            </div>
            <div class="tour-anim-m4-row" data-cue="cue_abrev_diccionario">
              <span class="tour-anim-m4-sigla">${getTourText('tour-anim-m4-sigla-cap', 'cap.')}</span>
              <span class="tour-anim-m4-arrow">→</span>
              <span class="tour-anim-m4-spoken">${getTourText('tour-anim-m4-spoken-cap', 'capítulo')}</span>
            </div>
          </div>
        </div>
        <div class="tour-anim-scene" data-scene-cues="cue_abrev_biblioteca,cue_abrev_bloques">
          <div class="tour-anim-m4-library" data-cue="cue_abrev_biblioteca">
            <div class="tour-anim-m4-lib-head">${getTourText('tour-anim-m4-lib-head', 'Biblioteca de bloques')}</div>
            <div class="tour-anim-m4-lib-grid" data-cue="cue_abrev_bloques">
              <span class="tour-anim-m4-pill is-on">${getTourText('tour-anim-m4-cat-general', 'General ✓')}</span>
              <span class="tour-anim-m4-pill is-on">${getTourText('tour-anim-m4-cat-medicina', 'Medicina ✓')}</span>
              <span class="tour-anim-m4-pill">${getTourText('tour-anim-m4-cat-derecho', 'Derecho ☐')}</span>
              <span class="tour-anim-m4-pill">${getTourText('tour-anim-m4-cat-programacion', 'Programación ☐')}</span>
              <span class="tour-anim-m4-pill is-add">${getTourText('tour-anim-m4-cat-nueva', '+ Nueva sección')}</span>
            </div>
          </div>
        </div>
        <div class="tour-anim-scene" data-scene-cues="cue_abrev_este_libro,cue_abrev_original">
          <div class="tour-anim-m4-estelibro" data-cue="cue_abrev_este_libro">
            <div class="tour-anim-m4-tab-active">
              <svg viewBox="0 0 20 20" class="tour-anim-m4-clock-svg" fill="none">
                <circle cx="10" cy="10" r="7.5" stroke="currentColor" stroke-width="1.6"/>
                <path d="M10 6v4.2l2.8 1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
              </svg>
              <span>${getTourText('tour-anim-m4-este-libro', 'Este Libro')}</span>
            </div>
            <div class="tour-anim-m4-note" data-cue="cue_abrev_original">
              ${getTourText('tour-anim-m4-original-nota', 'Reglas exclusivas de este documento · Tu PDF original nunca se altera')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `.trim();
}

export function renderAnimM4TeatroModos(): string {
  return `
    <div class="tour-anim-stage tour-anim tour-anim-m4-teatro-modos" aria-hidden="true">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_teatro_guion,cue_teatro_dospuntos">
          <div class="tour-anim-m4-script" data-cue="cue_teatro_guion">
            <div class="tour-anim-m4-line" data-cue="cue_teatro_dospuntos">
              <span class="tour-anim-m4-actor is-a">${getTourText('tour-anim-m4-actor-a', 'Ana:')}</span>
              <span>${getTourText('tour-anim-m4-linea-a', '¡Bienvenidos!')}</span>
              <span class="tour-anim-m4-voz">${getTourText('tour-anim-m4-voz-a', 'Voz A')}</span>
            </div>
            <div class="tour-anim-m4-line" data-cue="cue_teatro_dospuntos">
              <span class="tour-anim-m4-actor is-b">${getTourText('tour-anim-m4-actor-b', 'Carlos:')}</span>
              <span>${getTourText('tour-anim-m4-linea-b', 'Empecemos.')}</span>
              <span class="tour-anim-m4-voz">${getTourText('tour-anim-m4-voz-b', 'Voz B')}</span>
            </div>
          </div>
        </div>
        <div class="tour-anim-scene" data-scene-cues="cue_teatro_novela,cue_teatro_brocha">
          <div class="tour-anim-m4-novela" data-cue="cue_teatro_novela">
            <div class="tour-anim-m4-quote">${getTourText('tour-anim-m4-novela-cita', '—¿Escuchaste eso?— susurró Ana')}</div>
            <div class="tour-anim-m4-toggle" data-cue="cue_teatro_brocha">
              <span class="tour-anim-m4-mode">${getTourText('tour-anim-m4-modo-nombre', '[Nombre:]')}</span>
              <span class="tour-anim-m4-arrow">→</span>
              <span class="tour-anim-m4-mode is-brush">
                <svg viewBox="0 0 20 20" class="tour-anim-m4-brush-svg" fill="none">
                  <path d="M13.5 3.5l3 3-7.5 7.5-3.5.5.5-3.5 7.5-7.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
                </svg>
                ${getTourText('tour-anim-m4-modo-brocha', 'Marcaje / Modo Brocha')}
              </span>
            </div>
          </div>
        </div>
        <div class="tour-anim-scene" data-scene-cues="cue_teatro_pintar">
          <div class="tour-anim-m4-paint" data-cue="cue_teatro_pintar">
            <div class="tour-anim-m4-paint-steps">
              <span class="tour-anim-m4-click">${getTourText('tour-anim-m4-clic-inicio', '1er clic (inicio)')}</span>
              <span class="tour-anim-m4-arrow">→</span>
              <span class="tour-anim-m4-click">${getTourText('tour-anim-m4-clic-fin', '2do clic (fin)')}</span>
            </div>
            <div class="tour-anim-m4-highlight">${getTourText('tour-anim-m4-resaltado', '«¿Escuchaste eso?» · Ana')}</div>
            <div class="tour-anim-m4-savebar">
              <span class="tour-anim-m4-save-ok">${getTourText('tour-anim-m4-guardar', '✓ Guardar')}</span>
              <span class="tour-anim-m4-save-cancel">✕</span>
            </div>
            <div class="tour-anim-m4-caption">${getTourText('tour-anim-m4-comic-nota', 'Los globos de Cómic funcionan igual')}</div>
          </div>
        </div>
      </div>
    </div>
  `.trim();
}
