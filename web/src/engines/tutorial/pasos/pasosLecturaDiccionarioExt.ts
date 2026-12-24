/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { abrirDiccionario, cerrarDiccionario } from '../../../components/diccionario/diccionarioStore';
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
  actualizarBurbujaCardTour,
  esMinimalistaDom,
  esPasoActivoTour,
  esperarFinNarracionYEjecutar,
  iniciarMonitorLecturaDemoTour,
  registrarListenerUnicoTour,
} from './pasosLecturaHelpers';

function cfgAbrev(): DatosAbreviaturasIdioma {
  return DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
}

function buscarFilaTerminoEjemplo(sigla: string): { fila: HTMLElement | null; chk: HTMLInputElement | null } {
  const filas = Array.from(document.querySelectorAll<HTMLElement>('#tabla-terminos .fila-termino'));
  const fila = filas.find((f) => (f.querySelector('.col-sigla')?.textContent?.trim() || '').toLowerCase() === sigla.toLowerCase()) || filas[0] || null;
  const chk = fila ? fila.querySelector<HTMLInputElement>('.switch-individual') : null;
  return { fila, chk };
}

function obtenerTargetsPaso8b(): HTMLElement[] {
  if (tutorialState.subEtapaPaso8b === 0) {
    if (esMinimalistaDom()) {
      const el = tutorialState.subEtapaZenDicc === 0
        ? document.getElementById('btn-zen-menu')
        : (document.getElementById('btn-zen-dicc') || document.querySelector<HTMLElement>('#zen-panel-menu button[onclick*="abrirDiccionario"]'));
      return el ? [el] : [];
    }
    const btn = document.getElementById('btn-dicc');
    return btn ? [btn] : [];
  }
  if (tutorialState.subEtapaPaso8b === 1) {
    const { fila, chk } = buscarFilaTerminoEjemplo(cfgAbrev().siglaEjemplo);
    return [chk, fila].filter((e): e is HTMLElement => Boolean(e));
  }
  const btnCerrar = document.querySelector<HTMLElement>('#modal-diccionario .btn-cerrar-x');
  return btnCerrar ? [btnCerrar] : [];
}

function accionSub0Paso8b(): void {
  const modalDicc = document.getElementById('modal-diccionario');
  if (modalDicc?.style.display === 'flex') {
    tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
    abrirDiccionario();
    tutorialState.subEtapaPaso8b = 1;
    tutorialHooks.renderizarPasoTour();
    return;
  }
  if (esMinimalistaDom()) {
    const panelMenu = document.getElementById('zen-panel-menu');
    if (tutorialState.subEtapaZenDicc === 1 && panelMenu) {
      panelMenu.classList.add('zen-active');
      panelMenu.style.display = 'flex';
      document.body.classList.add('tour-activo-zen-menu');
    } else {
      document.body.classList.remove('tour-activo-zen-menu');
    }
    if (tutorialState.subEtapaZenDicc === 0) {
      registrarListenerUnicoTour(document.getElementById('btn-zen-menu'), () => {
        document.body.classList.add('tour-activo-zen-menu');
        setTimeout(() => { tutorialState.subEtapaZenDicc = 1; tutorialHooks.renderizarPasoTour(); }, 40);
      });
    } else {
      const btnZen = (document.getElementById('btn-zen-dicc')
        || document.querySelector('#zen-panel-menu button[onclick*="abrirDiccionario"]')) as HTMLElement | null;
      registrarListenerUnicoTour(btnZen, () => {
        document.body.classList.remove('tour-activo-zen-menu');
        tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
        abrirDiccionario();
        setTimeout(() => { tutorialState.subEtapaPaso8b = 1; tutorialHooks.renderizarPasoTour(); }, 60);
      });
    }
    return;
  }
  registrarListenerUnicoTour(document.getElementById('btn-dicc'), () => {
    tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
    abrirDiccionario();
    setTimeout(() => { tutorialState.subEtapaPaso8b = 1; tutorialHooks.renderizarPasoTour(); }, 60);
  });
}

