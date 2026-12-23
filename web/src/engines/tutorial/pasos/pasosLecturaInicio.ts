/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { estaNarrandoAudioTutorial } from '../tutorialAudio';
import { getTourText } from '../tutorialDatos';
import {
  abrirExploradorSimuladoTutorial,
  cerrarExploradorSimuladoTutorial,
} from '../tutorialExploradorSimulado';
import { tutorialHooks } from '../tutorialHooks';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import type { PasoTour } from '../types';
import { esMinimalistaDom, registrarListenerUnicoTour } from './pasosLecturaHelpers';

const SELECTOR_PDF_PASO1 = [
  '#btn-pdf',
  '#card-bienvenida-pdf',
  '#modal-lanzador-card-pdf',
  '#lira-bienvenida .lanzador-grid .lanzador-card:first-child',
  '#lira-lanzador-overlay .lanzador-grid .lanzador-card:first-child',
  '.lanzador-grid .lanzador-card.tour-spotlight-active',
].join(', ');

let captureListenerPaso1: ((e: Event) => void) | null = null;

export function limpiarInterceptorPaso1(): void {
  if (captureListenerPaso1 && typeof document !== 'undefined') {
    document.removeEventListener('click', captureListenerPaso1, true);
  }
  captureListenerPaso1 = null;
}

function esBienvenidaVisible(): boolean {
  const b = document.getElementById('lira-bienvenida');
  return Boolean(b && b.style.display !== 'none' && document.body.contains(b));
}

function obtenerTargetsPaso1(): HTMLElement[] {
  if (document.getElementById('lira-lanzador-overlay')?.classList.contains('activo')) {
    const card = (document.getElementById('modal-lanzador-card-pdf')
      || document.querySelector('#lira-lanzador-overlay .lanzador-card:first-child')) as HTMLElement | null;
    return card ? [card] : [];
  }
  const targets: HTMLElement[] = [];
  const cardPdf = (document.getElementById('card-bienvenida-pdf')
    || document.querySelector('#lira-bienvenida .lanzador-card:first-child')) as HTMLElement | null;
  if (esBienvenidaVisible() && cardPdf) targets.push(cardPdf);
  const btnPdf = document.getElementById('btn-pdf');
  if (btnPdf) targets.push(btnPdf);
  return targets;
}

