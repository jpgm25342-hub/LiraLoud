/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  atajoLegibleAgregarLimite,
  comboDesdeEvento,
  getTourText,
  obtenerAtajoAgregarLimite,
} from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import {
  actualizarBurbujaCardTour,
  esMinimalistaDom,
  esperarFinNarracionYEjecutar,
  estaReproduciendoLecturaTour,
  registrarListenerUnicoTour,
  setBotonSiguienteHabilitadoTour,
} from './pasosLecturaHelpers';

function getCorteVX(c: unknown): number {
  if (typeof c === 'object' && c !== null && 'x' in c) {
    return Number((c as { x: unknown }).x);
  }
  return Number(c);
}

function sincronizarGuiaVisualPaso4a(): void {
  if (tutorialState.subEtapaPaso4a === 1) {
    syncTutorialLegacy({ tutorialGuiaCorteV: { min: 245, max: 305, centro: 275, texto: getTourText('tour-guia-suelta-linea', '⬇ Suelta la línea aquí') } });
  } else if (tutorialState.subEtapaPaso4a === 3) {
    syncTutorialLegacy({ tutorialGuiaCorteV: { min: 490, max: 560, centro: 525, texto: getTourText('tour-guia-suelta-linea', '⬇ Suelta la línea aquí') } });
  } else {
    syncTutorialLegacy({ tutorialGuiaCorteV: null });
  }
  getTutorialHostWindow()?.dibujar?.();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.classList.toggle('tour-paso-lectura', tutorialState.subEtapaPaso4a !== 0);
}

function vincularBotonesSub0Paso4a(onPrimerCorte: () => void): void {
  if (!esMinimalistaDom()) {
    const btnMas = (document.getElementById('btn-agregar-corte-v')
      || document.querySelector('#box-limites-toolbar button:first-of-type')) as HTMLElement | null;
    registrarListenerUnicoTour(btnMas, onPrimerCorte);
    return;
  }
  document.body.classList.add('tour-activo-zen-menu');
  if (tutorialState.subEtapaZenLimites === 0) {
    registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
      setTimeout(() => { tutorialState.subEtapaZenLimites = 1; tutorialHooks.renderizarPasoTour(); }, 180);
    });
  } else if (tutorialState.subEtapaZenLimites === 1) {
    const sum = (document.getElementById('btn-zen-summary-limites')
      || document.querySelector('#zen-details-limites summary')) as HTMLElement | null;
    registrarListenerUnicoTour(sum, () => {
      setTimeout(() => { tutorialState.subEtapaZenLimites = 2; tutorialHooks.renderizarPasoTour(); }, 180);
    });
    const det = document.getElementById('zen-details-limites') as HTMLDetailsElement | null;
    det?.addEventListener('toggle', () => {
      if (det.open && tutorialState.subEtapaZenLimites === 1) {
        tutorialState.subEtapaZenLimites = 2;
        tutorialHooks.renderizarPasoTour();
      }
    }, { once: true });
  } else {
    const btnPlus = (document.getElementById('btn-agregar-corte-v')
      || document.querySelector('#zen-limites-container button:first-of-type')) as HTMLElement | null;
    registrarListenerUnicoTour(btnPlus, onPrimerCorte);
  }
}

function obtenerCoordInicialCol1(): { x: number; y: number } {
  const primeraPal = getTutorialHostWindow()?.datosPagina?.oraciones?.[0]?.palabras?.[0];
  if (!primeraPal) return { x: 65, y: 114 };
  return { x: Math.round((primeraPal.bbox[0] + primeraPal.bbox[2]) / 2), y: primeraPal.bbox[1] };
}

function obtenerCorteXSeguro(cortes: number[], idx: number, fallback: number): number {
  const val = cortes.length > idx ? getCorteVX(cortes[idx]) : Number.NaN;
  return Number.isNaN(val) ? fallback : val;
}

