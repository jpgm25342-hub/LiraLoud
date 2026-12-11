/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  getTutorialHostWindow,
  setTimeoutTutorial,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import type { DatosExtraccionIdioma, PasoTour } from '../types';
import {
  esMinimalistaDom,
  esPasoActivoTour,
  registrarListenerUnicoTour,
} from './pasosLecturaHelpers';

function cfgExtr(): DatosExtraccionIdioma {
  return DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
}

function obtenerTargetsRecorteZen(): HTMLElement[] {
  const det = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
  const sum = document.getElementById('btn-zen-summary-edicion');
  if (tutorialState.subEtapaEdicionRecorte === 0 && !det?.open) return sum ? [sum] : [];
  if (tutorialState.subEtapaEdicionRecorte <= 1) {
    const crop = document.getElementById('btn-crop-extract-zen') || sum;
    return crop ? [crop] : [];
  }
  return [];
}

function obtenerTargetsPaso10n(): HTMLElement[] {
  if (esMinimalistaDom()) return obtenerTargetsRecorteZen();
  if (tutorialState.subEtapaEdicionRecorte <= 1) {
    const crop = document.getElementById('btn-crop-extract');
    return crop ? [crop] : [];
  }
  return [];
}

function vincularZenRecorteSub0(detZen: HTMLDetailsElement | null): void {
  const edSummary = (document.getElementById('btn-zen-summary-edicion')
    || document.querySelector('#zen-details-edicion-bar summary')) as HTMLElement | null;
  if (edSummary) tutorialHooks.posicionarMouseHintEnElemento(edSummary, '🖱️ Abre las Herramientas de Edición');
  const avanzar = (): void => {
    if (tutorialState.subEtapaEdicionRecorte !== 0) return;
    detZen?.removeEventListener('toggle', onToggle);
    edSummary?.removeEventListener('click', onClickSum);
    setTimeout(() => {
      if (tutorialState.subEtapaEdicionRecorte !== 0) return;
      if (detZen) detZen.open = true;
      tutorialState.subEtapaEdicionRecorte = 1;
      tutorialHooks.renderizarPasoTour();
    }, 80);
  };
  const onToggle = (): void => { if (detZen?.open) avanzar(); };
  const onClickSum = (): void => avanzar();
  detZen?.addEventListener('toggle', onToggle);
  edSummary?.addEventListener('click', onClickSum, { once: true });
}

function activarSub1Recorte(esMin: boolean, detZen: HTMLDetailsElement | null): void {
  if (esMin && detZen && !detZen.open) detZen.open = true;
  const btnTool = document.getElementById(esMin ? 'btn-crop-extract-zen' : 'btn-crop-extract');
  if (!btnTool) return;
  btnTool.classList.add('tour-spotlight-active');
  tutorialHooks.posicionarMouseHintEnElemento(btnTool, '🖱️ Haz clic en Capturar Recorte');
  btnTool.onclick = (e: MouseEvent) => {
    e.stopPropagation();
    const w = getTutorialHostWindow();
    if (!w?.modoRecorteActivo) w?.toggleModoRecorteExtraccion?.();
    if (detZen) detZen.open = false;
    tutorialState.subEtapaEdicionRecorte = 2;
    tutorialHooks.renderizarPasoTour();
  };
}

function activarSub2Recorte(): void {
  tutorialHooks.quitarResaltadoTour();
  const w = getTutorialHostWindow();
  if (!w?.modoRecorteActivo) w?.toggleModoRecorteExtraccion?.();
  setTimeoutTutorial(() => {
    tutorialHooks.cargarDemoExtraccion(true, true);
    tutorialHooks.posicionarMouseHintEnCoordenadas(195, 310, 'Mantén clic izquierdo aquí (izquierda)', 'izquierdo');
    document.getElementById('lienzo-pdf')?.addEventListener('mousedown', () => {
      if (esPasoActivoTour('paso_10n_capturar_recorte') && tutorialState.subEtapaEdicionRecorte === 2) {
        tutorialHooks.posicionarMouseHintEnCoordenadas(585, 430, 'Arrastra y suelta aquí (derecha/abajo)', 'izquierdo');
      }
    }, { once: true });
  }, 80);
}

