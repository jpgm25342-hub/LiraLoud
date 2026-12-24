/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getTourText } from '../tutorialDatos';
import type { PasoTour } from '../types';

function esModoZen(): boolean {
  return typeof document !== 'undefined' && document.body.classList.contains('modo-minimalista');
}

export const PASOS_MODULOS_6: PasoTour[] = [
  {
    id: 'paso_m6_extraccion_intro',
    posicion: 'below-offset',
    animacionId: 'anim-m6-extraccion-intro',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_m6_ext_problema', palabraClave: 'libro', fallbackPct: 0.12, adelantoPct: 0.03 },
      { id: 'cue_m6_ext_colores', palabraClave: 'colores', fallbackPct: 0.42, adelantoPct: 0.03 },
      { id: 'cue_m6_ext_gestor', palabraClave: 'Gestor', fallbackPct: 0.72, adelantoPct: 0.03 },
    ],
    getTargets: () => {
      if (esModoZen()) {
        const zenEd = document.getElementById('btn-zen-summary-edicion');
        return zenEd && zenEd.offsetParent !== null ? [zenEd] : [];
      }
      const btn = document.getElementById('btn-highlight');
      return btn && btn.offsetParent !== null ? [btn] : [];
    },
    getTitulo: () => getTourText('tour-paso-m6-ext-intro-titulo', 'Subrayar y guardar lo importante'),
    getInstruccion: () => getTourText(
      'tour-paso-m6-ext-intro-inst',
      'Cuando lees un libro, un informe o un manual largo y necesitas volver a una idea importante sin releer decenas de páginas, el marcador te permite resaltar pasajes por colores, por ejemplo uno para ideas clave y otro para citas o datos por revisar, y todo se reúne automáticamente en el Gestor de Extracción con su número de página. Probemos ahora con tu primer subrayado.'
    ),
  },
  {
    id: 'paso_m6_recorte_gesto',
    posicion: 'below-offset',
    animacionId: 'anim-m6-recorte-drag',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_m6_rec_problema', palabraClave: 'gráfica', fallbackPct: 0.12, adelantoPct: 0.03 },
      { id: 'cue_m6_rec_gesto', palabraClave: 'esquina', fallbackPct: 0.36, adelantoPct: 0.03 },
      { id: 'cue_m6_rec_soltar', palabraClave: 'sueltas', fallbackPct: 0.62, adelantoPct: 0.03 },
      { id: 'cue_m6_rec_gestor', palabraClave: 'Gestor', fallbackPct: 0.80, adelantoPct: 0.03 },
    ],
    getTargets: () => {
      if (esModoZen()) return [];
      const btn = document.getElementById('btn-crop-extract');
      return btn && btn.offsetParent !== null ? [btn] : [];
    },
    getTitulo: () => getTourText('tour-paso-m6-rec-gesto-titulo', 'Capturar gráficas e imágenes'),
    getInstruccion: () => getTourText(
      'tour-paso-m6-rec-gesto-inst',
      'En los casos en que aparezca en tu documento una gráfica, una tabla o una imagen que no puedes subrayar como texto, para esta situación usas la herramienta de recorte: te colocas en una esquina de la imagen, mantienes pulsado el clic izquierdo, arrastras en diagonal para dibujar un recuadro alrededor de lo que quieres copiar y sueltas el botón. La captura se guarda en el Gestor de Extracción con su página. Vamos a practicarlo ahora.'
    ),
  },
  {
    id: 'paso_m6_notas_intro',
    posicion: 'below-offset',
    animacionId: 'anim-m6-notas-flujo',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_m6_nota_problema', palabraClave: 'idea', fallbackPct: 0.12, adelantoPct: 0.03 },
      { id: 'cue_m6_nota_rapida', palabraClave: 'Rápida', fallbackPct: 0.42, adelantoPct: 0.03 },
      { id: 'cue_m6_nota_cuaderno', palabraClave: 'Cuaderno', fallbackPct: 0.72, adelantoPct: 0.03 },
    ],
    getTargets: () => {
      if (esModoZen()) return [];
      const btn = document.getElementById('btn-crear-nota');
      return btn && btn.offsetParent !== null ? [btn] : [];
    },
    getTitulo: () => getTourText('tour-paso-m6-notas-intro-titulo', 'Notas rápidas y cuaderno'),
    getInstruccion: () => getTourText(
      'tour-paso-m6-notas-intro-inst',
      'Si mientras lees te surge una idea propia, una duda o un pendiente que quieres anotar sin perder tu página, con Nota Rápida usando Alt más N escribes un apunte que queda vinculado automáticamente a la página actual; y en el Cuaderno de Notas, con la tecla N, reúnes todas tus notas del documento en formato Markdown, listas para buscar o abrir en programas como Obsidian. Probemos cómo funciona.'
    ),
  },
];
