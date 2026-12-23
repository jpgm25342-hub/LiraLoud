/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { prepararContextoSubmoduloTutorial } from './tutorialBootstrap';
import { tutorialHooks } from './tutorialHooks';
import {
  guardarProgresoTutorial,
  mostrarCierreBloqueTutorial,
} from './tutorialHub';
import {
  marcarSubmoduloCompletadoPure,
  obtenerSubmoduloPorPasoId,
} from './tutorialModulos';
import { limpiarListenersCondicionales } from './tutorialLimpieza';
import {
  cerrarMenuOcrTour,
  cerrarModalDescargaTour,
  desactivarTraduccionYSubtitulosTour,
  esModoMinimalistaTour,
  ocultarPanelZenTour,
  setDetailsOpenTour,
} from './tutorialMotor';
import {
  getTutorialHostWindow,
  setTutorialPasoActual,
  tutorialState,
} from './tutorialState';

export { desvincularListenerCondicionalActivo, limpiarListenersCondicionales } from './tutorialLimpieza';

function restaurarSelectorSiVacio(selId: string, inpId: string, prevVal: string, prevTxt: string): void {
  const sel = document.getElementById(selId) as HTMLSelectElement | null;
  const inp = document.getElementById(inpId) as HTMLInputElement | null;
  if (sel && sel.selectedIndex < 0 && prevVal) sel.value = prevVal;
  if (inp && !inp.value && prevTxt) inp.value = prevTxt;
}

function avanzarPaso1SubEtapa(): boolean {
  if (tutorialState.subEtapaPaso2 >= 3) {
    ocultarPanelZenTour('zen-panel-voz');
    return false;
  }
  if (tutorialState.subEtapaPaso2 === 1) {
    restaurarSelectorSiVacio('filtro-idioma', 'busqueda-idioma-live', tutorialState.prevIdiomaVal, tutorialState.prevIdiomaTxt);
  } else if (tutorialState.subEtapaPaso2 === 2) {
    restaurarSelectorSiVacio('selector-voz-live', 'busqueda-voz-live', tutorialState.prevVozVal, tutorialState.prevVozTxt);
  }
  tutorialState.subEtapaPaso2 += 1;
  return true;
}

function avanzarPaso2SubEtapa(): boolean {
  if (tutorialState.subEtapaPaso3 === 0) {
    tutorialState.subEtapaPaso3 = 1;
    return true;
  }
  if (tutorialState.subEtapaPaso3 === 2) {
    setDetailsOpenTour('zen-details-filtros', false);
    ocultarPanelZenTour('zen-panel-menu');
    document.body.classList.remove('tour-activo-zen-menu');
  }
  return false;
}

function avanzarPaso3SubEtapa(): boolean {
  if (esModoMinimalistaTour() && tutorialState.subEtapaPaso4a === 0 && tutorialState.subEtapaZenLimites < 2) {
    tutorialState.subEtapaZenLimites += 1;
    return true;
  }
  if (tutorialState.subEtapaPaso4a < 4) {
    tutorialState.subEtapaPaso4a += 1;
    return true;
  }
  return false;
}

function avanzarPasoPorIndiceTour(): boolean {
  if (tutorialState.pasoActual === 1) return avanzarPaso1SubEtapa();
  if (tutorialState.pasoActual === 2) return avanzarPaso2SubEtapa();
  if (tutorialState.pasoActual === 3) return avanzarPaso3SubEtapa();
  if (tutorialState.pasoActual === 6 && esModoMinimalistaTour() && tutorialState.subEtapaZenDicc < 1) {
    tutorialState.subEtapaZenDicc += 1;
    return true;
  }
  return false;
}