function programarHintInicialPaso4a(onSegundoCorte: () => void): void {
  const cortes = getTutorialHostWindow()?.cortesV || [];
  const sub = tutorialState.subEtapaPaso4a;
  if (sub === 1) {
    const x0 = obtenerCorteXSeguro(cortes, 0, 390);
    setTimeout(() => tutorialHooks.posicionarMouseHintEnCoordenadas(x0, 220, getTourText('tour-paso4a-badge-arrastrar-izq', '↔️ Arrastra hacia la izquierda'), 'izquierdo'), 120);
  } else if (sub === 2) {
    setTimeout(() => tutorialHooks.posicionarKeyboardHint(390, 220, getTourText('tour-paso4a-badge-teclado', '⌨️ Pulsa el atajo (o clic aquí)'), onSegundoCorte), 120);
  } else if (sub === 3) {
    const x1 = obtenerCorteXSeguro(cortes, 1, 420);
    setTimeout(() => tutorialHooks.posicionarMouseHintEnCoordenadas(x1, 220, getTourText('tour-paso4a-badge-arrastrar-der', '↔️ Arrastra hacia la derecha'), 'izquierdo'), 120);
  } else if (sub === 4) {
    const { x, y } = obtenerCoordInicialCol1();
    setTimeout(() => tutorialHooks.posicionarMouseHintEnCoordenadas(x, y, getTourText('tour-paso4a-badge-leer-col1', '🖱️ Clic aquí para leer'), 'izquierdo'), 120);
  }
}

export function ejecutarAccionPaso4a(siguiente: () => void): void {
  if (tutorialState.subEtapaPaso4a === 0) tutorialHooks.cargarDemoPaso4Limites('columnas');
  sincronizarGuiaVisualPaso4a();

  const onPrimerCorte = (): void => {
    if (tutorialState.subEtapaPaso4a !== 0) return;
    const win = getTutorialHostWindow();
    if (esMinimalistaDom()) {
      const dLim = document.getElementById('zen-details-limites') as HTMLDetailsElement | null;
      if (dLim) dLim.open = false;
      win?.toggleZenMenu?.(true);
      document.body.classList.remove('tour-activo-zen-menu');
    }
    syncTutorialLegacy({ cortesV: [390] });
    win?.inicializarLimitesH?.();
    win?.dibujar?.();
    document.body.classList.add('tour-paso-lectura');
    tutorialState.subEtapaPaso4a = 1;
    tutorialHooks.renderizarPasoTour();
    setTimeout(() => tutorialHooks.posicionarMouseHintEnCoordenadas(390, 220, getTourText('tour-paso4a-badge-arrastrar-izq', '↔️ Arrastra hacia la izquierda'), 'izquierdo'), 120);
  };

  const onSegundoCorte = (): void => {
    if (tutorialState.subEtapaPaso4a !== 2) return;
    tutorialHooks.removerKeyboardHint();
    const win = getTutorialHostWindow();
    const cortes = win?.cortesV || [];
    const x0Val = cortes.length > 0 ? getCorteVX(cortes[0]) : Number.NaN;
    const primerX = !Number.isNaN(x0Val) && x0Val < 380 ? x0Val : 275;
    syncTutorialLegacy({ cortesV: [primerX, 420] });
    win?.inicializarLimitesH?.();
    win?.dibujar?.();
    document.body.classList.add('tour-paso-lectura');
    tutorialState.subEtapaPaso4a = 3;
    tutorialHooks.renderizarPasoTour();
    setTimeout(() => tutorialHooks.posicionarMouseHintEnCoordenadas(420, 220, getTourText('tour-paso4a-badge-arrastrar-der', '↔️ Arrastra hacia la derecha'), 'izquierdo'), 120);
  };

  if (tutorialState.subEtapaPaso4a === 0) vincularBotonesSub0Paso4a(onPrimerCorte);
  tutorialState.listenerKeydownPaso4 = (e: KeyboardEvent) => {
    if (comboDesdeEvento(e) !== obtenerAtajoAgregarLimite()) return;
    e.preventDefault();
    e.stopPropagation();
    if (tutorialState.subEtapaPaso4a === 0) onPrimerCorte();
    else if (tutorialState.subEtapaPaso4a === 2) onSegundoCorte();
  };
  document.addEventListener('keydown', tutorialState.listenerKeydownPaso4, true);
  programarHintInicialPaso4a(onSegundoCorte);

  const estado = { exito: false, lecturaIniciada: false, verificada: false };
  if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
  tutorialState.intervalPaso4 = setInterval(() => {
    if (tutorialState.pasoActual !== 3) {
      if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
      tutorialState.intervalPaso4 = null;
      tutorialHooks.removerMouseHintPaso3();
      tutorialHooks.removerKeyboardHint();
      return;
    }
    procesarTickPaso4a(estado, onSegundoCorte, siguiente);
  }, 180);
}

