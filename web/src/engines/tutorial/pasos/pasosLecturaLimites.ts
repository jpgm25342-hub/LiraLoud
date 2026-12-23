/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { aplicarAtajoEnTexto, getTourText } from '../tutorialDatos';
import { tutorialState } from '../tutorialState';
import type { PasoTour } from '../types';
import { abrirZenPanelMenuSiCerrado, esMinimalistaDom } from './pasosLecturaHelpers';
import {
  ejecutarAccionPaso4a,
  ejecutarAccionPaso4b,
  ejecutarAccionPaso4c,
} from './pasosLecturaLimitesAcciones';

function primerElementoExistente(els: Array<HTMLElement | null>): HTMLElement[] {
  const found = els.find((e): e is HTMLElement => Boolean(e));
  return found ? [found] : [];
}

function obtenerTargetsZenPaso4a(): HTMLElement[] {
  if (tutorialState.subEtapaZenLimites === 0) {
    return primerElementoExistente([document.getElementById('btn-zen-menu')]);
  }
  if (tutorialState.subEtapaZenLimites === 1) {
    abrirZenPanelMenuSiCerrado();
    return primerElementoExistente([
      document.getElementById('btn-zen-summary-limites'),
      document.querySelector<HTMLElement>('#zen-details-limites summary'),
      document.getElementById('zen-details-limites'),
    ]);
  }
  const dLim = document.getElementById('zen-details-limites') as HTMLDetailsElement | null;
  if (dLim) dLim.open = true;
  return primerElementoExistente([
    document.getElementById('btn-agregar-corte-v'),
    document.querySelector<HTMLElement>('#zen-limites-container button:first-of-type'),
    document.querySelector<HTMLElement>('#box-limites-toolbar button:first-of-type'),
  ]);
}

function obtenerTargetsPaso4a(): HTMLElement[] {
  if (tutorialState.subEtapaPaso4a === 0) {
    if (esMinimalistaDom()) return obtenerTargetsZenPaso4a();
    const btn = (document.getElementById('btn-agregar-corte-v')
      || document.querySelector('#box-limites-toolbar button:first-of-type')
      || document.getElementById('box-limites-toolbar')) as HTMLElement | null;
    return btn ? [btn] : [];
  }
  const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
  return visor ? [visor] : [];
}

