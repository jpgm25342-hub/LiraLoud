/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import { ocultarPanelZenTour } from '../tutorialMotor';
import {
  getTutorialHostWindow,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import type { DatosExtraccionIdioma, NotaDemoTutorial, PasoTour } from '../types';
import {
  esMinimalistaDom,
  esPasoActivoTour,
  registrarListenerUnicoTour,
} from './pasosLecturaHelpers';

function cfgExtr(): DatosExtraccionIdioma {
  return DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
}

function esModalNotasAbierto(usarComputed = false): boolean {
  const modal = document.getElementById('modal-notas');
  if (!modal) return false;
  if (modal.style.display === 'flex' || modal.style.display === 'block') return true;
  return usarComputed && window.getComputedStyle(modal).display === 'flex';
}

function inyectarNotaDemoCuaderno(cfg: DatosExtraccionIdioma): void {
  const demoNota: NotaDemoTutorial = {
    id: 'demo_nota_tutorial_1',
    titulo: cfg.demoNotaTitulo,
    contenido: cfg.demoNotaContenido,
    clasificacion: 'Estudio & IA',
    pagina: 1,
    fecha_modificacion: new Date().toISOString().replace('T', ' ').substring(0, 19),
    ruta_absoluta: 'demo_nota_tutorial_1.md',
  };
  syncTutorialLegacy({ notasLista: [demoNota] });
  const win = getTutorialHostWindow();
  win?.renderizarListaNotas?.();
  win?.seleccionarNota?.(demoNota);
}

function centrarTarjetaCuadernoAbajo(): void {
  const card = document.getElementById('tour-card') || document.getElementById('tour-guia-card');
  if (!card) return;
  card.style.top = 'auto';
  card.style.bottom = '28px';
  card.style.left = '50%';
  card.style.right = 'auto';
  card.style.transform = 'translateX(-50%)';
}

function actualizarTarjetaCuadernoAbierto(avanzarAlSiguiente: () => void): void {
  centrarTarjetaCuadernoAbajo();
  const titleEl = document.getElementById('tour-card-title');
  if (titleEl) {
    tutorialHooks.renderizarTituloTour(
      titleEl,
      getTourText('tour-paso9-7-abierto-titulo', 'Paso 9.7: Cuaderno de Notas y Apuntes (Abierto)'),
      'archivo'
    );
  }
  const bodyEl = document.getElementById('tour-card-body');
  if (!bodyEl) return;
  const instDiv = bodyEl.children[0] as HTMLElement | undefined;
  if (instDiv) {
    instDiv.innerHTML = getTourText('tour-paso9-7-abierto-inst', "<b>¡Cuaderno de Notas abierto!</b> Aquí puedes ver y organizar <b>todos los apuntes globales</b> que has hecho en tu documento PDF.<br><br>Ahora <b>ciérralo</b> (pulsando la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd> o en la <b>X</b>) para continuar hacia el Reconocimiento OCR.");
  }
  const bubble = bodyEl.querySelector<HTMLElement>('.tutorial-speech-bubble');
  if (bubble) {
    bubble.innerHTML = `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${getTourText('tour-paso9-7-abierto-tip', '<b>Diferencia clave:</b> Mientras la <i>Nota Rápida</i> guarda anotaciones por página, el <i>Cuaderno</i> reúne todos los apuntes del libro en formato Markdown, con búsqueda y soporte IA.')}</div><button id="btn-tour-continuar-cuaderno" class="btn-tour-accion" style="margin-top:6px; width:100%; background:linear-gradient(135deg, #10b981, #059669); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${getTourText('tour-paso9-7-btn-continuar', 'Siguiente: Reconocimiento OCR')}</button></div>`;
    const btnCont = document.getElementById('btn-tour-continuar-cuaderno');
    if (btnCont) {
      btnCont.onclick = () => {
        getTutorialHostWindow()?.cerrarModalNotas?.();
        avanzarAlSiguiente();
      };
    }
  }
  void tutorialHooks.narrarPasoTutorial(`${instDiv?.innerText || ''}. ${bubble?.innerText || ''}`, false);
}

function vincularTriggersCuaderno(onModalAbierto: () => void): void {
  const btnTour = document.getElementById('btn-tour-abrir-cuaderno');
  if (btnTour) {
    btnTour.onclick = () => { getTutorialHostWindow()?.abrirModalNotas?.(); onModalAbierto(); };
  }
  if (esMinimalistaDom()) {
    const panelMenu = document.getElementById('zen-panel-menu');
    if (tutorialState.subEtapaZenCuaderno === 1 && panelMenu) {
      panelMenu.classList.add('zen-active');
      panelMenu.style.display = 'flex';
      document.body.classList.add('tour-activo-zen-menu');
    } else {
      document.body.classList.remove('tour-activo-zen-menu');
    }
    if (tutorialState.subEtapaZenCuaderno === 0) {
      registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
        setTimeout(() => { tutorialState.subEtapaZenCuaderno = 1; tutorialHooks.renderizarPasoTour(); }, 180);
      });
    } else {
      registrarListenerUnicoTour(document.getElementById('btn-zen-gestor-notas'), () => setTimeout(onModalAbierto, 60));
    }
    return;
  }
  document.getElementById('btn-gestor-notas')?.addEventListener('click', () => setTimeout(onModalAbierto, 60), { once: true });
}

function esTargetEditable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || el.isContentEditable;
}