function avanzarPaso8bDesactivarAbrev(): boolean {
  if (tutorialState.subEtapaPaso8b === 0) {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenDicc < 1) {
      tutorialState.subEtapaZenDicc = 1;
      return true;
    }
    const modalDicc = document.getElementById('modal-diccionario');
    if (modalDicc && modalDicc.style.display !== 'flex') {
      const abrir = getTutorialHostWindow()?.abrirDiccionario;
      if (typeof abrir === 'function') abrir();
      else modalDicc.style.display = 'flex';
    }
    tutorialState.subEtapaPaso8b = 1;
    return true;
  }
  if (tutorialState.subEtapaPaso8b === 1) {
    tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
    tutorialState.subEtapaPaso8b = 2;
    return true;
  }
  tutorialHooks.asegurarEstadoDiccionarioTutorial(false, false);
  const modalDicc = document.getElementById('modal-diccionario');
  if (modalDicc) modalDicc.style.display = 'none';
  return false;
}

function ocultarModalPorId(id: string): void {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function avanzarPasoDiccionarioYTeatro(pasoId: string): boolean {
  if (pasoId === 'paso_7b_campo_significado') {
    tutorialHooks.asegurarEstadoDiccionarioTutorial(true, false);
    if (tutorialState.subEtapaPaso7c === 0) { tutorialState.subEtapaPaso7c = 1; return true; }
    ocultarModalPorId('modal-diccionario');
    return false;
  }
  if (pasoId === 'paso_8b_desactivar_abreviatura') return avanzarPaso8bDesactivarAbrev();
  if (pasoId === 'paso_9a_abrir_teatro' && esModoMinimalistaTour() && tutorialState.subEtapaZenTeatro < 1) {
    tutorialState.subEtapaZenTeatro = 1;
    return true;
  }
  if (pasoId === 'paso_9c_asignar_voz_teatro') {
    tutorialHooks.asegurarEstadoTeatroTutorial(true, false);
    if (tutorialState.subEtapaPaso9c === 0) { tutorialState.subEtapaPaso9c = 1; return true; }
    ocultarModalPorId('modal-teatro');
  }
  return false;
}

function cerrarModalIATour(): void {
  const cerrar = getTutorialHostWindow()?.cerrarModalIA;
  if (typeof cerrar === 'function') cerrar();
  else ocultarModalPorId('modal-ia');
  document.body.classList.remove('tour-ia-abierto');
}

function avanzarPasoTraductor(pasoId: string): boolean {
  if (pasoId === 'paso_10f_abrir_traductor') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenTraductor < 1) { tutorialState.subEtapaZenTraductor = 1; return true; }
    setDetailsOpenTour('details-traduccion-main', true);
    setDetailsOpenTour('zen-details-traduccion', true);
    document.body.classList.add('tour-traductor-abierto');
    return false;
  }
  if (pasoId === 'paso_10j_trad_modos') {
    setDetailsOpenTour('details-traduccion-main', false);
    setDetailsOpenTour('zen-details-traduccion', false);
    document.body.classList.remove('tour-traductor-abierto');
  } else if (pasoId === 'paso_10k_probar_traductor') {
    desactivarTraduccionYSubtitulosTour();
  }
  return false;
}

function avanzarPasoIAYTraductor(pasoId: string): boolean {
  if (pasoId === 'paso_10a_abrir_ia' && esModoMinimalistaTour() && tutorialState.subEtapaZenIA < 1) {
    tutorialState.subEtapaZenIA = 1;
    return true;
  }
  if (pasoId === 'paso_10e_modelos_ia') { cerrarModalIATour(); return false; }
  return avanzarPasoTraductor(pasoId);
}

function avanzarSubrayadoDemoTour(
  subActual: number,
  setSub: (v: number) => void,
  hexColor: string,
  demoHecho: boolean,
  nombreColor: string
): boolean {
  if (subActual === 0) {
    setSub(1);
    setDetailsOpenTour('zen-details-edicion-bar', true);
    return true;
  }
  if (subActual === 1) {
    setSub(2);
    getTutorialHostWindow()?.setSubrayadoColor?.(hexColor);
    setDetailsOpenTour('zen-details-edicion-bar', false);
    return true;
  }
  if (!demoHecho) tutorialHooks.simularSubrayadoDemo(nombreColor);
  setDetailsOpenTour('zen-details-edicion-bar', false);
  return false;
}

