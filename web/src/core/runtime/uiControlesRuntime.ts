import { crearVistaRuntime } from './runtimeProxy';
import type { OracionKaraoke, PalabraKaraokeVisual } from '../../engines/audio/types';
import type { AjustesLectura, DiccionarioData, EelBridge, SystemMediaStatus, VozDisponible } from '../../types/bridge';
import type { DatosPaginaAudioLegacy, ResultadoMascaraParentesis } from './audioRuntimeTypes';

interface UiControlesWindowView {
  synth?: SpeechSynthesis;
  eel?: Partial<EelBridge>;
  datosPagina?: DatosPaginaAudioLegacy | null;
  dbDiccionario?: DiccionarioData | Record<string, { terms?: Record<string, unknown> }>;
  seccionActual?: string | null;
  vozPredeterminada?: string;
  leyendo?: boolean;
  indiceOracion?: number;
  currentReadingSession?: number;
  palabraHover?: PalabraKaraokeVisual | null;
  palabraContextual?: PalabraKaraokeVisual | null;
  arrastre?: { tipo?: unknown } | null;
  modoCuadroTextoActivo?: boolean;
  creandoZonaExcluida?: boolean;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  activeAudioSources?: AudioBufferSourceNode[];
  piperQueueTimer?: ReturnType<typeof setInterval> | null;
  canvas?: HTMLElement | null;
  obtenerDiccionarioConsolidado?: () => DiccionarioData | Record<string, string> | null;
  dibujar?: () => void;
  reproducirSecuencia?: (idx: number, esAutomatico?: boolean) => Promise<void> | void;
  hablarTexto?: (texto: string, cb?: () => void, lista?: PalabraKaraokeVisual[] | null, voz?: string | null) => Promise<void> | void;
  detenerLectura?: (resetUI?: boolean) => void;
  aplicarMascaraParentesis?: (palabras: PalabraKaraokeVisual[]) => ResultadoMascaraParentesis;
  actualizarBotonEstrella?: () => void;
  aplicarRecorteDinamico?: (valor: number | string) => number | void;
  toggleBotonKofi?: (mostrar?: boolean) => boolean | void;
  ejecutarBusquedaPDF?: () => void;
  abrirModalCreditos?: () => void;
  actualizarCursorSubrayador?: () => void;
  liraAlert?: (msg: string, icono?: string) => Promise<unknown> | void;
}

