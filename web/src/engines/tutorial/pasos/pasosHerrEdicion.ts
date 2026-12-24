/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_EXTRACCION_POR_IDIOMA, DEMO_TRADUCCION_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import { ocultarPanelZenTour, setDetailsOpenTour } from '../tutorialMotor';
import {
  esTutorialActivo,
  getTutorialHostWindow,
  setTimeoutTutorial,
  syncTutorialLegacy,
  tutorialState,
} from '../tutorialState';
import type { DatosExtraccionIdioma, DatosTraduccionIdioma, PasoTour } from '../types';
import {
  actualizarBurbujaCardTour,
  esMinimalistaDom,
  esPasoActivoTour,
  iniciarMonitorLecturaDemoTour,
  registrarListenerUnicoTour,
  setBotonSiguienteHabilitadoTour,
} from './pasosLecturaHelpers';

function cfgTrad(): DatosTraduccionIdioma {
  return DEMO_TRADUCCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_TRADUCCION_POR_IDIOMA.es;
}

function cfgExtr(): DatosExtraccionIdioma {
  return DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
}

function accionPaso10k(siguiente: () => void): void {
  document.body.classList.remove('tour-traductor-abierto', 'tour-ia-abierto');
  setDetailsOpenTour('details-traduccion-main', false);
  setDetailsOpenTour('zen-details-traduccion', false);
  if (!esTutorialActivo()) ocultarPanelZenTour('zen-panel-menu');
  document.body.classList.add('tour-paso-lectura');

  const cfg = cfgTrad();
  tutorialHooks.cargarDemoTraduccion();
  setTimeoutTutorial(() => {
    tutorialHooks.cargarDemoTraduccion();
    const firstW = getTutorialHostWindow()?.datosPagina?.palabras?.[0];
    if (firstW?.bbox) {
      tutorialHooks.posicionarMouseHintEnCoordenadas((firstW.bbox[0] + firstW.bbox[2]) / 2, firstW.bbox[1], cfg.badgeMouse, 'izquierdo');
    }
  }, 60);

  const btnProbar = document.getElementById('btn-tour-probar-traduccion');
  if (btnProbar) {
    btnProbar.onclick = () => {
      tutorialHooks.detenerAudioTutorial();
      tutorialHooks.removerMouseHintPaso3();
      const win = getTutorialHostWindow() as (Record<string, unknown> | null);
      if (typeof win?.reproducirSecuencia === 'function') (win.reproducirSecuencia as (i: number) => void)(0);
    };
  }

  const avanzar = (): void => {
    tutorialHooks.configurarTraduccionTutorial(false);
    getTutorialHostWindow()?.limpiarSubtitulosTraduccion?.();
    siguiente();
  };
  const finalizar = (): void => {
    tutorialHooks.removerMouseHintPaso3();
    actualizarBurbujaCardTour(`<div>${cfg.exito}</div><button id="btn-tour-trad-continuar" class="btn-tour-accion tour-btn tour-btn-primary" style="margin-top:10px; width:100%; border:none; padding:8px 12px; border-radius:var(--ui-radius-sm, 6px); font-weight:600; cursor:pointer;">${getTourText('tour-btn-siguiente', 'Siguiente')} ➔</button>`);
    const btnCont = document.getElementById('btn-tour-trad-continuar');
    if (btnCont) btnCont.onclick = avanzar;
    setBotonSiguienteHabilitadoTour(true);
    setTimeoutTutorial(() => { if (esPasoActivoTour('paso_10k_probar_traductor')) avanzar(); }, 700);
  };

  iniciarMonitorLecturaDemoTour({
    pasoId: 'paso_10k_probar_traductor',
    intervalKey: 'intervalPasoTraductor',
    minTicksLeyendo: 4,
    getUmbralSilencio: () => 4,
    onRestaurarSiVacio: () => tutorialHooks.cargarDemoTraduccion(),
    onPrimerTickLectura: () => { tutorialHooks.detenerAudioTutorial(); tutorialHooks.removerMouseHintPaso3(); },
    onTickLectura: () => actualizarBurbujaCardTour(`<span style="color:var(--ui-hover-ink); font-weight:bold;">🌐 ${getTourText('tour-trad-vivo-leyendo', '¡Traduciendo y Leyendo en Vivo!')}</span><br>📄 <b>${getTourText('tour-trad-vivo-original', 'Original:')}</b> <i>"${cfg.textoDoc}"</i><br>🔊 <b>${getTourText('tour-trad-vivo-traduccion', 'Traducción:')}</b> <span style="color:var(--ui-success); font-weight:bold;">"${cfg.textoTraducido}"</span>`),
    onCompletado: finalizar,
  });
}

