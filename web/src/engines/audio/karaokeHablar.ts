import {
  detenerAudioTutorialLegacy,
  dibujarAudioLegacy,
  eelDetenerStreamingBackendLegacy,
  eelIniciarStreamingHibridoLegacy,
  eelTriggerDuckLegacy,
  leerAudioCtxLegacy,
  leerContextoTeatroAudioLegacy,
  leerCurrentReadingSessionAudioLegacy,
  leerEstadoTimersAudioLegacy,
  leerModoSoloLecturaAudioLegacy,
  leerNextScheduleTimeAudioLegacy,
  leerReadingSessionIdAudioLegacy,
  leerVelocidadLecturaAudioLegacy,
} from '../../compat/audioLegacyHelpers';
import { sincronizarEstadoAudioLegacy } from '../../compat/tutorialBridge';
import { $leyendo } from '../../store';
import { initAudioContext } from './dspAudioEngine';
import { cicloConsumoPiper } from './dspAudioPiper';
import {
  actualizarBotonPlayPause,
  notificarBloqueoSoloLectura,
  resolverVozSeguraParaLectura,
} from './karaokeControles';
import { crearEstadoAlineacionKaraoke } from './karaokePure';
import type { PalabraKaraokeVisual } from './types';

function asegurarAudioCtxParaLectura(esTransicionAutomatica: boolean): void {
  let ctx = leerAudioCtxLegacy();
  if (!ctx) {
    try { ctx = initAudioContext(); } catch (e) { console.warn('AudioCtx init error', e); }
  } else if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const prevNext = leerNextScheduleTimeAudioLegacy();
  if (!esTransicionAutomatica || !ctx || !prevNext || prevNext < ctx.currentTime) {
    sincronizarEstadoAudioLegacy({ nextScheduleTime: ctx ? ctx.currentTime + 0.01 : 0 });
  }
}

function limpiarColaAnteriorParaHablar(): void {
  const { piperQueueTimer, requestID_Karaoke } = leerEstadoTimersAudioLegacy();
  if (piperQueueTimer !== null) clearInterval(piperQueueTimer);
  if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);
  sincronizarEstadoAudioLegacy({
    piperQueueTimer: null,
    requestID_Karaoke: null,
    partituraActual: null,
    isPlayingPiper: false,
  });
}

function iniciarReproduccionPiperDiferida(
  texto: string,
  callback: (() => void) | undefined,
  vozForzada: string | null | undefined,
  esTransicionAutomatica: boolean
): void {
  const velFinal = leerVelocidadLecturaAudioLegacy();
  const vozFinal = resolverVozSeguraParaLectura(vozForzada);

  limpiarColaAnteriorParaHablar();
  sincronizarEstadoAudioLegacy({ onPiperEndCallback: callback ?? null });
  eelDetenerStreamingBackendLegacy(false);
  asegurarAudioCtxParaLectura(esTransicionAutomatica);

  const { teatroActivo, obraActiva, idiomaFiltro } = leerContextoTeatroAudioLegacy();
  eelTriggerDuckLegacy();
  const sesion = leerCurrentReadingSessionAudioLegacy();
  sincronizarEstadoAudioLegacy({ isPlayingPiper: true, colaEsperaPalabras: [] });
  eelIniciarStreamingHibridoLegacy(
    texto,
    vozFinal,
    velFinal,
    sesion,
    teatroActivo,
    obraActiva,
    idiomaFiltro
  );

  const timer = setInterval(cicloConsumoPiper, 15);
  sincronizarEstadoAudioLegacy({ piperQueueTimer: timer, piperSetupTimeout: null });
}

function resetearEstadoVisualHablar(
  listaPalabrasVisuales: PalabraKaraokeVisual[] | null | undefined,
  esTransicionAutomatica: boolean
): void {
  const { requestID_Karaoke } = leerEstadoTimersAudioLegacy();
  if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);
  detenerAudioTutorialLegacy();
  $leyendo.set(true);
  actualizarBotonPlayPause(true);

  const nuevaSesion = leerCurrentReadingSessionAudioLegacy() + 1;
  const nuevoSid = leerReadingSessionIdAudioLegacy() + 1;
  const primera = Array.isArray(listaPalabrasVisuales) && listaPalabrasVisuales.length > 0
    ? listaPalabrasVisuales[0]
    : null;

  sincronizarEstadoAudioLegacy({
    _karaokeAlignState: crearEstadoAlineacionKaraoke(),
    currentReadingSession: nuevaSesion,
    readingSessionID: nuevoSid,
    leyendo: true,
    ...(esTransicionAutomatica ? {} : { nextScheduleTime: 0 }),
    piperJsCompensacion: 1.0,
    requestID_Karaoke: null,
    partituraActual: null,
    progresoFraccional: 0,
    palabraKaraoke: primera,
  });
  dibujarAudioLegacy();
}

export async function hablarTexto(
  texto: string,
  callback?: () => void,
  listaPalabrasVisuales: PalabraKaraokeVisual[] | null = null,
  vozForzada: string | null = null,
  esTransicionAutomatica = false
): Promise<void> {
  if (leerModoSoloLecturaAudioLegacy()) {
    if (!esTransicionAutomatica) notificarBloqueoSoloLectura();
    return;
  }
  const { piperSetupTimeout } = leerEstadoTimersAudioLegacy();
  if (piperSetupTimeout !== null) {
    clearTimeout(piperSetupTimeout);
    sincronizarEstadoAudioLegacy({ piperSetupTimeout: null });
  }
  resetearEstadoVisualHablar(listaPalabrasVisuales, esTransicionAutomatica);
  if (!String(texto || '').trim()) {
    callback?.();
    return;
  }
  const lanzar = () =>
    iniciarReproduccionPiperDiferida(texto || '', callback, vozForzada, esTransicionAutomatica);
  if (esTransicionAutomatica) lanzar();
  else sincronizarEstadoAudioLegacy({ piperSetupTimeout: setTimeout(lanzar, 50) });
}
