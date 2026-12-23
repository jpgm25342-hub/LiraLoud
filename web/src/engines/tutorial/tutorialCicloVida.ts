/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_ABREVIATURAS_POR_IDIOMA, DEMO_TEATRO_POR_IDIOMA } from './datos';
import { detectarIdiomaTutorialActivo, getTourText } from './tutorialDatos';
import { cerrarExploradorSimuladoTutorial } from './tutorialExploradorSimulado';
import { tutorialHooks } from './tutorialHooks';
import {
  abrirHubTutorial,
  iniciarModuloTutorial,
  iniciarSubmoduloTutorial,
} from './tutorialHub';
import {
  cerrarMenuOcrTour,
  cerrarModalDescargaTour,
  desactivarTraduccionYSubtitulosTour,
  quitarResaltadoTour,
  setDetailsOpenTour,
} from './tutorialMotor';
import { mostrarSelectorIdiomaInicial } from './tutorialSelectorIdioma';
import {
  esTutorialCompletado,
  getTutorialHostWindow,
  setTutorialActivo,
  setTutorialCompletado,
  setTutorialPasoActual,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';
import type { OpcionesAbrirTutorial } from './types';

export function abrirTutorial(
  pasoInicial = 0,
  opciones: OpcionesAbrirTutorial = {}
): void {
  const {
    auto = false,
    desdeSelectorIdioma = false,
    abrirHub = false,
    moduloId,
    submoduloId,
  } = opciones;
  if (auto && esTutorialCompletado()) return;
  if (auto && !desdeSelectorIdioma) {
    mostrarSelectorIdiomaInicial(abrirTutorial);
    return;
  }

  if (submoduloId) {
    iniciarSubmoduloTutorial(submoduloId);
    return;
  }
  if (moduloId) {
    iniciarModuloTutorial(moduloId);
    return;
  }
  if (abrirHub || (auto && desdeSelectorIdioma)) {
    abrirHubTutorial();
    return;
  }

  tutorialState.modoEjecucion = 'lineal';
  tutorialState.moduloActivoId = null;
  tutorialState.submoduloActivoId = null;
  tutorialState.pasoIdsCola = [];
  tutorialState.indiceCola = 0;

  const overlay = document.getElementById('tour-guia-overlay');
  const card = document.getElementById('tour-card');
  if (!overlay) return;

  setTutorialActivo(true);
  document.body.classList.add('tour-guia-activo');

  const win = getTutorialHostWindow();
  const soloLecturaPrevio = Boolean(win?.modoSoloLecturaActivo);
  tutorialState.soloLecturaPrevio = soloLecturaPrevio;
  syncTutorialLegacy({ _soloLecturaPrevioTutorial: soloLecturaPrevio });

  if (soloLecturaPrevio) {
    if (typeof win?.toggleModoSoloLectura === 'function') win.toggleModoSoloLectura(false, true);
    else syncTutorialLegacy({ modoSoloLecturaActivo: false });
  }

  const totalPasos = Math.max(1, tutorialHooks.getPasosTour().length);
  setTutorialPasoActual(Math.max(0, Math.min(pasoInicial, totalPasos - 1)));
  overlay.style.display = 'block';
  if (card) card.style.display = 'block';

  tutorialHooks.renderizarPasoTour();
}

function cerrarPanelesYModalesAlSalirTutorial(): void {
  document.body.classList.remove(
    'tour-guia-activo',
    'tour-traductor-abierto',
    'tour-gestor-abierto',
    'tour-notas-abierto',
    'tour-activo-zen-menu',
    'tour-config-abierto'
  );
  setDetailsOpenTour('zen-details-edicion-bar', false);
  cerrarMenuOcrTour();
  cerrarModalDescargaTour();
  const modalCfg = document.getElementById('modalConfig');
  if (modalCfg) modalCfg.style.display = 'none';

  const win = getTutorialHostWindow();
  win?.cerrarPanelSubrayados?.();
  win?.cerrarModalNotas?.();
  win?.cerrarPanelNotaRapida?.();
  tutorialHooks.desactivarMocksTutorialExtraccion();

  try {
    const chkTeatro = document.getElementById('chk-teatro-global') as HTMLInputElement | null;
    if (chkTeatro?.checked) {
      chkTeatro.checked = false;
      win?.toggleModoTeatroGlobal?.(false);
    }
    syncTutorialLegacy({ modoTeatroActivo: false });
  } catch {
    // ignorar error al cerrar modo teatro
  }

  desactivarTraduccionYSubtitulosTour();
  const overlay = document.getElementById('tour-guia-overlay');
  const card = document.getElementById('tour-card');
  const hubOverlay = document.getElementById('tour-hub-overlay');
  const cierreOverlay = document.getElementById('tour-cierre-overlay');
  if (overlay) overlay.style.display = 'none';
  if (card) card.style.display = 'none';
  if (hubOverlay) hubOverlay.style.display = 'none';
  if (cierreOverlay) cierreOverlay.style.display = 'none';
  tutorialState.hubAbierto = false;
  tutorialState.cierreAbierto = false;
}

async function limpiarDiccionarioDemoTutorial(langIso: string): Promise<void> {
  const win = getTutorialHostWindow();
  const db = win?.dbDiccionario;
  if (!db) return;
  const cfgAbrev = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
  const objetivos = [cfgAbrev.siglaEjemplo, cfgAbrev.siglaExtra].filter(Boolean).map((s) => s.toLowerCase());
  for (const sec of Object.keys(db)) {
    const termsObj = db[sec]?.terms;
    if (!termsObj) continue;
    for (const k of Object.keys(termsObj)) {
      if (objetivos.includes(k.toLowerCase())) delete termsObj[k];
    }
  }
  await win.eel?.guardar_diccionario?.(db)();
}

async function limpiarTeatroDemoTutorial(langIso: string): Promise<void> {
  const win = getTutorialHostWindow();
  const db = win?.dbTeatro;
  if (!db) return;
  const cfgTeatro = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
  const norm = (s: string): string => String(s || '').replace(/[:.,;]/g, '').trim().toLowerCase();
  const preNorm = norm(cfgTeatro.actorPreRegistrado);
  const ejNorm = norm(cfgTeatro.actorEjemplo);
  for (const obra of Object.keys(db)) {
    const actorsObj = db[obra]?.actors;
    if (!actorsObj) continue;
    for (const k of Object.keys(actorsObj)) {
      const kNorm = norm(k);
      if (kNorm === preNorm || kNorm === ejNorm) delete actorsObj[k];
    }
  }
  await win.eel?.guardar_diccionario_teatro?.(db)();
}

async function persistirCierreTutorialCompletado(): Promise<void> {
  const win = getTutorialHostWindow();
  win?.sincronizarVozConIdiomaUI?.(win.currentLanguage || 'es');
  setTutorialCompletado(true);
  try {
    localStorage.setItem('liraloud_tutorial_completado', 'true');
  } catch {
    // ignorar en entornos sin storage
  }
  if (typeof win?.eel?.guardar_estado_tutorial === 'function') {
    try {
      await (win.eel.guardar_estado_tutorial as (
        c: boolean,
        p?: { modulos_completados: string[]; submodulos_completados: string[] }
      ) => () => Promise<unknown>)(true, {
        modulos_completados: [...tutorialState.progresoModulos],
        submodulos_completados: [...tutorialState.progresoSubmodulos],
      })();
    } catch (err) {
      console.warn('⚠️ No se pudo guardar tutorial_estado.json:', err);
    }
  }
  if (tutorialState.soloLecturaPrevio) {
    if (typeof win?.toggleModoSoloLectura === 'function') win.toggleModoSoloLectura(true, true);
    else syncTutorialLegacy({ modoSoloLecturaActivo: true });
    tutorialState.soloLecturaPrevio = false;
    syncTutorialLegacy({ _soloLecturaPrevioTutorial: false });
  }
  if (typeof win?.guardarTodosAjustes === 'function') {
    try {
      await win.guardarTodosAjustes(false);
    } catch (err) {
      console.warn('⚠️ No se pudo ejecutar guardarTodosAjustes:', err);
    }
  }
}

export async function cerrarTutorial(completado = true): Promise<void> {
  tutorialHooks.detenerAudioTutorial();
  cerrarExploradorSimuladoTutorial();
  setTutorialActivo(false);
  cerrarPanelesYModalesAlSalirTutorial();
  tutorialHooks.limpiarListenersCondicionales();
  quitarResaltadoTour();

  try {
    const langIso = detectarIdiomaTutorialActivo();
    await limpiarDiccionarioDemoTutorial(langIso);
    await limpiarTeatroDemoTutorial(langIso);
  } catch (err) {
    console.warn('⚠️ Error limpiando datos de prueba del tutorial:', err);
  }

  if (completado) {
    await persistirCierreTutorialCompletado();
  }
  setTimeout(() => { window.location.reload(); }, 120);
}

export const finalizarTutorial = cerrarTutorial;

export async function saltarTutorial(): Promise<void> {
  tutorialHooks.detenerAudioTutorial();
  const liraConfirm = getTutorialHostWindow()?.liraConfirm;
  if (typeof liraConfirm === 'function') {
    const confirmar = await liraConfirm(
      getTourText(
        'tour-msg-confirmar-salir',
        '¿Deseas salir del tour guiado? Podrás volver a consultarlo en cualquier momento desde Configuración.'
      ),
      'graduacion'
    );
    if (!confirmar) return;
  }
  await cerrarTutorial(true);
}
