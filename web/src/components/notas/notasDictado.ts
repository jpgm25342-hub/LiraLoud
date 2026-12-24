import { map } from 'nanostores';
import { solicitarStreamMicrofono } from '../../core/dialogos/selectorMicrofono';
import {
  leerIdiomaDictadoLegacy,
  mostrarAlertaLegacy,
  poblarSelectIdiomasLegacy,
  sincronizarIdiomaDictadoLegacy,
  sincronizarNotaSeleccionadaLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { t } from '../../i18n';
import { $ajustes } from '../../store';
import {
  $notaSeleccionada,
  registrarHookCierreNotaRapida,
} from './notasCoreState';
import { normalizarResultadoGuardarNota } from './types';

export type EstadoDictadoBtn = 'inactivo' | 'grabando' | 'procesando';

export interface ConfigUiDictado {
  grabando: boolean;
  title: string;
  texto: string;
}

export const CONFIG_UI_DICTADO: Record<EstadoDictadoBtn, ConfigUiDictado> = {
  grabando: {
    grabando: true,
    title: '🎙️ Grabando... Clic para transcribir',
    texto: 'Detener',
  },
  procesando: {
    grabando: false,
    title: 'Transcribiendo audio localmente...',
    texto: 'Procesando...',
  },
  inactivo: {
    grabando: false,
    title: 'Dictar con Micrófono',
    texto: 'Dictar',
  },
};

const MIME_CANDIDATOS_DICTADO: ReadonlyArray<string> = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
];

export const $dictadoEstadoPorBoton = map<Record<string, EstadoDictadoBtn>>({});

let mediaRecorderDictado: MediaRecorder | null = null;
let mediaStreamDictado: MediaStream | null = null;
let chunksAudioDictado: Blob[] = [];
let mimeTypeDictado = 'audio/webm';
let reconociendoVozActivo = false;
let transcribiendoDictado = false;
let btnDictadoActualId: string | null = null;

function setEstadoBotonDictado(btnId: string, estado: EstadoDictadoBtn): void {
  $dictadoEstadoPorBoton.set({
    ...$dictadoEstadoPorBoton.get(),
    [btnId]: estado,
  });
}

function seleccionarMimeTypeDictado(): string {
  if (
    typeof MediaRecorder === 'undefined' ||
    typeof MediaRecorder.isTypeSupported !== 'function'
  ) {
    return '';
  }
  return MIME_CANDIDATOS_DICTADO.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

function resolverIdiomaDictado(): string {
  if (typeof document !== 'undefined') {
    const sel = document.getElementById('sel-idioma-dictado');
    if (sel instanceof HTMLSelectElement && sel.value) {
      return sel.value;
    }
  }
  const delStore = $ajustes.get().idioma_dictado;
  if (typeof delStore === 'string' && delStore) return delStore;
  return leerIdiomaDictadoLegacy();
}

export function inicializarSelectorIdiomaDictado(
  valorInicial: string | null = null
): void {
  if (typeof document === 'undefined') return;
  const sel = document.getElementById('sel-idioma-dictado');
  if (!(sel instanceof HTMLSelectElement)) return;

  if (sel.options.length === 0) {
    const optAuto = document.createElement('option');
    optAuto.value = 'auto';
    optAuto.setAttribute('data-i18n', 'opt-dictado-auto');
    optAuto.textContent = t('opt-dictado-auto', 'Detección automática');
    sel.appendChild(optAuto);
  }
  if (sel.options.length <= 1) {
    poblarSelectIdiomasLegacy(sel);
  }
  if (valorInicial) {
    sel.value = valorInicial;
    sincronizarIdiomaDictadoLegacy(sel.value || 'auto');
  }
}

function liberarStreamDictado(): void {
  if (!mediaStreamDictado) return;
  for (const track of mediaStreamDictado.getTracks()) {
    track.stop();
  }
  mediaStreamDictado = null;
}

function blobABase64Dictado(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result ?? '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el audio grabado.'));
    reader.readAsDataURL(blob);
  });
}

function mensajeErrorMicrofonoDictado(err: unknown): string {
  const nombre =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : '';
  if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError') {
    return 'Permiso de micrófono denegado. Permite el acceso al micrófono para usar el dictado.';
  }
  if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError') {
    return 'No se detectó ningún micrófono disponible.';
  }
  return 'No se pudo acceder al micrófono para iniciar el dictado.';
}

function leerTextoTranscripcion(raw: unknown): {
  exito: boolean;
  texto: string;
  error: string;
} {
  const base = normalizarResultadoGuardarNota(raw);
  const texto =
    typeof raw === 'object' && raw !== null && 'texto' in raw
      ? String((raw as { texto?: unknown }).texto ?? '')
      : '';
  return { exito: base.exito, texto, error: base.error };
}

export function insertarTextoDictadoEnEditor(editorId: string, texto: string): void {
  if (typeof document === 'undefined' || !texto) return;
  const editor = document.getElementById(editorId);
  if (!editor) return;
  editor.focus();

  const textoFormateado = texto.charAt(0).toUpperCase() + texto.slice(1);
  const contenidoActual = editor.innerHTML.trim();
  const vacio = contenidoActual === '' || contenidoActual === '<br>';
  editor.innerHTML = vacio
    ? `${textoFormateado}. `
    : `${editor.innerHTML} ${textoFormateado}. `;

  editor.scrollTop = editor.scrollHeight;
  if (editorId === 'nota-editor-content') {
    const actual = $notaSeleccionada.get();
    if (actual) {
      const actualizada = { ...actual, contenido: editor.innerHTML };
      $notaSeleccionada.set(actualizada);
      sincronizarNotaSeleccionadaLegacy(actualizada);
    }
  }
}

