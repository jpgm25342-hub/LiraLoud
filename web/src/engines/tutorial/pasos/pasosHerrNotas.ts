/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import { ocultarPanelZenTour } from '../tutorialMotor';
import { getTutorialHostWindow, tutorialState } from '../tutorialState';
import type { DatosExtraccionIdioma, PasoTour } from '../types';
import {
  esMinimalistaDom,
  esPasoActivoTour,
  registrarListenerUnicoTour,
} from './pasosLecturaHelpers';

function cfgExtr(): DatosExtraccionIdioma {
  return DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
}

function esPanelNotaRapidaAbierto(): boolean {
  const panel = document.getElementById('panel-nota-rapida');
  if (!panel) return false;
  return panel.style.display === 'flex' || window.getComputedStyle(panel).display === 'flex';
}

function actualizarTarjetaNotaRapidaAbierta(avanzarAlSiguiente: () => void): void {
  const titleEl = document.getElementById('tour-card-title');
  if (titleEl) {
    tutorialHooks.renderizarTituloTour(
      titleEl,
      getTourText('tour-paso9-6-abierta-titulo', 'Paso 9.6: Nota Rápida (Abierta)'),
      'archivo'
    );
  }
  const bodyEl = document.getElementById('tour-card-body');
  if (!bodyEl) return;
  const instDiv = bodyEl.children[0] as HTMLElement | undefined;
  if (instDiv) {
    instDiv.innerHTML = getTourText('tour-paso9-6-abierta-inst', "<b>¡Nota Rápida abierta!</b> Observa cómo queda vinculada automáticamente a la <b>Página 1</b> de tu documento.<br><br>Ahora <b>ciérrala</b> (pulsando <kbd style='background:var(--ui-elevated); padding:2px 6px; border-radius:4px; border:1px solid var(--ui-border-strong); color:var(--ui-ink); font-weight:bold;'>Alt + N</kbd> o en la <b>X</b>) para continuar hacia el Cuaderno.");
  }
  const bubble = bodyEl.querySelector<HTMLElement>('.tutorial-speech-bubble');
  if (bubble) {
    bubble.innerHTML = `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${getTourText('tour-paso9-6-abierta-tip', '<i>Las notas rápidas te permiten escribir ideas al instante sin interrumpir tu lectura ni tapar el texto.</i>')}</div><button id="btn-tour-continuar-rapida" class="btn-tour-accion" style="margin-top:6px; width:100%; background:var(--ui-active-bg); color:var(--ui-active-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${getTourText('tour-paso9-6-btn-continuar', 'Siguiente: Cuaderno de Notas')}</button></div>`;
    const btnCont = document.getElementById('btn-tour-continuar-rapida');
    if (btnCont) {
      btnCont.onclick = () => {
        getTutorialHostWindow()?.cerrarPanelNotaRapida?.();
        avanzarAlSiguiente();
      };
    }
  }
  void tutorialHooks.narrarPasoTutorial(`${instDiv?.innerText || ''}. ${bubble?.innerText || ''}`, false);
}

function vincularTriggersNotaRapida(onPanelAbierto: () => void, avanzarAlSiguiente: () => void): void {
  const btnTour = document.getElementById('btn-tour-abrir-nota-rapida');
  if (btnTour) {
    btnTour.onclick = () => { getTutorialHostWindow()?.abrirPanelNotaRapida?.(); onPanelAbierto(); };
  }
  if (esMinimalistaDom()) {
    const panelMenu = document.getElementById('zen-panel-menu');
    if (tutorialState.subEtapaZenNotaRapida === 1 && panelMenu) {
      panelMenu.classList.add('zen-active');
      panelMenu.style.display = 'flex';
      document.body.classList.add('tour-activo-zen-menu');
    } else {
      document.body.classList.remove('tour-activo-zen-menu');
    }
    if (tutorialState.subEtapaZenNotaRapida === 0) {
      registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
        setTimeout(() => { tutorialState.subEtapaZenNotaRapida = 1; tutorialHooks.renderizarPasoTour(); }, 180);
      });
    } else {
      registrarListenerUnicoTour(document.getElementById('btn-zen-crear-nota'), () => setTimeout(onPanelAbierto, 60));
    }
    return;
  }
  document.getElementById('btn-crear-nota')?.addEventListener('click', () => setTimeout(onPanelAbierto, 60), { once: true });
  const panel = document.getElementById('panel-nota-rapida');
  panel?.querySelector('#btn-nota-rapida-cuaderno')?.addEventListener('click', avanzarAlSiguiente, { once: true });
}

