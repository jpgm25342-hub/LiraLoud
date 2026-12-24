/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { atajoLegibleAgregarLimite, getTourText, teclasDelAtajo } from './tutorialDatos';
import {
  calcularPosicionHintEnVisorPure,
  calcularRectDragHintEnVisorPure,
  instalarListenerScrollHintsTutorial,
} from './tutorialHintsScroll';
import { tutorialHooks } from './tutorialHooks';
import { esTutorialActivo, getTutorialHostWindow, tutorialState } from './tutorialState';
import type { OpcionesKeyboardHint, PalabraDemoTutorial } from './types';

const PASOS_MOUSE_HINT_COORD = new Set([
  'paso_3_leer_y_pausar',
  'paso_4a_limites_columnas',
  'paso_4b_limites_horizontales',
  'paso_4c_excluir_texto',
  'paso_7a_campo_sigla',
  'paso_8_leer_abreviatura',
  'paso_8c_comprobar_desactivado',
  'paso_9b_explicar_dos_puntos',
  'paso_9d_probar_teatro',
  'paso_m4_brocha_pintar',
  'paso_m8_practica_margen_vinieta',
  'paso_m8_practica_borrar_globo',
  'paso_m8_practica_crear_globo',
  'paso_m8_practica_orden',
  'paso_m8_practica_teatro_comic',
  'paso_m4_brocha_probar',
  'paso_10k_probar_traductor',
  'paso_10l_subrayar_azul',
  'paso_10m_subrayar_rosa',
  'paso_10n_capturar_recorte',
  'paso_10o_abrir_gestor',
]);

const PASOS_MOUSE_HINT_PASO3 = new Set([
  'paso_3_leer_y_pausar',
  'paso_10k_probar_traductor',
  'paso_10l_subrayar_azul',
  'paso_10m_subrayar_rosa',
  'paso_10n_capturar_recorte',
]);

function renderizarTourHintBadge(el: HTMLElement | null, textoRaw: string, claveIcono: string): void {
  if (!el) return;
  const win = getTutorialHostWindow();
  const limpio = typeof win?.limpiarTextoEmoji === 'function'
    ? win.limpiarTextoEmoji(textoRaw).texto
    : String(textoRaw || '');
  const svg = typeof win?.obtenerIconoDialogoSVG === 'function'
    ? win.obtenerIconoDialogoSVG(claveIcono, 'lira-inline-svg')
    : '';
  if (svg) {
    const textoSeguro = typeof win?.escapeHtml === 'function'
      ? win.escapeHtml(limpio)
      : limpio.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    el.innerHTML = `${svg} <span>${textoSeguro}</span>`;
    el.style.display = 'inline-flex';
    el.style.alignItems = 'center';
    el.style.gap = '6px';
  } else {
    el.textContent = limpio;
  }
}

function asegurarMouseHintDOM(textoBadge: string, tipoClick: 'izquierdo' | 'derecho'): HTMLElement {
  let hint = document.getElementById('tour-mouse-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'tour-mouse-hint';
    hint.innerHTML = `
      <div class="tour-mouse-box">
        <div class="tour-mouse-icon">
          <div class="tour-click-ripple"></div>
          <div class="tour-mouse-left-btn"></div>
          <div class="tour-mouse-right-btn"></div>
          <div class="tour-mouse-divider"></div>
          <div class="tour-mouse-wheel"></div>
          <div class="tour-mouse-arrow-down"></div>
        </div>
        <div class="tour-mouse-badge">
          <span id="tour-mouse-badge-text"></span>
        </div>
      </div>
    `;
    document.body.appendChild(hint);
  }
  const mouseIcon = hint.querySelector('.tour-mouse-icon');
  if (mouseIcon) {
    mouseIcon.classList.remove('click-izquierdo', 'click-derecho');
    mouseIcon.classList.add(tipoClick === 'derecho' ? 'click-derecho' : 'click-izquierdo');
  }
  renderizarTourHintBadge(document.getElementById('tour-mouse-badge-text'), textoBadge, 'cursor');
  return hint;
}

function estaLecturaActivaTour(): boolean {
  const win = getTutorialHostWindow();
  return Boolean(win?.leyendo) || Boolean(win?.isPlayingPiper) || (win?.palabraKaraoke !== undefined && win.palabraKaraoke !== null);
}

function puedeMostrarMouseHintEnCoordenadas(): boolean {
  const menuCtx = document.getElementById('menu-contextual');
  if (menuCtx && menuCtx.style.display === 'block') return false;
  const pasoActual = tutorialHooks.getPasosTour()[tutorialState.pasoActual];
  if (!pasoActual || !PASOS_MOUSE_HINT_COORD.has(pasoActual.id)) return false;
  if (pasoActual.id === 'paso_4a_limites_columnas' && (tutorialState.subEtapaPaso4a === 0 || tutorialState.subEtapaPaso4a === 2)) {
    return false;
  }
  return !estaLecturaActivaTour();
}

