/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { tutorialHooks } from './tutorialHooks';
import { instalarListenerScrollHintsTutorial } from './tutorialHintsScroll';
import {
  CLASES_MODAL_DERECHO_TOUR,
  calcularPosicionRelativaTour,
  calcularTopModalDerecho,
  esPosicionAdaptableTour,
  esPosicionTopLeftTourPure,
  resolverClaseModalDerechoTour,
} from './tutorialPosicionPure';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  tutorialState,
} from './tutorialState';
import type { PasoTour } from './types';

let resizeListenerRegistrado: (() => void) | null = null;

export function esModoMinimalistaTour(): boolean {
  return document.body.classList.contains('modo-minimalista');
}

export function setDetailsOpenTour(id: string, abierto: boolean): void {
  const el = document.getElementById(id) as HTMLDetailsElement | null;
  if (el) el.open = abierto;
}

export function ocultarPanelZenTour(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('zen-active');
  el.style.display = 'none';
}

export function cerrarModalDescargaTour(): void {
  getTutorialHostWindow()?.cerrarModalDescarga?.();
  const modalDescarga = document.getElementById('modal-descarga');
  if (modalDescarga) modalDescarga.style.display = 'none';
  document.body.classList.remove('tour-descarga-abierto');
}

export function cerrarMenuOcrTour(): void {
  const detOcr = document.getElementById('zen-details-ocr') as HTMLDetailsElement | null;
  const estabaAbiertoZen = Boolean(detOcr?.open);
  setDetailsOpenTour('zen-details-ocr', false);
  document.getElementById('dropdown-ocr-menu')?.classList.remove('show', 'activo');
  if (estabaAbiertoZen) {
    document.body.classList.remove('tour-activo-zen-menu');
    ocultarPanelZenTour('zen-panel-menu');
  }
}

export function desactivarTraduccionYSubtitulosTour(): void {
  tutorialHooks.configurarTraduccionTutorial(false);
  getTutorialHostWindow()?.limpiarSubtitulosTraduccion?.();
}

function obtenerElementosSpotlightPaso1(): {
  btnPdf: HTMLElement | null;
  cardModalPdf: HTMLElement | null;
  cardBienvenidaPdf: HTMLElement | null;
} {
  return {
    btnPdf: document.getElementById('btn-pdf'),
    cardModalPdf: (document.getElementById('modal-lanzador-card-pdf')
      || document.querySelector('#lira-lanzador-overlay .lanzador-card:first-child')) as HTMLElement | null,
    cardBienvenidaPdf: (document.getElementById('card-bienvenida-pdf')
      || document.querySelector('#lira-bienvenida .lanzador-card:first-child')) as HTMLElement | null,
  };
}

export function sincronizarSpotlightPaso1(): void {
  const overlay = document.getElementById('tour-guia-overlay');
  const tourVisible = Boolean(overlay && overlay.style.display !== 'none');
  if (!esTutorialActivo() || !tourVisible || tutorialState.pasoActual !== 0) {
    quitarResaltadoTour();
    return;
  }

  const overlayLanzador = document.getElementById('lira-lanzador-overlay');
  const lanzadorAbierto = Boolean(overlayLanzador?.classList.contains('activo'));
  const bienvenida = document.getElementById('lira-bienvenida');
  const bienvenidaVisible = Boolean(
    bienvenida && bienvenida.style.display !== 'none' && document.body.contains(bienvenida)
  );

  const { btnPdf, cardModalPdf, cardBienvenidaPdf } = obtenerElementosSpotlightPaso1();
  [btnPdf, cardModalPdf, cardBienvenidaPdf].forEach((el) => el?.classList.remove('tour-spotlight-active'));

  if (lanzadorAbierto) {
    cardModalPdf?.classList.add('tour-spotlight-active');
    document.body.classList.remove('tour-activo-lanzador');
  } else if (bienvenidaVisible) {
    cardBienvenidaPdf?.classList.add('tour-spotlight-active');
    btnPdf?.classList.add('tour-spotlight-active');
    document.body.classList.add('tour-activo-lanzador');
  } else {
    btnPdf?.classList.add('tour-spotlight-active');
    document.body.classList.remove('tour-activo-lanzador');
  }
}

