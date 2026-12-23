/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { cerrarConfiguracion } from '../../../components/config/configRendimientoStore';
import { getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import type { PasoTour } from '../types';
import { esMinimalistaDom } from './pasosLecturaHelpers';

function enfocarElementoConfig(selector: string): void {
  const el = document.querySelector(selector);
  if (el instanceof HTMLElement) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function obtenerBotonConfigSiVisible(): HTMLElement[] {
  if (esMinimalistaDom()) return [];
  const btn = document.getElementById('btn-config');
  return btn && btn.offsetParent !== null ? [btn] : [];
}

function cerrarModalConfigSiAbierto(): void {
  cerrarConfiguracion();
  const modal = document.getElementById('modalConfig');
  if (modal) modal.style.display = 'none';
  document.body.classList.remove('tour-config-abierto');
}

function getTargetsExistentes(selectores: string[]): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const sel of selectores) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLElement) out.push(el);
  }
  return out;
}

export const PASOS_MODULOS_9_ESTILO: PasoTour[] = [
  {
    id: 'paso_m9_estilo_intro',
    autoAvanzarTrasLectura: true,
    animacionId: 'anim-m9-temas-colores',
    storyboardCues: [
      { id: 'm9_tema_problema', palabraClave: 'noche' },
      { id: 'm9_tema_paletas', palabraClave: 'temas' },
      { id: 'm9_tema_pdf', palabraClave: 'documento' },
    ],
    getTitulo: () => getTourText('tour-paso-m9-estilo-intro-titulo', 'Estilo: Temas y Apariencia'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-estilo-intro-desc',
      '¿Qué pasa si lees de noche o pasas varias horas frente a un documento y los colores por defecto te cansan la vista? En LiraLoud puedes elegir entre cinco temas visuales, activar el modo noche y ajustar la apariencia del documento. Enseguida abrimos la pestaña de Estilo para que los veas en vivo.',
    ),
    posicion: 'below-offset',
    getTargets: obtenerBotonConfigSiVisible,
    accionCondicional: () => {
      cerrarModalConfigSiAbierto();
    },
  },
  {
    id: 'paso_m9_estilo_temas_vivo',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso-m9-temas-vivo-titulo', 'Temas de Interfaz y Visor'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-temas-vivo-desc',
      'Aquí en Estilo tienes el interruptor de Modo Noche, las paletas Café, Pizarra, Salvia y Tinta, y abajo los controles de recorte, zoom y márgenes del documento para adaptar la página a tu pantalla.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes([
      '#btn-tema-config',
      '#selector-paleta-colores',
      '#rng-recorte-pdf',
    ]),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-estilo');
      setTimeout(() => enfocarElementoConfig('#selector-paleta-colores'), 120);
    },
  },
  {
    id: 'paso_estilo_zen',
    autoAvanzarTrasLectura: true,
    animacionId: 'anim-modo-zen',
    storyboardCues: [
      { id: 'm9_zen_problema', palabraClave: 'limpia' },
      { id: 'm9_zen_dock', palabraClave: 'Zen' },
      { id: 'm9_zen_botones', palabraClave: 'botones' },
    ],
    getTitulo: () => getTourText('tour-paso-m9-zen-intro-titulo', 'Modo Zen y Presencia de Botones'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-zen-intro-desc',
      '¿Qué pasa si quieres una pantalla limpia sin barras llenas de botones, o hay funciones que prefieres ocultar? Con el Modo Zen agrupas las herramientas en un menú flotante y también puedes decidir qué botones mostrar en la barra estándar. Vamos a ver dónde activarlo.',
    ),
    posicion: 'below-offset',
    getTargets: obtenerBotonConfigSiVisible,
    accionCondicional: () => {
      cerrarModalConfigSiAbierto();
    },
  },
  {
    id: 'paso_m9_botones_vivo',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso-m9-botones-vivo-titulo', 'Modo Minimalista y Botones'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-botones-vivo-desc',
      'Con este interruptor activas el Modo Minimalista o Zen, y justo debajo puedes ocultar selectivamente la barra de filtros, Abreviaturas, Modo Teatro o el botón MP3 para dejar solo lo que usas.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes([
      '#chk-modo-zen',
      '#chk-hide-filtros',
      '#chk-hide-dicc',
      '#chk-hide-teatro',
      '#chk-hide-mp3',
    ]),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-estilo');
      setTimeout(() => enfocarElementoConfig('#chk-modo-zen'), 120);
    },
  },
  {
    id: 'paso_m9_resaltado_intro',
    autoAvanzarTrasLectura: true,
    animacionId: 'anim-m9-resaltado-palabras',
    storyboardCues: [
      { id: 'm9_res_problema', palabraClave: 'palabra' },
      { id: 'm9_res_modo', palabraClave: 'llenado' },
      { id: 'm9_res_sub', palabraClave: 'subtítulos' },
    ],
    getTitulo: () => getTourText('tour-paso-m9-resaltado-intro-titulo', 'Resaltado de Palabras y Subtítulos'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-resaltado-intro-desc',
      '¿Qué pasa si el color con el que se ilumina cada palabra al leer en voz alta te resulta muy intenso, o prefieres un llenado fluido en lugar de brinco? También puedes ajustar el grosor y el espaciado de los subtítulos. Veamos estos controles en vivo.',
    ),
    posicion: 'below-offset',
    getTargets: obtenerBotonConfigSiVisible,
    accionCondicional: () => {
      cerrarModalConfigSiAbierto();
    },
  },
  {
    id: 'paso_m9_resaltado_vivo',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso-m9-resaltado-vivo-titulo', 'Calibrar Resaltado y Subtítulos'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-resaltado-vivo-desc',
      'Aquí eliges entre animación de brinco o llenado fluido, cambias el color del resaltado, ajustas su grosor y calibras el interlineado y separación entre palabras de los subtítulos de traducción.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes([
      '#chk-llenado-fluido',
      '#color-resaltado',
      '#rng-pad-karaoke',
      '#rng-sub-lineheight',
      '#rng-sub-wordgap',
    ]),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-estilo');
      setTimeout(() => enfocarElementoConfig('#color-resaltado'), 120);
    },
  },
  {
    id: 'paso_m9_atajos_vivo',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso-m9-atajos-vivo-titulo', 'Atajos de Teclado'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-atajos-vivo-desc',
      'Ahora pasamos a las preferencias avanzadas. En la pestaña Teclado puedes hacer clic sobre cualquier acción para asignar tu propia combinación de teclas o restablecer el mapeo original.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes(['#listaAtajos']),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-atajos');
      setTimeout(() => enfocarElementoConfig('#listaAtajos'), 120);
    },
  },
  {
    id: 'paso_m9_rendimiento_vivo',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText('tour-paso-m9-rendimiento-vivo-titulo', 'Privacidad Offline y Rendimiento'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-rendimiento-vivo-desc',
      'En Rendimiento puedes activar el modo de privacidad estricta sin internet para bloquear servicios externos, además del pre-renderizado de página y el buffer adyacente para reducir pausas entre oraciones.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes([
      '#sec-privacidad-estricta',
      '#chk-modo-privacidad',
      '#chk-alto-rendimiento',
      '#chk-buffer-extendido',
    ]),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-rendimiento');
      setTimeout(() => enfocarElementoConfig('#sec-privacidad-estricta'), 120);
    },
  },
  {
    id: 'paso_estilo_temas_atajos',
    autoAvanzarTrasLectura: true,
    animacionId: 'anim-estilo-preferencias',
    storyboardCues: [
      { id: 'm9_pref_atajos', palabraClave: 'atajos' },
      { id: 'm9_pref_rendimiento', palabraClave: 'privacidad' },
      { id: 'm9_pref_idioma', palabraClave: 'idioma' },
    ],
    getTitulo: () => getTourText('tour-paso-m9-idioma-titulo', 'Idioma de la Interfaz'),
    getInstruccion: () => getTourText(
      'tour-paso-m9-idioma-desc',
      'Por último, en la pestaña Idioma cambias el idioma de toda la interfaz al instante cuando lo necesites. Con esto completas el Módulo 9 y el recorrido por LiraLoud.',
    ),
    posicion: 'right-panel',
    getTargets: () => getTargetsExistentes(['#tab-idioma']),
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-idioma');
      setTimeout(() => enfocarElementoConfig('#tab-idioma'), 120);
    },
  },
];
