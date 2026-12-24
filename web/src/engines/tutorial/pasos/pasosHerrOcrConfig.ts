/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA } from '../datos';
import {
  abrirModalDescarga,
  cambiarTabModalDescarga,
} from '../../../components/exportadorMP3/exportadorMP3Store';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  asegurarModalConfigAbiertoEnTab,
  setDetailsOpenTour,
} from '../tutorialMotor';
import { tutorialState } from '../tutorialState';
import type { DatosExtraccionIdioma, PasoTour } from '../types';
import { esMinimalistaDom, registrarListenerUnicoTour } from './pasosLecturaHelpers';

function cfgExtr(): DatosExtraccionIdioma {
  return DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
}

function obtenerBtnTabConfig(tabId: string): HTMLElement | null {
  if (tabId === 'tab-idioma') {
    const btnIdioma = document.getElementById('tab-idioma-btn');
    if (btnIdioma) return btnIdioma;
  }
  return document.querySelector<HTMLElement>(
    `#modalConfig button[data-tab-target="${tabId}"], #modalConfig button[onclick*="${tabId}"]`
  );
}


function obtenerTargetsOcr(): HTMLElement[] {
  if (esMinimalistaDom()) {
    if (tutorialState.subEtapaZenOCR === 0) return [document.getElementById('btn-zen-menu')].filter((e): e is HTMLElement => Boolean(e));
    if (tutorialState.subEtapaZenOCR === 1) {
      const sum = (document.getElementById('btn-zen-summary-ocr') || document.querySelector('#zen-details-ocr summary')) as HTMLElement | null;
      return sum ? [sum] : [];
    }
    return Array.from(document.querySelectorAll<HTMLElement>('#zen-details-ocr button'));
  }
  if (tutorialState.subEtapaZenOCR <= 1) return [document.getElementById('btn-menu-ocr')].filter((e): e is HTMLElement => Boolean(e));
  return Array.from(document.querySelectorAll<HTMLElement>('#dropdown-ocr-menu button'));
}

function accionOcrZen(): void {
  const panelMenu = document.getElementById('zen-panel-menu');
  if (tutorialState.subEtapaZenOCR >= 1 && panelMenu) {
    panelMenu.classList.add('zen-active');
    panelMenu.style.display = 'flex';
    document.body.classList.add('tour-activo-zen-menu');
  } else {
    document.body.classList.remove('tour-activo-zen-menu');
  }
  if (tutorialState.subEtapaZenOCR === 0) {
    registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
      setTimeout(() => { tutorialState.subEtapaZenOCR = 1; tutorialHooks.renderizarPasoTour(); }, 180);
    });
    return;
  }
  const detailsOcr = document.getElementById('zen-details-ocr') as HTMLDetailsElement | null;
  if (tutorialState.subEtapaZenOCR === 1) {
    if (detailsOcr?.open) { tutorialState.subEtapaZenOCR = 2; tutorialHooks.renderizarPasoTour(); return; }
    const summaryOcr = (document.getElementById('btn-zen-summary-ocr') || document.querySelector('#zen-details-ocr summary')) as HTMLElement | null;
    registrarListenerUnicoTour(summaryOcr, () => {
      setTimeout(() => {
        if (detailsOcr) detailsOcr.open = true;
        tutorialState.subEtapaZenOCR = 2;
        tutorialHooks.renderizarPasoTour();
      }, 120);
    });
    return;
  }
  if (detailsOcr && !detailsOcr.open) detailsOcr.open = true;
}

