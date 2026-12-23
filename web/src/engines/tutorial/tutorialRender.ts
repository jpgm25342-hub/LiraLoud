/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getTourText } from './tutorialDatos';
import { renderizarAnimacionTourHtml } from './tutorialAnimaciones';
import { tutorialHooks } from './tutorialHooks';
import {
  detenerStoryboardPaso,
  iniciarStoryboardPaso,
} from './tutorialStoryboard';
import { obtenerModuloPorId, obtenerSubmoduloPorId } from './tutorialModulos';
import {
  esModoMinimalistaTour,
  posicionarCardTour,
  quitarResaltadoTour,
} from './tutorialMotor';
import { desvincularListenerCondicionalActivo } from './tutorialNavegacion';
import {
  getTutorialHostWindow,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';
import type { PasoTour } from './types';

export function limpiarEmojisTourHtml(textoHtml: string): string {
  let s = String(textoHtml ?? '');
  s = s.replace(/\s*\(\s*[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2139\u2195\u25B6\u25C0\u2630\u2714\u2715\u2794\uFE0F\u200D]+\s*\)/gu, '');
  s = s.replace(/(['"‘“「『]?)\u2715(['"’”」』]?)/g, '$1X$2');
  s = s.replace(/\s*[\u2794\u2714]\s*/g, '');
  s = s.replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2139\u2195\u25B6\u25C0\u2630\uFE0F\u200D]+/gu, '');
  return s.replace(/(<br\s*\/?>)\s+/gi, '$1').replace(/<b>\s+/gi, '<b>').replace(/ {2,}/g, ' ').trim();
}

const REGLAS_ICONO_PASO: ReadonlyArray<[RegExp, string]> = [
  [/lanzador|que_es_liraloud/, 'archivo'],
  [/idioma_y_voz|modelos_voz|tienda_ubicacion|tienda_voicelab|audio_eq_ducking|filtros_escenarios|3c_aplicar_filtros/, 'audio'],
  [/leer|modos_lectura|modos_escenarios/, 'reproducir'],
  [/captura|recorte|comic_vinietas/, 'imagen'],
  [/limite|corte|exclu/, 'objetivo'],
  [/diccionario|abreviatura|abrev/, 'diccionario'],
  [/teatro|brocha/, 'teatro'],
  [/ia/, 'ia'],
  [/traduc|trad_/, 'traduccion'],
  [/subray|nota|cuaderno|extraccion/, 'editar'],
  [/ocr/, 'buscar'],
  [/descarga|exportar/, 'descarga'],
  [/config|estilo_zen|estilo_temas|paso_m9_/, 'configuracion'],
];

export function claveIconoPasoTour(pasoId: string): string {
  const id = String(pasoId || '');
  for (const [patron, clave] of REGLAS_ICONO_PASO) {
    if (patron.test(id)) return clave;
  }
  return 'graduacion';
}

function escaparHtmlTour(s: string): string {
  const esc = getTutorialHostWindow()?.escapeHtml;
  if (typeof esc === 'function') return esc(s);
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DEFAULT_TITLE_SVG = '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.91 5.09L19 10l-5.09 1.91L12 17l-1.91-5.09L5 10l5.09-1.91L12 3z"></path></svg>';

export function renderizarTituloTour(
  titleEl: HTMLElement | null,
  tituloRaw: string,
  defaultClave = 'graduacion'
): void {
  if (!titleEl) return;
  const win = getTutorialHostWindow();
  const raw = String(tituloRaw || '');
  const resEmoji = typeof win?.limpiarTextoEmoji === 'function'
    ? win.limpiarTextoEmoji(raw)
    : { clave: null, texto: raw };
  const clave = resEmoji.clave || defaultClave;
  const textoLimpio = limpiarEmojisTourHtml(resEmoji.texto || raw);
  const rawSvg = typeof win?.obtenerIconoDialogoSVG === 'function'
    ? win.obtenerIconoDialogoSVG(clave, 'lira-svg-icon')
    : '';
  const svgHtml = rawSvg
    ? rawSvg.replace(/width="22"\s+height="22"/, 'width="18" height="18"')
    : DEFAULT_TITLE_SVG;
  titleEl.innerHTML = `${svgHtml}<span id="tour-card-title-texto">${escaparHtmlTour(textoLimpio)}</span>`;
}

export function actualizarBotonAudioTour(btnAudio: HTMLElement | null): void {
  if (!btnAudio) return;
  const muteado = Boolean(tutorialState.audioMuteado);
  const txtRaw = muteado
    ? getTourText('tour-btn-voz-mute', 'Voz')
    : getTourText('tour-btn-voz-on', 'Voz');
  const txtLimpio = limpiarEmojisTourHtml(txtRaw) || 'Voz';
  const svgIcon = muteado
    ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
    : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
  btnAudio.innerHTML = `${svgIcon}<span id="tour-btn-voz-texto" data-i18n="tour-btn-voz">${escaparHtmlTour(txtLimpio)}</span>`;
  btnAudio.title = muteado
    ? limpiarEmojisTourHtml(getTourText('tour-btn-voz-mute-title', 'Voz del tutorial silenciada (haz clic para activar)'))
    : limpiarEmojisTourHtml(getTourText('tour-btn-voz-on-title', 'Voz del tutorial activa (haz clic para silenciar)'));
}

function sincronizarSubEtapaRecorteOGestor(pasoId: string, puedeSaltarZen: boolean): void {
  if (!puedeSaltarZen) return;
  if (pasoId === 'paso_10n_capturar_recorte' && tutorialState.subEtapaEdicionRecorte === 0) {
    tutorialState.subEtapaEdicionRecorte = 1;
  } else if (pasoId === 'paso_10o_abrir_gestor' && tutorialState.subEtapaEdicionGestor === 0) {
    tutorialState.subEtapaEdicionGestor = 1;
  }
}

function sincronizarSubEtapasEdicionEnRender(pasoId: string): void {
  const esMin = esModoMinimalistaTour();
  const detAbierto = Boolean((document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null)?.open);
  if (esMin && detAbierto) {
    if (pasoId === 'paso_10l_subrayar_azul' && tutorialState.subEtapaEdicionAzul === 0) {
      tutorialState.subEtapaEdicionAzul = 1;
      return;
    }
    if (pasoId === 'paso_10m_subrayar_rosa' && tutorialState.subEtapaEdicionRosa === 0) {
      tutorialState.subEtapaEdicionRosa = 1;
      return;
    }
  }
  sincronizarSubEtapaRecorteOGestor(pasoId, !esMin || detAbierto);
}

function renderizarCuerpoPasoTour(
  bodyEl: HTMLElement | null,
  paso: PasoTour,
  instruccion: string,
  detalleExtra: string
): void {
  if (!bodyEl) return;
  let demoBtnHtml = '';
  if (paso.botonDemoExtra) {
    const txtRaw = typeof paso.botonDemoExtra.getTexto === 'function'
      ? paso.botonDemoExtra.getTexto()
      : (paso.botonDemoExtra.texto || '');
    const demoSvg = '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
    demoBtnHtml = `
      <div style="margin-top:12px; text-align:center;">
        <button id="btn-tour-demo-action" class="tour-btn tour-btn-demo" style="width:100%; justify-content:center; padding:7px 14px; font-size:0.83rem;">
          ${demoSvg}<span>${escaparHtmlTour(limpiarEmojisTourHtml(txtRaw))}</span>
        </button>
      </div>
    `;
  }

  const animacionHtml = paso.animacionId
    ? `<div class="tour-anim-stage">${renderizarAnimacionTourHtml(paso.animacionId)}</div>`
    : '';

  bodyEl.innerHTML = `
    ${animacionHtml}
    <div style="font-size:0.9rem; color:var(--ui-ink); line-height:1.45; margin-bottom:8px;">
      ${instruccion}
    </div>
    ${detalleExtra ? `<div class="tutorial-speech-bubble" style="font-size:0.84rem; margin:8px 0 0 0;">${detalleExtra}</div>` : ''}
    ${demoBtnHtml}
  `;

  if (paso.botonDemoExtra && typeof paso.botonDemoExtra.accion === 'function') {
    const btnDemo = document.getElementById('btn-tour-demo-action');
    if (btnDemo) btnDemo.onclick = paso.botonDemoExtra.accion;
  }
}

function renderizarBotonesNavPasoTour(
  btnPrev: HTMLElement | null,
  btnNext: HTMLElement | null,
  totalPasos: number
): void {
  const esModoModular =
    (tutorialState.modoEjecucion === 'modulo' || tutorialState.modoEjecucion === 'submodulo') &&
    tutorialState.pasoIdsCola.length > 0;
  const indiceActual = esModoModular ? tutorialState.indiceCola : tutorialState.pasoActual;
  const totalActual = esModoModular ? tutorialState.pasoIdsCola.length : totalPasos;

  if (btnPrev) btnPrev.style.display = indiceActual === 0 ? 'none' : 'inline-flex';
  if (!btnNext) return;
  const esUltimo = indiceActual === totalActual - 1;
  const txtNext = limpiarEmojisTourHtml(
    esUltimo ? getTourText('tour-btn-finalizar', 'Finalizar') : getTourText('tour-btn-siguiente', 'Siguiente')
  );
  const nextSvg = esUltimo
    ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'
    : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>';
  btnNext.innerHTML = `<span id="btn-tour-next-texto" data-i18n="${esUltimo ? 'tour-btn-finalizar' : 'btn-tut-siguiente'}">${escaparHtmlTour(txtNext)}</span>${nextSvg}`;
}

function recolectarTargetsPaso(paso: PasoTour): HTMLElement[] {
  if (typeof paso.getTargets === 'function') {
    return paso.getTargets().filter((el): el is HTMLElement => Boolean(el));
  }
  if (paso.targetSelector) {
    return Array.from(document.querySelectorAll<HTMLElement>(paso.targetSelector));
  }
  return [];
}

function esElementoVisibleTour(el: HTMLElement | undefined): boolean {
  return Boolean(el && (el.offsetParent !== null || el.getBoundingClientRect().width > 0));
}

function aplicarSpotlightATargets(targets: HTMLElement[], paso: PasoTour): void {
  const evitar = typeof paso.sinSpotlightAnim === 'function' ? paso.sinSpotlightAnim() : Boolean(paso.sinSpotlightAnim);
  if (evitar) return;
  for (const el of targets) {
    if (el !== document.body && el.id !== 'visor-container' && el.id !== 'lienzo-pdf') {
      el.classList.add('tour-spotlight-active');
    }
  }
}

function resolverTargetYAplicarSpotlightTour(paso: PasoTour): HTMLElement {
  quitarResaltadoTour();
  const targets = recolectarTargetsPaso(paso);
  const candidato = targets.find((t) => esElementoVisibleTour(t)) || targets[0];
  const targetEl = esElementoVisibleTour(candidato) ? candidato : (document.getElementById('banner-container') || document.body);
  aplicarSpotlightATargets(targets, paso);
  if (paso.id === 'paso_1_lanzador') document.body.classList.add('tour-activo-lanzador');
  return targetEl;
}

function montarAccionCondicionalPasoTour(paso: PasoTour): void {
  desvincularListenerCondicionalActivo();
  if (typeof paso.accionCondicional !== 'function') return;

  tutorialState.renderToken += 1;
  syncTutorialLegacy({ tutorialRenderToken: tutorialState.renderToken });
  const tokenRender = tutorialState.renderToken;
  const pasoRender = tutorialState.pasoActual;
  let yaAvanzoRender = false;
  paso.accionCondicional(() => {
    if (yaAvanzoRender) return;
    if (tokenRender !== tutorialState.renderToken || pasoRender !== tutorialState.pasoActual) return;
    yaAvanzoRender = true;
    tutorialHooks.avanzarPasoTutorial();
  });
}

function actualizarVisibilidadBienvenidaPaso(pasoId: string): void {
  const bienvenidaEl = document.getElementById('lira-bienvenida');
  if (!bienvenidaEl) return;
  if (pasoId === 'paso_1_lanzador') bienvenidaEl.style.display = 'flex';
  else if (bienvenidaEl.style.display !== 'none') bienvenidaEl.style.display = 'none';
}

function resolverCampoTextoPaso(getter?: () => string, valor?: string): string {
  return typeof getter === 'function' ? getter() : (valor || '');
}

function resolverTextosPaso(paso: PasoTour): {
  titulo: string;
  instruccion: string;
  detalleExtra: string;
  locucion: string;
  autoAvanzar: boolean;
} {
  const titulo = resolverCampoTextoPaso(paso.getTitulo, paso.titulo);
  const instruccion = limpiarEmojisTourHtml(resolverCampoTextoPaso(paso.getInstruccion, paso.instruccion));
  const detRaw = resolverCampoTextoPaso(paso.getDetalleExtra, paso.detalleExtra);
  const detalleExtra = detRaw ? limpiarEmojisTourHtml(detRaw) : '';
  const locucion = resolverCampoTextoPaso(paso.getLocucion, paso.locucion) || instruccion;
  const autoAvanzar = typeof paso.autoAvanzarTrasLectura === 'function'
    ? paso.autoAvanzarTrasLectura()
    : Boolean(paso.autoAvanzarTrasLectura);
  return { titulo, instruccion, detalleExtra, locucion, autoAvanzar };
}

export function renderizarPasoTour(): void {
  detenerStoryboardPaso();
  const pasos = tutorialHooks.getPasosTour();
  const paso = pasos[tutorialState.pasoActual];
  if (!paso) return;
  if (paso.id !== 'paso_3_leer_y_pausar') tutorialHooks.removerMouseHintPaso3();

  sincronizarSubEtapasEdicionEnRender(paso.id);

  const badge = document.getElementById('tour-step-badge');
  if (badge) {
    const esModoModular =
      (tutorialState.modoEjecucion === 'modulo' || tutorialState.modoEjecucion === 'submodulo') &&
      tutorialState.pasoIdsCola.length > 0;
    if (esModoModular) {
      const mod = tutorialState.moduloActivoId ? obtenerModuloPorId(tutorialState.moduloActivoId) : null;
      const sub = tutorialState.submoduloActivoId ? obtenerSubmoduloPorId(tutorialState.submoduloActivoId) : null;
      const prefijo = mod ? `M${mod.numero}` : 'M';
      const subCodigo = sub ? ` · ${sub.codigo}` : '';
      badge.innerText = `${prefijo}${subCodigo} · ${tutorialState.indiceCola + 1}/${tutorialState.pasoIdsCola.length}`;
    } else {
      badge.innerText = getTourText('tour-progreso-paso', 'Paso {actual} de {total}')
        .replace('{actual}', String(tutorialState.pasoActual + 1))
        .replace('{total}', String(pasos.length));
    }
  }

  const { titulo, instruccion, detalleExtra, locucion, autoAvanzar } = resolverTextosPaso(paso);
  renderizarTituloTour(document.getElementById('tour-card-title'), titulo, claveIconoPasoTour(paso.id));
  const bodyEl = document.getElementById('tour-card-body');
  renderizarCuerpoPasoTour(bodyEl, paso, instruccion, detalleExtra);
  if (bodyEl && paso.storyboardCues && paso.storyboardCues.length > 0) {
    const stageEl = bodyEl.querySelector<HTMLElement>('.tour-anim-stage') ?? bodyEl;
    iniciarStoryboardPaso(stageEl, locucion, paso.storyboardCues, paso.onCueChange);
  }
  renderizarBotonesNavPasoTour(document.getElementById('btn-tour-prev'), document.getElementById('btn-tour-next'), pasos.length);
  actualizarBotonAudioTour(document.getElementById('btn-tour-audio-toggle'));
  actualizarVisibilidadBienvenidaPaso(paso.id);

  const targetEl = resolverTargetYAplicarSpotlightTour(paso);
  posicionarCardTour(document.getElementById('tour-card'), paso, targetEl);
  montarAccionCondicionalPasoTour(paso);
  void tutorialHooks.narrarPasoTutorial(locucion, autoAvanzar);
}
