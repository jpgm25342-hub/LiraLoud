/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { CALIBRACION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  setTimeoutTutorial,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import type { DatosCalibracionIdioma } from '../types';
import {
  actualizarBurbujaCardTour,
  detenerLecturaActivaTour,
  esMinimalistaDom,
  esPasoActivoTour,
  estaReproduciendoLecturaTour,
  registrarListenerUnicoTour,
  setBotonSiguienteHabilitadoTour,
} from './pasosLecturaHelpers';

interface ContextoPaso3 {
  cfg: DatosCalibracionIdioma;
  lecturaActivaDetectada: boolean;
  yaAvanzado: boolean;
  tiempoLecturaSub0: number;
  tiempoLecturaSub1: number;
  saltoClickLeerPulsado: boolean;
  saltoLecturaIniciada: boolean;
}

function esMenuContextualAbierto(): boolean {
  return document.getElementById('menu-contextual')?.style.display === 'block';
}

function removerSpotlightLeer(): void {
  document.getElementById('opcion-leer')?.classList.remove('tour-spotlight-active');
}

export function configurarSubEtapaFiltrosPaso3(): void {
  tutorialHooks.removerMouseHintPaso3();
  document.body.classList.remove('tour-paso-lectura');
  setBotonSiguienteHabilitadoTour(true);
  if (!esMinimalistaDom()) return;

  document.body.classList.add('tour-activo-zen-menu');
  const pMenu = document.getElementById('zen-panel-menu');
  const menuAbierto = Boolean(pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block'));
  if (!menuAbierto) {
    registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
      setTimeout(() => tutorialHooks.renderizarPasoTour(), 180);
    });
    return;
  }
  const detFiltros = document.getElementById('zen-details-filtros') as HTMLDetailsElement | null;
  if (detFiltros && !detFiltros.open) {
    const onToggle = (): void => {
      if (!detFiltros.open) return;
      detFiltros.removeEventListener('toggle', onToggle);
      setTimeout(() => tutorialHooks.renderizarPasoTour(), 100);
    };
    detFiltros.addEventListener('toggle', onToggle);
  }
}

function activarSaltoExitosoPaso3(ctx: ContextoPaso3): void {
  ctx.saltoClickLeerPulsado = true;
  syncTutorialLegacy({ tutorialBloquearEspacio: false });
  tutorialHooks.removerMouseHintPaso3();
  removerSpotlightLeer();
  setBotonSiguienteHabilitadoTour(true);
  actualizarBurbujaCardTour(ctx.cfg.saltoExito);
}

function pasarASubEtapaSaltoPaso3(ctx: ContextoPaso3): void {
  if (tutorialState.subEtapaPaso3 !== 0) return;
  tutorialState.subEtapaPaso3 = 1;
  ctx.saltoClickLeerPulsado = false;
  ctx.saltoLecturaIniciada = false;

  detenerLecturaActivaTour();
  syncTutorialLegacy({ tutorialBloquearEspacio: true });
  setBotonSiguienteHabilitadoTour(false);

  const titleEl = document.getElementById('tour-card-title');
  if (titleEl) {
    tutorialHooks.renderizarTituloTour(
      titleEl,
      getTourText('tour-paso3-sub2-titulo', 'Paso 3.2: Leer desde un Punto Fijo'),
      'objetivo'
    );
  }
  const bodyEl = document.getElementById('tour-card-body');
  if (bodyEl?.children[0]) bodyEl.children[0].innerHTML = ctx.cfg.instruccionSalto;
  actualizarBurbujaCardTour(ctx.cfg.saltoExito);

  if (tutorialState.timeoutMouseHintPaso3) clearTimeout(tutorialState.timeoutMouseHintPaso3);
  tutorialState.timeoutMouseHintPaso3 = setTimeoutTutorial(() => {
    tutorialHooks.posicionarMouseHintPaso3(ctx.cfg.palabraSalto, ctx.cfg.badgeSalto, 'derecho');
  }, 120);
  void tutorialHooks.narrarPasoTutorial(ctx.cfg.instruccionSalto);
}