function reposicionarHintsActivosEnScroll(): void {
  if (!esTutorialActivo()) return;
  const m = tutorialState.ultimoHintMouse;
  if (m && document.getElementById('tour-mouse-hint')) {
    if (m.tipo === 'elemento' && m.el) {
      posicionarMouseHintEnElemento(m.el, m.textoBadge, m.tipoClick);
    } else if (m.tipo === 'coordenadas' && typeof m.pdfX === 'number' && typeof m.pdfY === 'number') {
      posicionarMouseHintEnCoordenadas(m.pdfX, m.pdfY, m.textoBadge, m.tipoClick);
    }
  }
  const k = tutorialState.ultimoHintKbd;
  if (k && document.getElementById('tour-keyboard-hint')) {
    posicionarKeyboardHint(k.pdfX, k.pdfY, k.textoBadge, k.onClickCallback, k.opciones);
  }
  const d = tutorialState.ultimoHintDrag;
  if (d && document.getElementById('tour-drag-guide-hint')) {
    posicionarDragHintEnCoordenadas(d.pdfX0, d.pdfY0, d.pdfX1, d.pdfY1, d.textoBadge);
  }
}

export function posicionarMouseHintEnElemento(
  el: HTMLElement | null,
  textoBadge: string | null = null,
  tipoClick: 'izquierdo' | 'derecho' = 'izquierdo'
): void {
  if (!el || !esTutorialActivo()) return;
  tutorialState.ultimoHintMouse = { tipo: 'elemento', el, textoBadge, tipoClick };
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return;

  const hint = asegurarMouseHintDOM(textoBadge || 'Haz clic aquí', tipoClick);
  if (r.bottom < 0 || r.top > window.innerHeight) {
    hint.style.display = 'none';
    return;
  }
  const screenX = r.left + r.width / 2;
  const hayEspacioAbajo = r.bottom + 76 <= window.innerHeight;
  const screenY = hayEspacioAbajo ? r.bottom + 12 : Math.max(10, Math.round(r.top - 64));
  hint.querySelector('.tour-mouse-icon')?.classList.toggle('arrow-up', !hayEspacioAbajo ? false : true);
  hint.style.left = `${Math.max(10, Math.round(screenX - 14))}px`;
  hint.style.top = `${Math.max(10, Math.round(screenY))}px`;
  hint.style.display = 'block';
  instalarListenerScrollHintsTutorial(reposicionarHintsActivosEnScroll);
}

export function posicionarMouseHintEnCoordenadas(
  pdfX: number,
  pdfY: number,
  textoBadge: string | null = null,
  tipoClick: 'izquierdo' | 'derecho' = 'izquierdo'
): void {
  if (!esTutorialActivo()) {
    removerMouseHintPaso3();
    return;
  }
  tutorialState.ultimoHintMouse = { tipo: 'coordenadas', pdfX, pdfY, textoBadge, tipoClick };
  if (!puedeMostrarMouseHintEnCoordenadas()) {
    removerMouseHintPaso3();
    return;
  }
  const textoMouse = textoBadge || (tipoClick === 'derecho'
    ? getTourText('tour-paso3-badge-mouse-salto', 'Clic derecho para leer')
    : getTourText('tour-paso3-badge-mouse', 'Clic izquierdo para leer'));
  const hint = asegurarMouseHintDOM(textoMouse, tipoClick);
  hint.querySelector('.tour-mouse-icon')?.classList.remove('arrow-up');

  const canvas = document.getElementById('lienzo-pdf');
  const datos = getTutorialHostWindow()?.datosPagina;
  if (!canvas || !datos) return;

  const canvasRect = canvas.getBoundingClientRect();
  const visorRect = document.getElementById('visor-container')?.getBoundingClientRect() || null;
  const pos = calcularPosicionHintEnVisorPure({
    pdfX,
    pdfY,
    anchoPdf: datos.ancho_pagina_pdf || 800,
    altoPdf: datos.alto_pagina_pdf || 1100,
    canvasRect,
    visorRect,
    offsetX: 14,
    offsetY: 56,
    minLeft: 10,
    minTop: 10,
  });
  hint.style.left = `${pos.left}px`;
  hint.style.top = `${pos.top}px`;
  hint.style.display = pos.visible ? 'block' : 'none';
  instalarListenerScrollHintsTutorial(reposicionarHintsActivosEnScroll);
}

