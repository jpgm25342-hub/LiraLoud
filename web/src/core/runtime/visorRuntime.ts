import { crearVistaRuntime } from './runtimeProxy';
import type { LimitesVisiblesRecorte } from '../../components/config/types';
import type {
  CorteVertical, DatosPaginaPdf, LimitesHorizontalesMapa, MemoriaLayoutLibro, ZonaExcluida,
} from '../../engines/pdf/types';
import { detenerGuillotinaAudioRuntime as detenerGuillotinaAudioLegacy } from './engineRuntimeOps';
import type {
  ArrastreCanvas, ArrastreZonaExcluida, GuiaCorteVTutorial, GuiaLimiteHTutorial,
  GuiaZonaExcluidaTutorial, OracionPdf, PalabraPdf, VisorLegacyWindowView, ZonaExcluidaTemp,
} from './visorRuntimeTypes';

const runtimeView = crearVistaRuntime<VisorLegacyWindowView>();
function getWin(): VisorLegacyWindowView | null {
  return runtimeView;
}
function leerNumO(val: unknown, def: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : def;
}
function leerObjO<T extends object>(val: unknown): T | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val) ? (val as T) : null;
}
function leerArrO<T>(val: unknown): T[] { return Array.isArray(val) ? (val as T[]) : []; }

export function leerDatosPaginaVisor(): DatosPaginaPdf | null { return leerObjO<DatosPaginaPdf>(getWin()?.datosPagina); }
export function leerNivelZoomVisor(): number {
  const z = leerNumO(getWin()?.nivelZoomPDF, 1.0);
  return z > 0 ? z : 1.0;
}
export function leerCortesVVisor(): CorteVertical[] { return leerArrO<CorteVertical>(getWin()?.cortesV); }
export function leerLimitesHVisor(): LimitesHorizontalesMapa { return leerObjO<LimitesHorizontalesMapa>(getWin()?.limitesH) ?? {}; }
export function leerZonasExcluidasVisor(): ZonaExcluida[] { return leerArrO<ZonaExcluida>(getWin()?.zonasExcluidas); }
export function leerMemoriaLayoutVisor(): MemoriaLayoutLibro { return leerObjO<MemoriaLayoutLibro>(getWin()?.memoriaLayout) ?? {}; }
export function leerPaginaActualVisor(): number { return leerNumO(getWin()?.paginaActual, 0); }
export function leerOracionActivaVisor(): OracionPdf | null { return leerObjO<OracionPdf>(getWin()?.oracionActiva); }
export function leerPalabraHoverVisor(): PalabraPdf | null { return leerObjO<PalabraPdf>(getWin()?.palabraHover); }
export function leerPalabraKaraokeVisor(): PalabraPdf | null { return leerObjO<PalabraPdf>(getWin()?.palabraKaraoke); }
export function leerArrastreVisor(): ArrastreCanvas {
  return leerObjO<ArrastreCanvas>(getWin()?.arrastre) ?? { tipo: null, index: -1, colKey: null, cual: null };
}

export function leerFlagsVisor(): {
  modoSoloLecturaActivo: boolean; modoSubrayadorActivo: boolean; modoBorradorActivo: boolean;
  modoCuadroTextoActivo: boolean; tutorialActivo: boolean; corteVSeleccionado: number; handleJustClicked: boolean;
} {
  const w = getWin();
  return {
    modoSoloLecturaActivo: Boolean(w?.modoSoloLecturaActivo),
    modoSubrayadorActivo: Boolean(w?.modoSubrayadorActivo),
    modoBorradorActivo: Boolean(w?.modoBorradorActivo),
    modoCuadroTextoActivo: Boolean(w?.modoCuadroTextoActivo),
    tutorialActivo: Boolean(w?.tutorialActivo),
    corteVSeleccionado: leerNumO(w?.corteVSeleccionado, -1),
    handleJustClicked: Boolean(w?.handleJustClicked),
  };
}

export function leerGuiasTutorialVisor(): {
  tutorialActivo: boolean; guiaCorteV: GuiaCorteVTutorial | null;
  guiaLimiteH: GuiaLimiteHTutorial | null; guiaZonaExcluida: GuiaZonaExcluidaTutorial | null;
} {
  const w = getWin();
  return {
    tutorialActivo: Boolean(w?.tutorialActivo),
    guiaCorteV: leerObjO<GuiaCorteVTutorial>(w?.tutorialGuiaCorteV),
    guiaLimiteH: leerObjO<GuiaLimiteHTutorial>(w?.tutorialGuiaLimiteH),
    guiaZonaExcluida: leerObjO<GuiaZonaExcluidaTutorial>(w?.tutorialGuiaZonaExcluida),
  };
}

export function leerImagenCacheadaVisor(): { canvas: HTMLImageElement | null; src: string | null } {
  const w = getWin();
  const img = w?.imagenCacheadaCanvas;
  const src = w?.imagenCacheadaSrc;
  return {
    canvas: typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement ? img : null,
    src: typeof src === 'string' ? src : null,
  };
}

export function leerProgresoKaraokeVisor(): { subI: number; subT: number; progreso: number } {
  const w = getWin();
  const partitura = w?.partituraActual;
  const idx = leerNumO(w?.ultimoIdxAudio, -1);
  const pAudio = Array.isArray(partitura) && idx !== -1 ? partitura[idx] : null;
  const subI = pAudio ? leerNumO(pAudio.sub_i, 0) : 0;
  const subTRaw = pAudio ? leerNumO(pAudio.sub_t, 1) : 1;
  return { subI, subT: subTRaw > 0 ? subTRaw : 1, progreso: leerNumO(w?.progresoFraccional, 0) };
}