function obtenerInstruccionSub0Paso4a(): string {
  if (esMinimalistaDom()) {
    if (tutorialState.subEtapaZenLimites === 0) {
      return getTourText('tour-paso4a-zen-menu', 'Cuando un PDF tiene <b>varias columnas</b>, LiraLoud intenta detectarlas automáticamente; sin embargo, si necesitas ajustar o modificar esos límites manualmente para evitar que se mezclen los renglones, puedes usar los <b>Límites de Columnas</b>.<br><br>👉 Haz clic en el botón de <b>Menú</b> (☰) en tu barra flotante para desplegar las herramientas.');
    }
    if (tutorialState.subEtapaZenLimites === 1) {
      return getTourText('tour-paso4a-zen-details', '👉 Ahora haz clic en el icono de <b>Límites</b> para abrir las opciones de columnas.');
    }
    return getTourText('tour-paso4a-zen-plus', "👉 Por último, haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
  }
  return getTourText('tour-paso4a-sub1', "Cuando un PDF tiene <b>varias columnas</b>, LiraLoud intenta detectarlas automáticamente; pero si necesitas ajustar o modificar esos límites manualmente para evitar que se mezclen los renglones, puedes usar los <b>Límites de Columnas</b>.<br><br>👉 Haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
}

export const PASOS_LECTURA_LIMITES: PasoTour[] = [
  {
    id: 'paso_4a_limites_columnas',
    getTargets: obtenerTargetsPaso4a,
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: () => tutorialState.subEtapaPaso4a > 0,
    getTitulo: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 1) return getTourText('tour-paso4a-sub2-titulo', '↔️ Paso 4.1: Ajustar Corte entre Columna 1 y 2');
      if (sub === 2) return aplicarAtajoEnTexto(getTourText('tour-paso4a-sub3-titulo', '⌨️ Paso 4.1: Atajo de Teclado (Ctrl + Espacio)'));
      if (sub === 3) return getTourText('tour-paso4a-sub4-titulo', '↔️ Paso 4.1: Ajustar Corte entre Columna 2 y 3');
      if (sub === 4) return getTourText('tour-paso4a-sub5-titulo', '🔎 Paso 4.1: Comprueba el Orden de Lectura');
      return getTourText('tour-paso4a-titulo', '📐 Paso 4.1: Límites en Columnas (Cortes Verticales)');
    },
    getInstruccion: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 0) return obtenerInstruccionSub0Paso4a();
      if (sub === 1) return getTourText('tour-paso4a-sub2', 'Para acomodar los cortes verticales, mantén presionado el clic sobre la línea roja y <b>arrástrala hacia la izquierda</b>, entre la <b>Columna 1</b> y la <b>Columna 2</b>.');
      if (sub === 2) return aplicarAtajoEnTexto(getTourText('tour-paso4a-sub3', 'Ahora aprovecha los comandos para establecer los límites: pulsa <b>Ctrl + Espacio</b> en tu teclado para añadir el corte para la <b>tercera columna</b>.'));
      if (sub === 3) return getTourText('tour-paso4a-sub4', 'Arrastra la nueva línea roja para colocarla entre la <b>Columna 2</b> y la <b>Columna 3</b>.');
      if (sub === 4) return getTourText('tour-paso4a-sub5', '¡Bien! Es hora de corroborar que realizaste correctamente los cortes. Haz clic en cualquier palabra de la <b>Columna 1</b> y comprueba que la lectura avanza <b>columna por columna</b> y no salta al siguiente párrafo de la fila contigua.');
      return obtenerInstruccionSub0Paso4a();
    },
    getDetalleExtra: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 1) return getTourText('tour-paso4a-sub2-det', '💡 <i>Coloca la línea en el espacio divisorio blanco entre ambas columnas (alrededor de 275px).</i>');
      if (sub === 2) return getTourText('tour-paso4a-sub3-det', '💡 <i>¡Los atajos te permiten añadir límites de inmediato sin mover el cursor a la barra!</i>');
      if (sub === 3) return getTourText('tour-paso4a-sub4-det', '💡 <i>Colócala en el espacio blanco divisorio (alrededor de 525px).</i>');
      if (sub === 4) return getTourText('tour-paso4a-sub5-det', '💡 <i>Al terminar la Columna 1, la voz debe continuar arriba en la Columna 2 y luego en la 3, sin mezclar renglones contiguos.</i>');
      return getTourText('tour-paso4a-detalle', '• <b>Líneas Rojas (Cortes Verticales):</b> Permiten leer cada columna de arriba a abajo en orden natural.<br>💡 <i>Puedes mover cualquier línea manteniendo el clic presionado y arrastrando.</i>');
    },
    accionCondicional: ejecutarAccionPaso4a,
  },
  {
    id: 'paso_4b_limites_horizontales',
    animacionId: 'anim-margenes-auto',
    getTargets: () => {
      const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
      return visor ? [visor] : [];
    },
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso4b-titulo', '↕️ Paso 4.2: Límites Horizontales y Márgenes Automáticos'),
    getInstruccion: () => getTourText('tour-paso4b-instruccion', 'LiraLoud <b>detecta los márgenes automáticamente</b> para omitir encabezados y pies de página, pero también puedes ajustarlos manualmente.<br><br>👉 Mantén presionado <b>Shift + Clic izquierdo</b> mientras desplazas la línea azul superior debajo del encabezado, y luego sube la línea azul inferior por encima del pie de página.'),
    getDetalleExtra: () => getTourText('tour-paso4b-detalle', '💡 <i>Si prefieres controlar todo manualmente, puedes <b>desactivar la detección automática de márgenes</b> en el botón Auto-Layout o ajustar el deslizador de margen.</i>'),
    accionCondicional: ejecutarAccionPaso4b,
  },
  {
    id: 'paso_4c_excluir_texto',
    targetSelector: '#visor-container',
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso4c-titulo', '🚫 Paso 4.3: Excluir Texto con Alt + Clic (Censura)'),
    getInstruccion: () => getTourText('tour-paso4c-instruccion', '¡Buen trabajo! Ahora excluyamos texto que no queramos que pase por el lector.<br><br>👉 Mantén presionada la tecla <b>Alt</b> y arrastra el clic izquierdo sobre ese anuncio para crear una zona de exclusión.'),
    getDetalleExtra: () => getTourText('tour-paso4c-detalle', '💡 <i>Aparecerá un recuadro rayado que la voz omitirá por completo durante la lectura.</i>'),
    accionCondicional: ejecutarAccionPaso4c,
  },
];
