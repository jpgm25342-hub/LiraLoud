import { crearVistaRuntime } from './runtimeProxy';
import type { InfoFuenteCatalogo } from '../../engines/editor/types';
import type { DatosPaginaPdf, MemoriaLayoutLibro } from '../../engines/pdf/types';
import { $modoPrivacidad } from '../../store';
import type { PdfBBox, RpcStatusResponse } from '../../types/bridge';
import type {
  EditorTextoLegacyWindowView,
  RespuestaBloquesTextoPagina,
  RespuestaDescargarFuenteEditor,
  RespuestaListarFuentesEditor,
} from './editorRuntimeTypes';

export interface ResultadoBusquedaFuente {
  familia: string;
  clave: string;
  instalada: boolean;
  descargable: boolean;
  categoria?: string;
  origen?: string;
}

export interface RespuestaBuscarFuentesEditor extends RpcStatusResponse {
  resultados?: ResultadoBusquedaFuente[];
}

export interface SugerenciaFuenteEquivalente {
  familia: string;
  clave: string;
  instalada: boolean;
  descargable: boolean;
  razon?: string;
}

export interface RespuestaSugerirEquivalenteEditor extends RpcStatusResponse {
  fuente_original?: string;
  instalada?: boolean;
  sugerencia?: SugerenciaFuenteEquivalente | null;
}

export interface VarianteFuenteLocalCss {
  variante: string;
  weight?: number | string;
  style?: string;
  mime?: string;
  format?: string;
  data_url: string;
}

export interface RespuestaObtenerFuenteLocalCss extends RpcStatusResponse {
  familia?: string;
  variantes?: VarianteFuenteLocalCss[];
}

const runtimeView = crearVistaRuntime<EditorTextoLegacyWindowView>();
function getWin(): EditorTextoLegacyWindowView | null {
  return runtimeView;
}

