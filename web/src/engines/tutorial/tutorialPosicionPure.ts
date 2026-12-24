/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import type { PasoTour, PosicionCardTour } from './types';

export const CLASES_MODAL_DERECHO_TOUR = [
  'tour-diccionario-abierto',
  'tour-teatro-abierto',
  'tour-ia-abierto',
  'tour-gestor-abierto',
  'tour-config-abierto',
  'tour-descarga-abierto',
] as const;

const PASOS_IA_MODAL_TOUR = new Set([
  'paso_10b_chat_ia',
  'paso_10c_solicitudes_ia',
  'paso_10d_fuentes_ia',
  'paso_10e_modelos_ia',
]);

const PASOS_CONFIG_MODAL_TOUR = new Set([
  'paso_11b_tab_teclado',
  'paso_11c_tab_audio',
  'paso_11d_tab_estilo',
  'paso_11e_tab_rendimiento',
  'paso_11f_tab_idioma',
  'paso_audio_eq_ducking',
  'paso_tienda_voicelab',
  'paso_m9_estilo_temas_vivo',
  'paso_m9_botones_vivo',
  'paso_m9_resaltado_vivo',
  'paso_m9_atajos_vivo',
  'paso_m9_rendimiento_vivo',
  'paso_estilo_temas_atajos',
]);

const PASOS_TEATRO_MODAL_TOUR = new Set([
  'paso_9b_explicar_dos_puntos',
  'paso_9c_asignar_voz_teatro',
  'paso_m4_brocha_activar',
  'paso_m8_practica_teatro_comic',
]);

export interface RectSimpleTour {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface ViewportTour {
  width: number;
  height: number;
}

export function resolverClaseModalDerechoTour(pasoId: string | undefined): string | null {
  if (!pasoId) return null;
  if (pasoId.startsWith('paso_7') || pasoId === 'paso_8b_desactivar_abreviatura') {
    return 'tour-diccionario-abierto';
  }
  if (PASOS_TEATRO_MODAL_TOUR.has(pasoId)) return 'tour-teatro-abierto';
  if (PASOS_IA_MODAL_TOUR.has(pasoId)) return 'tour-ia-abierto';
  if (pasoId === 'paso_10p_explorar_gestor') return 'tour-gestor-abierto';
  if (pasoId === 'paso_10t_descargar_audio') return 'tour-descarga-abierto';
  if (PASOS_CONFIG_MODAL_TOUR.has(pasoId)) return 'tour-config-abierto';
  return null;
}

export function esPosicionAdaptableTour(paso: PasoTour, posEfectiva: PosicionCardTour | undefined): boolean {
  return posEfectiva === 'adaptable-paso-1'
    || posEfectiva === 'adaptable-paso-2'
    || paso.id === 'paso_10a_abrir_ia';
}

export function esPosicionTopLeftTourPure(
  pasoId: string,
  posEfectiva: PosicionCardTour | undefined,
  subEtapaPaso3: number,
  modalNotasAbierto: boolean
): boolean {
  if (posEfectiva === 'top-left' || pasoId === 'paso_10q_nota_rapida') return true;
  if (pasoId === 'paso_3_leer_y_pausar' && subEtapaPaso3 === 2) return true;
  if (pasoId === 'paso_10r_cuaderno_apuntes') return !modalNotasAbierto;
  return false;
}

export function calcularTopModalDerecho(
  claseModal: string,
  viewportHeight: number,
  cardHeight: number,
  modalBoxTop: number | null
): number {
  const maxTop = viewportHeight - cardHeight - 24;
  if (claseModal === 'tour-config-abierto' || claseModal === 'tour-descarga-abierto') {
    if (modalBoxTop !== null && modalBoxTop > 0) {
      return Math.max(80, Math.min(maxTop, Math.round(modalBoxTop + 20)));
    }
    return Math.max(120, Math.min(maxTop, Math.round(viewportHeight * 0.25)));
  }
  return Math.max(250, Math.min(maxTop, Math.round(viewportHeight * 0.36)));
}

export function calcularPosicionRelativaTour(
  posicion: PosicionCardTour | undefined,
  rect: RectSimpleTour,
  cardWidth: number,
  cardHeight: number,
  vp: ViewportTour
): { top: number; left: number } {
  if (posicion === 'below-offset') {
    return {
      top: Math.min(vp.height - cardHeight - 16, rect.bottom + 15),
      left: Math.max(16, Math.min(vp.width - cardWidth - 25, rect.left + 80)),
    };
  }
  if (posicion === 'left-panel') {
    return {
      top: Math.max(30, Math.min(vp.height - cardHeight - 20, rect.top)),
      left: Math.max(16, rect.left - cardWidth - 25),
    };
  }
  if (posicion === 'top-right') {
    return { top: 70, left: Math.max(16, vp.width - cardWidth - 30) };
  }
  if (posicion === 'above-right') {
    return {
      top: Math.max(16, rect.top - cardHeight - 15),
      left: Math.max(16, Math.min(rect.right + 10, vp.width - cardWidth - 20)),
    };
  }
  if (posicion === 'below-left') {
    return {
      top: Math.min(vp.height - cardHeight - 16, rect.bottom + 15),
      left: Math.max(16, Math.min(rect.left, vp.width - cardWidth - 20)),
    };
  }
  let top = rect.bottom + 12;
  const left = Math.max(16, Math.min(rect.left, vp.width - cardWidth - 20));
  if (top + cardHeight > vp.height - 20) {
    top = Math.max(16, rect.top - cardHeight - 12);
  }
  return { top, left };
}