function finalizarLecturaPaso3(
  ctx: ContextoPaso3,
  desvincularListeners: () => void
): void {
  if (ctx.yaAvanzado) return;
  ctx.yaAvanzado = true;
  if (tutorialState.intervalPaso3) { clearInterval(tutorialState.intervalPaso3); tutorialState.intervalPaso3 = null; }
  syncTutorialLegacy({ tutorialBloquearEspacio: false });
  tutorialHooks.removerMouseHintPaso3();
  removerSpotlightLeer();
  detenerLecturaActivaTour();
  setBotonSiguienteHabilitadoTour(true);

  if (tutorialState.modoEjecucion !== 'lineal') {
    actualizarBurbujaCardTour(
      getTourText('tour-paso3-fin-lectura', '🎉 <b>¡Lectura completada!</b> Ahora revisemos los Filtros de lectura...')
    );
    setTimeout(() => {
      if (esTutorialActivo()) {
        ctx.yaAvanzado = false;
        desvincularListeners();
        tutorialHooks.avanzarPasoTutorial();
      }
    }, 700);
    return;
  }

  tutorialState.subEtapaPaso3 = 2;
  actualizarBurbujaCardTour(
    getTourText('tour-paso3-fin-lectura', '🎉 <b>¡Lectura completada!</b> Ahora revisemos los Filtros de lectura...')
  );
  setTimeout(() => {
    if (esTutorialActivo() && tutorialState.pasoActual === 2) {
      ctx.yaAvanzado = false;
      desvincularListeners();
      tutorialHooks.renderizarPasoTour();
    }
  }, 700);
}

function procesarTickSub0Paso3(ctx: ContextoPaso3, isReproduciendo: boolean): void {
  if (isReproduciendo) {
    if (!ctx.lecturaActivaDetectada) {
      ctx.lecturaActivaDetectada = true;
      tutorialHooks.removerMouseHintPaso3();
      actualizarBurbujaCardTour(
        `<span style="color:var(--ui-hover-ink); font-weight:bold;">🎙️ ¡Excelente!</span> ${getTourText('tour-paso3-escuchando', 'Escuchando la lectura punto a punto con karaoke sincronizado...')}`
      );
    }
    ctx.tiempoLecturaSub0 += 100;
    if (ctx.tiempoLecturaSub0 >= 25000) pasarASubEtapaSaltoPaso3(ctx);
  } else if (ctx.lecturaActivaDetectada) {
    pasarASubEtapaSaltoPaso3(ctx);
  }
}

function actualizarHintMenuSub1Paso3(ctx: ContextoPaso3): void {
  if (esMenuContextualAbierto()) {
    tutorialHooks.removerMouseHintPaso3();
    document.getElementById('opcion-leer')?.classList.add('tour-spotlight-active');
    return;
  }
  removerSpotlightLeer();
  if (!document.getElementById('tour-mouse-hint')) {
    tutorialHooks.posicionarMouseHintPaso3(ctx.cfg.palabraSalto, ctx.cfg.badgeSalto, 'derecho');
  }
}

function procesarTickSub1Paso3(
  ctx: ContextoPaso3,
  isReproduciendo: boolean,
  onFinalizar: () => void
): void {
  if (isReproduciendo && !ctx.saltoClickLeerPulsado) activarSaltoExitosoPaso3(ctx);
  if (ctx.saltoClickLeerPulsado) {
    if (isReproduciendo) {
      ctx.saltoLecturaIniciada = true;
      ctx.tiempoLecturaSub1 += 100;
      if (ctx.tiempoLecturaSub1 >= 25000) onFinalizar();
    } else if (ctx.saltoLecturaIniciada) {
      onFinalizar();
    }
    return;
  }
  if (!isReproduciendo) actualizarHintMenuSub1Paso3(ctx);
}

