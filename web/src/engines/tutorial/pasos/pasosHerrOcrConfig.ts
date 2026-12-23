/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  asegurarModalConfigAbiertoEnTab,
  ocultarPanelZenTour,
  setDetailsOpenTour,
} from '../tutorialMotor';
import { getTutorialHostWindow, tutorialState } from '../tutorialState';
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

function esMenuZenVisible(): boolean {
  const pm = document.getElementById('zen-panel-menu');
  if (!pm) return false;
  return pm.classList.contains('zen-active') || pm.style.display === 'flex' || pm.style.display === 'block';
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

function accionPaso10t(siguiente: () => void): void {
  tutorialHooks.removerMouseHintPaso3();
  setDetailsOpenTour('zen-details-ocr', false);
  const esMin = esMinimalistaDom();

  if (esMin) {
    const panelMenu = document.getElementById('zen-panel-menu');
    if (panelMenu) {
      tutorialState.subEtapaZenDescarga = 1;
      panelMenu.classList.add('zen-active');
      panelMenu.style.display = 'flex';
      document.body.classList.add('tour-activo-zen-menu');
      document.getElementById('btn-zen-descarga-mp3')?.classList.add('tour-spotlight-active');
    }
  }

  const cerrarYContinuar = (): void => {
    getTutorialHostWindow()?.cerrarModalDescarga?.();
    const modal = document.getElementById('modal-descarga');
    if (modal) modal.style.display = 'none';
    ocultarPanelZenTour('zen-panel-menu');
    document.body.classList.remove('tour-activo-zen-menu');
    tutorialHooks.detenerAudioTutorial();
    siguiente();
  };

  const btnSig = document.getElementById('btn-tour-descarga-siguiente');
  if (btnSig) btnSig.onclick = cerrarYContinuar;
  const btnProbar = document.getElementById('btn-tour-descarga-probar');
  if (btnProbar) btnProbar.onclick = () => { getTutorialHostWindow()?.abrirModalDescarga?.(); };

  const abrirTrasClic = (): void => { setTimeout(() => { getTutorialHostWindow()?.abrirModalDescarga?.(); }, 80); };
  if (esMin && tutorialState.subEtapaZenDescarga === 0) {
    registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
      setTimeout(() => { tutorialState.subEtapaZenDescarga = 1; tutorialHooks.renderizarPasoTour(); }, 180);
    });
  } else {
    document.getElementById(esMin ? 'btn-zen-descarga-mp3' : 'btn-abrir-descarga')?.addEventListener('click', abrirTrasClic);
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
        return '🔍 Paso 9.8: Menú Principal (Opciones OCR)';
      }
      return cfgExtr().tituloOCR;
    },
    getInstruccion: () => {
      if (detectarIdiomaTutorialActivo() === 'es') {
        if (esMinimalistaDom() && tutorialState.subEtapaZenOCR === 0) {
          return 'El reconocimiento OCR permite convertir las páginas que sean imágenes para que se transformen en texto legible. Para verlo, haz clic en el <b>Menú Principal (☰)</b> iluminado en azul.';
        }
        if (tutorialState.subEtapaZenOCR === 1 || (!esMinimalistaDom() && tutorialState.subEtapaZenOCR === 0)) {
          return esMinimalistaDom()
            ? "Ahora haz clic en el apartado de <b>'OCR'</b> iluminado en azul para desplegar sus funciones."
            : "El reconocimiento OCR permite convertir las páginas que sean imágenes para que se transformen en texto legible. Haz clic en el botón de <b>'OCR'</b> iluminado en azul para desplegar sus funciones.";
        }
      }
      return cfgExtr().instOCR;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="background:var(--ui-hover-bg); border:1px solid var(--ui-hover-ink); color:var(--ui-ink); border-radius:8px; padding:9px 12px; font-size:12px; margin-bottom:10px;"><div style="font-weight:bold; color:var(--ui-hover-ink); margin-bottom:4px;">⚡ ¿Cómo funciona el Auto-OCR?</div><div>Si abres un documento con páginas escaneadas o imágenes sin texto, LiraLoud activa <b>RapidOCR</b> automáticamente en segundo plano para que puedas leerlas con voz sin configurar nada.</div></div><div style="font-size:12px; margin-bottom:10px;">• <b>Forzar OCR:</b> Reconoce la página actual si el texto no fue detectado al inicio.<br>• <b>Rango / Todo:</b> Escanea paquetes de páginas o el libro completo en lote.</div><button id="btn-tour-ocr-siguiente" class="btn-tour-accion" style="width:100%; background:var(--ui-control-bg); color:var(--ui-control-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnOCRSiguiente}</button></div>`;
    },
    accionCondicional: accionPaso10s,
  },
  {
    id: 'paso_10t_descargar_audio',
    animacionId: 'anim-ocr-audiolibro',
    getTargets: () => {
      if (esMinimalistaDom()) {
        const id = tutorialState.subEtapaZenDescarga === 0 && !esMenuZenVisible() ? 'btn-zen-menu' : 'btn-zen-descarga-mp3';
        const el = document.getElementById(id);
        return el ? [el] : [];
      }
      const btn = document.getElementById('btn-abrir-descarga');
      return btn ? [btn] : [];
    },
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: () => !esMinimalistaDom() || tutorialState.subEtapaZenDescarga === 1 || esMenuZenVisible(),
    getTitulo: () => {
      if (esMinimalistaDom() && tutorialState.subEtapaZenDescarga === 0 && !esMenuZenVisible() && detectarIdiomaTutorialActivo() === 'es') {
        return '🎙️ Paso 9.9: Menú Principal (Descargar Audio)';
      }
      return cfgExtr().tituloDescarga;
    },
    getInstruccion: () => {
      if (esMinimalistaDom() && tutorialState.subEtapaZenDescarga === 0 && !esMenuZenVisible()) {
        return 'Y si deseas escuchar tu lectura en otro dispositivo, abre el <b>Menú Principal (☰)</b> iluminado en azul para localizar el botón de descarga.';
      }
      return cfgExtr().instDescarga;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="background:var(--ui-hover-bg); border:1px solid var(--ui-hover-ink); color:var(--ui-ink); border-radius:8px; padding:9px 12px; font-size:12px; margin-bottom:10px;"><div style="font-weight:bold; color:var(--ui-hover-ink); margin-bottom:4px;">🎧 Estudia sin conexión y sin pantallas</div><div>Puedes generar archivos <b>MP3</b> o <b>WAV</b> de una página, un rango seleccionado o el libro completo, conservando exactamente la voz de estudio, velocidad y pausas elegidas.</div></div><button id="btn-tour-descarga-probar" class="btn-tour-accion" style="width:100%; margin-bottom:8px; background:var(--ui-control-bg); color:var(--ui-control-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">🎙️ Previsualizar Ventana de Exportación</button><button id="btn-tour-descarga-siguiente" class="btn-tour-accion" style="width:100%; background:var(--ui-active-bg); color:var(--ui-active-ink); border:none; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnDescargaContinuar}</button></div>`;
    },
    accionCondicional: accionPaso10t,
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