function leerNumeroFinito(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function leerObjetoLegacy<T extends object>(val: unknown): T | null {
  return val && typeof val === 'object' ? (val as T) : null;
}

export function leerContextoDocumentoEditorLegacy(): {
  rutaPDFActual: string;
  paginaActual: number;
  datosPagina: DatosPaginaPdf | null;
  memoriaLayout: MemoriaLayoutLibro | null;
  nivelZoomPDF: number;
} {
  const w = getWin();
  const rutaPDFActual = typeof w?.rutaPDFActual === 'string' ? w.rutaPDFActual : '';
  const paginaActual = leerNumeroFinito(w?.paginaActual, 0);
  const datosPagina = leerObjetoLegacy<DatosPaginaPdf>(w?.datosPagina);
  const memoriaLayout = leerObjetoLegacy<MemoriaLayoutLibro>(w?.memoriaLayout);
  const zoomRaw = leerNumeroFinito(w?.nivelZoomPDF, 1.0);
  const nivelZoomPDF = zoomRaw > 0 ? zoomRaw : 1.0;
  return { rutaPDFActual, paginaActual, datosPagina, memoriaLayout, nivelZoomPDF };
}

export function obtenerEscalaBaseEditorLegacy(paginaActual: number): number {
  const { datosPagina, memoriaLayout } = leerContextoDocumentoEditorLegacy();
  const memEscala = memoriaLayout?.[String(paginaActual)]?.escala;
  if (typeof memEscala === 'number' && Number.isFinite(memEscala) && memEscala > 0) return memEscala;
  const zoomDatos = datosPagina?.factor_zoom;
  if (typeof zoomDatos === 'number' && Number.isFinite(zoomDatos) && zoomDatos > 0) return zoomDatos;
  return 0;
}

export function leerCatalogoFuentesEditorLegacy(): InfoFuenteCatalogo[] {
  const lista = getWin()?.catalogoFuentesEditor;
  return Array.isArray(lista) ? lista : [];
}

export function leerModoEditorTextoActivoLegacy(): boolean {
  return getWin()?.modoEditorTextoActivo === true;
}

export function esPrivacidadActivaEditorLegacy(): boolean {
  return Boolean($modoPrivacidad.get() || getWin()?.modoPrivacidadEstricta === true);
}

export function notificarBloqueoPrivacidadEditorLegacy(accion: string): void {
  const w = getWin();
  if (typeof w?.notificarBloqueoPrivacidad === 'function') {
    w.notificarBloqueoPrivacidad(accion);
    return;
  }
  const msg = `Modo privacidad activo: bloqueado (${accion}).`;
  if (typeof w?.mostrarToastLira === 'function') {
    w.mostrarToastLira(msg, 'advertencia');
  } else if (typeof w?.liraAlert === 'function') {
    void w.liraAlert(msg, 'advertencia');
  }
}

function apagarSiActivo(activo: unknown, fn?: (val?: boolean) => void): void {
  if (activo && typeof fn === 'function') fn(false);
}

export function desactivarOtrosModosEditorLegacy(): void {
  const w = getWin();
  if (!w) return;
  apagarSiActivo(w.modoBorradorActivo, w.toggleModoBorrador);
  apagarSiActivo(w.modoSubrayadorActivo, w.toggleModoSubrayador);
  apagarSiActivo(w.modoCuadroTextoActivo, w.activarModoCuadroTexto);
  apagarSiActivo(w.modoRecorteActivo, w.toggleModoRecorteExtraccion);
  apagarSiActivo(w.modoMoverElementosActivo, w.toggleModoMoverElementos);
  apagarSiActivo(w.capturandoCorte, w.toggleCapturaCorte);
  if (typeof document === 'undefined') return;
  const chkLimites = document.getElementById('chk-dibujar-limites') as HTMLInputElement | null;
  if (chkLimites?.checked) {
    chkLimites.checked = false;
    if (typeof w.toggleDibujoLimites === 'function') w.toggleDibujoLimites(false);
  }
}

export function actualizarCapaSoloLecturaEditorLegacy(): void {
  const fn = getWin()?.actualizarEstadoInteractivoCapaSoloLectura;
  if (typeof fn === 'function') fn();
}

export function sincronizarCursorVisorEditorLegacy(): void {
  getWin()?.LiraEditorCursores?.sincronizarCursorVisor?.();
}

export function aplicarModoCursorEditorLegacy(modo: string): void {
  getWin()?.LiraEditorCursores?.aplicarModoCursorEditor?.(modo);
}

export function aplicarCursorHoverBordeEditorLegacy(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  cursorInterior = 'text',
  margen = 6
): void {
  getWin()?.LiraEditorCursores?.aplicarCursorHoverBorde?.(el, clientX, clientY, cursorInterior, margen);
}

export async function cargarPaginaEditorLegacy(pagina: number): Promise<void> {
  const fn = getWin()?.cargarPagina;
  if (typeof fn === 'function') await fn(pagina);
}

export function mostrarToastEditorLegacy(msg: string, tipo?: string): void {
  const fn = getWin()?.mostrarToastLira;
  if (typeof fn === 'function') fn(msg, tipo);
}

export async function liraAlertEditorLegacy(msg: string, tipo?: string): Promise<void> {
  const fn = getWin()?.liraAlert;
  if (typeof fn === 'function') await fn(msg, tipo);
}

export async function liraConfirmEditorLegacy(msg: string, tipo?: string): Promise<boolean> {
  const fn = getWin()?.liraConfirm;
  return typeof fn === 'function' ? Boolean(await fn(msg, tipo)) : false;
}

export async function obtenerBloquesTextoPaginaEel(
  rutaPdf: string,
  pagina: number
): Promise<RespuestaBloquesTextoPagina | null> {
  const fn = getWin()?.eel?.obtener_bloques_texto_pagina;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf, pagina)();
    return res && typeof res === 'object' ? (res as unknown as RespuestaBloquesTextoPagina) : null;
  } catch {
    return null;
  }
}

