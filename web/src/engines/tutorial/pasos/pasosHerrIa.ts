/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_IA_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import { getTutorialHostWindow, tutorialState } from '../tutorialState';
import type { DatosIaIdioma, PasoTour } from '../types';
import { esMinimalistaDom, registrarListenerUnicoTour } from './pasosLecturaHelpers';

function cfgIa(): DatosIaIdioma {
  return DEMO_IA_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_IA_POR_IDIOMA.es;
}

function abrirModalIaYTab(tab: string): void {
  document.body.classList.add('tour-ia-abierto');
  const win = getTutorialHostWindow();
  const modalIA = document.getElementById('modal-ia');
  if (modalIA && modalIA.style.display !== 'flex') {
    if (typeof win?.abrirModalIA === 'function') win.abrirModalIA();
    else modalIA.style.display = 'flex';
  }
  win?.cambiarTabIA?.(tab);
}

function ocultarModalPorId(id: string): void {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function accionPaso10a(siguiente: () => void): void {
  document.body.classList.remove('tour-paso-lectura', 'tour-ia-abierto');
  ocultarModalPorId('modal-teatro');
  ocultarModalPorId('modal-diccionario');
  const win = getTutorialHostWindow();

  if (esMinimalistaDom()) {
    const panelMenu = document.getElementById('zen-panel-menu');
    if (tutorialState.subEtapaZenIA === 1 && panelMenu) {
      panelMenu.classList.add('zen-active');
      panelMenu.style.display = 'flex';
      document.body.classList.add('tour-activo-zen-menu');
    } else {
      document.body.classList.remove('tour-activo-zen-menu');
    }
    if (tutorialState.subEtapaZenIA === 0) {
      registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
        setTimeout(() => { tutorialState.subEtapaZenIA = 1; tutorialHooks.renderizarPasoTour(); }, 180);
      });
    } else {
      const btnZenIA = (document.getElementById('btn-zen-ia')
        || document.querySelector('#zen-panel-menu button[onclick*="abrirModalIA"]')) as HTMLElement | null;
      registrarListenerUnicoTour(btnZenIA, () => {
        document.body.classList.remove('tour-activo-zen-menu');
        win?.abrirModalIA?.();
        setTimeout(() => siguiente(), 200);
      });
    }
    return;
  }
  registrarListenerUnicoTour(document.getElementById('btn-ia'), () => {
    win?.abrirModalIA?.();
    setTimeout(() => siguiente(), 200);
  });
}

function accionPaso10e(siguiente: () => void): void {
  abrirModalIaYTab('config');
  const modalIA = document.getElementById('modal-ia');
  const btnCerrar = document.querySelector<HTMLElement>('.btn-cerrar-ia');
  let yaAvanzo = false;
  const avanzar = (): void => {
    if (yaAvanzo) return;
    yaAvanzo = true;
    const cerrar = getTutorialHostWindow()?.cerrarModalIA;
    if (typeof cerrar === 'function') cerrar();
    else if (modalIA) modalIA.style.display = 'none';
    document.body.classList.remove('tour-ia-abierto');
    setTimeout(() => siguiente(), 100);
  };
  registrarListenerUnicoTour(btnCerrar, avanzar);
  if (modalIA?.style.display === 'none') avanzar();
  else modalIA?.addEventListener('click', (e) => { if (e.target === modalIA) setTimeout(avanzar, 50); }, { once: true });
}