function avanzarPaso10nRecorte(): boolean {
  const win = getTutorialHostWindow();
  if (esModoMinimalistaTour() && tutorialState.subEtapaEdicionRecorte === 0) {
    tutorialState.subEtapaEdicionRecorte = 1;
    setDetailsOpenTour('zen-details-edicion-bar', true);
    return true;
  }
  if (tutorialState.subEtapaEdicionRecorte <= 1) {
    tutorialState.subEtapaEdicionRecorte = 2;
    setDetailsOpenTour('zen-details-edicion-bar', false);
    if (!win?.modoRecorteActivo) win?.toggleModoRecorteExtraccion?.();
    return true;
  }
  if (!tutorialState.demoCapturaHecha) tutorialHooks.simularCapturaDemo();
  if (win?.modoRecorteActivo) win.toggleModoRecorteExtraccion?.(false);
  setDetailsOpenTour('zen-details-edicion-bar', false);
  return false;
}

function avanzarPasoRecorteYGestor(pasoId: string): boolean {
  if (pasoId === 'paso_10n_capturar_recorte') return avanzarPaso10nRecorte();
  if (pasoId === 'paso_10o_abrir_gestor') {
    const detZen = document.getElementById('zen-details-edicion-bar') as HTMLDetailsElement | null;
    if (esModoMinimalistaTour() && tutorialState.subEtapaEdicionGestor < 1 && !detZen?.open) {
      tutorialState.subEtapaEdicionGestor = 1;
      setDetailsOpenTour('zen-details-edicion-bar', true);
      return true;
    }
    setDetailsOpenTour('zen-details-edicion-bar', false);
  } else if (pasoId === 'paso_10p_explorar_gestor') {
    document.body.classList.remove('tour-gestor-abierto');
    getTutorialHostWindow()?.cerrarPanelSubrayados?.();
  }
  return false;
}

function esPanelNotaAbiertoTour(id: string, aceptarBlock = false): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  if (el.style.display === 'flex') return true;
  if (aceptarBlock) return el.style.display === 'block';
  return window.getComputedStyle(el).display === 'flex';
}

function avanzarPasoNotasTour(pasoId: string): boolean {
  const win = getTutorialHostWindow();
  if (pasoId === 'paso_10q_nota_rapida') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenNotaRapida < 1 && !esPanelNotaAbiertoTour('panel-nota-rapida', false)) {
      tutorialState.subEtapaZenNotaRapida = 1;
      return true;
    }
    document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
    win?.cerrarPanelNotaRapida?.();
  } else if (pasoId === 'paso_10r_cuaderno_apuntes') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenCuaderno < 1 && !esPanelNotaAbiertoTour('modal-notas', true)) {
      tutorialState.subEtapaZenCuaderno = 1;
      return true;
    }
    document.body.classList.remove('tour-notas-abierto', 'tour-activo-zen-menu');
    win?.cerrarModalNotas?.();
  }
  return false;
}

function esZenMenuAbiertoTour(): boolean {
  const pm = document.getElementById('zen-panel-menu');
  if (!pm) return false;
  return pm.classList.contains('zen-active') || pm.style.display === 'flex' || pm.style.display === 'block';
}

function avanzarPasoOCRYDescargaTour(pasoId: string): boolean {
  if (pasoId === 'paso_10s_reconocimiento_ocr') {
    if (tutorialState.subEtapaZenOCR < 2) {
      tutorialState.subEtapaZenOCR = esModoMinimalistaTour() ? tutorialState.subEtapaZenOCR + 1 : 2;
      return true;
    }
    cerrarMenuOcrTour();
    return false;
  }
  if (pasoId === 'paso_10t_descargar_audio') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenDescarga < 1 && !esZenMenuAbiertoTour()) {
      tutorialState.subEtapaZenDescarga = 1;
      return true;
    }
    document.body.classList.remove('tour-activo-zen-menu');
    ocultarPanelZenTour('zen-panel-menu');
    cerrarModalDescargaTour();
  }
  return false;
}