function accionPaso10n(siguiente: () => void): void {
  document.body.classList.add('tour-paso-lectura');
  tutorialHooks.cargarDemoExtraccion(true, true);
  const win = getTutorialHostWindow();
  if (win?.modoSubrayadorActivo) win.toggleModoSubrayador?.(false);

  const esMin = esMinimalistaDom();
  const detZen = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
  if ((!esMin || detZen?.open) && tutorialState.subEtapaEdicionRecorte === 0) {
    tutorialState.subEtapaEdicionRecorte = 1;
  }

  if (tutorialState.subEtapaEdicionRecorte === 0 && esMin) vincularZenRecorteSub0(detZen);
  else if (tutorialState.subEtapaEdicionRecorte === 1) activarSub1Recorte(esMin, detZen);
  else activarSub2Recorte();

  syncTutorialLegacy({ onRecorteVisualTutorial: (dataUrl: string) => tutorialHooks.simularCapturaDemo(siguiente, dataUrl) });
  const btnRecortar = document.getElementById('btn-tour-hacer-recorte');
  if (btnRecortar) btnRecortar.onclick = () => tutorialHooks.simularCapturaDemo(siguiente);
}

function esPanelGestorAbierto(): boolean {
  const modal = document.getElementById('modal-subrayados');
  const panel = document.getElementById('panel-subrayados');
  const modalOk = Boolean(modal && (modal.style.display === 'block' || window.getComputedStyle(modal).display === 'block'));
  const panelOk = Boolean(panel && (panel.style.right === '0px' || parseInt(window.getComputedStyle(panel).right, 10) >= 0));
  return modalOk || panelOk;
}

function vincularZenGestorSub0(detZen: HTMLDetailsElement | null): void {
  const edSummary = (document.getElementById('btn-zen-summary-edicion')
    || document.querySelector('#zen-details-edicion-bar summary')) as HTMLElement | null;
  if (edSummary) {
    tutorialHooks.posicionarMouseHintEnElemento(edSummary, '🖱️ Abre las Herramientas de Edición');
    registrarListenerUnicoTour(edSummary, () => {
      setTimeout(() => { if (detZen) detZen.open = true; tutorialState.subEtapaEdicionGestor = 1; tutorialHooks.renderizarPasoTour(); }, 120);
    });
  }
  detZen?.addEventListener('toggle', () => {
    if (detZen.open && tutorialState.subEtapaEdicionGestor === 0) {
      tutorialState.subEtapaEdicionGestor = 1;
      tutorialHooks.renderizarPasoTour();
    }
  }, { once: true });
}

function configurarHintsPaso10o(esMin: boolean, detZen: HTMLDetailsElement | null): void {
  if (esMin && tutorialState.subEtapaEdicionGestor === 0) {
    vincularZenGestorSub0(detZen);
    return;
  }
  if (esMin && detZen && !detZen.open) detZen.open = true;
  const btn = document.getElementById(esMin ? 'btn-gestor-extraccion-zen' : 'btn-gestor-extraccion');
  if (!btn) return;
  if (esMin) btn.classList.add('tour-spotlight-active');
  tutorialHooks.posicionarMouseHintEnElemento(btn, '🖱️ Haz clic en Gestor de Extracción');
}

function accionPaso10o(siguiente: () => void): void {
  const win = getTutorialHostWindow();
  if (win?.modoRecorteActivo) win.toggleModoRecorteExtraccion?.();
  tutorialHooks.removerMouseHintPaso3();

  const esMin = esMinimalistaDom();
  const detZen = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
  if ((!esMin || detZen?.open) && tutorialState.subEtapaEdicionGestor === 0) {
    tutorialState.subEtapaEdicionGestor = 1;
  }
  configurarHintsPaso10o(esMin, detZen);

  let avanzado = false;
  let intervalCheck: ReturnType<typeof setInterval> | null = null;
  const abrirYContinuar = (): void => {
    if (avanzado) return;
    avanzado = true;
    if (intervalCheck) { clearInterval(intervalCheck); intervalCheck = null; }
    tutorialHooks.removerMouseHintPaso3();
    if (detZen) detZen.open = false;
    siguiente();
  };

  const btnTour = document.getElementById('btn-tour-abrir-gestor');
  if (btnTour) {
    btnTour.onclick = () => { getTutorialHostWindow()?.mostrarPanelSubrayados?.(); abrirYContinuar(); };
  }
  for (const id of ['btn-gestor-extraccion', 'btn-gestor-extraccion-zen']) {
    document.getElementById(id)?.addEventListener('click', () => setTimeout(abrirYContinuar, 80), { once: true });
  }
  intervalCheck = setInterval(() => {
    if (!esPasoActivoTour('paso_10o_abrir_gestor')) {
      if (intervalCheck) clearInterval(intervalCheck);
      intervalCheck = null;
      return;
    }
    if (esPanelGestorAbierto()) abrirYContinuar();
  }, 100);
}