interface ConfigPasoSubrayado {
  hexColor: string;
  nombreColor: 'azul' | 'rosa';
  oracionIdx: number;
  btnId: string;
  labelSwatch: string;
  getSub: () => number;
  setSub: (v: number) => void;
  getBadge: (cfg: DatosExtraccionIdioma) => string;
}

function obtenerTargetsSubrayadoZen(sub: number, hexColor: string): HTMLElement[] {
  const det = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
  const sum = document.getElementById('btn-zen-summary-edicion');
  if (sub === 0 && !det?.open) return sum ? [sum] : [];
  if (sub <= 1) {
    const sw = document.querySelector<HTMLElement>(`.zen-color-swatch[data-color="${hexColor}"]`) || sum;
    return sw ? [sw] : [];
  }
  return [];
}

function obtenerTargetsSubrayado(sub: number, hexColor: string, fallbackNormalId: string): HTMLElement[] {
  if (esMinimalistaDom()) return obtenerTargetsSubrayadoZen(sub, hexColor);
  if (sub === 0) {
    const el = document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight');
    return el ? [el] : [];
  }
  if (sub === 1) {
    const sw = document.querySelector<HTMLElement>(`.color-option[data-color="${hexColor}"]`) || document.getElementById(fallbackNormalId);
    return sw ? [sw] : [];
  }
  return [];
}

function vincularSub0Subrayado(opts: ConfigPasoSubrayado, detZen: HTMLDetailsElement | null): void {
  const esMin = esMinimalistaDom();
  const paletteBtn = (esMin
    ? (document.getElementById('btn-zen-summary-edicion') || document.querySelector('#zen-details-edicion-bar summary'))
    : (document.getElementById('color-dropdown-btn') || document.getElementById('group-highlight'))) as HTMLElement | null;
  if (paletteBtn) tutorialHooks.posicionarMouseHintEnElemento(paletteBtn, getTourText('tour-hint-abrir-edicion', 'Abre las Herramientas de Edición'));

  if (!esMin) {
    registrarListenerUnicoTour(paletteBtn, () => {
      setTimeout(() => { opts.setSub(1); tutorialHooks.renderizarPasoTour(); }, 120);
    });
    return;
  }
  const avanzar = (): void => {
    if (opts.getSub() !== 0) return;
    detZen?.removeEventListener('toggle', onToggle);
    paletteBtn?.removeEventListener('click', onClickSum);
    setTimeout(() => {
      if (opts.getSub() !== 0) return;
      if (detZen) detZen.open = true;
      opts.setSub(1);
      tutorialHooks.renderizarPasoTour();
    }, 80);
  };
  const onToggle = (): void => { if (detZen?.open) avanzar(); };
  const onClickSum = (): void => avanzar();
  detZen?.addEventListener('toggle', onToggle);
  paletteBtn?.addEventListener('click', onClickSum, { once: true });
}

