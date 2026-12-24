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
      return getTourText('tour-paso4a-zen-menu', 'Cuando desactivas el ajuste automático o necesitas corregir una página con <b>varias columnas</b>, puedes colocar <b>cortes verticales</b> para que la voz no mezcle renglones contiguos.<br><br>Haz clic en el botón de <b>Menú</b> en tu barra flotante para desplegar las herramientas.');
    }
    if (tutorialState.subEtapaZenLimites === 1) {
      return getTourText('tour-paso4a-zen-details', 'Ahora haz clic en la sección de <b>Límites</b> para abrir las opciones de columnas.');
    }
    return getTourText('tour-paso4a-zen-plus', "Por último, haz clic en el botón <b>'+'</b> de Límites para añadir tu primer corte vertical.");
  }
  return getTourText('tour-paso4a-sub1', "Cuando desactivas el ajuste automático o necesitas corregir una página con <b>varias columnas</b>, puedes colocar <b>cortes verticales</b> para que la voz no mezcle renglones contiguos.<br><br>Haz clic en el botón <b>'+'</b> de la barra de Límites para añadir tu primer corte vertical.");
}

export const PASOS_LECTURA_LIMITES: PasoTour[] = [
  {
    id: 'paso_4a_limites_columnas',
    getTargets: obtenerTargetsPaso4a,
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: () => tutorialState.subEtapaPaso4a > 0,
    getTitulo: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 1) return getTourText('tour-paso4a-sub2-titulo', 'Ajustar corte entre Columna 1 y 2');
      if (sub === 2) return aplicarAtajoEnTexto(getTourText('tour-paso4a-sub3-titulo', 'Atajo rápido para otro corte (Ctrl + Espacio)'));
      if (sub === 3) return getTourText('tour-paso4a-sub4-titulo', 'Ajustar corte entre Columna 2 y 3');
      if (sub === 4) return getTourText('tour-paso4a-sub5-titulo', 'Comprobar el orden de lectura');
      return getTourText('tour-paso4a-titulo', 'Columnas: tu primer corte vertical');
    },
    getInstruccion: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 0) return obtenerInstruccionSub0Paso4a();
      if (sub === 1) return getTourText('tour-paso4a-sub2', 'Bien, apareció la primera línea roja vertical. Mantén presionado el clic izquierdo sobre ella y <b>arrástrala hacia la izquierda</b>, entre la <b>Columna 1</b> y la <b>Columna 2</b>.');
      if (sub === 2) return aplicarAtajoEnTexto(getTourText('tour-paso4a-sub3', 'Perfecto, la primera columna ya quedó separada. Ahora prueba el atajo de teclado: pulsa <b>Ctrl + Espacio</b> para añadir de inmediato el corte de la <b>tercera columna</b>.'));
      if (sub === 3) return getTourText('tour-paso4a-sub4', 'Ahora arrastra esa nueva línea roja hacia la derecha para ubicarla entre la <b>Columna 2</b> y la <b>Columna 3</b>.');
      if (sub === 4) return getTourText('tour-paso4a-sub5', 'Excelente, ya tienes las tres columnas divididas. Comprobemos el resultado: haz clic en cualquier palabra de la <b>Columna 1</b> y verifica que la voz avanza <b>columna por columna</b> en lugar de saltar a la columna contigua.');
      return obtenerInstruccionSub0Paso4a();
    },
    getDetalleExtra: () => {
      const sub = tutorialState.subEtapaPaso4a;
      if (sub === 1) return getTourText('tour-paso4a-sub2-det', '<i>Coloca la línea en el espacio blanco divisorio entre ambas columnas, alrededor de 275px.</i>');
      if (sub === 2) return getTourText('tour-paso4a-sub3-det', '<i>Los atajos te permiten añadir límites de inmediato sin mover el cursor hasta la barra superior.</i>');
      if (sub === 3) return getTourText('tour-paso4a-sub4-det', '<i>Colócala en el espacio blanco divisorio entre las columnas 2 y 3, alrededor de 525px.</i>');
      if (sub === 4) return getTourText('tour-paso4a-sub5-det', '<i>Al terminar la Columna 1, la voz debe continuar arriba en la Columna 2 y luego en la 3, sin mezclar renglones.</i>');
      return getTourText('tour-paso4a-detalle', '<b>Líneas Rojas (Cortes Verticales):</b> Guían a LiraLoud para leer cada columna de arriba a abajo.<br><i>Puedes mover cualquier línea manteniendo el clic izquierdo presionado y arrastrando.</i>');
    },
    accionCondicional: ejecutarAccionPaso4a,
  },
  {
    id: 'paso_4b_limites_horizontales',
    animacionId: 'anim-margenes-auto',
    storyboardCues: [
      { id: 'cue_margen_header', palabraClave: 'encabezados', adelantoPct: 0.03, fallbackPct: 0.16 },
      { id: 'cue_margen_shift', palabraClave: 'Shift', adelantoPct: 0.03, fallbackPct: 0.52 },
      { id: 'cue_margen_bajar', palabraClave: 'abajo', adelantoPct: 0.03, fallbackPct: 0.74 },
    ],
    getTargets: () => {
      const visor = document.getElementById('visor-container') || document.getElementById('lienzo-pdf');
      return visor ? [visor] : [];
    },
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso4b-titulo', 'Límites horizontales: omitir encabezados y pies'),
    getInstruccion: () => getTourText('tour-paso4b-instruccion', 'Ya dividiste las columnas en vertical; ahora veamos cómo evitar los <b>encabezados y pies de página</b> que se repiten en cada hoja. Para que la voz no los lea una y otra vez usamos las <b>líneas horizontales azules</b>.<br><br>Mantén presionada la tecla <b>Shift</b> mientras haces <b>clic izquierdo</b> sobre la línea azul superior y <b>arrástrala hacia abajo</b> por debajo del encabezado para bajar todas las columnas juntas.'),
    getDetalleExtra: () => getTourText('tour-paso4b-detalle', '<i>Sin Shift mueves solo una columna; con <b>Shift + Clic izquierdo</b> ajustas todas a la vez. Recuerda que con <b>clic derecho en Auto-Layout</b> puedes activar o desactivar el ajuste automático al pasar de página.</i>'),
    accionCondicional: ejecutarAccionPaso4b,
  },
  {
    id: 'paso_4c_excluir_texto',
    targetSelector: '#visor-container',
    posicion: 'adaptable-paso-1',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso4c-titulo', 'Excluir texto puntual con Alt + Clic'),
    getInstruccion: () => getTourText('tour-paso4c-instruccion', 'Ya controlas columnas, encabezados y pies de página; en los casos en que aparezca un <b>anuncio, una tabla o un recuadro molesto justo en medio de una columna</b>, usamos la exclusión puntual para silenciar solo esa zona.<br><br>Observa el recuadro amarillo en la <b>Columna 3</b>: mantén presionada la tecla <b>Alt</b> y <b>arrastra con clic izquierdo</b> sobre ese anuncio para ocultarlo de la voz.'),
    getDetalleExtra: () => getTourText('tour-paso4c-detalle', '<i>Aparecerá un recuadro rayado que la voz omitirá por completo. Para quitarlo después, haz clic derecho sobre él o pulsa su botón de cierre.</i>'),
    accionCondicional: ejecutarAccionPaso4c,
  },
];