export function leerEstadoZonasVisor(): {
  hoverIndex: number; hoverTache: number; creando: boolean; temp: ZonaExcluidaTemp | null;
  puntoInicio: { x: number; y: number } | null; arrastreZona: ArrastreZonaExcluida | null;
} {
  const w = getWin();
  return {
    hoverIndex: leerNumO(w?.zonaExcluidaHoverIndex, -1),
    hoverTache: leerNumO(w?.hoverTacheZonaExcluida, -1),
    creando: Boolean(w?.creandoZonaExcluida),
    temp: leerObjO<ZonaExcluidaTemp>(w?.zonaExcluidaTemp),
    puntoInicio: leerObjO<{ x: number; y: number }>(w?.puntoInicioZona),
    arrastreZona: leerObjO<ArrastreZonaExcluida>(w?.arrastreZonaExcluida),
  };
}

export function leerEstadoSubrayadorVisor(): {
  isDragging: boolean; startIndex: number; currentIndex: number; isRightClickErasing: boolean;
} {
  const w = getWin();
  return {
    isDragging: Boolean(w?.isDraggingSubrayador),
    startIndex: leerNumO(w?.startIndexSubrayado, -1),
    currentIndex: leerNumO(w?.currentIndexSubrayado, -1),
    isRightClickErasing: Boolean(w?.isRightClickErasing),
  };
}

export function aplicarRecorteDinamicoVisorLegacy(recorte: number): void {
  const fn = getWin()?.aplicarRecorteDinamico;
  if (typeof fn === 'function') fn(recorte);
}
export function aplicarResaltadoBuscadorVisorLegacy(ctx: CanvasRenderingContext2D, z: number): void {
  const fn = getWin()?.aplicarResaltadoBuscador;
  if (typeof fn === 'function') fn(ctx, z);
}
export function limpiarCapaTextoSoloLecturaVisorLegacy(): void {
  const fn = getWin()?.limpiarCapaTextoSoloLectura;
  if (typeof fn === 'function') fn();
}
export function obtenerLimitesVisiblesRecorteVisorLegacy(): LimitesVisiblesRecorte {
  const fn = getWin()?.obtenerLimitesVisiblesRecorte;
  return typeof fn === 'function' ? fn() : { minY: 0, maxY: 9999, minX: 0, maxX: 9999, cropH: 0, cropV: 0, activo: false };
}
export function notificarToastVisorLegacy(msg: string, icono?: string): void {
  const w = getWin();
  if (typeof w?.mostrarToast === 'function') w.mostrarToast(msg, icono);
  else if (typeof w?.mostrarToastLira === 'function') w.mostrarToastLira(msg, icono);
}
export function guardarEstadoPaginaVisorLegacy(): void {
  const fn = getWin()?.guardarEstadoPaginaActual;
  if (typeof fn === 'function') fn();
}
export function cargarPaginaVisorLegacy(pagina: number): void {
  const fn = getWin()?.cargarPagina;
  if (typeof fn === 'function') void fn(pagina);
}
export function recalcularLayoutVisorLegacy(): boolean {
  const fn = getWin()?.recalcularLayoutPaginaActual;
  if (typeof fn !== 'function') return false;
  void fn();
  return true;
}
export function iniciarTrazoSubrayadoVisorLegacy(): void {
  const fn = getWin()?.iniciarTrazoSubrayado;
  if (typeof fn === 'function') fn();
}
export function procesarPalabraSubrayadoVisorLegacy(): void {
  const fn = getWin()?.procesarPalabraSubrayado;
  if (typeof fn === 'function') fn();
}
export function finalizarTrazoSubrayadoVisorLegacy(): void {
  const fn = getWin()?.finalizarTrazoSubrayado;
  if (typeof fn === 'function') fn();
}
export function finalizarTrazoBorradoVisorLegacy(): void {
  const fn = getWin()?.finalizarTrazoBorrado;
  if (typeof fn === 'function') fn();
}
export function borrarSubrayadoPuntualVisorLegacy(pdfX: number, pdfY: number): void {
  const fn = getWin()?.borrarSubrayadoPuntual;
  if (typeof fn === 'function') fn(pdfX, pdfY);
}
export function actualizarCursorSubrayadorVisorLegacy(): void {
  const fn = getWin()?.actualizarCursorSubrayador;
  if (typeof fn === 'function') fn();
}
export function buscarOracionPorGeometriaVisorLegacy(palabra: PalabraPdf): number {
  const fn = getWin()?.buscarOracionPorGeometria;
  return typeof fn === 'function' ? fn(palabra) : -1;
}
export function restaurarOracionesRecortadasVisorLegacy(): void {
  const fn = getWin()?.restaurarOracionesRecortadas;
  if (typeof fn === 'function') fn();
}
export function reproducirSecuenciaVisorLegacy(idx: number): void {
  const fn = getWin()?.reproducirSecuencia;
  if (typeof fn === 'function') fn(idx);
}
export function empezarDesdePalabraVisorLegacy(palabra: PalabraPdf): void {
  const fn = getWin()?.empezarDesdePalabra;
  if (typeof fn === 'function') fn(palabra);
}
export function abrirDiccionarioConPalabraVisorLegacy(texto: string): void {
  const fn = getWin()?.abrirDiccionarioConPalabra;
  if (typeof fn === 'function') fn(texto);
}
export function detenerAudioGuillotinaVisorLegacy(): void { detenerGuillotinaAudioLegacy(); }
