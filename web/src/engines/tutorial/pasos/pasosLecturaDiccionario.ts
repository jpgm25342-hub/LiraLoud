/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { cerrarDiccionario } from '../../../components/diccionario/diccionarioStore';
import { DEMO_ABREVIATURAS_POR_IDIOMA } from '../datos';
import { detectarIdiomaTutorialActivo, getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import {
  getTutorialHostWindow,
  setTimeoutTutorial,
  tutorialState,
} from '../tutorialState';
import type { DatosAbreviaturasIdioma, PasoTour } from '../types';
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

function cfgAbrev(): DatosAbreviaturasIdioma {
  return DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
}

function abrirModalDiccionarioSiCerrado(): void {
  const modal = document.getElementById('modal-diccionario');
  if (modal && modal.style.display !== 'flex') {
    const abrir = getTutorialHostWindow()?.abrirDiccionario;
    if (typeof abrir === 'function') abrir();
    else modal.style.display = 'flex';
  }
}

function posicionarHintSobrePalabraAbrev(sigla: string, badge: string): void {
  const pals = getTutorialHostWindow()?.datosPagina?.palabras;
  if (!pals || pals.length === 0) return;
  const targetW = pals.find((p) => p.texto.replace(/[.,;:]/g, '').toLowerCase() === sigla.toLowerCase()) || pals[3] || pals[0];
  if (!targetW?.bbox) return;
  tutorialHooks.posicionarMouseHintEnCoordenadas((targetW.bbox[0] + targetW.bbox[2]) / 2, targetW.bbox[1], badge, 'izquierdo');
}

function accionPaso7a(siguiente: () => void): void {
  tutorialHooks.cargarDemoAbreviaturas();
  document.body.classList.add('tour-paso-lectura');
  abrirModalDiccionarioSiCerrado();
  const cfg = cfgAbrev();
  tutorialHooks.asegurarEstadoDiccionarioTutorial(false, true);

  const inpSigla = document.getElementById('input-sigla') as HTMLInputElement | null;
  const inpSignificado = document.getElementById('input-significado') as HTMLInputElement | null;
  const prev = (inpSigla?.value || '').trim().replace(/[.,;:]/g, '').toLowerCase();
  const yaTiene = prev === cfg.siglaEjemplo.toLowerCase() || (Boolean(cfg.siglaExtra) && prev === cfg.siglaExtra.toLowerCase());
  if (!yaTiene) {
    if (inpSigla) inpSigla.value = '';
    if (inpSignificado) inpSignificado.value = '';
  }

  setTimeoutTutorial(() => {
    posicionarHintSobrePalabraAbrev(
      cfg.siglaEjemplo,
      getTourText('tour-paso5-1-badge-mouse', `🖱️ Clic en '${cfg.siglaEjemplo}' para capturar`, cfg as unknown as Record<string, unknown>)
    );
  }, 100);

  let completado = false;
  if (tutorialState.intervalPaso5) clearInterval(tutorialState.intervalPaso5);
  tutorialState.intervalPaso5 = setInterval(() => {
    if (!esPasoActivoTour('paso_7a_campo_sigla')) {
      if (tutorialState.intervalPaso5) clearInterval(tutorialState.intervalPaso5);
      tutorialState.intervalPaso5 = null;
      return;
    }
    const val = ((document.getElementById('input-sigla') as HTMLInputElement | null)?.value || '').trim().replace(/[.,;:]/g, '').toLowerCase();
    const ok = val === cfg.siglaEjemplo.toLowerCase() || (Boolean(cfg.siglaExtra) && val === cfg.siglaExtra.toLowerCase());
    if (!completado && ok) {
      completado = true;
      if (tutorialState.intervalPaso5) clearInterval(tutorialState.intervalPaso5);
      tutorialState.intervalPaso5 = null;
      tutorialHooks.removerMouseHintPaso3();
      esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_7a_campo_sigla'), siguiente, 120);
    }
  }, 80);
}

function vincularCierreModalDiccionario(siguiente: () => void, activarEjemplo: boolean): void {
  tutorialHooks.asegurarEstadoDiccionarioTutorial(activarEjemplo, false);
  const modalDicc = document.getElementById('modal-diccionario');
  const btnCerrar = document.querySelector<HTMLElement>('#modal-diccionario .btn-cerrar-x');
  let yaAvanzo = false;
  const avanzar = (): void => {
    if (yaAvanzo) return;
    yaAvanzo = true;
    tutorialHooks.asegurarEstadoDiccionarioTutorial(activarEjemplo, false);
    cerrarDiccionario();
    if (modalDicc) modalDicc.style.display = 'none';
    esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_7b_campo_significado'), siguiente, 100);
  };
  registrarListenerUnicoTour(btnCerrar, avanzar);
  if (modalDicc?.style.display === 'none') {
    avanzar();
  } else if (modalDicc) {
    modalDicc.addEventListener('click', (e) => { if (e.target === modalDicc) setTimeout(avanzar, 50); }, { once: true });
  }
}

function accionPaso7b(siguiente: () => void): void {
  tutorialHooks.removerMouseHintPaso3();
  document.body.classList.add('tour-paso-lectura');
  if (tutorialState.subEtapaPaso7c === 0) {
    abrirModalDiccionarioSiCerrado();
    const cfg = cfgAbrev();
    tutorialHooks.asegurarEstadoDiccionarioTutorial(false, true);
    const inpSigla = document.getElementById('input-sigla') as HTMLInputElement | null;
    const inpSignificado = document.getElementById('input-significado') as HTMLInputElement | null;
    if (inpSigla && inpSigla.value !== cfg.siglaEjemplo) inpSigla.value = cfg.siglaEjemplo;
    if (inpSignificado && inpSignificado.value !== cfg.significadoEjemplo) inpSignificado.value = cfg.significadoEjemplo;

    const btnGuardar = document.querySelector<HTMLElement>('.btn-guardar-termino');
    registrarListenerUnicoTour(btnGuardar, () => {
      if (inpSigla) inpSigla.value = cfg.siglaEjemplo;
      if (inpSignificado) inpSignificado.value = cfg.significadoEjemplo;
      setTimeout(() => {
        tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
        tutorialState.subEtapaPaso7c = 1;
        tutorialHooks.renderizarPasoTour();
      }, 150);
    });
    return;
  }
  vincularCierreModalDiccionario(siguiente, true);
}

function accionPaso8Leer(siguiente: () => void): void {
  const modalDicc = document.getElementById('modal-diccionario');
  if (modalDicc) modalDicc.style.display = 'none';
  document.body.classList.add('tour-paso-lectura');
  const cfg = cfgAbrev();
  tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
  tutorialHooks.cargarDemoAbreviaturas();
  tutorialHooks.configurarOracionDemoAbreviaturas(true);

  setTimeoutTutorial(() => {
    tutorialHooks.configurarOracionDemoAbreviaturas(true);
    const firstW = getTutorialHostWindow()?.datosPagina?.palabras?.[0];
    if (firstW?.bbox) {
      tutorialHooks.posicionarMouseHintEnCoordenadas(
        (firstW.bbox[0] + firstW.bbox[2]) / 2,
        firstW.bbox[1],
        getTourText('tour-paso5-4-badge-mouse', '🖱️ Clic aquí para escuchar la conversión'),
        'izquierdo'
      );
    }
  }, 60);

  iniciarMonitorLecturaDemoTour({
    pasoId: 'paso_8_leer_abreviatura',
    intervalKey: 'intervalPaso5',
    minTicksLeyendo: 3,
    getUmbralSilencio: () => 3,
    onRestaurarSiVacio: () => {
      tutorialHooks.cargarDemoAbreviaturas();
      tutorialHooks.configurarOracionDemoAbreviaturas(true);
    },
    onPrimerTickLectura: () => {
      tutorialHooks.removerMouseHintPaso3();
      actualizarBurbujaCardTour(`<span style="color:var(--ui-hover-ink); font-weight:bold;">🎙️ ${getTourText('tour-dicc-escuchando', '¡Escuchando conversión en vivo!')}</span><br>📄 <b>${getTourText('tour-dicc-en-pdf', 'En PDF:')}</b> <i>"${cfg.texto}"</i><br>🔊 <b>${getTourText('tour-dicc-voz', 'Voz:')}</b> <i>"${cfg.textoExpandido}"</i>`);
    },
    onCompletado: () => {
      tutorialHooks.removerMouseHintPaso3();
      setTimeout(() => siguiente(), 500);
    },
  });
}

export const PASOS_LECTURA_DICCIONARIO: PasoTour[] = [
  {
    id: 'paso_6_abrir_abreviaturas',
    getTargets: () => {
      if (esMinimalistaDom()) {
        if (tutorialState.subEtapaZenDicc === 0) {
          const btn = document.getElementById('btn-zen-menu');
          return btn ? [btn] : [];
        }
        abrirZenPanelMenuSiCerrado();
        const btnDicc = document.getElementById('btn-zen-dicc');
        return btnDicc ? [btnDicc] : [];
      }
      const btn = document.getElementById('btn-dicc');
      return btn ? [btn] : [];
    },
    posicion: 'adaptable-paso-1',
    getTitulo: () => getTourText('tour-paso5-titulo', 'Abrir Gestor de Abreviaturas'),
    getInstruccion: () => {
      if (esMinimalistaDom()) {
        return tutorialState.subEtapaZenDicc === 0
          ? getTourText('tour-paso5-zen-menu', '¡Bien hecho! Ahora pasemos al Gestor de Abreviaturas. Esta herramienta nos permite hacer que la voz pronuncie el significado completo de cualquier sigla sin modificar tu archivo original.<br><br>👉 Haz clic en el <b>Menú Principal (☰)</b> iluminado en azul.')
          : getTourText('tour-paso5-zen-dicc', "Haz clic en el botón de <b>'Abreviaturas'</b> iluminado en azul.");
      }
      return getTourText('tour-paso5-instruccion', "¡Bien hecho! Ahora pasemos al Gestor de Abreviaturas. Esta herramienta nos permite hacer que la voz pronuncie el significado completo de cualquier sigla sin modificar tu archivo original.<br><br>👉 Haz clic en el botón de <b>'Abreviaturas'</b> iluminado en azul para abrirlo.");
    },
    getDetalleExtra: () => getTourText('tour-paso5-detalle', "Enseña a la voz cómo pronunciar siglas y abreviaturas sin alterar tu archivo PDF original. 💡 <i>Nota: la pestaña <b>'Este Libro'</b> con el icono del <b>reloj (⏱️)</b> guarda reglas exclusivas para el PDF actual.</i>"),
    accionCondicional: (siguiente) => {
      tutorialHooks.cargarDemoAbreviaturas();
      tutorialHooks.asegurarEstadoDiccionarioTutorial(false, true);
      const inpSigla = document.getElementById('input-sigla') as HTMLInputElement | null;
      const inpSignificado = document.getElementById('input-significado') as HTMLInputElement | null;
      if (inpSigla) inpSigla.value = '';
      if (inpSignificado) inpSignificado.value = '';
      vincularAperturaModalDesdeZenONormal({
        esSubEtapaMenu: tutorialState.subEtapaZenDicc === 0,
        onAbrirMenuZen: () => { tutorialState.subEtapaZenDicc = 1; tutorialHooks.renderizarPasoTour(); },
        btnZenId: 'btn-zen-dicc',
        btnZenSelector: '#btn-zen-dicc',
        btnNormalId: 'btn-dicc',
        onAbrirModal: () => setTimeout(() => siguiente(), 60),
      });
    },
  },
  {
    id: 'paso_7a_campo_sigla',
    getTargets: () => {
      const el = document.getElementById('input-sigla') || document.getElementById('panel-diccionario');
      return el ? [el] : [];
    },
    posicion: 'right-panel',
    getTitulo: () => getTourText('tour-paso5-1-titulo', 'Capturar o escribir la sigla'),
    getInstruccion: () => {
      const cfg = cfgAbrev();
      return getTourText('tour-paso5-1-instruccion', `Con el diccionario abierto se activa el <b>Modo Captura</b>: haz clic directamente sobre la sigla <code>${cfg.siglaEjemplo}</code> en el documento para capturarla automáticamente, o escríbela en el campo <b>'Sigla'</b>.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () => {
      const cfg = cfgAbrev();
      return getTourText('tour-paso5-1-detalle', `💡 <i>Nota cómo <b>${cfg.siglaExtra}</b> (${cfg.significadoExtra}) ya está registrada en tu lista. Captura o escribe <b>${cfg.siglaEjemplo}</b> para pasar automáticamente al siguiente paso.</i>`, cfg as unknown as Record<string, unknown>);
    },
    botonDemoExtra: {
      getTexto: () => {
        const cfg = cfgAbrev();
        return getTourText('tour-paso5-1-btn-auto', `⚡ Capturar "${cfg.siglaEjemplo}" automáticamente`, cfg as unknown as Record<string, unknown>);
      },
      accion: () => {
        const inp = document.getElementById('input-sigla') as HTMLInputElement | null;
        if (inp) {
          inp.value = cfgAbrev().siglaEjemplo;
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      },
    },
    accionCondicional: accionPaso7a,
  },
  {
    id: 'paso_7b_campo_significado',
    getTargets: () => {
      if (tutorialState.subEtapaPaso7c === 0) {
        const inp = document.getElementById('input-significado');
        const btnGuardar = document.querySelector<HTMLElement>('.btn-guardar-termino');
        return [inp, btnGuardar].filter((e): e is HTMLElement => Boolean(e));
      }
      const btnCerrar = document.querySelector<HTMLElement>('#modal-diccionario .btn-cerrar-x');
      return btnCerrar ? [btnCerrar] : [];
    },
    posicion: 'right-panel',
    getTitulo: () => tutorialState.subEtapaPaso7c === 0
      ? getTourText('tour-paso5-2-titulo', 'Significado completo y guardar')
      : getTourText('tour-paso5-3-titulo-b', '✅ ¡Abreviatura Registrada! Ahora Cierra el Panel'),
    getInstruccion: () => {
      const cfg = cfgAbrev();
      return tutorialState.subEtapaPaso7c === 0
        ? getTourText('tour-paso5-2-instruccion', `Ahora escribe su significado completo, <code>'${cfg.significadoEjemplo}'</code>, en el campo resaltado y pulsa el botón <b>'Agregar'</b> (<b>'Guardar'</b>) para guardarla.`, cfg as unknown as Record<string, unknown>)
        : getTourText('tour-paso5-3-instruccion-b', `¡Listo! <code>${cfg.siglaEjemplo}</code> ha quedado registrada.<br><br>👉 Ahora haz clic en la <b>'✕'</b> (iluminada en azul) para cerrar el panel y escuchar la conversión.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () => {
      if (tutorialState.subEtapaPaso7c === 0) {
        return getTourText('tour-paso5-2-detalle', '💡 <i>Puedes editar el texto si quieres, o darle directamente a <b>Guardar</b>. Al guardar, se registrará con su ortografía exacta.</i>');
      }
      const cfg = cfgAbrev();
      return `<div style="line-height:1.45;"><b>🔄 ${getTourText('tour-dicc-preview-titulo', 'Vista Previa de Conversión en Vivo:')}</b><br>📄 <b>${getTourText('tour-dicc-en-pdf', 'En PDF:')}</b> <i>"${cfg.texto}"</i><br>🔊 <b>${getTourText('tour-dicc-voz-leera', 'La voz leerá:')}</b> <span style="color:var(--ui-hover-ink); font-weight:600;">"${cfg.textoExpandido}"</span></div>`;
    },
    accionCondicional: accionPaso7b,
  },
  {
    id: 'paso_8_leer_abreviatura',
    targetSelector: '#visor-container',
    posicion: 'top-right',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso5-3-titulo', 'Comprobar conversión en la lectura'),
    getInstruccion: () => getTourText('tour-paso5-3-instruccion', '¡Listo! Haz clic izquierdo sobre el documento para escuchar cómo LiraLoud pronuncia el significado completo de las siglas registradas.'),
    getDetalleExtra: () => {
      const cfg = cfgAbrev();
      return `<div style="line-height:1.45;">📄 <b>${getTourText('tour-dicc-texto-pdf', 'Texto en PDF:')}</b> <i>"${cfg.texto}"</i><br>🔊 <b>${getTourText('tour-dicc-voz-expandida', 'Voz expandida:')}</b> <span style="color:var(--ui-hover-ink); font-weight:600;">"${cfg.textoExpandido}"</span></div>`;
    },
    accionCondicional: accionPaso8Leer,
  },
];