function activarTabLegacyTour(tabId: string): void {
  document.querySelectorAll<HTMLElement>('#modalConfig .tab-content').forEach((t) => {
    t.style.display = 'none';
    t.classList.remove('active');
  });
  document.querySelectorAll('#modalConfig .tab-btn').forEach((b) => b.classList.remove('active'));
  const panel = document.getElementById(tabId);
  if (panel) {
    panel.style.display = 'block';
    panel.classList.add('active');
  }
  const btn = document.querySelector(
    `#modalConfig button[data-tab-target="${tabId}"], #modalConfig button[onclick*="'${tabId}'"]`
  );
  if (btn) btn.classList.add('active');
}

export function asegurarModalConfigAbiertoEnTab(tabId?: string): void {
  const win = getTutorialHostWindow();
  const modal = document.getElementById('modalConfig');
  if (typeof win?.abrirConfiguracionEnTab === 'function' && tabId) {
    win.abrirConfiguracionEnTab(tabId);
    if (modal) modal.style.display = 'flex';
    document.body.classList.add('tour-config-abierto');
    return;
  }
  if (modal && modal.style.display !== 'flex') {
    if (typeof win?.abrirConfiguracion === 'function') win.abrirConfiguracion();
    else modal.style.display = 'flex';
  }
  document.body.classList.add('tour-config-abierto');
  if (tabId) activarTabLegacyTour(tabId);
}

function aplicarPosicionCardMovilBottom(card: HTMLElement): void {
  card.style.left = '12px';
  card.style.right = '12px';
  card.style.top = 'auto';
  card.style.bottom = '16px';
}

function aplicarPosicionCardFija(card: HTMLElement, top: number, left: number): void {
  card.style.bottom = 'auto';
  card.style.transform = 'none';
  card.style.top = `${top}px`;
  card.style.left = `${left}px`;
}

function posicionarCardTopLeft(card: HTMLElement): void {
  card.style.bottom = 'auto';
  card.style.transform = 'none';
  if (window.innerWidth >= 760) {
    card.style.right = 'auto';
    card.style.left = '28px';
    card.style.top = '90px';
  } else {
    aplicarPosicionCardMovilBottom(card);
  }
}

function obtenerRectMenuZenVisible(): DOMRect | null {
  const pMenu = document.getElementById('zen-panel-menu');
  if (!pMenu) return null;
  const visible = pMenu.classList.contains('zen-active')
    || pMenu.style.display === 'flex'
    || pMenu.style.display === 'block';
  return visible ? pMenu.getBoundingClientRect() : null;
}

function posicionarCardAdaptable(card: HTMLElement): void {
  card.style.bottom = 'auto';
  card.style.transform = 'none';
  const pMenuRect = obtenerRectMenuZenVisible();
  const w = window.innerWidth;

  if (w >= 1050) {
    card.style.left = 'auto';
    card.style.right = '28px';
    card.style.top = '90px';
  } else if (w >= 760 && pMenuRect && w - pMenuRect.right >= 440) {
    card.style.left = `${Math.round(pMenuRect.right + 20)}px`;
    card.style.right = 'auto';
    card.style.top = '85px';
  } else if (w >= 720 && !pMenuRect) {
    card.style.left = 'auto';
    card.style.right = '16px';
    card.style.top = '85px';
  } else {
    aplicarPosicionCardMovilBottom(card);
  }
}