function ejecutarAccionPaso1(siguiente: () => void): void {
  tutorialHooks.sincronizarSpotlightPaso1();
  const win = getTutorialHostWindow();
  const rutaInicial = win?.rutaPDFActual ?? null;
  let checkDocInterval: ReturnType<typeof setInterval> | null = null;

  const overlayLanzador = document.getElementById('lira-lanzador-overlay');
  if (overlayLanzador && !tutorialState.observerLanzadorPaso1) {
    tutorialState.observerLanzadorPaso1 = new MutationObserver(() => tutorialHooks.sincronizarSpotlightPaso1());
    tutorialState.observerLanzadorPaso1.observe(overlayLanzador, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  limpiarInterceptorPaso1();
  captureListenerPaso1 = (e: Event): void => {
    if (document.getElementById('tour-explorador-simulado')) return;
    if (!(e.target instanceof Element) || !e.target.closest(SELECTOR_PDF_PASO1)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    abrirExploradorSimuladoTutorial(() => {
      getTutorialHostWindow()?.cargarDocumentoEjemploTutorial?.();
    });
  };
  document.addEventListener('click', captureListenerPaso1, true);

  const limpiarObservadores = (): void => {
    if (checkDocInterval) { clearInterval(checkDocInterval); checkDocInterval = null; }
    if (tutorialState.observerLanzadorPaso1) {
      tutorialState.observerLanzadorPaso1.disconnect();
      tutorialState.observerLanzadorPaso1 = null;
    }
    limpiarInterceptorPaso1();
    cerrarExploradorSimuladoTutorial();
    window.removeEventListener('lira:documento-cargado', handlerDoc);
  };

  const avanzar = (): void => {
    limpiarObservadores();
    tutorialHooks.quitarResaltadoTour();
    setTimeout(() => siguiente(), 300);
  };

  const handlerDoc = (): void => { avanzar(); };
  window.addEventListener('lira:documento-cargado', handlerDoc);

  checkDocInterval = setInterval(() => {
    const ruta = getTutorialHostWindow()?.rutaPDFActual;
    if (ruta && ruta !== rutaInicial) avanzar();
  }, 300);

  syncTutorialLegacy({
    cargarDocumentoEjemploTutorial: () => {
      limpiarObservadores();
      const w = getTutorialHostWindow();
      w?._destruirBienvenida?.();
      w?.cerrarLanzador?.();
      tutorialHooks.cargarTextoDemoEnVisor();
      tutorialHooks.quitarResaltadoTour();
      setTimeout(() => siguiente(), 300);
    },
  });
}

function obtenerTargetPaso2Zen(sub: number): HTMLElement | null {
  if (sub === 0) return document.getElementById('btn-zen-voz');
  if (sub === 1) return document.getElementById('busqueda-idioma-live');
  if (sub === 2) return document.getElementById('busqueda-voz-live');
  return document.getElementById('zen-velocidad-container') || document.getElementById('zen-panel-voz');
}

function obtenerTargetsPaso2(): HTMLElement[] {
  const sub = tutorialState.subEtapaPaso2;
  if (esMinimalistaDom()) {
    const el = obtenerTargetPaso2Zen(sub);
    return el ? [el] : [];
  }
  if (sub <= 1) {
    const el = document.getElementById('busqueda-idioma-live');
    return el ? [el] : [];
  }
  if (sub === 2) {
    const el = document.getElementById('busqueda-voz-live');
    return el ? [el] : [];
  }
  const velInput = document.getElementById('rng-velocidad');
  const velCont = (velInput?.closest('.box-columnas') as HTMLElement | null) || velInput;
  return velCont ? [velCont] : [];
}

const TEXTO_VOZ_PASO2 = '¡Perfecto! Ahora abrí el <b>selector de voz</b> resaltado y elegí la voz que prefieras; el ícono al lado de cada nombre te recuerda si corre en la nube o en local.';

function obtenerInstruccionPaso2(): string {
  const sub = tutorialState.subEtapaPaso2;
  if (esMinimalistaDom()) {
    if (sub === 0) return getTourText('tour-paso2-zen-abrir', 'Ahora que ya conocés los motores de voz, probemos cómo escoger tu voz en vivo. Presioná el <b>botón de voz</b> resaltado en tu barra flotante para abrir el panel.');
    if (sub === 1) return getTourText('tour-paso2-idioma', 'Ahora probemos cómo escoger esas voces. Lo primero que ves resaltado es el <b>filtro de idioma</b>: LiraLoud puede leer en múltiples idiomas, por lo que es necesario escoger primero el idioma en el cual será la lectura. Hacé clic y elegí tu idioma.');
    if (sub === 2) return getTourText('tour-paso2-voz', TEXTO_VOZ_PASO2);
    return getTourText('tour-paso2-zen-avanzado', "¡Excelente! Por último podés ajustar la <b>velocidad de lectura</b> aquí, y en <b>'Avanzados'</b> calibrar pausas y tono. Enseguida vemos cómo descargar más voces y afinar el audio.");
  }
  if (sub <= 1) return getTourText('tour-paso2-idioma', 'Ahora probemos cómo escoger esas voces. Lo primero que ves resaltado es el <b>filtro de idioma</b>: LiraLoud puede leer en múltiples idiomas, por lo que es necesario escoger primero el idioma en el cual será la lectura. Hacé clic y elegí tu idioma.');
  if (sub === 2) return getTourText('tour-paso2-voz', TEXTO_VOZ_PASO2);
  return getTourText('tour-paso2-normal-velocidad', "¡Excelente! Por último podés ajustar la <b>velocidad de lectura</b> aquí, y en <b>'Avanzados'</b> calibrar pausas y tono. Enseguida vemos cómo descargar más voces y afinar el audio.");
}

function sincronizarTextoDesdeSelect(selectEl: HTMLSelectElement | null, inputEl: HTMLInputElement | null): void {
  if (!selectEl || selectEl.selectedIndex < 0 || !inputEl || inputEl.value) return;
  inputEl.value = selectEl.options[selectEl.selectedIndex]?.text || '';
}

function esperarFinNarracionYEjecutar(
  tokenGuard: () => boolean,
  fn: () => void,
  maxEsperaMs = 20000
): void {
  if (!estaNarrandoAudioTutorial()) {
    const t = setTimeout(() => { if (tokenGuard()) fn(); }, 220);
    tutorialState.timeouts.push(t);
    return;
  }
  const inicio = Date.now();
  const iv = setInterval(() => {
    if (!tokenGuard()) {
      clearInterval(iv);
      return;
    }
    if (!estaNarrandoAudioTutorial() || Date.now() - inicio >= maxEsperaMs) {
      clearInterval(iv);
      const t = setTimeout(() => { if (tokenGuard()) fn(); }, 350);
      tutorialState.timeouts.push(t);
    }
  }, 250);
}

function vincularComboPaso2(opts: {
  tipo: 'idioma' | 'voz';
  selId: string;
  inpId: string;
  subActual: number;
  subSiguiente: number;
  guardarPrev: (val: string, txt: string) => void;
  transicionar: (n: number) => void;
}): void {
  const selectEl = document.getElementById(opts.selId) as HTMLSelectElement | null;
  const inputEl = document.getElementById(opts.inpId) as HTMLInputElement | null;
  opts.guardarPrev(selectEl?.value || '', inputEl?.value || '');
  if (inputEl) inputEl.value = '';
  if (selectEl) selectEl.selectedIndex = -1;

  let yaAvanzo = false;
  const avanzar = (): void => {
    if (yaAvanzo || tutorialState.pasoActual !== 1 || tutorialState.subEtapaPaso2 !== opts.subActual) return;
    if (selectEl && selectEl.selectedIndex < 0 && !inputEl?.value.trim()) return;
    yaAvanzo = true;
    window.removeEventListener('lira:combo-live-seleccionado', onComboSel);
    sincronizarTextoDesdeSelect(selectEl, inputEl);
    esperarFinNarracionYEjecutar(
      () => tutorialState.pasoActual === 1 && tutorialState.subEtapaPaso2 === opts.subActual,
      () => opts.transicionar(opts.subSiguiente)
    );
  };

  const onComboSel = (ev: Event): void => {
    if ((ev as CustomEvent<{ tipo?: string }>).detail?.tipo === opts.tipo) avanzar();
  };
  window.addEventListener('lira:combo-live-seleccionado', onComboSel);
  if (selectEl) {
    tutorialState.targetCondicionalActivo = selectEl;
    tutorialState.listenerCondicionalActivo = avanzar;
    selectEl.addEventListener('change', avanzar);
    selectEl.addEventListener('click', avanzar);
  }
  inputEl?.addEventListener('click', () => { getTutorialHostWindow()?.abrirComboLive?.(opts.tipo); });
}

function iniciarContadorPaso2(siguiente: () => void): void {
  let segundos = 10;
  if (tutorialState.intervalPaso2) clearInterval(tutorialState.intervalPaso2);
  tutorialState.intervalPaso2 = setInterval(() => {
    if (!esTutorialActivo() || tutorialState.pasoActual !== 1) {
      if (tutorialState.intervalPaso2) clearInterval(tutorialState.intervalPaso2);
      tutorialState.intervalPaso2 = null;
      return;
    }
    segundos -= 1;
    const el = document.getElementById('tour-contador-10s');
    if (el) {
      el.innerText = getTourText('tour-paso2-contador-10s', "⏱️ Avanzando al Paso 3 en {s}s... (o pulsa 'Siguiente ➔')").replace('{s}', String(segundos));
    }
    if (segundos <= 0) {
      if (tutorialState.intervalPaso2) clearInterval(tutorialState.intervalPaso2);
      tutorialState.intervalPaso2 = null;
      esperarFinNarracionYEjecutar(
        () => esTutorialActivo() && tutorialState.pasoActual === 1,
        () => {
          const pVoz = document.getElementById('zen-panel-voz');
          if (pVoz) { pVoz.classList.remove('zen-active'); pVoz.style.display = 'none'; }
          siguiente();
        }
      );
    }
  }, 1000);
}

function ejecutarAccionPaso2(siguiente: () => void): void {
  if (!esMinimalistaDom() && tutorialState.subEtapaPaso2 === 0) tutorialState.subEtapaPaso2 = 1;
  const transicionar = (nueva: number): void => {
    if (tutorialState.pasoActual !== 1) return;
    tutorialState.subEtapaPaso2 = nueva;
    tutorialHooks.renderizarPasoTour();
  };

  if (esMinimalistaDom() && tutorialState.subEtapaPaso2 === 0) {
    registrarListenerUnicoTour(document.getElementById('btn-zen-voz'), () => { setTimeout(() => transicionar(1), 300); });
  } else if (tutorialState.subEtapaPaso2 === 1) {
    vincularComboPaso2({
      tipo: 'idioma', selId: 'filtro-idioma', inpId: 'busqueda-idioma-live', subActual: 1, subSiguiente: 2,
      guardarPrev: (val, txt) => {
        if (val) { tutorialState.prevIdiomaVal = val; syncTutorialLegacy({ _tourPrevIdiomaVal: val }); }
        if (txt) { tutorialState.prevIdiomaTxt = txt; syncTutorialLegacy({ _tourPrevIdiomaTxt: txt }); }
      },
      transicionar,
    });
  } else if (tutorialState.subEtapaPaso2 === 2) {
    vincularComboPaso2({
      tipo: 'voz', selId: 'selector-voz-live', inpId: 'busqueda-voz-live', subActual: 2, subSiguiente: 3,
      guardarPrev: (val, txt) => {
        if (val) { tutorialState.prevVozVal = val; syncTutorialLegacy({ _tourPrevVozVal: val }); }
        if (txt) { tutorialState.prevVozTxt = txt; syncTutorialLegacy({ _tourPrevVozTxt: txt }); }
      },
      transicionar,
    });
  } else if (tutorialState.subEtapaPaso2 === 3) {
    iniciarContadorPaso2(siguiente);
  }
}

export const PASOS_LECTURA_INICIO: PasoTour[] = [
  {
    id: 'paso_1_lanzador',
    getTargets: obtenerTargetsPaso1,
    posicion: 'adaptable-paso-1',
    getTitulo: () => getTourText('tour-paso1-titulo', 'Paso 1: Abrir un Documento'),
    getInstruccion: () => getTourText('tour-paso1-instruccion', 'Para empezar a leer necesitás abrir un documento. Hacé clic en <b>Abrir PDF</b> o en el botón <b>PDF</b> de la barra: para esta práctica preparamos un explorador seguro con un archivo de ejemplo (<b>Prueba_LiraLoud_Tutorial.pdf</b>) para que puedas practicar aunque ahora mismo no tengas un PDF tuyo a mano.'),
    getDetalleExtra: () => getTourText('tour-paso1-detalle', 'La tarea se completará automáticamente en cuanto selecciones y cargues tu archivo.'),
    botonDemoExtra: {
      getTexto: () => getTourText('tour-paso1-btn-demo', '¿No tienes un archivo ahora? Cargar libro de prueba'),
      accion: () => { getTutorialHostWindow()?.cargarDocumentoEjemploTutorial?.(); },
    },
    accionCondicional: ejecutarAccionPaso1,
  },
  {
    id: 'paso_2_idioma_y_voz',
    posicion: 'adaptable-paso-2',
    getTitulo: () => getTourText('tour-paso2-titulo', '🌐 Paso 2: Idioma y Calibración de Voz'),
    getTargets: obtenerTargetsPaso2,
    getInstruccion: obtenerInstruccionPaso2,
    getDetalleExtra: () => {
      if (tutorialState.subEtapaPaso2 >= 3) {
        const txtCont = getTourText('tour-paso2-contador-10s', "⏱️ Avanzando en {s}s... (o pulsa 'Siguiente')").replace('{s}', '10');
        return `<div id="tour-contador-10s" style="font-weight:bold; color:var(--ui-hover-ink);">${txtCont}</div>`;
      }
      if (tutorialState.subEtapaPaso2 === 2) {
        return getTourText('tour-paso2-det-voces', '💡 Elegí cualquier voz del listado para probarla en vivo.');
      }
      if (tutorialState.subEtapaPaso2 === 1) {
        return getTourText('tour-paso2-det-idioma', '💡 El catálogo de voces se actualizará en tiempo real mostrando solo las opciones del idioma elegido.');
      }
      return getTourText('tour-paso2-det-inicial', '💡 Configura la voz perfecta para tu lectura antes de comenzar a escuchar.');
    },
    accionCondicional: ejecutarAccionPaso2,
  },
];
