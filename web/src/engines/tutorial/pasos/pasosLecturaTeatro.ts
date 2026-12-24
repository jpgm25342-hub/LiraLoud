/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { cerrarTeatro } from '../../../components/teatro/teatroStore';
import { DEMO_TEATRO_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  getTutorialHostWindow,
  setTimeoutTutorial,
  tutorialState,
} from '../tutorialState';
import type { DatosTeatroIdioma, PasoTour } from '../types';
import {
  abrirZenPanelMenuSiCerrado,
  actualizarBurbujaCardTour,
  esMinimalistaDom,
  esPasoActivoTour,
  esperarFinNarracionYEjecutar,
  iniciarMonitorLecturaDemoTour,
  registrarListenerUnicoTour,
  vincularAperturaModalDesdeZenONormal,
} from './pasosLecturaHelpers';

function cfgTeatro(): DatosTeatroIdioma {
  return DEMO_TEATRO_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_TEATRO_POR_IDIOMA.es;
}

function abrirModalTeatroSiCerrado(): void {
  const modal = document.getElementById('modal-teatro');
  if (modal && modal.style.display !== 'flex') {
    const abrir = getTutorialHostWindow()?.abrirTeatro;
    if (typeof abrir === 'function') abrir();
    else modal.style.display = 'flex';
  }
}

function accionPaso9b(siguiente: () => void): void {
  tutorialHooks.cargarDemoTeatro();
  document.body.classList.add('tour-paso-lectura', 'tour-teatro-abierto');
  abrirModalTeatroSiCerrado();

  const cfg = cfgTeatro();
  tutorialHooks.asegurarEstadoTeatroTutorial(false, true);
  const inpPersonaje = document.getElementById('input-personaje') as HTMLInputElement | null;
  const prev = (inpPersonaje?.value || '').trim().replace(/[:.,;]/g, '').toLowerCase();
  if (inpPersonaje && prev !== cfg.actorEjemploSinDosPuntos.toLowerCase()) inpPersonaje.value = '';

  setTimeoutTutorial(() => {
    const pals = getTutorialHostWindow()?.datosPagina?.palabras;
    if (!pals || pals.length === 0) return;
    const targetW = pals.find((p) => p.texto.replace(/[:.,;]/g, '').toLowerCase() === cfg.actorEjemploSinDosPuntos.toLowerCase()) || pals[0];
    if (!targetW?.bbox) return;
    tutorialHooks.posicionarMouseHintEnCoordenadas(
      (targetW.bbox[0] + targetW.bbox[2]) / 2,
      targetW.bbox[1],
      getTourText('tour-paso6-1-badge-mouse', `🖱️ Clic en '${cfg.actorEjemplo}' para capturar`, cfg as unknown as Record<string, unknown>),
      'izquierdo'
    );
  }, 100);

  let completado = false;
  if (tutorialState.intervalPaso6) clearInterval(tutorialState.intervalPaso6);
  tutorialState.intervalPaso6 = setInterval(() => {
    if (!esPasoActivoTour('paso_9b_explicar_dos_puntos')) {
      if (tutorialState.intervalPaso6) clearInterval(tutorialState.intervalPaso6);
      tutorialState.intervalPaso6 = null;
      return;
    }
    const limpio = ((document.getElementById('input-personaje') as HTMLInputElement | null)?.value || '').trim().replace(/[:.,;]/g, '').toLowerCase();
    if (!completado && limpio === cfg.actorEjemploSinDosPuntos.toLowerCase()) {
      completado = true;
      if (tutorialState.intervalPaso6) clearInterval(tutorialState.intervalPaso6);
      tutorialState.intervalPaso6 = null;
      tutorialHooks.removerMouseHintPaso3();
      esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_9b_explicar_dos_puntos'), siguiente, 120);
    }
  }, 80);
}

