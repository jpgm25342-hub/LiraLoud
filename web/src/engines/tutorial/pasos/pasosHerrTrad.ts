/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_TRADUCCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import { setDetailsOpenTour } from '../tutorialMotor';
import { getTutorialHostWindow, tutorialState } from '../tutorialState';
import type { DatosTraduccionIdioma, PasoTour } from '../types';
import { esMinimalistaDom, registrarListenerUnicoTour } from './pasosLecturaHelpers';

function cfgTrad(): DatosTraduccionIdioma {
  return DEMO_TRADUCCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_TRADUCCION_POR_IDIOMA.es;
}

function obtenerTargetControlTrad(zenId: string, mainId: string): HTMLElement[] {
  const el = document.getElementById(esMinimalistaDom() ? zenId : mainId);
  if (!el) return [];
  return [(el.closest('div') as HTMLElement) || el];
}

function abrirPanelesTraductor(): void {
  document.body.classList.add('tour-traductor-abierto');
  setDetailsOpenTour('details-traduccion-main', true);
  setDetailsOpenTour('zen-details-traduccion', true);
}

function accionPaso10f(siguiente: () => void): void {
  const modalIA = document.getElementById('modal-ia');
  if (modalIA?.style.display === 'flex') {
    const cerrar = getTutorialHostWindow()?.cerrarModalIA;
    if (typeof cerrar === 'function') cerrar();
    else modalIA.style.display = 'none';
    document.body.classList.remove('tour-ia-abierto');
  }
  const cfg = cfgTrad();
  let completado = false;
  const finalizar = (): void => {
    if (completado) return;
    completado = true;
    abrirPanelesTraductor();
    tutorialHooks.configurarTraduccionTutorial(true, cfg.origen, cfg.destino, 'solo_traduccion');
    setTimeout(() => siguiente(), 150);
  };

  if (esMinimalistaDom() && tutorialState.subEtapaZenTraductor === 0) {
    document.body.classList.add('tour-activo-zen-menu');
    registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
      setTimeout(() => { tutorialState.subEtapaZenTraductor = 1; tutorialHooks.renderizarPasoTour(); }, 180);
    });
    return;
  }
  const detId = esMinimalistaDom() ? 'zen-details-traduccion' : 'details-traduccion-main';
  if (esMinimalistaDom()) document.body.classList.remove('tour-activo-zen-menu');
  const det = document.getElementById(detId) as HTMLDetailsElement | null;
  const sum = det?.querySelector<HTMLElement>('summary') || null;
  if (!sum) { finalizar(); return; }
  registrarListenerUnicoTour(sum, () => {
    setTimeout(() => {
      if (det) det.open = true;
      finalizar();
    }, 150);
  });
}

function obtenerTargetDetailsSummary(id: string): HTMLElement[] {
  const det = document.getElementById(id);
  const target = det?.querySelector<HTMLElement>('summary') || det;
  return target ? [target] : [];
}

export const PASOS_HERR_TRAD: PasoTour[] = [
  {
    id: 'paso_10f_abrir_traductor',
    getTargets: () => {
      if (esMinimalistaDom()) {
        if (tutorialState.subEtapaZenTraductor === 0) {
          const btn = document.getElementById('btn-zen-menu');
          return btn ? [btn] : [];
        }
        return obtenerTargetDetailsSummary('zen-details-traduccion');
      }
      return obtenerTargetDetailsSummary('details-traduccion-main');
    },
    posicion: 'adaptable-paso-1',
    getTitulo: () => esMinimalistaDom() && tutorialState.subEtapaZenTraductor === 0
      ? getTourText('tour-traductor-titulo-zen-menu', '✨ Paso 8.1: Abrir Menú Zen')
      : getTourText('tour-traductor-titulo', cfgTrad().tituloPaso1),
    getInstruccion: () => {
      const cfg = cfgTrad();
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenTraductor === 0
          ? getTourText('tour-traductor-inst-zen-menu', cfg.instPaso1ZenMenu)
          : getTourText('tour-traductor-inst-zen-trad', cfg.instPaso1ZenTrad);
      }
      return getTourText('tour-traductor-inst-normal', cfg.instPaso1Normal);
    },
    getDetalleExtra: () => cfgTrad().detallePaso1,
    accionCondicional: accionPaso10f,
  },
  {
    id: 'paso_10g_trad_activar',
    getTargets: () => obtenerTargetControlTrad('zen-chk-traduccion-activa', 'main-chk-traduccion-activa'),
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-traductor-activar-titulo', cfgTrad().tituloActivar),
    getInstruccion: () => getTourText('tour-traductor-activar-inst', cfgTrad().instActivar),
    getDetalleExtra: () => cfgTrad().detalleActivar,
    accionCondicional: () => {
      abrirPanelesTraductor();
      const cfg = cfgTrad();
      tutorialHooks.configurarTraduccionTutorial(true, cfg.origen, cfg.destino, 'solo_traduccion');
    },
  },
  {
    id: 'paso_10h_trad_origen',
    getTargets: () => obtenerTargetControlTrad('zen-sel-traduccion-origen', 'main-sel-traduccion-origen'),
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-traductor-origen-titulo', cfgTrad().tituloOrigen),
    getInstruccion: () => getTourText('tour-traductor-origen-inst', cfgTrad().instOrigen),
    getDetalleExtra: () => cfgTrad().detalleOrigen,
    accionCondicional: () => abrirPanelesTraductor(),
  },
  {
    id: 'paso_10i_trad_destino',
    getTargets: () => obtenerTargetControlTrad('zen-sel-traduccion-destino', 'main-sel-traduccion-destino'),
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-traductor-destino-titulo', cfgTrad().tituloDestino),
    getInstruccion: () => getTourText('tour-traductor-destino-inst', cfgTrad().instDestino),
    getDetalleExtra: () => cfgTrad().detalleDestino,
    accionCondicional: () => abrirPanelesTraductor(),
  },
  {
    id: 'paso_10j_trad_modos',
    getTargets: () => obtenerTargetControlTrad('zen-sel-traduccion-modo', 'main-sel-traduccion-modo'),
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-traductor-modos-titulo', cfgTrad().tituloModos),
    getInstruccion: () => getTourText('tour-traductor-modos-inst', cfgTrad().instModos),
    getDetalleExtra: () => cfgTrad().detalleModos,
    accionCondicional: () => abrirPanelesTraductor(),
  },
];