async function enviarAudioATranscripcion(blob: Blob, editorId: string): Promise<void> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  if (typeof bridge?.transcribir_dictado_voz !== 'function') {
    await mostrarAlertaLegacy(
      'El servicio local de transcripción no está disponible.',
      'mic'
    );
    return;
  }

  const base64 = await blobABase64Dictado(blob);
  const idioma = resolverIdiomaDictado();
  const raw: unknown = await bridge.transcribir_dictado_voz(
    base64,
    mimeTypeDictado,
    idioma
  )();
  const res = leerTextoTranscripcion(raw);
  if (res.exito) {
    if (res.texto) insertarTextoDictadoEnEditor(editorId, res.texto);
    return;
  }
  await mostrarAlertaLegacy(
    res.error || 'No se pudo transcribir el audio grabado.',
    'mic'
  );
}

async function procesarAudioGrabadoDictado(
  editorId: string,
  btnId: string
): Promise<void> {
  const chunks = chunksAudioDictado;
  chunksAudioDictado = [];
  liberarStreamDictado();

  if (chunks.length === 0) {
    setEstadoBotonDictado(btnId, 'inactivo');
    return;
  }

  transcribiendoDictado = true;
  setEstadoBotonDictado(btnId, 'procesando');
  try {
    const blob = new Blob(chunks, { type: mimeTypeDictado || 'audio/webm' });
    await enviarAudioATranscripcion(blob, editorId);
  } catch {
    await mostrarAlertaLegacy('Error al transcribir el audio grabado.', 'mic');
  } finally {
    transcribiendoDictado = false;
    setEstadoBotonDictado(btnId, 'inactivo');
  }
}

function crearMediaRecorderDictado(
  stream: MediaStream,
  editorId: string,
  btnId: string
): MediaRecorder {
  const candidato = seleccionarMimeTypeDictado();
  mimeTypeDictado = candidato || 'audio/webm';
  const opciones = candidato ? { mimeType: mimeTypeDictado } : undefined;
  const recorder = new MediaRecorder(stream, opciones);

  recorder.ondataavailable = (ev: BlobEvent) => {
    if (ev.data && ev.data.size > 0) {
      chunksAudioDictado.push(ev.data);
    }
  };
  recorder.onstop = () => {
    mediaRecorderDictado = null;
    reconociendoVozActivo = false;
    void procesarAudioGrabadoDictado(editorId, btnId);
  };
  recorder.onerror = () => {
    mediaRecorderDictado = null;
    chunksAudioDictado = [];
    reconociendoVozActivo = false;
    liberarStreamDictado();
    setEstadoBotonDictado(btnId, 'inactivo');
    void mostrarAlertaLegacy(
      'Ocurrió un error al grabar el audio de dictado.',
      'mic'
    );
  };
  return recorder;
}

async function iniciarDictadoVoz(editorId: string, btnId: string): Promise<void> {
  const soportaMedia =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof MediaRecorder !== 'undefined';

  if (!soportaMedia) {
    await mostrarAlertaLegacy(
      'Tu entorno no soporta grabación de audio con MediaRecorder.',
      'mic'
    );
    return;
  }

  try {
    const stream = await solicitarStreamMicrofono();
    if (!stream) return;
    mediaStreamDictado = stream;
    chunksAudioDictado = [];
    btnDictadoActualId = btnId;
    mediaRecorderDictado = crearMediaRecorderDictado(
      mediaStreamDictado,
      editorId,
      btnId
    );
    mediaRecorderDictado.start();
    reconociendoVozActivo = true;
    setEstadoBotonDictado(btnId, 'grabando');
  } catch (err) {
    liberarStreamDictado();
    reconociendoVozActivo = false;
    setEstadoBotonDictado(btnId, 'inactivo');
    await mostrarAlertaLegacy(mensajeErrorMicrofonoDictado(err), 'mic');
  }
}

export function detenerDictadoVoz(): void {
  reconociendoVozActivo = false;
  if (mediaRecorderDictado && mediaRecorderDictado.state !== 'inactive') {
    try {
      mediaRecorderDictado.stop();
      return;
    } catch {
      // Continuar al limpiado completo de estado y stream si stop() falla
    }
  }
  mediaRecorderDictado = null;
  chunksAudioDictado = [];
  liberarStreamDictado();
  if (btnDictadoActualId) {
    setEstadoBotonDictado(btnDictadoActualId, 'inactivo');
  }
}

export async function toggleDictadoVoz(
  editorId = 'nota-editor-content',
  btnId = 'btn-dictar-nota-general'
): Promise<void> {
  if (transcribiendoDictado) return;
  if (reconociendoVozActivo) {
    detenerDictadoVoz();
    return;
  }
  await iniciarDictadoVoz(editorId, btnId);
}

registrarHookCierreNotaRapida(detenerDictadoVoz);