export const PASOS_HERR_IA: PasoTour[] = [
  {
    id: 'paso_10a_abrir_ia',
    getTargets: () => {
      if (esMinimalistaDom()) {
        const el = tutorialState.subEtapaZenIA === 0
          ? document.getElementById('btn-zen-menu')
          : (document.getElementById('btn-zen-ia') || document.querySelector<HTMLElement>('#zen-panel-menu button[onclick*="abrirModalIA"]'));
        return el ? [el] : [];
      }
      const btn = document.getElementById('btn-ia');
      return btn ? [btn] : [];
    },
    posicion: 'adaptable-paso-1',
    getTitulo: () => esMinimalistaDom() && tutorialState.subEtapaZenIA === 0
      ? getTourText('tour-paso7-1-titulo-zen', '✨ Paso 7.1: Abrir Menú de Herramientas')
      : getTourText('tour-paso7-1-titulo', '✨ Paso 7.1: Abrir Lira AI'),
    getInstruccion: () => {
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenIA === 0
          ? getTourText('tour-paso7-1-inst-zen-menu', 'Pasemos a Lira AI, tu asistente de inteligencia artificial integrado. Haz clic en el <b>Menú Principal (☰)</b>.')
          : getTourText('tour-paso7-1-inst-zen-ia', "Ahora haz clic en el botón de <b>'Lira AI'</b> remarcado en azul para abrirlo.");
      }
      return getTourText('tour-paso7-1-inst-normal', "Pasemos a Lira AI, tu asistente de inteligencia artificial integrado. Haz clic en el botón de <b>'Lira AI'</b> remarcado en azul para abrirlo.");
    },
    getDetalleExtra: () => getTourText('tour-paso7-1-detalle', '💡 <i>Lira AI te permite consultar dudas, resumir conceptos y analizar el texto con citas exactas o modelos locales sin internet.</i>'),
    accionCondicional: accionPaso10a,
  },
  {
    id: 'paso_10b_chat_ia',
    getTargets: () => [
      document.getElementById('btn-tab-chat'),
      document.getElementById('sel-ia-modo-salida'),
      document.getElementById('ia-chat-input'),
    ].filter((e): e is HTMLElement => Boolean(e)),
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso7-2-titulo', cfgIa().chatTitulo),
    getInstruccion: () => getTourText('tour-paso7-2-instruccion', cfgIa().chatInstruccion),
    getDetalleExtra: () => getTourText('tour-paso7-2-detalle', cfgIa().chatDetalle),
    accionCondicional: () => abrirModalIaYTab('chat'),
  },
  {
    id: 'paso_10c_solicitudes_ia',
    getTargets: () => [
      document.getElementById('btn-tab-solicitudes'),
      document.querySelector<HTMLElement>('.ia-grid-solicitudes'),
    ].filter((e): e is HTMLElement => Boolean(e)),
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso7-3-titulo', cfgIa().solicitudesTitulo),
    getInstruccion: () => getTourText('tour-paso7-3-instruccion', cfgIa().solicitudesInstruccion),
    getDetalleExtra: () => getTourText('tour-paso7-3-detalle', cfgIa().solicitudesDetalle),
    accionCondicional: () => abrirModalIaYTab('solicitudes'),
  },
  {
    id: 'paso_10d_fuentes_ia',
    getTargets: () => [
      document.getElementById('btn-tab-fuentes'),
      document.getElementById('chk-ia-fuente-pdf'),
      document.getElementById('chk-ia-fuente-subrayados'),
      document.getElementById('chk-ia-fuente-notas'),
    ].filter((e): e is HTMLElement => Boolean(e)),
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso7-4-titulo', cfgIa().fuentesTitulo),
    getInstruccion: () => getTourText('tour-paso7-4-instruccion', cfgIa().fuentesInstruccion),
    getDetalleExtra: () => getTourText('tour-paso7-4-detalle', cfgIa().fuentesDetalle),
    accionCondicional: () => abrirModalIaYTab('fuentes'),
  },
  {
    id: 'paso_10e_modelos_ia',
    getTargets: () => [
      document.getElementById('btn-tab-config'),
      document.getElementById('sel-ia-proveedor'),
      document.querySelector<HTMLElement>('.btn-cerrar-ia'),
    ].filter((e): e is HTMLElement => Boolean(e)),
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso7-5-titulo', cfgIa().modelosTitulo),
    getInstruccion: () => getTourText('tour-paso7-5-instruccion', cfgIa().modelosInstruccion),
    getDetalleExtra: () => getTourText('tour-paso7-5-detalle', cfgIa().modelosDetalle),
    accionCondicional: accionPaso10e,
  },
];