function accionSub1Paso8b(siguiente: () => void): void {
  const cfg = cfgAbrev();
  tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
  const modalDicc = document.getElementById('modal-diccionario');
  if (modalDicc && modalDicc.style.display !== 'flex') {
    abrirDiccionario();
  }
  const { fila, chk } = buscarFilaTerminoEjemplo(cfg.siglaEjemplo);
  fila?.classList.add('tour-spotlight-active');
  chk?.classList.add('tour-spotlight-active');

  let completado = false;
  const confirmar = (): void => {
    if (completado) return;
    completado = true;
    if (tutorialState.intervalPaso5) { clearInterval(tutorialState.intervalPaso5); tutorialState.intervalPaso5 = null; }
    if (chk) { chk.checked = false; chk.classList.remove('tour-spotlight-active'); }
    if (fila) { fila.classList.remove('tour-spotlight-active'); fila.style.opacity = '0.5'; }
    tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
    setTimeout(() => { tutorialState.subEtapaPaso8b = 2; tutorialHooks.renderizarPasoTour(); }, 120);
  };
  registrarListenerUnicoTour(chk, confirmar, 'change');

  const btnCerrar = document.querySelector<HTMLElement>('#modal-diccionario .btn-cerrar-x');
  btnCerrar?.addEventListener('click', () => {
    if (completado || tutorialState.subEtapaPaso8b !== 1 || !esPasoActivoTour('paso_8b_desactivar_abreviatura')) return;
    completado = true;
    if (tutorialState.intervalPaso5) { clearInterval(tutorialState.intervalPaso5); tutorialState.intervalPaso5 = null; }
    tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
    setTimeout(() => siguiente(), 250);
  }, { once: true });

  if (tutorialState.intervalPaso5) clearInterval(tutorialState.intervalPaso5);
  tutorialState.intervalPaso5 = setInterval(() => {
    if (!esPasoActivoTour('paso_8b_desactivar_abreviatura') || tutorialState.subEtapaPaso8b !== 1) {
      if (tutorialState.intervalPaso5) clearInterval(tutorialState.intervalPaso5);
      tutorialState.intervalPaso5 = null;
      return;
    }
    const { chk: chkActual } = buscarFilaTerminoEjemplo(cfg.siglaEjemplo);
    const win = getTutorialHostWindow();
    const sec = win?.seccionActual || '';
    const termObj = win?.dbDiccionario?.[sec]?.terms?.[cfg.siglaEjemplo];
    if (!completado && ((chkActual && !chkActual.checked) || termObj?.on === false)) confirmar();
  }, 100);
}

function accionPaso8b(siguiente: () => void): void {
  if (tutorialState.subEtapaPaso8b === 0) { accionSub0Paso8b(); return; }
  if (tutorialState.subEtapaPaso8b === 1) { accionSub1Paso8b(siguiente); return; }
  tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
  const modalDicc = document.getElementById('modal-diccionario');
  const btnCerrar = document.querySelector<HTMLElement>('#modal-diccionario .btn-cerrar-x');
  let yaAvanzo = false;
  const avanzar = (): void => {
    if (yaAvanzo) return;
    yaAvanzo = true;
    tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
    cerrarDiccionario();
    if (modalDicc) modalDicc.style.display = 'none';
    esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_8b_desactivar_abreviatura'), siguiente, 100);
  };
  registrarListenerUnicoTour(btnCerrar, avanzar);
  if (modalDicc?.style.display === 'none') avanzar();
  else modalDicc?.addEventListener('click', (e) => { if (e.target === modalDicc) setTimeout(avanzar, 50); }, { once: true });
}

function accionPaso8c(siguiente: () => void): void {
  const modalDicc = document.getElementById('modal-diccionario');
  if (modalDicc) modalDicc.style.display = 'none';
  document.body.classList.add('tour-paso-lectura');
  const cfg = cfgAbrev();
  tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
  tutorialHooks.cargarDemoAbreviaturas();
  tutorialHooks.configurarOracionDemoAbreviaturas(false);

  setTimeoutTutorial(() => {
    tutorialHooks.configurarOracionDemoAbreviaturas(false);
    const firstW = getTutorialHostWindow()?.datosPagina?.palabras?.[0];
    if (firstW?.bbox) {
      tutorialHooks.posicionarMouseHintEnCoordenadas(
        (firstW.bbox[0] + firstW.bbox[2]) / 2,
        firstW.bbox[1],
        getTourText('tour-paso5-6-badge-mouse', '🖱️ Clic aquí para comprobar sin la abreviatura'),
        'izquierdo'
      );
    }
  }, 60);

  iniciarMonitorLecturaDemoTour({
    pasoId: 'paso_8c_comprobar_desactivado',
    intervalKey: 'intervalPaso5',
    minTicksLeyendo: 3,
    getUmbralSilencio: () => 3,
    onRestaurarSiVacio: () => {
      tutorialHooks.cargarDemoAbreviaturas();
      tutorialHooks.configurarOracionDemoAbreviaturas(false);
    },
    onPrimerTickLectura: () => {
      tutorialHooks.removerMouseHintPaso3();
      actualizarBurbujaCardTour(`<span style="color:var(--ui-hover-ink); font-weight:bold;">🎙️ ¡Comprobando lectura!</span><br>✅ <b>${cfg.siglaExtra}</b> ➔ <i>"${cfg.significadoExtra}"</i><br>⏸️ <b>${cfg.siglaEjemplo}</b> ➔ se lee tal cual: <i>"${cfg.siglaEjemplo}"</i>`);
    },
    onCompletado: () => {
      tutorialHooks.removerMouseHintPaso3();
      setTimeout(() => siguiente(), 500);
    },
  });
}