function accionPaso10r(siguiente: () => void): void {
  document.body.classList.remove('tour-nota-rapida-abierta');
  getTutorialHostWindow()?.cerrarPanelNotaRapida?.();
  const cfg = cfgExtr();
  const modal = document.getElementById('modal-notas');

  let modalEstuvoAbierto = false;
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
    document.body.classList.remove('tour-notas-abierto', 'tour-activo-zen-menu');
    getTutorialHostWindow()?.cerrarModalNotas?.();
    siguiente();
  };

  const onModalAbierto = (): void => {
    if (modalEstuvoAbierto) return;
    modalEstuvoAbierto = true;
    document.body.classList.remove('tour-activo-zen-menu');
    ocultarPanelZenTour('zen-panel-menu');
    document.body.classList.add('tour-notas-abierto');
    inyectarNotaDemoCuaderno(cfg);
    tutorialHooks.quitarResaltadoTour();
    modal?.querySelector('.notas-btn-close')?.classList.add('tour-spotlight-active');
    actualizarTarjetaCuadernoAbierto(avanzarAlSiguiente);
  };

  const revisarEstado = (): void => {
    if (!esPasoActivoTour('paso_10r_cuaderno_apuntes')) { limpiar(); return; }
    const ab = esModalNotasAbierto(true);
    if (ab && !modalEstuvoAbierto) onModalAbierto();
    else if (!ab && modalEstuvoAbierto) avanzarAlSiguiente();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (esTargetEditable(e.target)) return;
    if (!e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'n' || e.key === 'N')) {
      setTimeout(revisarEstado, 50);
    } else if (e.key === 'Escape' && modalEstuvoAbierto) {
      setTimeout(avanzarAlSiguiente, 50);
    }
  };

  if (modal && typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(revisarEstado);
    observer.observe(modal, { attributes: true, attributeFilter: ['style', 'class'] });
  }
  window.addEventListener('keydown', onKey);
  vincularTriggersCuaderno(onModalAbierto);
  modal?.querySelector('.notas-btn-close')?.addEventListener('click', () => {
    if (modalEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
  });
  modal?.addEventListener('click', (e) => {
    if (e.target === modal && modalEstuvoAbierto) setTimeout(avanzarAlSiguiente, 50);
  });
  intervalCheck = setInterval(revisarEstado, 60);
  if (esModalNotasAbierto(true)) onModalAbierto();
}

export const PASOS_HERR_CUADERNO: PasoTour[] = [
  {
    id: 'paso_10r_cuaderno_apuntes',
    getTargets: () => {
      if (esModalNotasAbierto(false)) {
        const modal = document.getElementById('modal-notas');
        const btnCerrar = modal?.querySelector<HTMLElement>('.notas-btn-close');
        return btnCerrar ? [btnCerrar] : (modal ? [modal] : []);
      }
      if (esMinimalistaDom()) {
        const id = tutorialState.subEtapaZenCuaderno === 0 ? 'btn-zen-menu' : 'btn-zen-gestor-notas';
        const el = document.getElementById(id);
        return el ? [el] : [];
      }
      const btn = document.getElementById('btn-gestor-notas');
      return btn ? [btn] : [];
    },
    posicion: () => (esModalNotasAbierto(false) ? 'bottom-center' : 'top-left'),
    sinSpotlightAnim: () => esModalNotasAbierto(false),
    getTitulo: () => {
      if (esModalNotasAbierto(false)) return cfgExtr().tituloCuaderno;
      if (esMinimalistaDom() && tutorialState.subEtapaZenCuaderno === 0 && detectarIdiomaTutorialActivo() === 'es') {
        return '📖 Paso 9.7: Menú Principal o Tecla N';
      }
      return cfgExtr().tituloCuaderno;
    },
    getInstruccion: () => {
      if (esModalNotasAbierto(false)) {
        return "✨ <b>¡Cuaderno de Notas abierto!</b> Aquí puedes ver y organizar <b>todos los apuntes globales</b> que has hecho en tu documento PDF.<br><br>👉 Ahora <b>ciérralo</b> (pulsando la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd> o en la <b>✕</b>) para continuar hacia el Reconocimiento OCR.";
      }
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenCuaderno === 0
          ? "Y para revisar todos los apuntes que has hecho en el PDF, abre el <b>Menú Principal (☰)</b> (iluminado en azul) o pulsa directamente la tecla <kbd style='background:#1e293b; padding:2px 6px; border-radius:4px; border:1px solid #0284c7; color:#38bdf8; font-weight:bold;'>N</kbd>."
          : "Ahora haz clic en <b>'Cuaderno de Notas'</b> iluminado en azul.";
      }
      return cfgExtr().instCuaderno;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleCuaderno}</div><div style="background:rgba(2, 132, 199, 0.12); border:1px solid #0284c7; border-radius:6px; padding:7px 10px; font-size:12px; margin-bottom:10px; display:flex; align-items:center; gap:8px;"><span style="font-size:16px;">⌨️</span><span>${getTourText('tour-paso9-7-atajo', 'Atajo global: La tecla <b style="color:#38bdf8;">N</b> abre o cierra tu Cuaderno con todos los apuntes del libro.')}</span></div><button id="btn-tour-abrir-cuaderno" class="btn-tour-accion" style="margin-top:4px; width:100%; background:linear-gradient(135deg, #0284c7, #2563eb); color:white; border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${getTourText('tour-paso9-7-btn-abrir', '📖 Abrir Cuaderno (N)')}</button></div>`;
    },
    accionCondicional: accionPaso10r,
  },
];