function procesarVerificacionLectura4a(
  estado: { lecturaIniciada: boolean; verificada: boolean },
  siguiente: () => void
): void {
  if (estaReproduciendoLecturaTour()) {
    if (!estado.lecturaIniciada) { estado.lecturaIniciada = true; tutorialHooks.removerMouseHintPaso3(); }
    return;
  }
  if (!estado.lecturaIniciada || estado.verificada) return;
  estado.verificada = true;
  if (tutorialState.intervalPaso4) { clearInterval(tutorialState.intervalPaso4); tutorialState.intervalPaso4 = null; }
  actualizarBurbujaCardTour(getTourText('tour-paso4a-verificado', '<b>¡Comprobado!</b> La lectura avanzó columna por columna en orden natural. Ahora pasemos a los límites horizontales para omitir encabezados y pies de página.'));
  esperarFinNarracionYEjecutar(
    () => esTutorialActivo() && tutorialState.pasoActual === 3,
    siguiente,
    1200
  );
}

function completarSegundoCorte4a(estado: { exito: boolean }): void {
  estado.exito = true;
  tutorialHooks.removerMouseHintPaso3();
  tutorialHooks.removerKeyboardHint();
  syncTutorialLegacy({ tutorialGuiaCorteV: null });
  getTutorialHostWindow()?.dibujar?.();
  if (tutorialState.intervalPaso4) { clearInterval(tutorialState.intervalPaso4); tutorialState.intervalPaso4 = null; }
  actualizarBurbujaCardTour(getTourText('tour-paso4a-exito2', '<b>¡Excelente maquetación de 3 columnas!</b><br><br><i>Ahora comprobemos que la lectura avanza columna por columna...</i>'));
  setBotonSiguienteHabilitadoTour(true);
  esperarFinNarracionYEjecutar(
    () => esTutorialActivo() && tutorialState.pasoActual === 3,
    () => {
      tutorialState.subEtapaPaso4a = 4;
      tutorialHooks.renderizarPasoTour();
    },
    1400
  );
}

function verificarPrimerCorteEnZona4a(cortes: number[], onSegundoCorte: () => void): void {
  const x0 = cortes.length > 0 ? getCorteVX(cortes[0]) : Number.NaN;
  if (Number.isNaN(x0) || x0 < 240 || x0 > 310) return;
  tutorialHooks.removerMouseHintPaso3();
  tutorialState.subEtapaPaso4a = 2;
  tutorialHooks.renderizarPasoTour();
  tutorialHooks.posicionarKeyboardHint(390, 220, getTourText('tour-paso4a-badge-teclado', '⌨️ Pulsa el atajo (o clic aquí)'), onSegundoCorte);
  actualizarBurbujaCardTour(`🎉 <b>¡Columna 1 delimitada!</b> Ahora pulsa <b>${atajoLegibleAgregarLimite()}</b> para añadir la tercera columna.`);
}

function procesarTickPaso4a(
  estado: { exito: boolean; lecturaIniciada: boolean; verificada: boolean },
  onSegundoCorte: () => void,
  siguiente: () => void
): void {
  if (tutorialState.subEtapaPaso4a === 4) {
    procesarVerificacionLectura4a(estado, siguiente);
    return;
  }
  const cortes = getTutorialHostWindow()?.cortesV || [];
  if (tutorialState.subEtapaPaso4a === 1) {
    verificarPrimerCorteEnZona4a(cortes, onSegundoCorte);
    return;
  }
  if (tutorialState.subEtapaPaso4a === 3 && !estado.exito) {
    const ok = cortes.some((c) => { const cx = getCorteVX(c); return !Number.isNaN(cx) && cx >= 490 && cx <= 560; });
    if (ok) completarSegundoCorte4a(estado);
  }
}

function cumpleLimitesHorizontales4b(): boolean {
  const lims = getTutorialHostWindow()?.limitesH;
  if (!lims) return false;
  return (lims['0']?.[0] ?? 0) >= 58 && (lims['1']?.[0] ?? 0) >= 58 && (lims['2']?.[0] ?? 0) >= 58;
}

