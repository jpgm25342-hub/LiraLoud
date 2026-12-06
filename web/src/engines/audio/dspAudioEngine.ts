import {
  actualizarKaraokeIAAudioLegacy,
  actualizarKaraokeSubtitulosAudioLegacy,
  crearAudioContextNavegador,
  dibujarAudioLegacy,
  leerActiveAudioSourcesLegacy,
  leerAlignStateAudioLegacy,
  leerAudioCtxLegacy,
  leerCurrentReadingSessionAudioLegacy,
  leerEstadoPausaYContextoLegacy,
  leerEstadoTimersAudioLegacy,
  leerGainNodeLegacy,
  leerLastProcessedSidAudioLegacy,
  leerLeyendoAudioLegacy,
  leerListaPalabrasActualesAudioLegacy,
  leerNextScheduleTimeAudioLegacy,
  leerPartituraActualAudioLegacy,
  leerPiperSampleRateAudioLegacy,
  leerPitchLecturaAudioLegacy,
  leerUltimoMomentoInicioPiperLegacy,
  leerVolumenPorcentajeAudioLegacy,
  leerVozDspYPerfilesLegacy,
} from '../../compat/audioLegacyHelpers';
import { sincronizarEstadoAudioLegacy } from '../../compat/tutorialBridge';
import { decodificarBase64APcmFloat32, resolverPerfilDspActivo } from './dspAudioPure';
import {
  calcularProgresoPalabraKaraoke,
  crearEstadoAlineacionKaraoke,
  resolverPalabraKaraokePure,
} from './karaokePure';
import type { PartituraPalabra, PerfilDspConfig } from './types';

export function initAudioContext(): AudioContext | null {
  let ctx = leerAudioCtxLegacy();
  if (!ctx || ctx.state === 'closed') {
    ctx = crearAudioContextNavegador();
    if (ctx) sincronizarEstadoAudioLegacy({ audioCtx: ctx });
  }
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function asegurarGainNode(ctx: AudioContext): GainNode {
  let gain = leerGainNodeLegacy();
  if (!gain) {
    gain = ctx.createGain();
    gain.connect(ctx.destination);
    sincronizarEstadoAudioLegacy({ gainNode: gain });
  }
  gain.gain.value = leerVolumenPorcentajeAudioLegacy() / 100;
  return gain;
}

export function conectarCadenaDSP(
  source: AudioNode,
  perfil: PerfilDspConfig,
  destino: AudioNode
): void {
  const ctx = leerAudioCtxLegacy();
  if (!ctx) {
    source.connect(destino);
    return;
  }
  let nodoActual = source;
  for (const f of perfil.filtros) {
    const filtro = ctx.createBiquadFilter();
    filtro.type = f.type;
    filtro.frequency.value = f.frequency;
    if (f.gain !== undefined) filtro.gain.value = f.gain;
    if (f.Q !== undefined) filtro.Q.value = f.Q;
    nodoActual.connect(filtro);
    nodoActual = filtro;
  }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = perfil.comp.threshold;
  comp.knee.value = perfil.comp.knee;
  comp.ratio.value = perfil.comp.ratio;
  if (perfil.comp.attack !== undefined) comp.attack.value = perfil.comp.attack;
  if (perfil.comp.release !== undefined) comp.release.value = perfil.comp.release;
  nodoActual.connect(comp);
  comp.connect(destino);
}

export function conectarFuenteAudioConDSP(source: AudioNode, destino: AudioNode): void {
  const { vozId, perfilKokoro, perfilPiper, eqPersonalizado } = leerVozDspYPerfilesLegacy();
  const perfil = resolverPerfilDspActivo({
    vozId,
    perfilKokoro,
    perfilPiper,
    eqPersonalizado,
  });
  if (!perfil) {
    source.connect(destino);
    return;
  }
  conectarCadenaDSP(source, perfil, destino);
}

function fijarAnclaInicioOracionDSP(paqueteSID: number | undefined, inicio: number): void {
  const lista = leerListaPalabrasActualesAudioLegacy();
  if (lista) {
    for (const p of lista) p.yaLeida = false;
  }
  const { requestID_Karaoke } = leerEstadoTimersAudioLegacy();
  if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);

  sincronizarEstadoAudioLegacy({
    ultimoMomentoInicioPiper: inicio,
    lastProcessedSID: paqueteSID ?? -1,
    _karaokeAlignState: crearEstadoAlineacionKaraoke(),
    requestID_Karaoke: null,
  });
  loopKaraokeAltaPrecision();
}

function registrarFuenteActiva(source: AudioBufferSourceNode): void {
  const fuentes = leerActiveAudioSourcesLegacy();
  fuentes.push(source);
  sincronizarEstadoAudioLegacy({ activeAudioSources: fuentes });
  source.onended = () => {
    const actuales = leerActiveAudioSourcesLegacy();
    const idx = actuales.indexOf(source);
    if (idx > -1) actuales.splice(idx, 1);
    try { source.disconnect(); } catch { /* nodo ya desconectado */ }
  };
}

function esChunkSesionObsoleta(paqueteSID: number | undefined): boolean {
  if (paqueteSID === undefined) return false;
  const sesionActual = leerCurrentReadingSessionAudioLegacy();
  return sesionActual > 0 && paqueteSID !== sesionActual;
}