function posicionarCardModalDerechoTour(card: HTMLElement, claseModal: string, cardHeight: number): void {
  CLASES_MODAL_DERECHO_TOUR.forEach((c) => document.body.classList.toggle(c, c === claseModal));
  card.style.bottom = 'auto';
  card.style.transform = 'none';
  if (window.innerWidth < 720) {
    aplicarPosicionCardMovilBottom(card);
    return;
  }
  card.style.right = 'auto';
  card.style.left = '24px';
  const modalBox = claseModal === 'tour-config-abierto'
    ? document.querySelector('#modalConfig .modal-content')
    : null;
  const mRect = modalBox ? modalBox.getBoundingClientRect() : null;
  const top = calcularTopModalDerecho(claseModal, window.innerHeight, cardHeight, mRect ? mRect.top : null);
  card.style.top = `${top}px`;
}

function posicionarCardRightPanel(
  card: HTMLElement,
  paso: PasoTour,
  targetEl: HTMLElement,
  cardWidth: number,
  cardHeight: number
): void {
  const claseModal = resolverClaseModalDerechoTour(paso.id);
  const omitirModalDerecho = paso.id === 'paso_8b_desactivar_abreviatura' && tutorialState.subEtapaPaso8b === 0;
  if (claseModal && !omitirModalDerecho) {
    posicionarCardModalDerechoTour(card, claseModal, cardHeight);
    return;
  }
  CLASES_MODAL_DERECHO_TOUR.forEach((c) => document.body.classList.remove(c));
  const panelContenedor = (targetEl.closest('#panel-diccionario, #panel-teatro, #panel-ia') as HTMLElement) || targetEl;
  const pRect = panelContenedor.getBoundingClientRect();
  card.style.right = 'auto';
  const top = Math.max(20, Math.min(window.innerHeight - cardHeight - 20, pRect.top));
  let left = Math.min(window.innerWidth - cardWidth - 20, pRect.right + 20);
  if (left + cardWidth > window.innerWidth - 10) {
    left = Math.max(10, pRect.left - cardWidth - 20);
  }
  aplicarPosicionCardFija(card, top, left);
}

function posicionarCardBottomCenter(card: HTMLElement): void {
  card.style.top = 'auto';
  card.style.bottom = '28px';
  card.style.left = '50%';
  card.style.transform = 'translateX(-50%)';
}

function posicionarCardCenter(card: HTMLElement): void {
  card.style.bottom = 'auto';
  card.style.top = '50%';
  card.style.left = '50%';
  card.style.transform = 'translate(-50%, -50%)';
}

function posicionarCardLeftPanel(card: HTMLElement, cardHeight: number): void {
  const top = Math.max(24, Math.round((window.innerHeight - cardHeight) / 2));
  aplicarPosicionCardFija(card, top, 24);
}

function esModalNotasAbiertoDom(): boolean {
  const modalNotas = document.getElementById('modal-notas');
  if (!modalNotas) return false;
  return modalNotas.style.display === 'flex' || modalNotas.style.display === 'block';
}