function accionPaso10s(siguiente: () => void): void {
  tutorialHooks.removerMouseHintPaso3();
  const btnSig = document.getElementById('btn-tour-ocr-siguiente');
  if (btnSig) {
    btnSig.onclick = () => {
      setDetailsOpenTour('zen-details-ocr', false);
      document.getElementById('dropdown-ocr-menu')?.classList.remove('show');
      tutorialState.subEtapaZenDescarga = 1;
      tutorialHooks.detenerAudioTutorial();
      siguiente();
    };
  }
  if (esMinimalistaDom()) { accionOcrZen(); return; }
  const menuOcr = document.getElementById('dropdown-ocr-menu');
  if (tutorialState.subEtapaZenOCR <= 1) {
    registrarListenerUnicoTour(document.getElementById('btn-menu-ocr'), () => {
      setTimeout(() => {
        menuOcr?.classList.add('show');
        tutorialState.subEtapaZenOCR = 2;
        tutorialHooks.renderizarPasoTour();
      }, 120);
    });
  } else {
    menuOcr?.classList.add('show');
  }
}


function crearPasoTabConfig(opts: {
  id: string;
  tabId: string;
  nextTabId?: string;
  tituloKey: string;
  tituloDef: string;
  instKey: string;
  instDef: string;
  detKey: string;
  detDef: string;
}): PasoTour {
  return {
    id: opts.id,
    getTargets: () => {
      asegurarModalConfigAbiertoEnTab(opts.tabId);
      const btn = obtenerBtnTabConfig(opts.tabId);
      return btn ? [btn] : [];
    },
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    getTitulo: () => getTourText(opts.tituloKey, opts.tituloDef),
    getInstruccion: () => getTourText(opts.instKey, opts.instDef),
    getDetalleExtra: () => getTourText(opts.detKey, opts.detDef),
    accionCondicional: (siguiente) => {
      asegurarModalConfigAbiertoEnTab(opts.tabId);
      if (opts.nextTabId) {
        registrarListenerUnicoTour(obtenerBtnTabConfig(opts.nextTabId), () => setTimeout(() => siguiente(), 250));
      }
    },
  };
}

function resaltarControlesModalDescarga(ids: string[]): void {
  const modal = document.getElementById('modal-descarga');
  if (!modal) return;
  modal.querySelectorAll('.tour-spotlight-active').forEach((el) => {
    el.classList.remove('tour-spotlight-active');
  });
  ids.forEach((id) => document.getElementById(id)?.classList.add('tour-spotlight-active'));
}