export async function editarTextoPdfEel(
  rutaPdf: string,
  pagina: number,
  datos: Record<string, unknown>
): Promise<RpcStatusResponse | null> {
  const fn = getWin()?.eel?.editar_texto_pdf;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf, pagina, datos)();
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

export async function crearCuadroTextoPdfEel(
  rutaPdf: string,
  pagina: number,
  bbox: PdfBBox
): Promise<RpcStatusResponse | null> {
  const fn = getWin()?.eel?.crear_cuadro_texto_pdf;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPdf, pagina, bbox)();
    return res && typeof res === 'object' ? res : null;
  } catch {
    return null;
  }
}

export async function deshacerEdicionPdfEditorEel(
  rutaPDF: string
): Promise<{ success?: boolean; puede_deshacer?: boolean; error?: string } | null> {
  const fn = getWin()?.eel?.deshacer_edicion_pdf;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(rutaPDF)();
    return res && typeof res === 'object'
      ? (res as { success?: boolean; puede_deshacer?: boolean; error?: string })
      : null;
  } catch {
    return null;
  }
}

export async function listarFuentesEditorEel(): Promise<RespuestaListarFuentesEditor | null> {
  const fn = getWin()?.eel?.listar_fuentes_editor;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn()();
    return res && typeof res === 'object' ? (res as RespuestaListarFuentesEditor) : null;
  } catch {
    return null;
  }
}

export async function descargarFuenteEditorEel(
  familia: string
): Promise<RespuestaDescargarFuenteEditor | null> {
  if (esPrivacidadActivaEditorLegacy()) {
    return { success: false, error: 'Descarga bloqueada en modo privacidad.' };
  }
  const fn = getWin()?.eel?.descargar_fuente_editor;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn(familia)();
    return res && typeof res === 'object' ? (res as RespuestaDescargarFuenteEditor) : null;
  } catch {
    return null;
  }
}

export async function buscarFuentesEditorEel(
  consulta: string,
  limite?: number
): Promise<RespuestaBuscarFuentesEditor | null> {
  if (esPrivacidadActivaEditorLegacy()) {
    return { success: false, error: 'Búsqueda de fuentes bloqueada en modo privacidad.' };
  }
  const fn = (getWin()?.eel as Record<string, unknown> | undefined)?.buscar_fuentes_editor;
  if (typeof fn !== 'function') return { success: false };
  try {
    const res = await (fn as (q: string, l?: number) => () => Promise<unknown>)(consulta, limite)();
    return res && typeof res === 'object' ? (res as RespuestaBuscarFuentesEditor) : { success: false };
  } catch {
    return { success: false };
  }
}

export async function sugerirEquivalenteDescargableEditorEel(
  nombreFamilia: string,
  flags?: number
): Promise<RespuestaSugerirEquivalenteEditor | null> {
  const fn = (getWin()?.eel as Record<string, unknown> | undefined)?.sugerir_equivalente_descargable_editor;
  if (typeof fn !== 'function') return { success: false };
  try {
    const res = await (fn as (f: string, fl?: number) => () => Promise<unknown>)(nombreFamilia, flags)();
    return res && typeof res === 'object' ? (res as RespuestaSugerirEquivalenteEditor) : { success: false };
  } catch {
    return { success: false };
  }
}

export async function obtenerFuenteLocalCssEel(
  nombreFamilia: string
): Promise<RespuestaObtenerFuenteLocalCss | null> {
  const fn = (getWin()?.eel as Record<string, unknown> | undefined)?.obtener_fuente_local_css;
  if (typeof fn !== 'function') return { success: false };
  try {
    const res = await (fn as (f: string) => () => Promise<unknown>)(nombreFamilia)();
    return res && typeof res === 'object' ? (res as RespuestaObtenerFuenteLocalCss) : { success: false };
  } catch {
    return { success: false };
  }
}