function buscarPalabraSecuencialHint(
  palabras: PalabraDemoTutorial[],
  palabraLimpia: string,
  limpiar: (s: string) => string
): PalabraDemoTutorial | null {
  for (let i = 0; i < palabras.length; i++) {
    let acc = '';
    for (let j = i; j < Math.min(palabras.length, i + 4); j++) {
      acc += limpiar(palabras[j].texto);
      if (acc.includes(palabraLimpia)) return palabras[i];
    }
  }
  return null;
}

function esPasoValidoMouseHintPaso3(): boolean {
  const pasoActualId = tutorialHooks.getPasosTour()[tutorialState.pasoActual]?.id;
  const menuCtx = document.getElementById('menu-contextual');
  if (!esTutorialActivo() || !pasoActualId) return false;
  if (!PASOS_MOUSE_HINT_PASO3.has(pasoActualId)) return false;
  return menuCtx?.style.display !== 'block';
}

export function posicionarMouseHintPaso3(
  palabraBuscar = 'interactivo',
  textoBadge: string | null = null,
  tipoClick: 'izquierdo' | 'derecho' = 'izquierdo'
): void {
  if (!esPasoValidoMouseHintPaso3()) {
    removerMouseHintPaso3();
    return;
  }
  const palabras = getTutorialHostWindow()?.datosPagina?.palabras;
  if (!palabras || palabras.length === 0) return;

  const limpiar = (s: string): string => String(s || '').toLowerCase().replace(/[¡!.,;。！？।]/g, '');
  const palabraLimpia = limpiar(palabraBuscar);
  let targetWord: PalabraDemoTutorial | undefined = palabras.find((p) => limpiar(p.texto).includes(palabraLimpia));
  if (!targetWord && palabraLimpia.length > 1) {
    targetWord = buscarPalabraSecuencialHint(palabras, palabraLimpia, limpiar) ?? undefined;
  }
  const elegida = targetWord || palabras[0];
  if (!elegida?.bbox) return;
  const wordMidX = (elegida.bbox[0] + elegida.bbox[2]) / 2;
  posicionarMouseHintEnCoordenadas(wordMidX, elegida.bbox[1], textoBadge, tipoClick);
}

function asegurarKeyboardHintDOM(keysHtml: string): HTMLElement {
  let kbdHint = document.getElementById('tour-keyboard-hint');
  if (!kbdHint) {
    kbdHint = document.createElement('div');
    kbdHint.id = 'tour-keyboard-hint';
    kbdHint.innerHTML = `
      <div class="tour-keyboard-box">
        <div class="tour-keycaps-row">${keysHtml}</div>
        <div class="tour-keyboard-badge">
          <span id="tour-keyboard-badge-text"></span>
        </div>
      </div>
    `;
    document.body.appendChild(kbdHint);
  } else {
    const row = kbdHint.querySelector('.tour-keycaps-row');
    if (row) row.innerHTML = keysHtml;
  }
  return kbdHint;
}

function construirHtmlMouseCompactoHint(tipoClick: 'izquierdo' | 'derecho'): string {
  const clase = tipoClick === 'derecho' ? 'click-derecho' : 'click-izquierdo';
  return `
    <div class="tour-mouse-icon tour-mouse-icon-compact ${clase}">
      <div class="tour-click-ripple"></div>
      <div class="tour-mouse-left-btn"></div>
      <div class="tour-mouse-right-btn"></div>
      <div class="tour-mouse-divider"></div>
      <div class="tour-mouse-wheel"></div>
      <div class="tour-mouse-arrow-down"></div>
    </div>
  `.trim();
}

function construirHtmlTeclasHint(opciones?: OpcionesKeyboardHint): string {
  const teclas = opciones?.teclas?.length ? opciones.teclas : teclasDelAtajo();
  const keysHtml = teclas
    .map((k) => `<span class="tour-kbd-btn">${k}</span>`)
    .join('<span class="tour-kbd-plus">+</span>');
  if (!opciones?.conMouse) return keysHtml;
  return `${keysHtml}<span class="tour-kbd-plus">+</span>${construirHtmlMouseCompactoHint(opciones.conMouse)}`;
}