export const PASOS_HERR_OCR_CONFIG: PasoTour[] = [
  {
    id: 'paso_10s_reconocimiento_ocr',
    animacionId: 'anim-ocr-audiolibro',
    getTargets: obtenerTargetsOcr,
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: () => tutorialState.subEtapaZenOCR === 2,
    getTitulo: () => {
      const lang = detectarIdiomaTutorialActivo();
      if (esMinimalistaDom() && tutorialState.subEtapaZenOCR === 0 && lang === 'es') {
        return '🔍 Menú Principal (Opciones OCR)';
      }
      return cfgExtr().tituloOCR;
    },
    getInstruccion: () => {
      if (detectarIdiomaTutorialActivo() === 'es') {
        if (esMinimalistaDom() && tutorialState.subEtapaZenOCR === 0) {
          return 'Para probarlo en vivo, abre el <b>Menú Principal</b> y entra en <b>Reconocimiento OCR</b>.';
        }
        if (tutorialState.subEtapaZenOCR === 1 || (!esMinimalistaDom() && tutorialState.subEtapaZenOCR === 0)) {
          return esMinimalistaDom()
            ? 'Ahora abre el apartado <b>OCR</b> para ver Auto-OCR, Forzar OCR, escanear por rango o todo, Alta precisión y el selector de alfabeto.'
            : 'Ahora abre el <b>Menú OCR</b> para ver todos los controles en vivo: Auto-OCR, Forzar OCR, escanear por rango o todo el documento, Alta precisión y el selector de idioma o alfabeto.';
        }
      }
      return cfgExtr().instOCR;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="background:var(--ui-hover-bg); border:1px solid var(--ui-hover-ink); color:var(--ui-ink); border-radius:8px; padding:9px 12px; font-size:12px; margin-bottom:10px;">${cfg.detalleOCR}</div><button id="btn-tour-ocr-siguiente" class="btn-tour-accion" style="width:100%; background:var(--ui-control-bg); color:var(--ui-control-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnOCRSiguiente}</button></div>`;
    },
    accionCondicional: accionPaso10s,
  },
  {
    id: 'paso_10t_descargar_audio',
    getTargets: () => [],
    posicion: 'right-panel',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      {
        id: 'cue_m7_vivo_audio',
        palabraClave: 'audio',
        adelantoPct: 0.03,
        fallbackPct: 0,
      },
      {
        id: 'cue_m7_vivo_pdf',
        palabraClave: 'descargar',
        adelantoPct: 0.03,
        fallbackPct: 0.52,
      },
    ],
    onCueChange: (cueId) => {
      if (cueId === 'cue_m7_vivo_audio') {
        cambiarTabModalDescarga('mp3');
        resaltarControlesModalDescarga(['tab-btn-export-mp3', 'modal-voz', 'mp3-corte-modo']);
      } else if (cueId === 'cue_m7_vivo_pdf') {
        cambiarTabModalDescarga('pdf');
        resaltarControlesModalDescarga([
          'tab-btn-export-pdf',
          'pdf-chk-subrayados',
          'pdf-chk-aplanar',
          'pdf-chk-optimizar',
          'pdf-corte-modo',
        ]);
      }
    },
    getTitulo: () => cfgExtr().tituloDescarga,
    getInstruccion: () => cfgExtr().instDescarga,
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="background:var(--ui-hover-bg); border:1px solid var(--ui-hover-ink); color:var(--ui-ink); border-radius:8px; padding:9px 12px; font-size:12px;">${cfg.detalleDescarga}</div></div>`;
    },
    accionCondicional: () => {
      abrirModalDescarga('mp3');
      document.body.classList.add('tour-descarga-abierto');
      resaltarControlesModalDescarga(['tab-btn-export-mp3', 'modal-voz', 'mp3-corte-modo']);
    },
  },
  {
    id: 'paso_11a_abrir_config',
    targetSelector: '#btn-config',
    posicion: 'adaptable-paso-1',
    getTitulo: () => getTourText('tour-paso10-1-titulo', '⚙️ Paso 10.1: Abrir Configuración Avanzada'),
    getInstruccion: () => getTourText('tour-paso10-1-inst', "Para terminar, haz clic en el botón de <b>'Configuración Avanzada' (⚙️)</b> iluminado en azul."),
    getDetalleExtra: () => getTourText('tour-paso10-1-det', '💡 Aquí encontrarás los apartados de <b>Teclado</b>, <b>Audio</b>, <b>Estilo</b>, <b>Rendimiento</b> e <b>Idioma</b>.'),
    accionCondicional: (siguiente) => {
      document.body.classList.remove('tour-config-abierto');
      const modalCfg = document.getElementById('modalConfig');
      if (modalCfg?.style.display === 'flex') modalCfg.style.display = 'none';
      const panelIA = document.getElementById('ia-panel-lateral');
      if (panelIA) panelIA.style.display = 'none';
      registrarListenerUnicoTour(document.getElementById('btn-config'), () => setTimeout(() => siguiente(), 350));
    },
  },
  crearPasoTabConfig({
    id: 'paso_11b_tab_teclado', tabId: 'tab-atajos', nextTabId: 'tab-karaoke',
    tituloKey: 'tour-paso10-2-titulo', tituloDef: '⌨️ Paso 10.2: Pestaña de Teclado (Atajos)',
    instKey: 'tour-paso10-2-inst', instDef: "En el apartado de <b>'Teclado'</b> encontrarás todos los atajos de la aplicación y podrás cambiarlos si lo deseas.",
    detKey: 'tour-paso10-2-det', detDef: '💡 Haz clic sobre cualquier tecla asignada para personalizarla o restablecer el mapeo original.',
  }),
  crearPasoTabConfig({
    id: 'paso_11c_tab_audio', tabId: 'tab-karaoke', nextTabId: 'tab-estilo',
    tituloKey: 'tour-paso10-3-titulo', tituloDef: '🔊 Paso 10.3: Audio, Ecualizador, Clonación y Mezclador',
    instKey: 'tour-paso10-3-inst', instDef: "En el apartado de <b>'Audio'</b> encontrarás el control de volúmenes, <b>Audio Ducking</b> (para atenuar música o videos de fondo), el <b>Ecualizador</b>, la <b>Clonación de voz</b>, el <b>Mezclador de voces</b> (compatible con los modelos <b>Kokoro</b> y <b>Pocket</b>) y la <b>Segmentación</b> de párrafos.<br><br>⏳ <i>Nota:</i> los modelos locales como Kokoro y Pocket son más pesados, por lo que pueden tardar un poco más en generar el audio.",
    detKey: 'tour-paso10-3-det', detDef: '<div style="line-height:1.45;">• <b>🎚️ Volúmenes y Ecualizador:</b> Ajusta la ganancia y frecuencias de la voz.<br>• <b>🧬 Clonación y Mezclador (Kokoro / Pocket):</b> Crea o combina voces (su procesamiento local es más pesado y demora un poco más).<br>• <b>🎧 Audio Ducking y ✂️ Segmentación:</b> Controla multimedia de fondo y saltos de párrafo/sangría.</div>',
  }),
  crearPasoTabConfig({
    id: 'paso_11d_tab_estilo', tabId: 'tab-estilo', nextTabId: 'tab-rendimiento',
    tituloKey: 'tour-paso10-4-titulo', tituloDef: '🎨 Paso 10.4: Pestaña de Estilo y Diseño',
    instKey: 'tour-paso10-4-inst', instDef: "En el apartado de <b>'Estilo'</b> puedes modificar el diseño del lector e incluso personalizar los colores del Karaoke o los botones que aparecen dentro del lector.",
    detKey: 'tour-paso10-4-det', detDef: '💡 Alterna entre el Modo Minimalista o Clásico y activa o desactiva el Modo Noche.',
  }),
  crearPasoTabConfig({
    id: 'paso_11e_tab_rendimiento', tabId: 'tab-rendimiento', nextTabId: 'tab-idioma',
    tituloKey: 'tour-paso10-5-titulo', tituloDef: '⚡ Paso 10.5: Pestaña de Avanzado',
    instKey: 'tour-paso10-5-inst', instDef: "En el apartado de <b>'Avanzado'</b> podrás jugar con los ajustes para mejorar la velocidad de lectura y la experiencia; considera que algunas de estas funciones pueden ser pesadas para tu equipo.",
    detKey: 'tour-paso10-5-det', detDef: '⚠️ Aquí puedes gestionar la precarga en RAM, hilos de CPU y motores de IA u OCR.',
  }),
  crearPasoTabConfig({
    id: 'paso_11f_tab_idioma', tabId: 'tab-idioma',
    tituloKey: 'tour-paso10-6-titulo', tituloDef: '🌐 Paso 10.6: Pestaña de Idioma',
    instKey: 'tour-paso10-6-inst', instDef: "Y en el apartado de <b>'Idioma'</b> podrás seleccionar el idioma de la interfaz.",
    detKey: 'tour-paso10-6-det', detDef: '💡 Puedes cambiar el idioma de la aplicación en cualquier momento con un solo clic.',
  }),
  {
    id: 'paso_12_final',
    targetSelector: 'body',
    sinSpotlightAnim: true,
    posicion: 'center',
    getTitulo: () => getTourText('tour-paso12-final-titulo', '🎉 ¡Tour Completado!'),
    getInstruccion: () => getTourText('tour-paso12-final-inst', "¡Felicidades, has completado el tutorial de LiraLoud! Al pulsar en <b>'Finalizar Tour'</b>, la aplicación se reiniciará limpiamente para que comiences a disfrutar de tus lecturas."),
    getDetalleExtra: () => getTourText('tour-paso12-final-det', '🔄 Todo el entorno de demostración se limpiará automáticamente al finalizar.'),
    accionCondicional: () => {
      document.body.classList.remove('tour-config-abierto');
      const modalCfg = document.getElementById('modalConfig');
      if (modalCfg) modalCfg.style.display = 'none';
    },
  },
];