function aplicarPosicionCardSegunModo(
  card: HTMLElement,
  paso: PasoTour,
  posEfectiva: string | undefined,
  target: HTMLElement,
  cardWidth: number,
  cardHeight: number
): void {
  if (posEfectiva === 'bottom-center') {
    posicionarCardBottomCenter(card);
  } else if (posEfectiva === 'left-panel' && target === document.body) {
    posicionarCardLeftPanel(card, cardHeight);
  } else if (posEfectiva === 'center' || target === document.body) {
    posicionarCardCenter(card);
  } else if (posEfectiva === 'right-panel') {
    posicionarCardRightPanel(card, paso, target, cardWidth, cardHeight);
  } else {
    const pos = calcularPosicionRelativaTour(posEfectiva, target.getBoundingClientRect(), cardWidth, cardHeight, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    aplicarPosicionCardFija(card, pos.top, pos.left);
  }
}

export function posicionarCardTour(
  card: HTMLElement | null,
  paso: PasoTour | null,
  targetEl: HTMLElement | null
): void {
  if (!card || !paso) return;
  const target = targetEl || document.body;
  const cardWidth = Math.min(420, Math.max(280, window.innerWidth - 24));
  const cardHeight = card.offsetHeight || 260;

  card.style.right = 'auto';
  card.style.bottom = 'auto';
  const posEfectiva = typeof paso.posicion === 'function' ? paso.posicion() : paso.posicion;

  if (esPosicionTopLeftTourPure(paso.id, posEfectiva, tutorialState.subEtapaPaso3, esModalNotasAbiertoDom())) {
    posicionarCardTopLeft(card);
  } else if (esPosicionAdaptableTour(paso, posEfectiva)) {
    posicionarCardAdaptable(card);
  } else {
    aplicarPosicionCardSegunModo(card, paso, posEfectiva, target, cardWidth, cardHeight);
  }
}

function reposicionarMouseHintEnResize(): void {
  const m = tutorialState.ultimoHintMouse;
  if (!m || !document.getElementById('tour-mouse-hint')) return;
  if (m.tipo === 'elemento' && m.el && document.body.contains(m.el)) {
    tutorialHooks.posicionarMouseHintEnElemento(m.el, m.textoBadge, m.tipoClick);
  } else if (m.tipo === 'coordenadas' && m.pdfX !== undefined && m.pdfY !== undefined) {
    tutorialHooks.posicionarMouseHintEnCoordenadas(m.pdfX, m.pdfY, m.textoBadge, m.tipoClick);
  }
}

function reposicionarHintsEnResize(): void {
  reposicionarMouseHintEnResize();
  const k = tutorialState.ultimoHintKbd;
  if (k && document.getElementById('tour-keyboard-hint')) {
    tutorialHooks.posicionarKeyboardHint(k.pdfX, k.pdfY, k.textoBadge, k.onClickCallback, k.opciones);
  }
}

export function reposicionarTutorialEnResize(): void {
  if (!esTutorialActivo()) return;
  const paso = tutorialHooks.getPasosTour()[tutorialState.pasoActual];
  const card = document.getElementById('tour-card');
  if (paso && card) {
    let targets: HTMLElement[] = [];
    if (typeof paso.getTargets === 'function') {
      targets = paso.getTargets().filter((el): el is HTMLElement => Boolean(el));
    } else if (paso.targetSelector) {
      const el = document.querySelector<HTMLElement>(paso.targetSelector);
      if (el) targets = [el];
    }
    posicionarCardTour(card, paso, targets[0] || document.body);
  }
  reposicionarHintsEnResize();
  instalarListenerScrollHintsTutorial(reposicionarHintsEnResize);
}

export function inicializarResizeTutorialListener(): void {
  if (typeof window === 'undefined' || resizeListenerRegistrado) return;
  resizeListenerRegistrado = () => {
    if (!esTutorialActivo()) return;
    if (tutorialState.timerResizeTour) clearTimeout(tutorialState.timerResizeTour);
    tutorialState.timerResizeTour = setTimeout(reposicionarTutorialEnResize, 75);
  };
  window.addEventListener('resize', resizeListenerRegistrado);
}

export function destruirResizeTutorialListener(): void {
  if (tutorialState.timerResizeTour) {
    clearTimeout(tutorialState.timerResizeTour);
    tutorialState.timerResizeTour = null;
  }
  if (typeof window !== 'undefined' && resizeListenerRegistrado) {
    window.removeEventListener('resize', resizeListenerRegistrado);
    resizeListenerRegistrado = null;
  }
}

export function quitarResaltadoTour(): void {
  document.querySelectorAll('.tour-spotlight-active').forEach((el) => {
    el.classList.remove('tour-spotlight-active');
  });
  document.body.classList.remove(
    'tour-activo-lanzador',
    'tour-activo-zen-voz',
    'tour-activo-zen-menu',
    'tour-paso-lectura',
    'tour-diccionario-abierto',
    'tour-teatro-abierto',
    'tour-ia-abierto'
  );
  tutorialHooks.removerMouseHintPaso3();
  tutorialHooks.removerKeyboardHint();
  document.getElementById('modal-lanzador-card-pdf')?.classList.remove('tour-spotlight-active');
}
