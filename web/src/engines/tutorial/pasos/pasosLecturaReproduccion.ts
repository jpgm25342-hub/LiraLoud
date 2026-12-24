/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { CALIBRACION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialState } from '../tutorialState';
import type { PasoTour } from '../types';
import { esMinimalistaDom } from './pasosLecturaHelpers';
import { ejecutarAccionPaso3Reproduccion } from './pasosLecturaReproduccionAcciones';

function esZenMenuAbiertoPaso3(): boolean {
  const pMenu = document.getElementById('zen-panel-menu');
  return Boolean(pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block'));
}

function obtenerTargetsFiltrosZenPaso3(): HTMLElement[] {
  if (!esZenMenuAbiertoPaso3()) {
    const btnZenMenu = document.getElementById('btn-zen-menu');
    return btnZenMenu ? [btnZenMenu] : [];
  }
  const detFiltros = document.getElementById('zen-details-filtros') as HTMLDetailsElement | null;
  if (detFiltros && !detFiltros.open) {
    const sum = detFiltros.querySelector<HTMLElement>('summary');
    return [sum || detFiltros];
  }
  const el = detFiltros?.querySelector<HTMLElement>('.zen-dropdown-popup') || document.getElementById('zen-filtros-container');
  return el ? [el] : [];
}

export function obtenerTargetsFiltrosPaso3(): HTMLElement[] {
  if (esMinimalistaDom()) return obtenerTargetsFiltrosZenPaso3();
  const fila = document.querySelector<HTMLElement>('.fila-filtros');
  return fila ? [fila] : [];
}

function obtenerTargetsPaso3(): HTMLElement[] {
  if (tutorialState.subEtapaPaso3 === 2) {
    return obtenerTargetsFiltrosPaso3();
  }
  const visor = document.getElementById('visor-container');
  return visor ? [visor] : [];
}

export function obtenerInstruccionFiltrosPaso3(): string {
  if (esMinimalistaDom()) {
    const pMenu = document.getElementById('zen-panel-menu');
    const menuAbierto = Boolean(pMenu && (pMenu.classList.contains('zen-active') || pMenu.style.display === 'block'));
    if (!menuAbierto) {
      return getTourText('tour-paso3-filtros-zen-menu', 'Antes de continuar, veamos los <b>Filtros de Lectura</b> (enlaces, paréntesis y superíndices). Haz clic en el <b>Menú (☰)</b> iluminado en azul.');
    }
    const det = document.getElementById('zen-details-filtros') as HTMLDetailsElement | null;
    if (det && !det.open) {
      return getTourText('tour-paso3-filtros-zen-abrir', 'Ahora haz clic en el icono de <b>Filtros</b> iluminado en azul.');
    }
  }
  return getTourText('tour-paso3-filtros-inst', 'Las primeras casillas marcadas arriba (<b>No Links</b>, <b>No paréntesis (...)</b>, <b>No corchetes [...]</b>, etc.) sirven para omitir esos elementos durante la lectura.<br><br>Las dos casillas inferiores controlan cómo avanza la lectura: <b>Auto-avance</b> (pasa de página automáticamente al terminar) y <b>Seguir texto</b> (desplaza la vista siguiendo las palabras).');
}

export const PASOS_LECTURA_REPRODUCCION: PasoTour[] = [
  {
    id: 'paso_3_leer_y_pausar',
    targetSelector: '#visor-container',
    getTargets: obtenerTargetsPaso3,
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: () => tutorialState.subEtapaPaso3 < 2,
    autoAvanzarTrasLectura: () => {
      if (tutorialState.subEtapaPaso3 !== 2) return false;
      if (!esMinimalistaDom()) return true;
      return Boolean((document.getElementById('zen-details-filtros') as HTMLDetailsElement | null)?.open);
    },
    getTitulo: () => {
      if (tutorialState.subEtapaPaso3 === 2) {
        return getTourText('tour-paso3-sub3-titulo', '🔎 Paso 3.3: Filtros y Comportamiento de Lectura');
      }
      return tutorialState.subEtapaPaso3 === 1
        ? getTourText('tour-paso3-sub2-titulo', '🎯 Paso 3.2: Leer desde un Punto Fijo')
        : getTourText('tour-paso3-titulo', '📖 Paso 3.1: Lectura Punto a Punto');
    },
    getInstruccion: () => {
      if (tutorialState.subEtapaPaso3 === 2) return obtenerInstruccionFiltrosPaso3();
      const cfg = CALIBRACION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || CALIBRACION_POR_IDIOMA.es;
      return tutorialState.subEtapaPaso3 === 1
        ? cfg.instruccionSalto
        : getTourText('tour-paso3-sub1-instruccion', 'Para comprobar la lectura, puedes leer de punto a punto utilizando el <b>clic izquierdo</b> de tu ratón. Haz clic izquierdo sobre el texto para probar la función.');
    },
    getDetalleExtra: () => {
      if (tutorialState.subEtapaPaso3 === 2) {
        return getTourText('tour-paso3-filtros-det', "💡 <i>Marca lo que quieras que la voz omita (por ejemplo, citas entre paréntesis o notas al pie) y pulsa <b>'Siguiente ➔'</b> cuando estés listo.</i>");
      }
      const cfg = CALIBRACION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || CALIBRACION_POR_IDIOMA.es;
      return tutorialState.subEtapaPaso3 === 1
        ? cfg.saltoExito
        : getTourText('tour-paso3-sub1-detalle', '💡 <i>Al hacer clic izquierdo en cualquier palabra, LiraLoud activa la guía de lectura punto a punto y sincroniza el karaoke en tiempo real.</i>');
    },
    accionCondicional: () => ejecutarAccionPaso3Reproduccion(),
  },
];