function accionPaso10q(siguiente: () => void): void {
  document.body.classList.remove('tour-gestor-abierto');
  getTutorialHostWindow()?.cerrarPanelSubrayados?.();

  const cfg = cfgExtr();
  const panel = document.getElementById('panel-nota-rapida');
  let panelEstuvoAbierto = false;
  let yaAvanzo = false;
  let intervalCheck: ReturnType<typeof setInterval> | null = null;
  let observer: MutationObserver | null = null;

  const limpiar = (): void => {
    if (intervalCheck) { clearInterval(intervalCheck); intervalCheck = null; }
    if (observer) { observer.disconnect(); observer = null; }
    window.removeEventListener('keydown', onKey);
  };

  const avanzarAlSiguiente = (): void => {
    if (yaAvanzo) return;
    yaAvanzo = true;
    limpiar();
    tutorialHooks.detenerAudioTutorial();
    document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
    siguiente();
  };

  const onPanelAbierto = (): void => {
    if (panelEstuvoAbierto) return;
    panelEstuvoAbierto = true;
    document.body.classList.remove('tour-activo-zen-menu');
    ocultarPanelZenTour('zen-panel-menu');
    document.body.classList.add('tour-nota-rapida-abierta');
    const editor = document.getElementById('nota-rapida-editor-content');
    if (editor) editor.innerHTML = cfg.demoNotaContenido;
    tutorialHooks.quitarResaltadoTour();
    panel?.querySelector('.notas-btn-close')?.classList.add('tour-spotlight-active');
    actualizarTarjetaNotaRapidaAbierta(avanzarAlSiguiente);
  };

  const revisarEstado = (): void => {
    if (!esPasoActivoTour('paso_10q_nota_rapida')) { limpiar(); return; }
    const ab = esPanelNotaRapidaAbierto();
    if (ab && !panelEstuvoAbierto) onPanelAbierto();
    else if (!ab && panelEstuvoAbierto) avanzarAlSiguiente();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.altKey && (e.key === 'n' || e.key === 'N')) setTimeout(revisarEstado, 50);
    else if (e.key === 'Escape' && panelEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
  };

  if (panel && typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(revisarEstado);
    observer.observe(panel, { attributes: true, attributeFilter: ['style', 'class'] });
  }
  window.addEventListener('keydown', onKey);
  vincularTriggersNotaRapida(onPanelAbierto, avanzarAlSiguiente);
  panel?.querySelector('.notas-btn-close')?.addEventListener('click', () => {
    if (panelEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
  });
  intervalCheck = setInterval(revisarEstado, 60);
  if (esPanelNotaRapidaAbierto()) onPanelAbierto();
}

export const PASOS_HERR_NOTAS: PasoTour[] = [
  {
    id: 'paso_10q_nota_rapida',
    getTargets: () => {
      if (esMinimalistaDom()) {
        const id = tutorialState.subEtapaZenNotaRapida === 0 ? 'btn-zen-menu' : 'btn-zen-crear-nota';
        const el = document.getElementById(id);
        return el ? [el] : [];
      }
      const btn = document.getElementById('btn-crear-nota');
      return btn ? [btn] : [];
    },
    posicion: 'top-left',
    sinSpotlightAnim: esPanelNotaRapidaAbierto,
    getTitulo: () => {
      const lang = detectarIdiomaTutorialActivo();
      if (esMinimalistaDom() && tutorialState.subEtapaZenNotaRapida === 0 && lang === 'es') {
        return '📝 Paso 9.6: Menú Principal o Alt + N';
      }
      return cfgExtr().tituloNotaRapida;
    },
    getInstruccion: () => {
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenNotaRapida === 0
          ? "Para tomar apuntes al vuelo, tus notas quedarán vinculadas a la página actual. Abre el <b>Menú Principal (☰)</b> (iluminado en azul) o pulsa directamente <kbd style='background:var(--ui-elevated); padding:2px 6px; border-radius:4px; border:1px solid var(--ui-border-strong); color:var(--ui-ink); font-weight:bold;'>Alt + N</kbd>."
          : "Ahora haz clic en <b>'Nota Rápida'</b> iluminado en azul.";
      }
      return cfgExtr().instNotaRapida;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleNotaRapida}</div><div style="background:var(--ui-hover-bg); border:1px solid var(--ui-hover-ink); color:var(--ui-ink); border-radius:6px; padding:7px 10px; font-size:12px; margin-bottom:10px; display:flex; align-items:center; gap:8px;"><span style="font-size:16px;">⌨️</span><span>${getTourText('tour-paso9-6-atajo', 'Atajo global: <b style="color:var(--ui-hover-ink);">Alt + N</b> abre o cierra tu Nota Rápida estés donde estés.')}</span></div><button id="btn-tour-abrir-nota-rapida" class="btn-tour-accion" style="margin-top:4px; width:100%; background:var(--ui-control-bg); color:var(--ui-control-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnAbrirNotaRapida}</button></div>`;
    },
    accionCondicional: accionPaso10q,
  },
];