function vincularCierreSub1Paso9c(siguiente: () => void): void {
  tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
  const modalTeatro = document.getElementById('modal-teatro');
  const btnListo = document.querySelector<HTMLElement>('.btn-listo-teatro');
  const btnCerrar = document.querySelector<HTMLElement>('#modal-teatro .btn-cerrar-x');
  let yaCerrado = false;
  const avanzar = (): void => {
    if (yaCerrado) return;
    yaCerrado = true;
    tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
    cerrarTeatro();
    if (modalTeatro) modalTeatro.style.display = 'none';
    esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_9c_asignar_voz_teatro'), siguiente, 100);
  };
  registrarListenerUnicoTour(btnListo, avanzar);
  btnCerrar?.addEventListener('click', avanzar, { once: true });
  if (modalTeatro?.style.display === 'none') avanzar();
  else modalTeatro?.addEventListener('click', (e) => { if (e.target === modalTeatro) setTimeout(avanzar, 50); }, { once: true });
}

function accionPaso9c(siguiente: () => void): void {
  tutorialHooks.removerMouseHintPaso3();
  document.body.classList.add('tour-paso-lectura', 'tour-teatro-abierto');
  const langIso = detectarIdiomaTutorialActivo();
  const cfg = cfgTeatro();
  const { vozPersonaje } = tutorialHooks.obtenerParVocesTeatroTutorial(langIso);

  if (tutorialState.subEtapaPaso9c === 0) {
    abrirModalTeatroSiCerrado();
    tutorialHooks.asegurarEstadoTeatroTutorial(false, true);
    const inp = document.getElementById('input-personaje') as HTMLInputElement | null;
    if (inp && inp.value !== cfg.actorEjemplo) inp.value = cfg.actorEjemplo;
    const selVoz = document.getElementById('select-voz-teatro') as HTMLSelectElement | null;
    if (selVoz && vozPersonaje) selVoz.value = vozPersonaje;

    registrarListenerUnicoTour(document.querySelector<HTMLElement>('.btn-guardar-actor'), () => {
      if (inp) inp.value = cfg.actorEjemplo;
      setTimeout(() => {
        tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
        tutorialState.subEtapaPaso9c = 1;
        tutorialHooks.renderizarPasoTour();
      }, 150);
    });

    const onCerrarDirecto = (): void => {
      if (tutorialState.subEtapaPaso9c !== 0 || !esPasoActivoTour('paso_9c_asignar_voz_teatro')) return;
      tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
      const m = document.getElementById('modal-teatro');
      if (m) m.style.display = 'none';
      setTimeout(() => siguiente(), 150);
    };
    document.querySelector('#modal-teatro .btn-cerrar-x')?.addEventListener('click', onCerrarDirecto, { once: true });
    document.querySelector('.btn-listo-teatro')?.addEventListener('click', onCerrarDirecto, { once: true });
    return;
  }
  vincularCierreSub1Paso9c(siguiente);
}

function accionPaso9d(siguiente: () => void): void {
  const modalTeatro = document.getElementById('modal-teatro');
  if (modalTeatro) modalTeatro.style.display = 'none';
  document.body.classList.remove('tour-teatro-abierto');
  document.body.classList.add('tour-paso-lectura');

  const cfg = cfgTeatro();
  tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
  tutorialHooks.cargarDemoTeatro();

  setTimeoutTutorial(() => {
    tutorialHooks.cargarDemoTeatro();
    const pals = getTutorialHostWindow()?.datosPagina?.palabras;
    const firstW = pals?.[1] || pals?.[0];
    if (firstW?.bbox) {
      tutorialHooks.posicionarMouseHintEnCoordenadas(
        (firstW.bbox[0] + firstW.bbox[2]) / 2,
        firstW.bbox[1],
        getTourText('tour-paso6-3-badge-mouse', '🖱️ Clic aquí para probar las voces del elenco'),
        'izquierdo'
      );
    }
  }, 60);

  let vioSegunda = false;
  iniciarMonitorLecturaDemoTour({
    pasoId: 'paso_9d_probar_teatro',
    intervalKey: 'intervalPaso6',
    minTicksLeyendo: 4,
    getUmbralSilencio: () => (vioSegunda ? 3 : 6),
    onRestaurarSiVacio: () => tutorialHooks.cargarDemoTeatro(),
    onPrimerTickLectura: () => tutorialHooks.removerMouseHintPaso3(),
    onTickLectura: () => {
      const idx = getTutorialHostWindow()?.indiceOracion ?? 0;
      if (idx >= 1) vioSegunda = true;
      const actorActual = idx >= 1 ? cfg.actorEjemplo : cfg.actorPreRegistrado;
      actualizarBurbujaCardTour(`<span style="color:var(--ui-hover-ink); font-weight:bold;">🎭 ¡Modo Teatro en acción!</span><br>🎙️ <b>Hablando ahora:</b> <code>${actorActual}</code><br>✨ <i>Nota cómo el cambio de voz ocurre automáticamente al detectar los dos puntos (:).</i>`);
    },
    onCompletado: () => {
      tutorialHooks.removerMouseHintPaso3();
      setTimeout(() => siguiente(), 500);
    },
  });
}