function avanzarPasoPorIdTour(pasoId: string | undefined): boolean {
  if (!pasoId) return false;
  if (pasoId === 'paso_10l_subrayar_azul') {
    return avanzarSubrayadoDemoTour(
      tutorialState.subEtapaEdicionAzul,
      (v) => { tutorialState.subEtapaEdicionAzul = v; },
      '#00FFFF',
      tutorialState.demoSubrayadoAzulHecho,
      'azul'
    );
  }
  if (pasoId === 'paso_10m_subrayar_rosa') {
    return avanzarSubrayadoDemoTour(
      tutorialState.subEtapaEdicionRosa,
      (v) => { tutorialState.subEtapaEdicionRosa = v; },
      '#FF00FF',
      tutorialState.demoSubrayadoRosaHecho,
      'rosa'
    );
  }
  return avanzarPasoDiccionarioYTeatro(pasoId)
    || avanzarPasoIAYTraductor(pasoId)
    || avanzarPasoRecorteYGestor(pasoId)
    || avanzarPasoNotasTour(pasoId)
    || avanzarPasoOCRYDescargaTour(pasoId);
}

function avanzarEnColaModular(pasos: ReturnType<typeof tutorialHooks.getPasosTour>): void {
  if (tutorialState.indiceCola >= tutorialState.pasoIdsCola.length - 1) {
    mostrarCierreBloqueTutorial();
    return;
  }

  const nextIndice = tutorialState.indiceCola + 1;
  const nextPasoId = tutorialState.pasoIdsCola[nextIndice];
  const nextIdx = pasos.findIndex((p) => p.id === nextPasoId);

  if (tutorialState.modoEjecucion === 'modulo' || tutorialState.modoEjecucion === 'completo') {
    const nextSub = obtenerSubmoduloPorPasoId(nextPasoId);
    if (nextSub && nextSub.id !== tutorialState.submoduloActivoId) {
      if (tutorialState.submoduloActivoId) {
        const resSub = marcarSubmoduloCompletadoPure(
          {
            completado: tutorialState.completado,
            modulos_completados: tutorialState.progresoModulos,
            submodulos_completados: tutorialState.progresoSubmodulos,
          },
          tutorialState.submoduloActivoId
        );
        tutorialState.progresoModulos = resSub.modulos_completados;
        tutorialState.progresoSubmodulos = resSub.submodulos_completados;
        void guardarProgresoTutorial();
      }
      tutorialState.submoduloActivoId = nextSub.id;
      prepararContextoSubmoduloTutorial(nextSub.bootstrap);
    }
  }

  tutorialState.indiceCola = nextIndice;
  setTutorialPasoActual(nextIdx >= 0 ? nextIdx : tutorialState.pasoActual);
  tutorialHooks.renderizarPasoTour();
}

function sincronizarPasoDescargaZen(pasoId: string | undefined): void {
  if (pasoId !== 'paso_10t_descargar_audio' || !esModoMinimalistaTour()) return;
  tutorialState.subEtapaZenDescarga = 1;
  const pMenu = document.getElementById('zen-panel-menu');
  if (pMenu) {
    pMenu.classList.add('zen-active');
    pMenu.style.display = 'flex';
  }
  document.body.classList.add('tour-activo-zen-menu');
}

export function avanzarPasoTutorial(): void {
  tutorialHooks.detenerAudioTutorial();
  const pasos = tutorialHooks.getPasosTour();
  const pasoIdActual = pasos[tutorialState.pasoActual]?.id;
  if (avanzarPasoPorIndiceTour() || avanzarPasoPorIdTour(pasoIdActual)) {
    tutorialHooks.renderizarPasoTour();
    return;
  }

  limpiarListenersCondicionales();
  tutorialState.subEtapaPaso3 = 0;

  if (tutorialState.modoEjecucion !== 'lineal' && tutorialState.pasoIdsCola.length > 0) {
    avanzarEnColaModular(pasos);
    return;
  }

  if (tutorialState.pasoActual < pasos.length - 1) {
    setTutorialPasoActual(tutorialState.pasoActual + 1);
    sincronizarPasoDescargaZen(pasos[tutorialState.pasoActual]?.id);
    tutorialHooks.renderizarPasoTour();
  } else {
    void tutorialHooks.cerrarTutorial(true);
  }
}