function activarSub1Subrayado(opts: ConfigPasoSubrayado, esMin: boolean, detZen: HTMLDetailsElement | null): void {
  if (esMin && detZen && !detZen.open) detZen.open = true;
  const selector = esMin ? `.zen-color-swatch[data-color="${opts.hexColor}"]` : `.color-option[data-color="${opts.hexColor}"]`;
  const swatch = document.querySelector<HTMLElement>(selector);
  if (!swatch) return;
  swatch.classList.add('tour-spotlight-active');
  tutorialHooks.posicionarMouseHintEnElemento(swatch, opts.labelSwatch);
  swatch.addEventListener('click', () => {
    if (opts.getSub() < 2) { opts.setSub(2); tutorialHooks.renderizarPasoTour(); }
  }, { once: true });
}

function activarSub2Subrayado(opts: ConfigPasoSubrayado, cfg: DatosExtraccionIdioma): void {
  tutorialHooks.quitarResaltadoTour();
  const or = getTutorialHostWindow()?.datosPagina?.oraciones?.[opts.oracionIdx];
  if (or?.rects?.[0]) {
    tutorialHooks.posicionarMouseHintEnCoordenadas((or.rects[0][0] + or.rects[0][2]) / 2, or.rects[0][1], opts.getBadge(cfg), 'izquierdo');
  }
}

function ejecutarAccionSubrayado(opts: ConfigPasoSubrayado, siguiente: () => void): void {
  const cfg = cfgExtr();
  const esMin = esMinimalistaDom();
  const detZen = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
  if (esMin && detZen?.open && opts.getSub() === 0) opts.setSub(1);

  if (opts.getSub() === 0) vincularSub0Subrayado(opts, detZen);
  else if (opts.getSub() === 1) activarSub1Subrayado(opts, esMin, detZen);
  else activarSub2Subrayado(opts, cfg);

  syncTutorialLegacy({
    onColorSubrayadorCambiado: (colorHex: string) => {
      if (colorHex === opts.hexColor && opts.getSub() < 2) { opts.setSub(2); tutorialHooks.renderizarPasoTour(); }
    },
    onTrazoSubrayadoTutorial: () => {
      tutorialHooks.removerMouseHintPaso3();
      tutorialHooks.simularSubrayadoDemo(opts.nombreColor, siguiente);
    },
  });

  const btn = document.getElementById(opts.btnId);
  if (btn) {
    btn.onclick = () => {
      tutorialHooks.removerMouseHintPaso3();
      tutorialHooks.simularSubrayadoDemo(opts.nombreColor, siguiente);
    };
  }
}

