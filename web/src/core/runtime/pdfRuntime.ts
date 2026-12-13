import { crearVistaRuntime } from './runtimeProxy';
import type { AjustesLectura, DiccionarioData } from '../../types/bridge';
import type {
  CorteVertical,
  DatosPaginaPdf,
  LimitesHorizontalesMapa,
  MemoriaLayoutLibro,
  ZonaExcluida,
} from '../../engines/pdf/types';
import type { PdfLegacyWindowView } from './pdfRuntimeTypes';

const runtimeView = crearVistaRuntime<PdfLegacyWindowView>();
function getWin(): PdfLegacyWindowView | null {
  return runtimeView;
}

function leerNum(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function leerStr(val: unknown): string | null {
  return typeof val === 'string' ? val : null;
}

function leerArr<T>(val: unknown): T[] | null {
  return Array.isArray(val) ? (val as T[]) : null;
}

function leerObj<T extends object>(val: unknown): T | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val) ? (val as T) : null;
}

export interface EstadoPdfLegacyLeido {
  rutaPDFActual: string | null;
  paginaActual: number | null;
  totalPaginas: number | null;
  datosPagina: DatosPaginaPdf | null | undefined;
  cortesV: CorteVertical[] | null;
  limitesH: LimitesHorizontalesMapa | null;
  zonasExcluidas: ZonaExcluida[] | null;
  memoriaLayout: MemoriaLayoutLibro | null;
  bloqueoCambioPagina: boolean | null;
  tipoDocumento: string | null;
  vozPredeterminada: string | null;
  velocidadLectura: number | null;
}

export function leerEstadoPdfLegacy(): EstadoPdfLegacyLeido {
  const win = getWin();
  return {
    rutaPDFActual: leerStr(win?.rutaPDFActual),
    paginaActual: leerNum(win?.paginaActual),
    totalPaginas: leerNum(win?.totalPaginas),
    datosPagina: win?.datosPagina === null ? null : (leerObj<DatosPaginaPdf>(win?.datosPagina) ?? undefined),
    cortesV: leerArr<CorteVertical>(win?.cortesV),
    limitesH: leerObj<LimitesHorizontalesMapa>(win?.limitesH),
    zonasExcluidas: leerArr<ZonaExcluida>(win?.zonasExcluidas),
    memoriaLayout: leerObj<MemoriaLayoutLibro>(win?.memoriaLayout),
    bloqueoCambioPagina: typeof win?.bloqueoCambioPagina === 'boolean' ? win.bloqueoCambioPagina : null,
    tipoDocumento: leerStr(win?.tipoDocumento),
    vozPredeterminada: leerStr(win?.vozPredeterminada),
    velocidadLectura: leerNum(win?.velocidadLectura),
  };
}

export function leerZoomPdfLegacy(): number {
  const z = leerNum(getWin()?.nivelZoomPDF);
  return z !== null && z > 0 ? z : 1.0;
}

export function leerAutoOcrActivoLegacy(): boolean { return Boolean(getWin()?.autoOCRActivo); }
export function leerAutoLayoutActivoLegacy(): boolean { return Boolean(getWin()?.autoLayoutActivo); }
export function leerModoSoloLecturaLegacy(): boolean { return Boolean(getWin()?.modoSoloLecturaActivo); }
export function leerTutorialActivoLegacy(): boolean { return Boolean(getWin()?.tutorialActivo); }
export function leerModoEditorTextoLegacy(): boolean { return getWin()?.modoEditorTextoActivo === true; }
export function leerModoMoverElementosLegacy(): boolean { return getWin()?.modoMoverElementosActivo === true; }
export function leerModoPrivacidadPdfLegacy(): boolean { return getWin()?.modoPrivacidadEstricta === true; }

export function leerVozActivaSnapshotLegacy(): string {
  const v = getWin()?.vozActivaSnapshot;
  return typeof v === 'string' ? v : '';
}

export function leerResaltadoPaginaLegacy(): number | null {
  return leerNum(getWin()?.resaltadoPagina);
}

export function leerPreservarResaltadoLegacy(): boolean { return Boolean(getWin()?._preservarResaltadoEnSalto); }
export function leerAutoContinuarLecturaLegacy(): boolean { return Boolean(getWin()?.autoContinuarLectura); }

export function leerCorteVSeleccionadoLegacy(): number {
  return leerNum(getWin()?.corteVSeleccionado) ?? -1;
}

export function detenerLecturaLegacy(): void {
  const fn = getWin()?.detenerLectura;
  if (typeof fn === 'function') fn();
}

export function dibujarPdfLegacy(): void {
  const fn = getWin()?.dibujar;
  if (typeof fn === 'function') fn();
}