function accionPaso10p(siguiente: () => void): void {
  document.body.classList.remove('tour-paso-lectura');
  document.body.classList.add('tour-gestor-abierto');
  getTutorialHostWindow()?.mostrarPanelSubrayados?.();

  const refrescar = (): void => {
    const win = getTutorialHostWindow();
    const cont = document.getElementById('extracted-texts');
    if (cont) {
      cont.innerHTML = '';
      (win?.demoCapturasTutorial || []).forEach((c) => win?.renderizarTarjetaCaptura?.(c, cont));
      [...(win?.demoSubrayadosTutorial || [])].reverse().forEach((s) => win?.appendExtractedText?.(s.texto, s.color, s.id, s.pagina));
    }
    win?.actualizarContadoresExtraccion?.((win.demoSubrayadosTutorial || []).length, (win.demoCapturasTutorial || []).length);
  };
  refrescar();
  setTimeoutTutorial(refrescar, 120);

  const btnSig = document.getElementById('btn-tour-gestor-siguiente');
  if (btnSig) btnSig.onclick = () => { tutorialHooks.detenerAudioTutorial(); siguiente(); };
}

export const PASOS_HERR_EXTRACCION: PasoTour[] = [
  {
    id: 'paso_10n_capturar_recorte',
    targetSelector: '#btn-crop-extract-zen, #btn-crop-extract, #btn-zen-summary-edicion',
    getTargets: obtenerTargetsPaso10n,
    posicion: 'adaptable-paso-1',
    getTitulo: () => cfgExtr().tituloRecorte,
    getInstruccion: () => {
      if (detectarIdiomaTutorialActivo() === 'es') {
        if (esMinimalistaDom() && tutorialState.subEtapaEdicionRecorte === 0) {
          return "Además de texto, puedes guardar diagramas o imágenes. Abre las <b>'Herramientas de Edición'</b> iluminadas en azul.";
        }
        if (tutorialState.subEtapaEdicionRecorte <= 1) {
          return esMinimalistaDom()
            ? "Ahora haz clic en <b>'Capturar Recorte'</b> iluminado en azul."
            : "Además de texto, puedes guardar diagramas o imágenes. Haz clic en <b>'Capturar Recorte'</b> iluminado en azul.";
        }
        return 'Ahora arrastra un recuadro sobre el diagrama inferior para capturarlo.';
      }
      return cfgExtr().instRecorte;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleRecorte}</div><button id="btn-tour-hacer-recorte" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnRecortar}</button></div>`;
    },
    accionCondicional: accionPaso10n,
  },
  {
    id: 'paso_10o_abrir_gestor',
    targetSelector: '#btn-gestor-extraccion, #btn-gestor-extraccion-zen, #btn-zen-summary-edicion',
    getTargets: () => {
      if (esMinimalistaDom()) {
        const det = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
        const sum = document.getElementById('btn-zen-summary-edicion');
        if (tutorialState.subEtapaEdicionGestor === 0 && !det?.open) return sum ? [sum] : [];
        const zen = document.getElementById('btn-gestor-extraccion-zen') || sum;
        return zen ? [zen] : [];
      }
      const btn = document.getElementById('btn-gestor-extraccion');
      return btn ? [btn] : [];
    },
    posicion: 'adaptable-paso-1',
    getTitulo: () => {
      if (esMinimalistaDom() && tutorialState.subEtapaEdicionGestor === 0 && detectarIdiomaTutorialActivo() === 'es') {
        return '📂 Paso 9.4: Herramientas de Edición (Gestor)';
      }
      return cfgExtr().tituloAbrirGestor;
    },
    getInstruccion: () => {
      if (detectarIdiomaTutorialActivo() === 'es') {
        if (esMinimalistaDom() && tutorialState.subEtapaEdicionGestor === 0) {
          return "Para ver todo lo que hemos recopilado, abre las <b>'Herramientas de Edición'</b> iluminadas en azul.";
        }
        return "Ahora haz clic en el <b>'Gestor de Extracción'</b> iluminado en azul para abrir tu panel de recopilación.";
      }
      return cfgExtr().instAbrirGestor;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleAbrirGestor}</div><button id="btn-tour-abrir-gestor" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnAbrirGestor}</button></div>`;
    },
    accionCondicional: accionPaso10o,
  },
  {
    id: 'paso_10p_explorar_gestor',
    targetSelector: '#panel-subrayados',
    posicion: 'right-panel',
    sinSpotlightAnim: true,
    autoAvanzarTrasLectura: true,
    getTitulo: () => cfgExtr().tituloGestor,
    getInstruccion: () => cfgExtr().instGestor,
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:10px;">${cfg.detalleGestor}</div><button id="btn-tour-gestor-siguiente" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnGestorSiguiente}</button></div>`;
    },
    accionCondicional: accionPaso10p,
  },
];