function manejarClicCanvasSub0(e: MouseEvent, ctx: ContextoPaso3): void {
  if (tutorialState.subEtapaPaso3 !== 0) return;
  const canvas = document.getElementById('lienzo-pdf');
  const datos = getTutorialHostWindow()?.datosPagina;
  if (!canvas || !datos?.palabras) return;
  const r = canvas.getBoundingClientRect();
  const pdfX = (e.clientX - r.left) * ((datos.ancho_pagina_pdf || 800) / r.width);
  const pdfY = (e.clientY - r.top) * ((datos.alto_pagina_pdf || 1100) / r.height);
  const sobrePalabra = datos.palabras.some(
    (p) => p.bbox && pdfX >= p.bbox[0] - 8 && pdfX <= p.bbox[2] + 8 && pdfY >= p.bbox[1] - 8 && pdfY <= p.bbox[3] + 8
  );
  if (!sobrePalabra) return;
  tutorialHooks.removerMouseHintPaso3();
  if (!ctx.lecturaActivaDetectada) {
    ctx.lecturaActivaDetectada = true;
    actualizarBurbujaCardTour(
      `<span style="color:var(--ui-hover-ink); font-weight:bold;">🎙️ ¡Excelente!</span> ${getTourText('tour-paso3-escuchando', 'Escuchando la lectura punto a punto con karaoke sincronizado...')}`
    );
  }
}

function cerrarMenuSiClicFuera(target: HTMLElement | null): void {
  const menuCtx = document.getElementById('menu-contextual');
  if (menuCtx?.style.display === 'block' && target && !menuCtx.contains(target)) {
    menuCtx.style.display = 'none';
  }
}

function bloquearClicEnCanvasSub1(e: MouseEvent, target: HTMLElement | null): void {
  const canvasEl = document.getElementById('lienzo-pdf');
  if (canvasEl && target && (canvasEl === target || canvasEl.contains(target))) {
    e.stopPropagation();
    e.stopImmediatePropagation();
  }
}

function manejarDocClickSub1(e: MouseEvent, ctx: ContextoPaso3): void {
  if (tutorialState.subEtapaPaso3 !== 1 || ctx.saltoClickLeerPulsado) return;
  const target = e.target as HTMLElement | null;
  if (target?.closest('#opcion-leer')) {
    activarSaltoExitosoPaso3(ctx);
    return;
  }
  cerrarMenuSiClicFuera(target);
  bloquearClicEnCanvasSub1(e, target);
  removerSpotlightLeer();
  setTimeoutTutorial(() => {
    if (!esMenuContextualAbierto() && !ctx.saltoClickLeerPulsado) {
      tutorialHooks.posicionarMouseHintPaso3(ctx.cfg.palabraSalto, ctx.cfg.badgeSalto, 'derecho');
    }
  }, 50);
}