const runtimeView = crearVistaRuntime<UiControlesWindowView>();
function getWin(): UiControlesWindowView | null {
  return runtimeView;
}
export function leerSynthUiLegacy(): SpeechSynthesis | null {
  const w = getWin();
  return w?.synth ?? (typeof globalThis !== 'undefined' && 'speechSynthesis' in globalThis ? (globalThis.speechSynthesis ?? null) : null);
}
export function leerDatosPaginaUiLegacy(): DatosPaginaAudioLegacy | null {
  const d = getWin()?.datosPagina;
  return d && typeof d === 'object' ? d : null;
}
export function leerDictSeccionActualUiLegacy(): DiccionarioData | null {
  const w = getWin();
  const sec = typeof w?.seccionActual === 'string' ? w.seccionActual : '';
  const terms = sec && w?.dbDiccionario ? w.dbDiccionario[sec]?.terms : undefined;
  return (terms ?? {}) as unknown as DiccionarioData;
}
export function leerVozPredeterminadaUiLegacy(): string { const v = getWin()?.vozPredeterminada; return typeof v === 'string' ? v : ''; }
export function leerEstadoLecturaUiLegacy(): { leyendo: boolean; indiceOracion: number; currentReadingSession: number } {
  const w = getWin();
  return {
    leyendo: Boolean(w?.leyendo),
    indiceOracion: typeof w?.indiceOracion === 'number' ? w.indiceOracion : -1,
    currentReadingSession: typeof w?.currentReadingSession === 'number' ? w.currentReadingSession : 0,
  };
}
export function leerPalabraContextualOHoverUiLegacy(): PalabraKaraokeVisual | null { const w = getWin(); return w?.palabraContextual || w?.palabraHover || null; }
export function leerEstadoCanvasAltUiLegacy(): { canvas: HTMLElement | null; bloqueado: boolean; modoSubrayadorOborrador: boolean } {
  const w = getWin();
  const canvasDom = typeof document !== 'undefined' ? document.getElementById('lienzo-pdf') : null;
  return {
    canvas: w?.canvas ?? canvasDom,
    bloqueado: Boolean(w?.modoCuadroTextoActivo || w?.creandoZonaExcluida || w?.arrastre?.tipo),
    modoSubrayadorOborrador: Boolean(w?.modoSubrayadorActivo || w?.modoBorradorActivo),
  };
}
export function obtenerDiccionarioConsolidadoUiLegacy(): DiccionarioData | null { const fn = getWin()?.obtenerDiccionarioConsolidado; return typeof fn === 'function' ? (fn() as DiccionarioData | null) : null; }
export function dibujarUiLegacy(): void { const fn = getWin()?.dibujar; if (typeof fn === 'function') fn(); }
export function reproducirSecuenciaUiLegacy(idx: number): void { const fn = getWin()?.reproducirSecuencia; if (typeof fn === 'function') void fn(idx); }
export function hablarTextoUiLegacy(texto: string, cb: () => void, lista: PalabraKaraokeVisual[], voz: string): void { const fn = getWin()?.hablarTexto; if (typeof fn === 'function') void fn(texto, cb, lista, voz); }
export function detenerLecturaUiLegacy(resetUI: boolean): void { const fn = getWin()?.detenerLectura; if (typeof fn === 'function') fn(resetUI); }
export function aplicarMascaraParentesisUiLegacy(palabras: PalabraKaraokeVisual[]): ResultadoMascaraParentesis {
  const fn = getWin()?.aplicarMascaraParentesis;
  return typeof fn === 'function' ? fn(palabras) : { listaVisual: palabras, textoClean: palabras.map((p) => p.texto).join(' ').trim() };
}
export function actualizarBotonEstrellaUiLegacy(): void { const fn = getWin()?.actualizarBotonEstrella; if (typeof fn === 'function') fn(); }
export function aplicarRecorteDinamicoUiLegacy(val: number): void { const fn = getWin()?.aplicarRecorteDinamico; if (typeof fn === 'function') fn(val); }
export function toggleBotonKofiUiLegacy(mostrar: boolean): void { const fn = getWin()?.toggleBotonKofi; if (typeof fn === 'function') fn(mostrar); }
export function ejecutarBusquedaPDFUiLegacy(): void { const fn = getWin()?.ejecutarBusquedaPDF; if (typeof fn === 'function') fn(); }
export function invocarAbrirModalCreditosUiLegacy(): boolean { const fn = getWin()?.abrirModalCreditos; if (typeof fn !== 'function') return false; fn(); return true; }
export function invocarActualizarCursorSubrayadorUiLegacy(): boolean { const fn = getWin()?.actualizarCursorSubrayador; if (typeof fn !== 'function') return false; fn(); return true; }
export async function eelObtenerTodasVocesDescargaUiLegacy(voces: VozDisponible[]): Promise<VozDisponible[]> { const fn = getWin()?.eel?.obtener_todas_las_voces_descarga; return typeof fn === 'function' ? await fn(voces)() : []; }
export async function eelGuardarVozDefaultUiLegacy(voz: string): Promise<void> { const fn = getWin()?.eel?.guardar_voz_default; if (typeof fn === 'function') await fn(voz)(); }
export async function eelLimpiarPasteleriaUiLegacy(): Promise<void> { const fn = getWin()?.eel?.limpiar_pasteleria; if (typeof fn === 'function') await fn()(); }
export async function eelReaplicarFiltrosSnapshotUiLegacy(dict: DiccionarioData | null, filtros?: Record<string, unknown> | null): Promise<OracionKaraoke[] | null> {
  const fn = getWin()?.eel?.reaplicar_filtros_desde_snapshot;
  const res = typeof fn === 'function' ? await fn(dict, filtros ?? undefined)() : null;
  return Array.isArray(res) ? (res as unknown as OracionKaraoke[]) : null;
}
export async function eelGuardarAjustesLecturaUiLegacy(ajustes: AjustesLectura): Promise<void> { const fn = getWin()?.eel?.guardar_ajustes_lectura; if (typeof fn === 'function') await fn(ajustes)(); }
export function eelDetenerStreamingBackendUiLegacy(): void { const fn = getWin()?.eel?.detener_streaming_backend; if (typeof fn === 'function') { try { void fn()(); } catch { /* ignorar */ } } }
export function eelSystemMediaPlayPauseUiLegacy(): boolean { const fn = getWin()?.eel?.system_media_play_pause; if (typeof fn !== 'function') return false; void fn()(); return true; }
export async function eelSystemMediaStatusUiLegacy(): Promise<SystemMediaStatus | boolean | null> { const fn = getWin()?.eel?.system_media_status; return typeof fn === 'function' ? await fn()() : null; }
export function eelAbrirDocumentoLegalUiLegacy(archivo: string): boolean { const fn = getWin()?.eel?.abrir_documento_legal; if (typeof fn !== 'function') return false; void fn(archivo)(); return true; }
export function liraAlertUiLegacy(msg: string, icono?: string): void { const fn = getWin()?.liraAlert; if (typeof fn === 'function') void fn(msg, icono); }