function retrocederPaso3Y6Tour(): boolean {
  if (tutorialState.pasoActual === 3) {
    if (esModoMinimalistaTour() && tutorialState.subEtapaPaso4a === 0 && tutorialState.subEtapaZenLimites > 0) {
      tutorialState.subEtapaZenLimites -= 1;
      return true;
    }
    if (tutorialState.subEtapaPaso4a > 0) {
      tutorialState.subEtapaPaso4a -= 1;
      return true;
    }
  }
  if (tutorialState.pasoActual === 6 && esModoMinimalistaTour() && tutorialState.subEtapaZenDicc > 0) {
    tutorialState.subEtapaZenDicc -= 1;
    return true;
  }
  return false;
}

function retrocederPasoPorIndiceTour(): boolean {
  if (tutorialState.pasoActual === 1 && tutorialState.subEtapaPaso2 > 0 && (esModoMinimalistaTour() || tutorialState.subEtapaPaso2 > 1)) {
    tutorialState.subEtapaPaso2 -= 1;
    return true;
  }
  if (tutorialState.pasoActual === 2 && tutorialState.subEtapaPaso3 > 0) {
    tutorialState.subEtapaPaso3 -= 1;
    return true;
  }
  return retrocederPaso3Y6Tour();
}

function retrocederPasoDescargaYConfig(pasoId: string | undefined): boolean {
  if (pasoId === 'paso_11a_abrir_config') {
    getTutorialHostWindow()?.cerrarModalDescarga?.();
    return false;
  }
  if (pasoId === 'paso_10t_descargar_audio') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenDescarga > 0) {
      tutorialState.subEtapaZenDescarga -= 1;
      return true;
    }
    cerrarModalDescargaTour();
  }
  return false;
}

function retrocederPasoTeatroIAYDescarga(pasoId: string | undefined): boolean {
  if (pasoId === 'paso_9a_abrir_teatro' && esModoMinimalistaTour() && tutorialState.subEtapaZenTeatro > 0) {
    tutorialState.subEtapaZenTeatro -= 1;
    return true;
  }
  if (pasoId === 'paso_9c_asignar_voz_teatro' && tutorialState.subEtapaPaso9c > 0) {
    tutorialState.subEtapaPaso9c -= 1;
    return true;
  }
  if (pasoId === 'paso_10a_abrir_ia' && esModoMinimalistaTour() && tutorialState.subEtapaZenIA > 0) {
    tutorialState.subEtapaZenIA -= 1;
    return true;
  }
  return retrocederPasoDescargaYConfig(pasoId);
}

function retrocederPaso10rY10qNotas(pasoId: string | undefined): boolean {
  const win = getTutorialHostWindow();
  if (pasoId === 'paso_10r_cuaderno_apuntes') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenCuaderno > 0) {
      tutorialState.subEtapaZenCuaderno -= 1;
      return true;
    }
    document.body.classList.remove('tour-notas-abierto', 'tour-activo-zen-menu');
    win?.cerrarModalNotas?.();
    document.body.classList.add('tour-nota-rapida-abierta');
    win?.abrirPanelNotaRapida?.();
  } else if (pasoId === 'paso_10q_nota_rapida') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenNotaRapida > 0) {
      tutorialState.subEtapaZenNotaRapida -= 1;
      return true;
    }
    document.body.classList.remove('tour-nota-rapida-abierta', 'tour-activo-zen-menu');
    win?.cerrarPanelNotaRapida?.();
    document.body.classList.add('tour-gestor-abierto');
    win?.mostrarPanelSubrayados?.();
  }
  return false;
}