export function ejecutarAccionPaso3Reproduccion(): void {
  if (tutorialState.subEtapaPaso3 === 2) {
    configurarSubEtapaFiltrosPaso3();
    return;
  }
  tutorialHooks.cargarTextoDemoEnVisor();
  document.body.classList.add('tour-paso-lectura');
  const cfg = CALIBRACION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || CALIBRACION_POR_IDIOMA.es;
  if (tutorialState.subEtapaPaso3 !== 1) tutorialState.subEtapaPaso3 = 0;

  const ctx: ContextoPaso3 = {
    cfg, lecturaActivaDetectada: false, yaAvanzado: false,
    tiempoLecturaSub0: 0, tiempoLecturaSub1: 0,
    saltoClickLeerPulsado: false, saltoLecturaIniciada: false,
  };
  syncTutorialLegacy({ tutorialBloquearEspacio: false });

  const onResizeHint = (): void => {
    if (!esPasoActivoTour('paso_3_leer_y_pausar') || estaReproduciendoLecturaTour()) {
      tutorialHooks.removerMouseHintPaso3();
      return;
    }
    if (tutorialState.subEtapaPaso3 === 0 && !ctx.lecturaActivaDetectada) {
      tutorialHooks.posicionarMouseHintPaso3(cfg.palabraInicio, cfg.badgeInicio, 'izquierdo');
    } else if (tutorialState.subEtapaPaso3 === 1 && !ctx.saltoClickLeerPulsado && !esMenuContextualAbierto()) {
      tutorialHooks.posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
    }
  };
  const onMouseMove = (): void => { if (estaReproduciendoLecturaTour()) tutorialHooks.removerMouseHintPaso3(); };
  const onContextMenu = (): void => {
    if (tutorialState.subEtapaPaso3 !== 1 || ctx.saltoClickLeerPulsado) return;
    setTimeoutTutorial(() => {
      if (esMenuContextualAbierto()) {
        tutorialHooks.removerMouseHintPaso3();
        document.getElementById('opcion-leer')?.classList.add('tour-spotlight-active');
      } else {
        removerSpotlightLeer();
        tutorialHooks.posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
      }
    }, 40);
  };
  const onDocClick = (e: MouseEvent): void => manejarDocClickSub1(e, ctx);
  const onCanvasClick = (e: MouseEvent): void => manejarClicCanvasSub0(e, ctx);

  tutorialState.listenerResizePaso3 = onResizeHint;
  tutorialState.listenerMouseMovePaso3 = onMouseMove;
  tutorialState.listenerContextMenuPaso3 = onContextMenu;
  tutorialState.listenerDocClickPaso3 = onDocClick;
  window.addEventListener('resize', onResizeHint);
  document.addEventListener('mousemove', onMouseMove, { passive: true });
  document.addEventListener('contextmenu', onContextMenu);
  document.addEventListener('click', onDocClick, true);
  document.getElementById('lienzo-pdf')?.addEventListener('click', onCanvasClick);

  const desvincular = (): void => {
    window.removeEventListener('resize', onResizeHint);
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('click', onDocClick, true);
    document.getElementById('lienzo-pdf')?.removeEventListener('click', onCanvasClick);
  };

  if (tutorialState.timeoutMouseHintPaso3) clearTimeout(tutorialState.timeoutMouseHintPaso3);
  tutorialState.timeoutMouseHintPaso3 = setTimeoutTutorial(() => {
    if (tutorialState.subEtapaPaso3 === 1) {
      setBotonSiguienteHabilitadoTour(false);
      if (!esMenuContextualAbierto() && !ctx.saltoClickLeerPulsado) {
        tutorialHooks.posicionarMouseHintPaso3(cfg.palabraSalto, cfg.badgeSalto, 'derecho');
      }
    } else {
      onResizeHint();
    }
  }, 180);

  if (tutorialState.intervalPaso3) clearInterval(tutorialState.intervalPaso3);
  const thisInterval = setInterval(() => {
    if (!esPasoActivoTour('paso_3_leer_y_pausar')) {
      clearInterval(thisInterval);
      if (tutorialState.intervalPaso3 === thisInterval) tutorialState.intervalPaso3 = null;
      tutorialHooks.removerMouseHintPaso3();
      return;
    }
    const isRep = estaReproduciendoLecturaTour();
    if (isRep) tutorialHooks.removerMouseHintPaso3();
    if (tutorialState.subEtapaPaso3 === 0) procesarTickSub0Paso3(ctx, isRep);
    else if (tutorialState.subEtapaPaso3 === 1) {
      procesarTickSub1Paso3(ctx, isRep, () => finalizarLecturaPaso3(ctx, desvincular));
    }
  }, 100);
  tutorialState.intervalPaso3 = thisInterval;
  tutorialState.targetCondicionalActivo = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
}
