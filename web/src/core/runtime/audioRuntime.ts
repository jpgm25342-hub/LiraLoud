import { crearVistaRuntime } from './runtimeProxy';
import type {
  EstadoAlineacionKaraoke,
  OracionKaraoke,
  PalabraKaraokeVisual,
  PaqueteAudioPiper,
  ParametrosEqPersonalizado,
  PartituraPalabra,
  ResultadoTraduccion,
} from '../../engines/audio/types';
import { $modoPrivacidad } from '../../store';
import type { DiccionarioData } from '../../types/bridge';
import type { AudioLegacyWindowView, DatosPaginaAudioLegacy, ResultadoMascaraParentesis } from './audioRuntimeTypes';

const runtimeView = crearVistaRuntime<AudioLegacyWindowView>();
function getWin(): AudioLegacyWindowView | null {
  return runtimeView;
}

function leerNum(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function leerStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function esPrivacidadActivaAudio(): boolean {
  const w = getWin();
  return $modoPrivacidad.get() || Boolean(w?.modoPrivacidadEstricta);
}

export function leerAudioCtxLegacy(): AudioContext | null {
  return getWin()?.audioCtx ?? null;
}

export function crearAudioContextNavegador(): AudioContext | null {
  const w = getWin();
  const Ctor = w?.webkitAudioContext ?? (typeof AudioContext !== 'undefined' ? AudioContext : undefined);
  return typeof Ctor === 'function' ? new Ctor() : null;
}

export function leerGainNodeLegacy(): GainNode | null {
  return getWin()?.gainNode ?? null;
}

export function leerCurrentReadingSessionAudioLegacy(): number {
  return leerNum(getWin()?.currentReadingSession, 0);
}

export function leerReadingSessionIdAudioLegacy(): number {
  return leerNum(getWin()?.readingSessionID, 0);
}

export function leerLeyendoAudioLegacy(): boolean {
  return Boolean(getWin()?.leyendo);
}

export function leerIsPlayingPiperAudioLegacy(): boolean {
  return Boolean(getWin()?.isPlayingPiper);
}

export function leerModoSoloLecturaAudioLegacy(): boolean {
  return Boolean(getWin()?.modoSoloLecturaActivo);
}

export function leerNextScheduleTimeAudioLegacy(): number {
  return leerNum(getWin()?.nextScheduleTime, 0);
}

export function leerUltimoMomentoInicioPiperLegacy(): number {
  return leerNum(getWin()?.ultimoMomentoInicioPiper, 0);
}

export function leerLastProcessedSidAudioLegacy(): number {
  return leerNum(getWin()?.lastProcessedSID, -1);
}

export function leerPiperSampleRateAudioLegacy(): number {
  return leerNum(getWin()?.piperSampleRate, 22050);
}

export function leerPitchLecturaAudioLegacy(): number {
  const p = leerNum(getWin()?.pitchLectura, 1.0);
  return p > 0 ? p : 1.0;
}

export function leerPausaPuntoAudioLegacy(): number {
  const p = leerNum(getWin()?.pausaPunto, 300);
  return p > 0 ? p : 0;
}

export function leerVolumenPorcentajeAudioLegacy(): number {
  return leerNum(getWin()?.volumenPorcentaje, 100);
}

export function leerVelocidadLecturaAudioLegacy(): number {
  const w = getWin();
  if (typeof w?.velocidadLectura === 'number' && Number.isFinite(w.velocidadLectura)) {
    return w.velocidadLectura;
  }
  if (typeof document === 'undefined') return 1.0;
  const slider = (document.getElementById('velocidad') || document.getElementById('rango-velocidad')) as HTMLInputElement | null;
  const parsed = slider ? Number.parseFloat(slider.value) : 1.0;
  return Number.isFinite(parsed) ? parsed : 1.0;
}

export function leerDatosPaginaAudioLegacy(): DatosPaginaAudioLegacy | null {
  const d = getWin()?.datosPagina;
  return d && typeof d === 'object' ? d : null;
}

export function leerIndiceOracionAudioLegacy(): number {
  return leerNum(getWin()?.indiceOracion, -1);
}

export function leerOracionActivaAudioLegacy(): OracionKaraoke | null {
  return getWin()?.oracionActiva ?? null;
}

export function leerPartituraActualAudioLegacy(): PartituraPalabra[] | null {
  const p = getWin()?.partituraActual;
  return Array.isArray(p) ? p : null;
}

export function leerListaPalabrasActualesAudioLegacy(): PalabraKaraokeVisual[] | null {
  const l = getWin()?.listaPalabrasActuales;
  return Array.isArray(l) ? l : null;
}

export function leerActiveAudioSourcesLegacy(): AudioBufferSourceNode[] {
  const s = getWin()?.activeAudioSources;
  return Array.isArray(s) ? s : [];
}

export function leerEstadoTimersAudioLegacy(): {
  piperQueueTimer: ReturnType<typeof setInterval> | null;
  requestID_Karaoke: number | null;
  piperSetupTimeout: ReturnType<typeof setTimeout> | null;
  timerAutoAvance: ReturnType<typeof setTimeout> | null;
} {
  const w = getWin();
  return {
    piperQueueTimer: w?.piperQueueTimer ?? null,
    requestID_Karaoke: w?.requestID_Karaoke ?? null,
    piperSetupTimeout: w?.piperSetupTimeout ?? null,
    timerAutoAvance: w?.timerAutoAvance ?? null,
  };
}

function leerSynthLegacy(w: AudioLegacyWindowView | null): SpeechSynthesis | null {
  if (w?.synth) return w.synth;
  return typeof globalThis !== 'undefined' && 'speechSynthesis' in globalThis ? (globalThis.speechSynthesis ?? null) : null;
}

export function leerEstadoPausaYContextoLegacy(): {
  ultimoIdxAudio: number | undefined;
  palabraPausada: PalabraKaraokeVisual | null;
  palabraContextual: PalabraKaraokeVisual | null;
  palabraHover: PalabraKaraokeVisual | null;
  rutaPDFActual: string;
  paginaActual: number;
  bloqueoCambioPagina: boolean;
  promesaCargaPagina: Promise<unknown> | null;
  tutorialActivo: boolean;
  capturandoCorte: boolean;
  oracionRecortadaIdx: number;
  duracionAudioAcumulada: number;
  onPiperEndCallback: (() => void) | null;
  synth: SpeechSynthesis | null;
} {
  const w = getWin();
  return {
    ultimoIdxAudio: typeof w?.ultimoIdxAudio === 'number' ? w.ultimoIdxAudio : undefined,
    palabraPausada: w?.palabraPausada ?? null,
    palabraContextual: w?.palabraContextual ?? null,
    palabraHover: w?.palabraHover ?? null,
    rutaPDFActual: leerStr(w?.rutaPDFActual),
    paginaActual: leerNum(w?.paginaActual, 0),
    bloqueoCambioPagina: Boolean(w?.bloqueoCambioPagina),
    promesaCargaPagina: w?._promesaCargaPaginaActual ?? null,
    tutorialActivo: Boolean(w?.tutorialActivo),
    capturandoCorte: Boolean(w?.capturandoCorte),
    oracionRecortadaIdx: leerNum(w?._oracionRecortadaActivaIdx, -1),
    duracionAudioAcumulada: leerNum(w?.duracionAudioAcumulada, 0),
    onPiperEndCallback: typeof w?.onPiperEndCallback === 'function' ? w.onPiperEndCallback : null,
    synth: leerSynthLegacy(w),
  };
}

export function leerAlignStateAudioLegacy(): EstadoAlineacionKaraoke | null {
  return getWin()?._karaokeAlignState ?? null;
}

export function leerCachesTraduccionAudioLegacy(): {
  cache: Map<string, ResultadoTraduccion> | null;
  promesas: Map<string, Promise<ResultadoTraduccion>> | null;
} {
  const w = getWin();
  return { cache: w?.cacheTraduccionesJS ?? null, promesas: w?.promesasTraduccionJS ?? null };
}

export function leerVozDspYPerfilesLegacy(): {
  vozId: string;
  perfilKokoro: string;
  perfilPiper: string;
  eqPersonalizado: ParametrosEqPersonalizado;
} {
  const w = getWin();
  const domVal = (id: string): string =>
    typeof document !== 'undefined'
      ? ((document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '')
      : '';
  const vozId = leerStr(w?.vozActivaSnapshot) || domVal('selector-voz-live');
  const perfilKokoro = w?.cachePerfilesEqKokoro?.[vozId] || 'estudio';
  const perfilPiper = leerStr(w?.perfilEqPiperActivo) || domVal('sel-eq-piper-perfil') || 'estudio';
  return {
    vozId,
    perfilKokoro,
    perfilPiper,
    eqPersonalizado: {
      graves: Number.parseFloat(domVal('rng-eq-piper-graves') || '0'),
      medios: Number.parseFloat(domVal('rng-eq-piper-medios') || '0'),
      agudos: Number.parseFloat(domVal('rng-eq-piper-agudos') || '0'),
      corte: Number.parseFloat(domVal('rng-eq-piper-corte') || '8000'),
    },
  };
}

export function leerVozInicialLecturaLegacy(vozForzada?: string | null): string {
  const w = getWin();
  const selVal = typeof document !== 'undefined'
    ? ((document.getElementById('selector-voz-live') as HTMLSelectElement | null)?.value ?? '')
    : '';
  return vozForzada || leerStr(w?.vozIntencionUsuario) || selVal;
}

export function leerVozActualSecuenciaLegacy(): string {
  const w = getWin();
  const selVal = typeof document !== 'undefined'
    ? ((document.getElementById('selector-voz-live') as HTMLSelectElement | null)?.value ?? '')
    : '';
  return leerStr(w?.vozActivaSnapshot) || leerStr(w?.vozPredeterminada) || selVal;
}

export function leerIdsVocesPythonLocalesLegacy(): string[] {
  const lista = getWin()?.vocesPython;
  if (!Array.isArray(lista)) return [];
  return lista.map((v) => leerStr(v?.id)).filter((id) => id.length > 0);
}

export function esVozOnlineRestringidaLegacy(vozId: string): boolean | null {
  const fn = getWin()?.esVozOnlineRestringida;
  return typeof fn === 'function' ? Boolean(fn(vozId)) : null;
}

export function leerContextoTeatroAudioLegacy(): { teatroActivo: boolean; obraActiva: string; idiomaFiltro: string } {
  const w = getWin();
  const chk = typeof document !== 'undefined'
    ? (document.getElementById('chk-teatro-global') as HTMLInputElement | null)
    : null;
  const filtro = typeof document !== 'undefined'
    ? (document.getElementById('filtro-idioma') as HTMLInputElement | HTMLSelectElement | null)
    : null;
  return {
    teatroActivo: Boolean(chk?.checked),
    obraActiva: leerStr(w?.obraActualTeatro) || 'General',
    idiomaFiltro: filtro?.value || '',
  };
}

export function eelObtenerChunkAudioLegacy(): Promise<PaqueteAudioPiper | null> | null {
  const fn = getWin()?.eel?.obtener_chunk_audio;
  if (typeof fn !== 'function') return null;
  const p = fn()();
  return p && typeof p.then === 'function' ? (p as unknown as Promise<PaqueteAudioPiper | null>) : null;
}

export function eelIniciarStreamingHibridoLegacy(
  texto: string,
  vozId: string,
  velocidad: number,
  sessionId: number,
  teatroActivo: boolean,
  obraActiva: string,
  idiomaFiltro: string
): void {
  const fn = getWin()?.eel?.iniciar_streaming_hibrido;
  if (typeof fn === 'function') {
    void fn(texto, vozId, velocidad, sessionId, teatroActivo, obraActiva, idiomaFiltro);
  }
}

export function eelDetenerStreamingBackendLegacy(limpiarHorno?: boolean): void {
  const fn = getWin()?.eel?.detener_streaming_backend;
  if (typeof fn === 'function') {
    try { void fn(limpiarHorno)(); } catch { /* ignorar error del puente */ }
  }
}

export function eelPrenderHornoParaSiguienteLegacy(
  textoSig: string,
  vozId: string,
  velocidad: number,
  idiomaFiltro: string
): void {
  const fn = getWin()?.eel?.prender_horno_para_siguiente;
  if (typeof fn === 'function') {
    void fn(textoSig, vozId, velocidad, idiomaFiltro);
  }
}

export function eelTraducirTextoBackendLegacy(
  texto: string,
  origen: string,
  destino: string,
  motor: string
): Promise<ResultadoTraduccion> | null {
  const fn = getWin()?.eel?.traducir_texto_backend;
  if (typeof fn !== 'function') return null;
  return fn(texto, origen, destino, motor)() as Promise<ResultadoTraduccion>;
}

export function eelTriggerDuckLegacy(): void {
  const fn = getWin()?.eel?.backend_trigger_duck;
  if (typeof fn === 'function') void fn()();
}

export function eelTriggerUnduckLegacy(): void {
  const fn = getWin()?.eel?.backend_trigger_unduck;
  if (typeof fn === 'function') void fn()();
}

export function dibujarAudioLegacy(): void {
  const fn = getWin()?.dibujar;
  if (typeof fn === 'function') fn();
}

export function cambiarPaginaAudioLegacy(delta: number): void {
  const fn = getWin()?.cambiarPagina;
  if (typeof fn === 'function') fn(delta);
}

export function cargarPaginaAudioLegacy(pagina: number): Promise<void> | void {
  const fn = getWin()?.cargarPagina;
  if (typeof fn === 'function') return fn(pagina);
}

export async function esperarCargaPaginaAudioLegacy(): Promise<void> {
  const w = getWin();
  if (typeof w?.esperarCargaPaginaActual === 'function') {
    await w.esperarCargaPaginaActual();
  } else if (w?._promesaCargaPaginaActual) {
    await w._promesaCargaPaginaActual;
  }
}

export function aplicarMascaraParentesisLegacy(palabras: PalabraKaraokeVisual[]): ResultadoMascaraParentesis {
  const fn = getWin()?.aplicarMascaraParentesis;
  if (typeof fn === 'function') return fn(palabras);
  return {
    listaVisual: palabras,
    textoClean: palabras.map((p) => p.texto).join(' ').trim(),
  };
}

export function empezarDesdePalabraAudioLegacy(palabra: PalabraKaraokeVisual): void {
  const fn = getWin()?.empezarDesdePalabra;
  if (typeof fn === 'function') fn(palabra);
}

export function mostrarSubtituloTraduccionAudioLegacy(texto: string, origen?: string, destino?: string): void {
  const fn = getWin()?.mostrarSubtituloTraduccion;
  if (typeof fn === 'function') fn(texto, origen, destino);
}

export function limpiarSubtitulosTraduccionAudioLegacy(): void {
  const fn = getWin()?.limpiarSubtitulosTraduccion;
  if (typeof fn === 'function') fn();
}

export function actualizarKaraokeSubtitulosAudioLegacy(
  tiempoAudioActual: number,
  pAudio?: PartituraPalabra | null,
  pIdx?: number
): void {
  const fn = getWin()?.actualizarKaraokeSubtitulos;
  if (typeof fn === 'function') fn(tiempoAudioActual, pAudio, pIdx);
}

export function actualizarKaraokeIAAudioLegacy(
  tiempoAudioActual: number,
  pAudio?: PartituraPalabra | null,
  pIdx?: number
): void {
  const fn = getWin()?.actualizarKaraokeIA;
  if (typeof fn === 'function') fn(tiempoAudioActual, pAudio, pIdx);
}

export function restaurarOracionesRecortadasAudioLegacy(): void {
  const fn = getWin()?.restaurarOracionesRecortadas;
  if (typeof fn === 'function') fn();
}

export function detenerAudioTutorialLegacy(): void {
  const fn = getWin()?.detenerAudioTutorial;
  if (typeof fn === 'function') fn();
}

export function limpiarCapaTextoSoloLecturaAudioLegacy(): void {
  const fn = getWin()?.limpiarCapaTextoSoloLectura;
  if (typeof fn === 'function') fn();
}

export function mostrarOverlayCargaAudioLegacy(mostrar: boolean): void {
  const fn = getWin()?.mostrarOverlayCargaAudio;
  if (typeof fn === 'function') fn(mostrar);
}

export function dibujarCortesEnCanvasAudioLegacy(): void {
  const fn = getWin()?.dibujarCortesEnCanvas;
  if (typeof fn === 'function') fn();
}

export function toggleCapturaCorteAudioLegacy(activo: boolean): void {
  const fn = getWin()?.toggleCapturaCorte;
  if (typeof fn === 'function') fn(activo);
}

export function notificarToastOEstadoAudioLegacy(msg: string): void {
  const w = getWin();
  if (typeof w?.mostrarToastLira === 'function') w.mostrarToastLira(msg);
  else if (typeof w?.actualizarEstado === 'function') w.actualizarEstado(msg);
}

export function traducirI18nAudioLegacy(key: string, fallback: string): string {
  const fn = getWin()?.t;
  return typeof fn === 'function' ? (fn(key, fallback) || fallback) : fallback;
}

export function existeFuncionWindowAudioLegacy(nombre: string): boolean {
  const w = getWin() as Record<string, unknown> | null;
  return Boolean(w && typeof w[nombre] === 'function');
}
export function obtenerDiccionarioConsolidadoAudioLegacy(): DiccionarioData | Record<string, string> | null {
  const fn = getWin()?.obtenerDiccionarioConsolidado;
  return typeof fn === 'function' ? fn() : null;
}
export async function eelLimpiarPasteleriaLegacy(): Promise<void> {
  const fn = getWin()?.eel?.limpiar_pasteleria;
  if (typeof fn === 'function') await fn()();
}
export async function eelReaplicarFiltrosSnapshotLegacy(
  dictActual: DiccionarioData | Record<string, string> | null,
  resegmentar: boolean
): Promise<unknown> {
  const fn = getWin()?.eel?.reaplicar_filtros_desde_snapshot;
  return typeof fn === 'function' ? fn(dictActual as DiccionarioData | null, null, resegmentar)() : null;
}
export function leerContextoSoloLecturaLegacy() {
  const w = getWin();
  return {
    nivelZoomPDF: typeof w?.nivelZoomPDF === 'number' && w.nivelZoomPDF > 0 ? w.nivelZoomPDF : 1.0,
    tokenCargaActual: leerNum(w?.tokenCargaActual, 0),
    resaltadoPagina: typeof w?.resaltadoPagina === 'number' ? w.resaltadoPagina : null,
    preservarResaltado: Boolean(w?._preservarResaltadoEnSalto),
    totalPaginas: leerNum(w?.totalPaginas, 0),
    memoriaLayout: w?.memoriaLayout ?? null,
    flagsEdicion: {
      modoSubrayadorActivo: Boolean(w?.modoSubrayadorActivo),
      modoBorradorActivo: Boolean(w?.modoBorradorActivo),
      modoEditorTextoActivo: Boolean(w?.modoEditorTextoActivo),
      modoCuadroTextoActivo: Boolean(w?.modoCuadroTextoActivo),
      modoMoverElementosActivo: Boolean(w?.modoMoverElementosActivo),
      modoFigurasActivo: Boolean(w?.modoFigurasActivo),
    },
  };
}
export function sincronizarCursorVisorSoloLecturaLegacy(): void { getWin()?.LiraEditorCursores?.sincronizarCursorVisor?.(); }
export function limpiarResaltadoBusquedaSoloLecturaLegacy(): void { getWin()?.limpiarResaltadoBusqueda?.(false); }
export async function eelObtenerVistaRapidaSoloLecturaLegacy(num: number): Promise<Record<string, unknown> | null> {
  const fn = getWin()?.eel?.obtener_vista_rapida_pagina;
  if (typeof fn !== 'function') return null;
  try { return (await fn(num, true)()) as Record<string, unknown> | null; }
  catch { return (await fn(num)()) as Record<string, unknown> | null; }
}
export async function eelObtenerPaginaDataSoloLecturaLegacy(num: number): Promise<Record<string, unknown> | null> {
  const fn = getWin()?.eel?.obtener_pagina_data;
  return typeof fn === 'function'
    ? ((await fn(num, null, null, null, false, false, null, 0, false)()) as Record<string, unknown> | null)
    : null;
}
