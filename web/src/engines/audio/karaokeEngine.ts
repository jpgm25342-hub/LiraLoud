import {
  dibujarAudioLegacy,
  eelDetenerStreamingBackendLegacy,
  eelTriggerDuckLegacy,
  eelTriggerUnduckLegacy,
  empezarDesdePalabraAudioLegacy,
  esperarCargaPaginaAudioLegacy,
  leerAlignStateAudioLegacy,
  leerCachesTraduccionAudioLegacy,
  leerDatosPaginaAudioLegacy,
  leerEstadoPausaYContextoLegacy,
  leerEstadoTimersAudioLegacy,
  leerIndiceOracionAudioLegacy,
  leerLeyendoAudioLegacy,
  leerListaPalabrasActualesAudioLegacy,
  leerModoSoloLecturaAudioLegacy,
  limpiarSubtitulosTraduccionAudioLegacy,
  restaurarOracionesRecortadasAudioLegacy,
} from '../../compat/audioLegacyHelpers';
import { sincronizarEstadoAudioLegacy } from '../../compat/tutorialBridge';
import { $leyendo } from '../../store';
import { destruirDspAudio, detenerAudioDsp } from './dspAudioEngine';
import { limpiarTimerFinFrasePiper } from './dspAudioPiper';
import { actualizarBotonPlayPause, notificarBloqueoSoloLectura } from './karaokeControles';
import { hablarTexto } from './karaokeHablar';
import { crearEstadoAlineacionKaraoke, resolverPalabraKaraokePure } from './karaokePure';
import {
  ejecutarPasoSecuencia,
  limpiarTimersSecuencia,
  manejarFinDePaginaLectura as manejarFinDePaginaImpl,
} from './karaokeSecuencia';
import { cancelarTimersTraduccion } from './karaokeTraduccion';
import type { PalabraKaraokeVisual, PartituraPalabra } from './types';

export { hablarTexto };

export function reproducirSecuencia(idx: number, esAutomatico = false): Promise<void> {
  return ejecutarPasoSecuencia(idx, esAutomatico, {
    detenerLectura,
    reproducirSecuencia,
  });
}

export function manejarFinDePaginaLectura(): void {
  manejarFinDePaginaImpl(detenerLectura);
}

export function togglePlayPause(): void {
  if (leerLeyendoAudioLegacy()) pausarLectura();
  else void iniciarLectura();
}

export function toggleLectura(): void {
  togglePlayPause();
}

async function esperarCargaSiBloqueado(): Promise<void> {
  if (!leerEstadoPausaYContextoLegacy().bloqueoCambioPagina) return;
  try { await esperarCargaPaginaAudioLegacy(); } catch { /* ignorar error de espera */ }
}

export async function iniciarLectura(): Promise<void> {
  if (leerModoSoloLecturaAudioLegacy()) { notificarBloqueoSoloLectura(); return; }
  if (leerLeyendoAudioLegacy()) return;
  await esperarCargaSiBloqueado();

  const datos = leerDatosPaginaAudioLegacy();
  if (leerLeyendoAudioLegacy() || !datos?.oraciones?.length) return;

  eelTriggerDuckLegacy();
  $leyendo.set(true);
  sincronizarEstadoAudioLegacy({ leyendo: true });
  actualizarBotonPlayPause(true);

  const { palabraPausada } = leerEstadoPausaYContextoLegacy();
  if (palabraPausada) {
    sincronizarEstadoAudioLegacy({ palabraPausada: null });
    empezarDesdePalabraAudioLegacy(palabraPausada);
    return;
  }
  const idx = leerIndiceOracionAudioLegacy();
  const idxInicio = idx === -1 ? 0 : idx;
  if (idx === -1) sincronizarEstadoAudioLegacy({ indiceOracion: 0 });
  void reproducirSecuencia(idxInicio);
}

export function pausarLectura(): void {
  if (!leerLeyendoAudioLegacy()) return;
  eelTriggerUnduckLegacy();
  $leyendo.set(false);
  actualizarBotonPlayPause(false);

  const lista = leerListaPalabrasActualesAudioLegacy();
  const { ultimoIdxAudio } = leerEstadoPausaYContextoLegacy();
  const palabra =
    lista && ultimoIdxAudio !== undefined && ultimoIdxAudio >= 0 ? lista[ultimoIdxAudio] : null;
  sincronizarEstadoAudioLegacy({
    leyendo: false,
    ...(palabra ? { palabraPausada: palabra } : {}),
  });
  detenerLectura(false);
}

function limpiarTimersDeControl(): void {
  const { piperSetupTimeout, timerAutoAvance } = leerEstadoTimersAudioLegacy();
  if (piperSetupTimeout !== null) clearTimeout(piperSetupTimeout);
  if (timerAutoAvance !== null) clearTimeout(timerAutoAvance);
  limpiarTimerFinFrasePiper();
  limpiarTimersSecuencia();
  cancelarTimersTraduccion();
  sincronizarEstadoAudioLegacy({ piperSetupTimeout: null, timerAutoAvance: null });
}

function resetearUiAlDetener(): void {
  restaurarOracionesRecortadasAudioLegacy();
  actualizarBotonPlayPause(false);
  limpiarSubtitulosTraduccionAudioLegacy();
  leerCachesTraduccionAudioLegacy().promesas?.clear();
  sincronizarEstadoAudioLegacy({
    _oracionRecortadaActivaIdx: -1,
    palabraPausada: null,
    oracionActiva: null,
    palabraKaraoke: null,
  });
  dibujarAudioLegacy();
}

export function detenerLectura(resetUI = true): void {
  limpiarTimersDeControl();
  const estabaLeyendo = leerLeyendoAudioLegacy();
  if (resetUI === false && estabaLeyendo) {
    const { piperQueueTimer, requestID_Karaoke } = leerEstadoTimersAudioLegacy();
    if (piperQueueTimer !== null) clearInterval(piperQueueTimer);
    if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);
    sincronizarEstadoAudioLegacy({ piperQueueTimer: null, requestID_Karaoke: null, partituraActual: null });
    return;
  }
  if (estabaLeyendo) eelTriggerUnduckLegacy();
  $leyendo.set(false);
  sincronizarEstadoAudioLegacy({ leyendo: false, isPlayingPiper: false });
  leerEstadoPausaYContextoLegacy().synth?.cancel();
  detenerAudioDsp(resetUI);
  eelDetenerStreamingBackendLegacy();
  if (resetUI) resetearUiAlDetener();
}

export function resolverPalabraKaraoke(
  pAudio: PartituraPalabra | null | undefined,
  listaPalabras: PalabraKaraokeVisual[] | null | undefined,
  pIdx = -1
): PalabraKaraokeVisual | null {
  const st = leerAlignStateAudioLegacy() ?? crearEstadoAlineacionKaraoke();
  const res = resolverPalabraKaraokePure(pAudio, listaPalabras, pIdx, st);
  sincronizarEstadoAudioLegacy({ _karaokeAlignState: st });
  return res;
}

export function destruirMotorKaraoke(): void {
  detenerLectura(true);
  destruirDspAudio();
}