function calcularInicioSchedule(ahora: number): number {
  const prev = leerNextScheduleTimeAudioLegacy();
  return !prev || prev < ahora ? ahora + 0.01 : prev;
}

export function procesarAudioRaw(b64Str: string, paqueteSID?: number): void {
  if (esChunkSesionObsoleta(paqueteSID)) return;
  const ctx = initAudioContext();
  if (!ctx) return;
  const gain = asegurarGainNode(ctx);

  try {
    const float32Data = decodificarBase64APcmFloat32(b64Str);
    const buffer = ctx.createBuffer(1, float32Data.length, leerPiperSampleRateAudioLegacy());
    buffer.getChannelData(0).set(float32Data);

    const { duracionAudioAcumulada } = leerEstadoPausaYContextoLegacy();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const pitch = leerPitchLecturaAudioLegacy();
    source.playbackRate.value = pitch;
    registrarFuenteActiva(source);
    conectarFuenteAudioConDSP(source, gain);

    const inicio = calcularInicioSchedule(ctx.currentTime);
    source.start(inicio);
    if (paqueteSID !== leerLastProcessedSidAudioLegacy()) {
      fijarAnclaInicioOracionDSP(paqueteSID, inicio);
    }
    sincronizarEstadoAudioLegacy({
      duracionAudioAcumulada: duracionAudioAcumulada + buffer.duration,
      nextScheduleTime: inicio + buffer.duration / pitch,
    });
  } catch (e) {
    console.error('🔥 Error crítico en procesarAudioRaw:', e);
  }
}

function notificarSincroniaExterna(
  tiempoAudioActual: number,
  pAudio: PartituraPalabra | null,
  pIdx: number
): void {
  actualizarKaraokeSubtitulosAudioLegacy(tiempoAudioActual, pAudio, pIdx);
  actualizarKaraokeIAAudioLegacy(tiempoAudioActual, pAudio, pIdx);
}

function procesarFramePartitura(partitura: PartituraPalabra[], tiempoAudioActual: number): void {
  const pIdx = partitura.findIndex(
    (p) => tiempoAudioActual >= p.s - 0.005 && tiempoAudioActual < p.e
  );
  if (pIdx === -1) {
    notificarSincroniaExterna(tiempoAudioActual, null, -1);
    return;
  }
  const pAudio = partitura[pIdx];
  const progreso = calcularProgresoPalabraKaraoke(tiempoAudioActual, pAudio);
  const lista = leerListaPalabrasActualesAudioLegacy();
  const st = leerAlignStateAudioLegacy() ?? crearEstadoAlineacionKaraoke();
  const resuelta = lista ? resolverPalabraKaraokePure(pAudio, lista, pIdx, st) : null;
  sincronizarEstadoAudioLegacy({
    ultimoIdxAudio: pIdx,
    progresoFraccional: progreso,
    _karaokeAlignState: st,
    ...(resuelta ? { palabraKaraoke: resuelta } : {}),
  });
  if (resuelta) dibujarAudioLegacy();
  notificarSincroniaExterna(tiempoAudioActual, pAudio, pIdx);
}

export function loopKaraokeAltaPrecision(): void {
  const ctx = leerAudioCtxLegacy();
  const partitura = leerPartituraActualAudioLegacy();
  if (!leerLeyendoAudioLegacy() || !ctx || !partitura) return;

  const tiempoReal = ctx.currentTime - leerUltimoMomentoInicioPiperLegacy();
  if (tiempoReal < 0) {
    sincronizarEstadoAudioLegacy({
      progresoFraccional: 0,
      requestID_Karaoke: requestAnimationFrame(loopKaraokeAltaPrecision),
    });
    return;
  }

  procesarFramePartitura(partitura, tiempoReal * leerPitchLecturaAudioLegacy());
  sincronizarEstadoAudioLegacy({
    requestID_Karaoke: requestAnimationFrame(loopKaraokeAltaPrecision),
  });
}

function detenerFuentesAudioActivasDsp(): void {
  for (const src of leerActiveAudioSourcesLegacy()) {
    try { src.stop(); } catch { /* fuente ya detenida */ }
    try { src.disconnect(); } catch { /* nodo ya desconectado */ }
  }
}

function suspenderAudioCtxSiProcede(suspenderCtx: boolean): boolean {
  const ctx = leerAudioCtxLegacy();
  if (!suspenderCtx || !ctx || ctx.state === 'closed') return false;
  try { void ctx.suspend(); } catch { /* ignorar error de suspension */ }
  return true;
}

export function detenerAudioDsp(suspenderCtx = true): void {
  const { piperQueueTimer, requestID_Karaoke } = leerEstadoTimersAudioLegacy();
  if (piperQueueTimer !== null) clearInterval(piperQueueTimer);
  if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);
  detenerFuentesAudioActivasDsp();
  const suspendido = suspenderAudioCtxSiProcede(suspenderCtx);
  sincronizarEstadoAudioLegacy({
    piperQueueTimer: null,
    requestID_Karaoke: null,
    partituraActual: null,
    activeAudioSources: [],
    ...(suspendido ? { nextScheduleTime: 0 } : {}),
  });
}

export function destruirDspAudio(): void {
  detenerAudioDsp(true);
  const gain = leerGainNodeLegacy();
  if (gain) {
    try { gain.disconnect(); } catch { /* ignorar desconexion */ }
  }
}
