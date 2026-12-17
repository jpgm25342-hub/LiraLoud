import { solicitarStreamMicrofono } from '../../core/dialogos/selectorMicrofono';
import {
  cambiarVozLiveLegacy, leerMasterGainLegacy, liraAlertLegacy, obtenerAudioContextCtorLegacy,
} from '../../core/runtime/configRuntime';
import { recargarCatalogoVocesLegacy, solicitarTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { EQ_MUESTRA_KOKORO } from './configVoiceLabCatalogo';

export interface EstadoGrabacionVoiceLab {
  recorder: MediaRecorder | null; chunks: Blob[]; stream: MediaStream | null;
  timer: ReturnType<typeof setInterval> | null; segundos: number;
}
export interface GrabacionVoiceLabCallbacks {
  msgCorta: string; msgPermisoDenegado: string;
  onInicioGrabacion: (tiempoInicial: string) => void; onTiempo: (tiempo: string) => void;
  onProcesando: () => void; onRestaurar: () => void; onAudioListo: (audioBlob: Blob) => Promise<void>;
}

let audioCtxMuestraKokoro: AudioContext | null = null;
let fuenteMuestraKokoro: AudioBufferSourceNode | null = null;

export function crearEstadoGrabacionVoiceLab(): EstadoGrabacionVoiceLab {
  return { recorder: null, chunks: [], stream: null, timer: null, segundos: 0 };
}

export function formatearErrorVoiceLab(err: unknown): string {
  if (typeof err === 'object' && err !== null) {
    const rec = err as { error?: unknown; message?: unknown };
    if (typeof rec.error === 'string' && rec.error) return rec.error;
    if (typeof rec.message === 'string' && rec.message) return rec.message;
    try { return JSON.stringify(err); } catch { return String(err); }
  }
  return String(err);
}

export function leerBlobABase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de audio seleccionado.'));
    reader.onload = (ev) => resolve((typeof ev.target?.result === 'string' ? ev.target.result : '').split(',')[1] ?? '');
    reader.readAsDataURL(blob);
  });
}

function aplicarEqMuestraPCM(ctx: AudioContext, fuente: AudioNode, perfilEq: string): void {
  let ultimo: AudioNode = fuente;
  for (const cfg of EQ_MUESTRA_KOKORO[perfilEq] ?? []) {
    const eq = ctx.createBiquadFilter();
    eq.type = 'peaking'; eq.frequency.value = cfg.frequency; eq.gain.value = cfg.gain;
    if (cfg.Q !== undefined) eq.Q.value = cfg.Q;
    ultimo.connect(eq); ultimo = eq;
  }
  ultimo.connect(leerMasterGainLegacy() ?? ctx.destination);
}

function decodificarPcm16AFloat32(pcmBase64: string): Float32Array {
  const bin = atob(pcmBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const numMuestras = Math.floor(bytes.byteLength / 2);
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, numMuestras);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768.0;
  return float32;
}

export function reproducirMuestraPCM(pcmBase64: string, sampleRate = 24000, perfilEq = 'estudio'): void {
  const AudioCtx = obtenerAudioContextCtorLegacy();
  if (!pcmBase64 || !AudioCtx) return;
  try {
    if (!audioCtxMuestraKokoro) audioCtxMuestraKokoro = new AudioCtx({ sampleRate });
    if (audioCtxMuestraKokoro.state === 'suspended') void audioCtxMuestraKokoro.resume();
    if (fuenteMuestraKokoro) { try { fuenteMuestraKokoro.stop(); } catch { /* noop */ } fuenteMuestraKokoro = null; }
    const float32 = decodificarPcm16AFloat32(pcmBase64);
    const buffer = audioCtxMuestraKokoro.createBuffer(1, float32.length, sampleRate);
    buffer.getChannelData(0).set(float32);
    fuenteMuestraKokoro = audioCtxMuestraKokoro.createBufferSource();
    fuenteMuestraKokoro.buffer = buffer;
    aplicarEqMuestraPCM(audioCtxMuestraKokoro, fuenteMuestraKokoro, perfilEq);
    fuenteMuestraKokoro.start(0);
  } catch (err) {
    console.error('Error al reproducir muestra de voz:', err);
  }
}

export function mezclarACanalMono(audioBuffer: AudioBuffer): Float32Array {
  const len = audioBuffer.length;
  const mono = new Float32Array(len);
  const numChannels = audioBuffer.numberOfChannels;
  for (let c = 0; c < numChannels; c++) {
    const cData = audioBuffer.getChannelData(c);
    for (let i = 0; i < len; i++) mono[i] += cData[i] / numChannels;
  }
  return mono;
}

function escribirAscii(view: DataView, offset: number, texto: string): void {
  for (let i = 0; i < texto.length; i++) view.setUint8(offset + i, texto.charCodeAt(i));
}