export function posicionarKeyboardHint(
  pdfX = 390,
  pdfY = 220,
  textoBadge: string | null = null,
  onClickCallback: (() => void) | null = null,
  opciones?: OpcionesKeyboardHint
): void {
  if (!esTutorialActivo()) {
    removerKeyboardHint();
    return;
  }
  tutorialState.ultimoHintKbd = { pdfX, pdfY, textoBadge, onClickCallback, opciones };
  const keysHtml = construirHtmlTeclasHint(opciones);
  const kbdHint = asegurarKeyboardHintDOM(keysHtml);
  const esClickeable = typeof onClickCallback === 'function';
  kbdHint.classList.toggle('tour-keyboard-passive', !esClickeable);

  renderizarTourHintBadge(
    document.getElementById('tour-keyboard-badge-text'),
    textoBadge || `${atajoLegibleAgregarLimite()} (o clic aquí)`,
    opciones?.conMouse ? 'cursor' : 'teclado'
  );
  kbdHint.onclick = esClickeable
    ? (e: MouseEvent) => { e.stopPropagation(); onClickCallback(); }
    : null;

  const canvas = document.getElementById('lienzo-pdf');
  const datos = getTutorialHostWindow()?.datosPagina;
  if (canvas && datos) {
    const canvasRect = canvas.getBoundingClientRect();
    const visorRect = document.getElementById('visor-container')?.getBoundingClientRect() || null;
    const pos = calcularPosicionHintEnVisorPure({
      pdfX,
      pdfY,
      anchoPdf: datos.ancho_pagina_pdf || 800,
      altoPdf: datos.alto_pagina_pdf || 1100,
      canvasRect,
      visorRect,
      offsetX: 160,
      offsetY: 55,
      minLeft: 15,
      minTop: 15,
    });
    kbdHint.style.left = `${pos.left}px`;
    kbdHint.style.top = `${pos.top}px`;
    kbdHint.style.transform = '';
    kbdHint.style.display = pos.visible ? 'block' : 'none';
  } else {
    kbdHint.style.left = '50%';
    kbdHint.style.top = '30%';
    kbdHint.style.transform = 'translate(-50%, -50%)';
    kbdHint.style.display = 'block';
  }
  instalarListenerScrollHintsTutorial(reposicionarHintsActivosEnScroll);
}

export function removerKeyboardHint(): void {
  tutorialState.ultimoHintKbd = null;
  document.querySelectorAll('#tour-keyboard-hint, .tour-keyboard-box').forEach((el) => el.remove());
}

export function removerMouseHintPaso3(): void {
  tutorialState.ultimoHintMouse = null;
  document.querySelectorAll('#tour-mouse-hint, .tour-mouse-box').forEach((el) => el.remove());
}

export function removerDragHint(): void {
  tutorialState.ultimoHintDrag = null;
  document.querySelectorAll('#tour-drag-guide-hint').forEach((el) => el.remove());
}

export function posicionarDragHintEnCoordenadas(
  pdfX0: number,
  pdfY0: number,
  pdfX1: number,
  pdfY1: number,
  textoBadge: string | null = null
): void {
  if (!esTutorialActivo()) return;
  tutorialState.ultimoHintDrag = { pdfX0, pdfY0, pdfX1, pdfY1, textoBadge };
  const canvas = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
  if (!canvas) return;
  const r = canvas.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return;

  const datos = getTutorialHostWindow()?.datosPagina;
  const anchoPdf = datos?.ancho_pagina_pdf || 800;
  const altoPdf = datos?.alto_pagina_pdf || 1100;
  const visor = document.getElementById('visor-container');
  const visorRect = visor ? visor.getBoundingClientRect() : null;
  const rect = calcularRectDragHintEnVisorPure({
    pdfX0,
    pdfY0,
    pdfX1,
    pdfY1,
    anchoPdf,
    altoPdf,
    canvasRect: r,
    visorRect,
  });

  let hint = document.getElementById('tour-drag-guide-hint');
  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'tour-drag-guide-hint';
    hint.innerHTML = [
      '<div class="tour-drag-guide-frame"></div>',
      '<div class="tour-drag-guide-selection"></div>',
      '<div class="tour-drag-guide-cursor">',
      '  <span class="tour-drag-guide-ripple"></span>',
      '  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 9-6.5 1.8L9.8 20z" fill="currentColor"/></svg>',
      '</div>',
      '<div class="tour-drag-guide-badge"></div>',
    ].join('');
    document.body.appendChild(hint);
  }

  const badgeEl = hint.querySelector('.tour-drag-guide-badge');
  if (badgeEl) {
    badgeEl.textContent = textoBadge || getTourText('tour-paso-m6-drag-badge', 'Mantén clic izquierdo → Arrastra en diagonal → Suelta');
  }

  if (!rect.visible) {
    hint.style.display = 'none';
    return;
  }
  hint.style.display = 'block';
  hint.style.left = `${rect.left}px`;
  hint.style.top = `${rect.top}px`;
  hint.style.width = `${rect.width}px`;
  hint.style.height = `${rect.height}px`;
  instalarListenerScrollHintsTutorial(reposicionarHintsActivosEnScroll);
}