function retrocederPasoOCRYNotas(pasoId: string | undefined): boolean {
  if (pasoId === 'paso_10s_reconocimiento_ocr') {
    if (esModoMinimalistaTour() && tutorialState.subEtapaZenOCR > 0) {
      tutorialState.subEtapaZenOCR -= 1;
      return true;
    }
    cerrarMenuOcrTour();
    document.body.classList.add('tour-notas-abierto');
    getTutorialHostWindow()?.abrirModalNotas?.();
    return false;
  }
  return retrocederPaso10rY10qNotas(pasoId);
}

function retrocederPasoTraductor(pasoId: string | undefined): boolean {
  if (pasoId === 'paso_10k_probar_traductor') {
    setDetailsOpenTour('details-traduccion-main', true);
    setDetailsOpenTour('zen-details-traduccion', true);
    document.body.classList.add('tour-traductor-abierto');
  } else if (pasoId === 'paso_10g_trad_activar') {
    document.body.classList.remove('tour-traductor-abierto');
  } else if (pasoId === 'paso_10f_abrir_traductor' && esModoMinimalistaTour() && tutorialState.subEtapaZenTraductor > 0) {
    tutorialState.subEtapaZenTraductor -= 1;
    return true;
  }
  return false;
}

function retrocederPasoEdicionYTraductor(pasoId: string | undefined): boolean {
  if (pasoId === 'paso_10p_explorar_gestor') {
    document.body.classList.remove('tour-gestor-abierto');
    getTutorialHostWindow()?.cerrarPanelSubrayados?.();
    if (esModoMinimalistaTour()) setDetailsOpenTour('zen-details-edicion-bar', true);
    return false;
  }
  if (pasoId === 'paso_10o_abrir_gestor' && esModoMinimalistaTour() && tutorialState.subEtapaEdicionGestor > 0) {
    tutorialState.subEtapaEdicionGestor = 0;
    setDetailsOpenTour('zen-details-edicion-bar', false);
    return true;
  }
  if (pasoId === 'paso_10l_subrayar_azul') {
    setDetailsOpenTour('zen-details-edicion-bar', false);
    return false;
  }
  return retrocederPasoTraductor(pasoId);
}

export function retrocederPasoTutorial(): void {
  tutorialHooks.detenerAudioTutorial();
  const pasoIdRetro = tutorialHooks.getPasosTour()[tutorialState.pasoActual]?.id;
  if (
    retrocederPasoPorIndiceTour()
    || retrocederPasoTeatroIAYDescarga(pasoIdRetro)
    || retrocederPasoOCRYNotas(pasoIdRetro)
    || retrocederPasoEdicionYTraductor(pasoIdRetro)
  ) {
    tutorialHooks.renderizarPasoTour();
    return;
  }
  limpiarListenersCondicionales();
  if (
    (tutorialState.modoEjecucion === 'modulo' ||
      tutorialState.modoEjecucion === 'submodulo' ||
      tutorialState.modoEjecucion === 'completo') &&
    tutorialState.pasoIdsCola.length > 0
  ) {
    if (tutorialState.indiceCola > 0) {
      const prevIndice = tutorialState.indiceCola - 1;
      const prevPasoId = tutorialState.pasoIdsCola[prevIndice];
      const pasos = tutorialHooks.getPasosTour();
      const prevIdx = pasos.findIndex((p) => p.id === prevPasoId);
      const prevSub = obtenerSubmoduloPorPasoId(prevPasoId);
      if (prevSub && prevSub.id !== tutorialState.submoduloActivoId) {
        tutorialState.submoduloActivoId = prevSub.id;
        prepararContextoSubmoduloTutorial(prevSub.bootstrap);
      }
      tutorialState.indiceCola = prevIndice;
      setTutorialPasoActual(prevIdx >= 0 ? prevIdx : tutorialState.pasoActual);
      tutorialHooks.renderizarPasoTour();
    }
    return;
  }

  if (tutorialState.pasoActual > 0) {
    setTutorialPasoActual(tutorialState.pasoActual - 1);
    tutorialHooks.renderizarPasoTour();
  }
}
