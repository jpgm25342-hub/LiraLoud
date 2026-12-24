/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { cerrarTiendaVoces } from '../../components/tiendaVoces/tiendaVocesStore';
import { tutorialHooks } from './tutorialHooks';
import {
  cerrarMenuOcrTour,
  cerrarModalDescargaTour,
  setDetailsOpenTour,
} from './tutorialMotor';
import { getTutorialHostWindow } from './tutorialState';
import type { BootstrapSubmoduloTour } from './types';
import { cargarDemoComicTutorial } from './demosComic';
import { cargarDemoTeatroBrocha } from './demosTeatroBrocha';

const CLASES_BODY_TRANSITORIAS = [
  'tour-traductor-abierto',
  'tour-gestor-abierto',
  'tour-notas-abierto',
  'tour-nota-rapida-abierta',
  'tour-ia-abierto',
  'tour-activo-zen-menu',
  'tour-config-abierto',
  'tour-activo-lanzador',
  'tour-tienda-abierta',
] as const;

const MODALES_TRANSITORIOS_IDS = [
  'modalConfig',
  'modal-diccionario',
  'modal-teatro',
  'modal-ia',
  'modal-tienda-voces',
] as const;

export function limpiarContextoTransitorioTutorial(): void {
  try {
    document.body.classList.remove(...CLASES_BODY_TRANSITORIAS);
  } catch {
    // ignorar en entornos sin DOM completo
  }

  for (const id of MODALES_TRANSITORIOS_IDS) {
    try {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    } catch {
      // ignorar
    }
  }

  try {
    setDetailsOpenTour('zen-details-edicion-bar', false);
    setDetailsOpenTour('details-traduccion-main', false);
    setDetailsOpenTour('zen-details-traduccion', false);
    cerrarMenuOcrTour();
    cerrarModalDescargaTour();
    cerrarTiendaVoces();
  } catch {
    // ignorar
  }

  try {
    const win = getTutorialHostWindow();
    win?.cerrarPanelSubrayados?.();
    win?.cerrarModalNotas?.();
    win?.cerrarPanelNotaRapida?.();
  } catch {
    // ignorar
  }

  try {
    tutorialHooks.desactivarMocksTutorialExtraccion();
  } catch {
    // ignorar
  }
}

const BOOTSTRAP_HANDLERS: Record<BootstrapSubmoduloTour, () => void> = {
  ninguno: () => {},
  lanzador: () => {
    const bienvenida = document.getElementById('lira-bienvenida');
    if (bienvenida) bienvenida.style.display = 'flex';
    document.body.classList.add('tour-activo-lanzador');
  },
  demo_texto: () => tutorialHooks.cargarTextoDemoEnVisor(),
  demo_ia: () => tutorialHooks.cargarTextoDemoEnVisor(),
  demo_notas: () => tutorialHooks.cargarTextoDemoEnVisor(),
  demo_limites: () => tutorialHooks.cargarDemoPaso4Limites('columnas'),
  demo_diccionario: () => tutorialHooks.cargarDemoAbreviaturas(),
  demo_teatro: () => tutorialHooks.cargarDemoTeatro(),
  demo_comic: () => cargarDemoComicTutorial('base'),
  demo_teatro_brocha: () => cargarDemoTeatroBrocha(),
  demo_traduccion: () => tutorialHooks.cargarDemoTraduccion(),
  demo_extraccion: () => {
    tutorialHooks.activarMocksTutorialExtraccion();
    tutorialHooks.cargarDemoExtraccion(false, false);
  },
  config_audio: () => tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-karaoke'),
  config_estilo: () => tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-estilo'),
};

export function prepararContextoSubmoduloTutorial(bootstrap: BootstrapSubmoduloTour): void {
  limpiarContextoTransitorioTutorial();

  try {
    BOOTSTRAP_HANDLERS[bootstrap]?.();
  } catch {
    // nunca lanzar si falta DOM o hook
  }
}