export function iniciarLecturaLegacy(): void {
  const fn = getWin()?.iniciarLectura;
  if (typeof fn === 'function') void fn();
}

export function cerrarEditorTextoLegacy(): void {
  const fn = getWin()?.cerrarEditorTexto;
  if (typeof fn === 'function') fn();
}

export function renderizarBloquesEditorLegacy(): void {
  const fn = getWin()?.renderizarBloquesEditor;
  if (typeof fn === 'function') void fn();
}

export function obtenerDiccionarioConsolidadoLegacy(): DiccionarioData | Record<string, string> | null {
  const fn = getWin()?.obtenerDiccionarioConsolidado;
  return typeof fn === 'function' ? fn() : null;
}

export function ocultarHUDScannerOCRLegacy(): void {
  const fn = getWin()?.ocultarHUDScannerOCR;
  if (typeof fn === 'function') fn();
}

export function abrirModalOCRDecisionLegacy(): void {
  const fn = getWin()?.abrirModalOCRDecision;
  if (typeof fn === 'function') fn();
}

export function iniciarBatchOCRLegacy(inicio = 0, fin: number | null = null): void {
  const fn = getWin()?.iniciarBatchOCR;
  if (typeof fn === 'function') void fn(inicio, fin);
}

export function mostrarToastPdfLegacy(msg: string, tipo?: string): void {
  const fn = getWin()?.mostrarToastLira;
  if (typeof fn === 'function') fn(msg, tipo);
}

export function liraAlertPdfLegacy(msg: string, tipo?: string): void {
  const fn = getWin()?.liraAlert;
  if (typeof fn === 'function') void fn(msg, tipo);
}

export function cerrarLanzadorLegacy(): void {
  const fn = getWin()?.cerrarLanzador;
  if (typeof fn === 'function') fn();
}

export function abrirLanzadorLegacy(): void {
  const fn = getWin()?.abrirLanzador;
  if (typeof fn === 'function') fn();
}

export function destruirBienvenidaLegacy(): void {
  const fn = getWin()?._destruirBienvenida;
  if (typeof fn === 'function') fn();
}

export function mostrarBienvenidaLegacy(): void {
  const fn = getWin()?._mostrarBienvenida;
  if (typeof fn === 'function') fn();
}

export function cargarHistorialChatDocumentoLegacy(): void {
  const fn = getWin()?.cargarHistorialChatDocumento;
  if (typeof fn === 'function') void fn();
}

export function reiniciarLibroTeatroLegacy(ruta?: string): void {
  const fn = getWin()?.reiniciarLibroTeatro;
  if (typeof fn === 'function') fn(ruta);
}

export function compilarLibroTeatroPaginaLegacy(numPagina: number, oraciones?: unknown): void {
  const fn = getWin()?.compilarLibroTeatroPagina;
  if (typeof fn === 'function') fn(numPagina, oraciones);
}

export async function cargarPaginaSoloLecturaRapidaLegacy(num: number): Promise<boolean> {
  const fn = getWin()?.cargarPaginaSoloLecturaRapida;
  return typeof fn === 'function' ? Boolean(await fn(num)) : false;
}

export function limpiarResaltadoBusquedaLegacy(redibujar = false): void {
  const fn = getWin()?.limpiarResaltadoBusqueda;
  if (typeof fn === 'function') fn(redibujar);
}

export function limpiarEstadoMoverElementosLegacy(): void {
  const fn = getWin()?.limpiarEstadoMoverElementos;
  if (typeof fn === 'function') fn();
}

export function limpiarCapaMoverElementosLegacy(): void {
  const fn = getWin()?.limpiarCapaMoverElementos;
  if (typeof fn === 'function') fn();
}

export function cargarYRenderizarElementosMoverLegacy(): void {
  const fn = getWin()?.cargarYRenderizarElementosMover;
  if (typeof fn === 'function') void fn();
}

export function toggleModoMoverElementosLegacy(activo?: boolean): void {
  const fn = getWin()?.toggleModoMoverElementos;
  if (typeof fn === 'function') fn(activo);
}

export function toggleOpcionesSegmentacionPdfLegacy(): void {
  const fn = getWin()?.toggleOpcionesSegmentacion;
  if (typeof fn === 'function') fn();
}

export function guardarTodosAjustesPdfLegacy(forceRamReload = false): void {
  const fn = getWin()?.guardarTodosAjustes;
  if (typeof fn === 'function') void fn(forceRamReload);
}

export function sincronizarConfigTabsDesdeAjustesLegacy(ajustes: AjustesLectura): void {
  const fn = getWin()?.sincronizarConfigTabsDesdeAjustes;
  if (typeof fn === 'function') fn(ajustes);
}