export const PASOS_LECTURA_DICCIONARIO_EXT: PasoTour[] = [
  {
    id: 'paso_8b_desactivar_abreviatura',
    getTargets: obtenerTargetsPaso8b,
    posicion: 'right-panel',
    getTitulo: () => {
      if (tutorialState.subEtapaPaso8b === 0) return getTourText('tour-paso5-4-titulo-a', 'Abrir Diccionario para desactivar');
      if (tutorialState.subEtapaPaso8b === 1) return getTourText('tour-paso5-4-titulo-b', 'Desactivar abreviatura sin borrarla');
      return getTourText('tour-paso5-4-titulo-c', '✅ ¡Abreviatura Pausada! Cierra el Panel');
    },
    getInstruccion: () => {
      const cfg = cfgAbrev();
      if (tutorialState.subEtapaPaso8b === 0) {
        if (esMinimalistaDom()) {
          return tutorialState.subEtapaZenDicc === 0
            ? getTourText('tour-paso5-5-instruccion-zen0', 'Si en algún documento prefieres que una sigla se lea tal como está escrita sin borrarla de tu lista, abre el <b>Menú (☰)</b>.')
            : getTourText('tour-paso5-5-instruccion-zen1', "Ahora pulsa en <b>'Abreviaturas'</b>.");
        }
        return getTourText('tour-paso5-5-instruccion-a', "Si en algún documento prefieres que una sigla se lea tal como está escrita sin borrarla de tu lista, abre de nuevo <b>'Abreviaturas'</b>.");
      }
      if (tutorialState.subEtapaPaso8b === 1) {
        return getTourText('tour-paso5-5-instruccion-b', `Desmarca la casilla que dice <code>${cfg.siglaEjemplo}</code>.`, cfg as unknown as Record<string, unknown>);
      }
      return getTourText('tour-paso5-5-instruccion-c', "¡Listo! Haz clic en la <b>'✕'</b> (iluminada en azul) para cerrar y comprobar el cambio.");
    },
    getDetalleExtra: () => {
      if (tutorialState.subEtapaPaso8b === 2) {
        const cfg = cfgAbrev();
        const textoParcial = cfg.texto.replace(new RegExp(`\\b${cfg.siglaExtra}\\b`, 'g'), cfg.significadoExtra);
        return `<div style="line-height:1.45;"><b>🔄 Nuevo Estado de Conversión:</b><br>✅ <b>${cfg.siglaExtra}:</b> Activa (se leerá <i>"${cfg.significadoExtra}"</i>)<br>⏸️ <b>${cfg.siglaEjemplo}:</b> Desactivada (se leerá literal <i>"${cfg.siglaEjemplo}"</i>)<br>🔊 <b>La voz leerá:</b> <span style="color:var(--ui-hover-ink); font-weight:600;">"${textoParcial}"</span></div>`;
      }
      return getTourText('tour-paso5-5-detalle', '💡 <i>Puedes activar o desactivar palabras individuales o bloques enteros con un clic según el libro que estés leyendo.</i>');
    },
    accionCondicional: accionPaso8b,
  },
  {
    id: 'paso_8c_comprobar_desactivado',
    targetSelector: '#visor-container',
    posicion: 'top-right',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso5-5-titulo', 'Comprobar lectura con abreviatura desactivada'),
    getInstruccion: () => {
      const cfg = cfgAbrev();
      return getTourText('tour-paso5-5-instruccion', `Haz clic en el texto una vez más para comprobar que <code>${cfg.siglaEjemplo}</code> vuelve a leerse como sigla, mientras que <code>${cfg.siglaExtra}</code> sigue pronunciándose completa.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () => {
      const cfg = cfgAbrev();
      const textoParcial = cfg.texto.replace(new RegExp(`\\b${cfg.siglaExtra}\\b`, 'g'), cfg.significadoExtra);
      return `<div style="line-height:1.45;">📄 <b>${getTourText('tour-dicc-en-pdf', 'En PDF:')}</b> <i>"${cfg.texto}"</i><br>🔊 <b>${getTourText('tour-dicc-voz-ahora', 'Voz ahora:')}</b> <span style="color:var(--ui-hover-ink); font-weight:600;">"${textoParcial}"</span></div>`;
    },
    accionCondicional: accionPaso8c,
  },
];
