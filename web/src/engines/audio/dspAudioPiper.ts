import {
  eelObtenerChunkAudioLegacy,
  leerAudioCtxLegacy,
  leerCurrentReadingSessionAudioLegacy,
  leerDatosPaginaAudioLegacy,
  leerEstadoPausaYContextoLegacy,
  leerEstadoTimersAudioLegacy,
  leerIndiceOracionAudioLegacy,
  leerIsPlayingPiperAudioLegacy,
  leerLeyendoAudioLegacy,
  leerNextScheduleTimeAudioLegacy,
  leerPausaPuntoAudioLegacy,
} from '../../compat/audioLegacyHelpers';
import { sincronizarEstadoAudioLegacy } from '../../compat/tutorialBridge';
import { procesarAudioRaw } from './dspAudioEngine';
import { calcularDelayFinFrasePiper } from './dspAudioPure';
import type { PaqueteAudioObjeto, PaqueteAudioPiper } from './types';

let timerFinFrase: ReturnType<typeof setTimeout> | null = null;

export function limpiarTimerFinFrasePiper(): void {
  if (timerFinFrase !== null) {
    clearTimeout(timerFinFrase);
    timerFinFrase = null;
  }
}

function ejecutarFinFrasePiper(sesionAlLlegarFin: number, pausaExtra: number): void {
  if (leerCurrentReadingSessionAudioLegacy() !== sesionAlLlegarFin) return;
  sincronizarEstadoAudioLegacy({ isPlayingPiper: false });
  const { onPiperEndCallback } = leerEstadoPausaYContextoLegacy();
  if (!onPiperEndCallback || !leerLeyendoAudioLegacy()) return;
  const nextTime = leerNextScheduleTimeAudioLegacy();
  if (pausaExtra > 0 && nextTime > 0) {
    sincronizarEstadoAudioLegacy({ nextScheduleTime: nextTime + pausaExtra / 1000 });
  }
  onPiperEndCallback();
}

export function manejarFinFrasePiper(): void {
  const sesionAlLlegarFin = leerCurrentReadingSessionAudioLegacy();
  const pausaExtra = leerPausaPuntoAudioLegacy();
  const ctx = leerAudioCtxLegacy();
  const datos = leerDatosPaginaAudioLegacy();
  const idx = leerIndiceOracionAudioLegacy();
  const haySiguiente = Boolean(datos?.oraciones && idx >= 0 && idx + 1 < datos.oraciones.length);
  const delay = calcularDelayFinFrasePiper(
    ctx ? ctx.currentTime : 0,
    leerNextScheduleTimeAudioLegacy(),
    haySiguiente
  );

  limpiarTimerFinFrasePiper();
  timerFinFrase = setTimeout(() => {
    timerFinFrase = null;
    ejecutarFinFrasePiper(sesionAlLlegarFin, pausaExtra);
  }, delay);

  const { piperQueueTimer } = leerEstadoTimersAudioLegacy();
  if (piperQueueTimer !== null) {
    clearInterval(piperQueueTimer);
    sincronizarEstadoAudioLegacy({ piperQueueTimer: null });
  }
}

function enrutarLyricsPiper(paquete: PaqueteAudioObjeto, sesionActual: number): void {
  if (!Array.isArray(paquete.data)) return;
  if (paquete.sid === undefined || paquete.sid >= sesionActual) {
    sincronizarEstadoAudioLegacy({ partituraActual: paquete.data });
  }
}

function enrutarMetaOFinPiper(tipo: string, paquete: PaqueteAudioObjeto): void {
  if (tipo === 'meta' && typeof paquete.sr === 'number') {
    sincronizarEstadoAudioLegacy({ piperSampleRate: paquete.sr });
    return;
  }
  if (tipo === 'fin' || tipo === 'FIN') manejarFinFrasePiper();
}

function enrutarPaqueteObjeto(paquete: PaqueteAudioObjeto, sesionActual: number): void {
  if (paquete.sid !== undefined && paquete.sid !== sesionActual) return;
  const tipo = paquete.t || '';
  if (tipo === 'lyrics') { enrutarLyricsPiper(paquete, sesionActual); return; }
  if (tipo === 'a') { if (paquete.d) procesarAudioRaw(paquete.d, paquete.sid); return; }
  enrutarMetaOFinPiper(tipo, paquete);
}

export function enrutarPaquetePiper(paquete: PaqueteAudioPiper | null | undefined): void {
  if (!paquete) return;
  const sesionActual = leerCurrentReadingSessionAudioLegacy();
  if (typeof paquete === 'string') {
    if (paquete === 'fin' || paquete === 'FIN') manejarFinFrasePiper();
    return;
  }
  enrutarPaqueteObjeto(paquete, sesionActual);
}

export function cicloConsumoPiper(): void {
  if (!leerIsPlayingPiperAudioLegacy()) return;
  try {
    const promesa = eelObtenerChunkAudioLegacy();
    if (!promesa) return;
    promesa.then(enrutarPaquetePiper).catch(() => {
      sincronizarEstadoAudioLegacy({ isPlayingPiper: false });
    });
  } catch (e) {
    console.error('🔥 [ADUANA] Error crítico:', e);
    sincronizarEstadoAudioLegacy({ isPlayingPiper: false });
  }
}