export const PASOS_LECTURA_TEATRO: PasoTour[] = [
  {
    id: 'paso_9a_abrir_teatro',
    getTargets: () => {
      if (esMinimalistaDom()) {
        if (tutorialState.subEtapaZenTeatro === 0) {
          const btn = document.getElementById('btn-zen-menu');
          return btn ? [btn] : [];
        }
        abrirZenPanelMenuSiCerrado();
        const btnT = document.getElementById('btn-zen-teatro');
        return btnT ? [btnT] : [];
      }
      const btn = document.getElementById('btn-teatro');
      return btn ? [btn] : [];
    },
    posicion: 'adaptable-paso-1',
    getTitulo: () => getTourText('tour-paso6-titulo', 'Abrir Modo Teatro'),
    getInstruccion: () => {
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenTeatro === 0
          ? getTourText('tour-paso6-zen-menu', '¡Excelente! Ahora conozcamos el Modo Teatro, ideal para asignar distintas voces a los personajes de una obra o novela.<br><br>👉 Haz clic en el <b>Menú Principal (☰)</b>.')
          : getTourText('tour-paso6-zen-teatro', "Haz clic en el botón <b>'Teatro'</b> iluminado en azul.");
      }
      return getTourText('tour-paso6-instruccion', "¡Excelente! Ahora conozcamos el Modo Teatro, ideal para asignar distintas voces a los personajes de una obra o novela.<br><br>👉 Haz clic en el botón <b>'Teatro'</b> iluminado en azul.");
    },
    getDetalleExtra: () => getTourText('tour-paso6-detalle', 'Permite asignar una voz diferente a cada personaje de un cuento, novela o guión teatral para que LiraLoud alterne las voces automáticamente.'),
    accionCondicional: (siguiente) => {
      document.body.classList.remove('tour-paso-lectura', 'tour-teatro-abierto');
      tutorialHooks.cargarDemoTeatro();
      tutorialHooks.asegurarEstadoTeatroTutorial(false, true);
      const inp = document.getElementById('input-personaje') as HTMLInputElement | null;
      if (inp) inp.value = '';
      vincularAperturaModalDesdeZenONormal({
        esSubEtapaMenu: tutorialState.subEtapaZenTeatro === 0,
        onAbrirMenuZen: () => { tutorialState.subEtapaZenTeatro = 1; tutorialHooks.renderizarPasoTour(); },
        btnZenId: 'btn-zen-teatro',
        btnZenSelector: '#btn-zen-teatro',
        btnNormalId: 'btn-teatro',
        onAbrirModal: () => setTimeout(() => siguiente(), 60),
      });
    },
  },
  {
    id: 'paso_9b_explicar_dos_puntos',
    getTargets: () => {
      const el = document.getElementById('input-personaje') || document.getElementById('panel-teatro');
      return el ? [el] : [];
    },
    posicion: 'right-panel',
    getTitulo: () => getTourText('tour-paso6-1-titulo', 'Capturar personaje en pantalla'),
    getInstruccion: () => {
      const cfg = cfgTeatro();
      return getTourText('tour-paso6-1-instruccion', `El Modo Teatro te permite cambiar la voz conforme lees para que LiraLoud detecte automáticamente un cambio de voz cuando un nombre va seguido de dos puntos (<code>:</code>). Para escoger el cambio de voces, haz clic sobre <code>${cfg.actorEjemplo}</code> en el documento para capturarlo.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () => {
      const cfg = cfgTeatro();
      return getTourText('tour-paso6-1-detalle', `💡 <i>Nota cómo <b>${cfg.actorPreRegistrado}</b> ya está registrado en tu elenco. LiraLoud usa los dos puntos (<code>:</code>) como disparador para cambiar de voz automáticamente.</i>`, cfg as unknown as Record<string, unknown>);
    },
    botonDemoExtra: {
      getTexto: () => {
        const cfg = cfgTeatro();
        return getTourText('tour-paso6-1-btn-auto', `⚡ Capturar "${cfg.actorEjemplo}" automáticamente`, cfg as unknown as Record<string, unknown>);
      },
      accion: () => {
        const inp = document.getElementById('input-personaje') as HTMLInputElement | null;
        if (inp) {
          inp.value = cfgTeatro().actorEjemplo;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      },
    },
    accionCondicional: accionPaso9b,
  },
  {
    id: 'paso_9c_asignar_voz_teatro',
    getTargets: () => {
      if (tutorialState.subEtapaPaso9c === 0) {
        return [document.getElementById('select-voz-teatro'), document.querySelector<HTMLElement>('.btn-guardar-actor')].filter((e): e is HTMLElement => Boolean(e));
      }
      return [
        document.getElementById('chk-teatro-global'),
        document.querySelector<HTMLElement>('.btn-listo-teatro'),
        document.querySelector<HTMLElement>('#modal-teatro .btn-cerrar-x'),
      ].filter((e): e is HTMLElement => Boolean(e));
    },
    posicion: 'right-panel',
    getTitulo: () => tutorialState.subEtapaPaso9c === 0
      ? getTourText('tour-paso6-2-titulo', 'Elegir voz y guardar personaje')
      : getTourText('tour-paso6-2-titulo-b', '✅ ¡Personaje Guardado! Cierra el Panel'),
    getInstruccion: () => {
      const cfg = cfgTeatro();
      return tutorialState.subEtapaPaso9c === 0
        ? getTourText('tour-paso6-2-instruccion', `Elige una voz diferente para <code>${cfg.actorEjemploSinDosPuntos}</code> en el selector y pulsa <b>'Agregar'</b> (<b>'Guardar Personaje'</b>) para integrarlo al elenco.`, cfg as unknown as Record<string, unknown>)
        : getTourText('tour-paso6-2-instruccion-b', "¡Listo! Ahora haz clic en <b>'Listo'</b> o en la <b>'✕'</b> para ir a la prueba final.");
    },
    getDetalleExtra: () => {
      if (tutorialState.subEtapaPaso9c === 0) {
        return getTourText('tour-paso6-2-detalle', "💡 <i>Al pulsar 'Guardar Personaje', LiraLoud vincula ese nombre terminado en dos puntos (:) con la voz elegida.</i>");
      }
      const cfg = cfgTeatro();
      return `<div style="line-height:1.45;"><b>🎭 ${getTourText('tour-teatro-elenco-listo', 'Elenco Activo Listo:')}</b><br>🗣️ <b>${cfg.actorPreRegistrado}</b> ➔ ${getTourText('tour-teatro-voz-narracion', 'Voz 1 (Narración)')}<br>🗣️ <b>${cfg.actorEjemplo}</b> ➔ ${getTourText('tour-teatro-voz-personaje', 'Voz 2 (Personaje)')}<br>✨ <i>${getTourText('tour-teatro-ocultar-nombre', 'LiraLoud ocultará el nombre en el audio y cambiará de actor automáticamente.')}</i></div>`;
    },
    accionCondicional: accionPaso9c,
  },
  {
    id: 'paso_9d_probar_teatro',
    targetSelector: '#visor-container',
    posicion: 'top-right',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso6-3-titulo', 'Prueba final en Modo Teatro'),
    getInstruccion: () => {
      const cfg = cfgTeatro();
      return getTourText('tour-paso6-3-instruccion', `Ahora haz clic en el primer diálogo del documento y escucha cómo LiraLoud alterna automáticamente las voces entre el Narrador y <code>${cfg.actorEjemploSinDosPuntos}</code>.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () => {
      const cfg = cfgTeatro();
      return `<div style="line-height:1.45;">🎬 <b>Línea 1 (${cfg.actorPreRegistrado}):</b> <i>"${cfg.lineas[0].replace(/^[^:]+:\s*/, '')}"</i><br>🎭 <b>Línea 2 (${cfg.actorEjemplo}):</b> <span style="color:var(--ui-hover-ink); font-weight:600;">"${cfg.lineas[1].replace(/^[^:]+:\s*/, '')}"</span></div>`;
    },
    accionCondicional: accionPaso9d,
  },
];