function codificarPcm16AWavBlob(channelData: Float32Array, sampleRate: number): Blob {
  const pcmData = new Int16Array(channelData.length);
  for (let i = 0; i < channelData.length; i++) {
    const s = Math.max(-1, Math.min(1, channelData[i]));
    pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const wavBuffer = new ArrayBuffer(44 + pcmData.byteLength);
  const view = new DataView(wavBuffer);
  escribirAscii(view, 0, 'RIFF'); view.setUint32(4, 36 + pcmData.byteLength, true);
  escribirAscii(view, 8, 'WAVE'); escribirAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  escribirAscii(view, 36, 'data'); view.setUint32(40, pcmData.byteLength, true);
  new Uint8Array(wavBuffer, 44).set(new Uint8Array(pcmData.buffer));
  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export async function convertirBlobAudioAWav(audioBlob: Blob): Promise<Blob> {
  const AudioCtx = obtenerAudioContextCtorLegacy();
  if (!AudioCtx) throw new Error('AudioContext no disponible.');
  const audioCtx = new AudioCtx();
  try {
    const audioBuffer = await audioCtx.decodeAudioData(await audioBlob.arrayBuffer());
    const channelData = audioBuffer.numberOfChannels > 1 ? mezclarACanalMono(audioBuffer) : audioBuffer.getChannelData(0);
    return codificarPcm16AWavBlob(channelData, audioBuffer.sampleRate);
  } finally {
    if (audioCtx.state !== 'closed') { try { await audioCtx.close(); } catch { /* noop */ } }
  }
}

export function detectarMimeTypeGrabacionVoiceLab(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return ['audio/webm', 'audio/ogg', 'audio/wav'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

export async function resolverNombreVozLab(
  valorEstado: string, inputId: string, promptMsg: string, sugerido: string
): Promise<string | null> {
  if (valorEstado.trim()) return valorEstado.trim();
  if (typeof document !== 'undefined') {
    const el = document.getElementById(inputId);
    if (el instanceof HTMLInputElement && el.value.trim()) return el.value.trim();
  }
  return solicitarTextoLegacy(promptMsg, sugerido, 'voz');
}

export async function refrescarCatalogoYSeleccionarVozLab(nuevoId?: string | null): Promise<void> {
  await recargarCatalogoVocesLegacy();
  if (!nuevoId || typeof document === 'undefined') return;
  const selPrincipal = document.getElementById('selector-voz-live');
  if (selPrincipal instanceof HTMLSelectElement) { selPrincipal.value = nuevoId; cambiarVozLiveLegacy(); }
}

function detenerStreamsYTimer(estado: EstadoGrabacionVoiceLab): void {
  estado.stream?.getTracks().forEach((track) => track.stop());
  estado.stream = null;
  if (estado.timer !== null) { clearInterval(estado.timer); estado.timer = null; }
}

function formatearTiempoMMSS(segundos: number): string {
  return `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}

async function finalizarGrabacionGenerica(estado: EstadoGrabacionVoiceLab, cfg: GrabacionVoiceLabCallbacks): Promise<void> {
  if (estado.segundos < 2) {
    await liraAlertLegacy(cfg.msgCorta, 'advertencia');
    estado.recorder = null; cfg.onRestaurar(); return;
  }
  const audioBlob = new Blob(estado.chunks, { type: estado.recorder?.mimeType || 'audio/webm' });
  estado.recorder = null;
  await cfg.onAudioListo(audioBlob);
}

async function notificarErrorMicrofono(err: unknown, cfg: GrabacionVoiceLabCallbacks): Promise<void> {
  const errName = typeof err === 'object' && err !== null ? (err as { name?: string }).name : '';
  const esPermiso = errName === 'NotAllowedError' || errName === 'PermissionDeniedError';
  await liraAlertLegacy(
    esPermiso ? cfg.msgPermisoDenegado : `No se pudo acceder al micrófono: ${formatearErrorVoiceLab(err)}`,
    esPermiso ? 'advertencia' : 'error'
  );
  cfg.onRestaurar();
}

function crearMediaRecorderVoiceLab(estado: EstadoGrabacionVoiceLab, cfg: GrabacionVoiceLabCallbacks): MediaRecorder {
  const mimeType = detectarMimeTypeGrabacionVoiceLab();
  const stream = estado.stream as MediaStream;
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  recorder.ondataavailable = (ev) => { if (ev.data?.size > 0) estado.chunks.push(ev.data); };
  recorder.onstop = () => { void finalizarGrabacionGenerica(estado, cfg); };
  return recorder;
}

export async function iniciarODetenerGrabacionGenerica(
  estado: EstadoGrabacionVoiceLab, cfg: GrabacionVoiceLabCallbacks
): Promise<void> {
  if (estado.recorder?.state === 'recording') {
    estado.recorder.stop(); detenerStreamsYTimer(estado); cfg.onProcesando(); return;
  }
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    await liraAlertLegacy('Tu navegador no soporta grabación de audio desde micrófono.', 'advertencia'); return;
  }
  try {
    const stream = await solicitarStreamMicrofono();
    if (!stream) return;
    estado.stream = stream;
    estado.chunks = []; estado.segundos = 0;
    estado.recorder = crearMediaRecorderVoiceLab(estado, cfg);
    estado.recorder.start();
    cfg.onInicioGrabacion('00:00');
    estado.timer = setInterval(() => { estado.segundos += 1; cfg.onTiempo(formatearTiempoMMSS(estado.segundos)); }, 1000);
  } catch (err) {
    detenerStreamsYTimer(estado);
    await notificarErrorMicrofono(err, cfg);
  }
}