export function ejecutarAccionPaso4b(siguiente: () => void): void {
  tutorialHooks.cargarDemoPaso4Limites('horizontales');
  syncTutorialLegacy({
    tutorialGuiaCorteV: null,
    tutorialGuiaLimiteH: { min: 58, max: 82, texto: getTourText('tour-guia-baja-azules', '⬇ Baja las líneas azules hasta aquí (Shift + arrastrar)') },
  });
  getTutorialHostWindow()?.dibujar?.();
  document.body.classList.add('tour-paso-lectura');
  tutorialHooks.removerMouseHintPaso3();
  setTimeout(() => {
    tutorialHooks.posicionarKeyboardHint(
      390,
      128,
      getTourText('tour-paso4b-badge-arrastrar-abajo', 'Shift + Clic y arrastra hacia abajo'),
      null,
      { teclas: ['Shift'], conMouse: 'izquierdo' }
    );
  }, 120);

  let completado = false;
  if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
  tutorialState.intervalPaso4 = setInterval(() => {
    if (tutorialState.pasoActual !== 4) {
      if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
      tutorialState.intervalPaso4 = null;
      syncTutorialLegacy({ tutorialGuiaLimiteH: null });
      tutorialHooks.removerMouseHintPaso3();
      tutorialHooks.removerKeyboardHint();
      return;
    }
    if (completado || !cumpleLimitesHorizontales4b()) return;
    completado = true;
    syncTutorialLegacy({ tutorialGuiaLimiteH: null });
    getTutorialHostWindow()?.dibujar?.();
    tutorialHooks.removerMouseHintPaso3();
    tutorialHooks.removerKeyboardHint();
    if (tutorialState.intervalPaso4) { clearInterval(tutorialState.intervalPaso4); tutorialState.intervalPaso4 = null; }
    actualizarBurbujaCardTour(getTourText('tour-paso4b-exito', '<b>¡Listo!</b> El encabezado quedó fuera de la zona de lectura. Ahora veamos cómo excluir bloques puntuales dentro de una columna.'));
    setBotonSiguienteHabilitadoTour(true);
    esperarFinNarracionYEjecutar(
      () => esTutorialActivo() && tutorialState.pasoActual === 4,
      siguiente,
      1200
    );
  }, 180);
}

function zonaCubreAnuncio(z: unknown): boolean {
  if (!Array.isArray(z) || z.length < 4) return false;
  const zx0 = Math.min(Number(z[0]), Number(z[2]));
  const zx1 = Math.max(Number(z[0]), Number(z[2]));
  const zy0 = Math.min(Number(z[1]), Number(z[3]));
  const zy1 = Math.max(Number(z[1]), Number(z[3]));
  const overlapX = Math.max(0, Math.min(zx1, 760) - Math.max(zx0, 538));
  const overlapY = Math.max(0, Math.min(zy1, 525) - Math.max(zy0, 430));
  return overlapX >= 90 && overlapY >= 40;
}

export function ejecutarAccionPaso4c(siguiente: () => void): void {
  tutorialHooks.cargarDemoPaso4Limites('excluir');
  syncTutorialLegacy({
    tutorialGuiaCorteV: null,
    tutorialGuiaLimiteH: null,
    tutorialGuiaZonaExcluida: { x0: 536, y0: 428, x1: 762, y1: 527, texto: getTourText('tour-guia-alt-arrastra', '⬇ Alt + Clic y arrastra aquí') },
  });
  getTutorialHostWindow()?.dibujar?.();
  document.body.classList.add('tour-paso-lectura');
  tutorialHooks.removerMouseHintPaso3();
  setTimeout(() => {
    tutorialHooks.posicionarKeyboardHint(
      640,
      405,
      getTourText('tour-paso4c-badge-excluir', 'Alt + Clic y arrastra'),
      null,
      { teclas: ['Alt'], conMouse: 'izquierdo' }
    );
  }, 120);

  let completado = false;
  if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
  tutorialState.intervalPaso4 = setInterval(() => {
    if (tutorialState.pasoActual !== 5) {
      if (tutorialState.intervalPaso4) clearInterval(tutorialState.intervalPaso4);
      tutorialState.intervalPaso4 = null;
      syncTutorialLegacy({ tutorialGuiaZonaExcluida: null });
      tutorialHooks.removerMouseHintPaso3();
      tutorialHooks.removerKeyboardHint();
      return;
    }
    if (completado) return;
    const zonas = getTutorialHostWindow()?.zonasExcluidas;
    if (!Array.isArray(zonas) || !zonas.some(zonaCubreAnuncio)) return;
    completado = true;
    syncTutorialLegacy({ tutorialGuiaZonaExcluida: null });
    getTutorialHostWindow()?.dibujar?.();
    tutorialHooks.removerMouseHintPaso3();
    tutorialHooks.removerKeyboardHint();
    if (tutorialState.intervalPaso4) { clearInterval(tutorialState.intervalPaso4); tutorialState.intervalPaso4 = null; }
    actualizarBurbujaCardTour(getTourText('tour-paso4c-exito', '<b>¡Excelente!</b> Creaste una zona de exclusión sobre el anuncio. Ya dominas el control de página y márgenes de LiraLoud.'));
    setBotonSiguienteHabilitadoTour(true);
    esperarFinNarracionYEjecutar(
      () => esTutorialActivo() && tutorialState.pasoActual === 5,
      siguiente,
      1200
    );
  }, 200);
}