export const PASOS_HERR_EDICION: PasoTour[] = [
  {
    id: 'paso_10k_probar_traductor',
    targetSelector: '#visor-container',
    posicion: 'top-right',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-traductor-demo-titulo', cfgTrad().tituloPaso2),
    getInstruccion: () => getTourText('tour-traductor-demo-instruccion', cfgTrad().instPaso2),
    getDetalleExtra: () => {
      const cfg = cfgTrad();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detallePaso2}</div><button id="btn-tour-probar-traduccion" class="btn-tour-accion tour-btn tour-btn-primary" style="margin-top:6px; width:100%; border:none; padding:8px 12px; border-radius:var(--ui-radius-sm, 6px); font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnDemo}</button></div>`;
    },
    accionCondicional: accionPaso10k,
  },
  {
    id: 'paso_10l_subrayar_azul',
    targetSelector: '#btn-zen-summary-edicion, #group-highlight, #btn-highlight',
    getTargets: () => obtenerTargetsSubrayado(tutorialState.subEtapaEdicionAzul, '#00FFFF', 'btn-highlight'),
    posicion: 'adaptable-paso-1',
    getTitulo: () => cfgExtr().tituloSubrayadoAzul,
    getInstruccion: () => {
      const lang = detectarIdiomaTutorialActivo();
      if (lang === 'es') {
        if (tutorialState.subEtapaEdicionAzul === 0) return "La primera función que probaremos es el marcatextos; empezaremos marcando la primera oración. Para eso, abre el botón de <b>'Herramientas de Edición'</b> resaltado.";
        if (tutorialState.subEtapaEdicionAzul === 1) return 'Ahora selecciona el color <b>Azul</b> en la paleta.';
        return 'Ahora arrastra el cursor sobre la primera oración para subrayarla.';
      }
      return cfgExtr().instSubrayadoAzul;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleSubrayadoAzul}</div><button id="btn-tour-subrayar-azul" class="btn-tour-accion tour-btn tour-btn-primary" style="margin-top:6px; width:100%; border:none; padding:8px 12px; border-radius:var(--ui-radius-sm, 6px); font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnSubrayarAzul}</button></div>`;
    },
    accionCondicional: (siguiente) => {
      document.body.classList.remove('tour-traductor-abierto', 'tour-ia-abierto');
      document.body.classList.add('tour-paso-lectura');
      tutorialHooks.activarMocksTutorialExtraccion();
      tutorialState.demoSubrayadoAzulHecho = false;
      tutorialState.demoSubrayadoRosaHecho = false;
      tutorialState.demoSubrayados = [];
      tutorialState.demoCapturas = [];
      syncTutorialLegacy({ demoSubrayadosTutorial: [], demoCapturasTutorial: [] });
      tutorialHooks.cargarDemoExtraccion(false, false);
      ejecutarAccionSubrayado({
        hexColor: '#00FFFF', nombreColor: 'azul', oracionIdx: 0, btnId: 'btn-tour-subrayar-azul',
        labelSwatch: getTourText('tour-hint-color-azul', 'Selecciona el color Azul'),
        getSub: () => tutorialState.subEtapaEdicionAzul,
        setSub: (v) => { tutorialState.subEtapaEdicionAzul = v; },
        getBadge: (c) => c.badgeMouseAzul,
      }, siguiente);
    },
  },
  {
    id: 'paso_10m_subrayar_rosa',
    targetSelector: '#btn-zen-summary-edicion, #color-dropdown-btn, #group-highlight',
    getTargets: () => obtenerTargetsSubrayado(tutorialState.subEtapaEdicionRosa, '#FF00FF', 'color-dropdown-btn'),
    posicion: 'adaptable-paso-1',
    getTitulo: () => cfgExtr().tituloSubrayadoRosa,
    getInstruccion: () => {
      const lang = detectarIdiomaTutorialActivo();
      if (lang === 'es') {
        if (tutorialState.subEtapaEdicionRosa === 0) return "Ahora marquemos con el color rosa. Abre de nuevo las <b>'Herramientas de Edición'</b> resaltadas.";
        if (tutorialState.subEtapaEdicionRosa === 1) return 'Selecciona el color <b>Rosa</b> en la paleta.';
        return 'Ahora subraya la segunda oración del documento.';
      }
      return cfgExtr().instSubrayadoRosa;
    },
    getDetalleExtra: () => {
      const cfg = cfgExtr();
      return `<div style="line-height:1.45;"><div style="margin-bottom:8px;">${cfg.detalleSubrayadoRosa}</div><button id="btn-tour-subrayar-rosa" class="btn-tour-accion tour-btn tour-btn-primary" style="margin-top:6px; width:100%; border:none; padding:8px 12px; border-radius:var(--ui-radius-sm, 6px); font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:8px;">${cfg.btnSubrayarRosa}</button></div>`;
    },
    accionCondicional: (siguiente) => {
      document.body.classList.add('tour-paso-lectura');
      tutorialHooks.cargarDemoExtraccion(true, false);
      ejecutarAccionSubrayado({
        hexColor: '#FF00FF', nombreColor: 'rosa', oracionIdx: 1, btnId: 'btn-tour-subrayar-rosa',
        labelSwatch: getTourText('tour-hint-color-rosa', 'Selecciona el color Rosa'),
        getSub: () => tutorialState.subEtapaEdicionRosa,
        setSub: (v) => { tutorialState.subEtapaEdicionRosa = v; },
        getBadge: (c) => c.badgeMouseRosa,
      }, siguiente);
    },
  },
];
