import { atom } from 'nanostores';
import {
  dibujarBuscadorLegacy, eelBuscarTextoAvanzadoLegacy, irAPaginaDirectaBuscadorLegacy,
  leerBusquedaResultadosPorPaginaLegacy, leerDimensionesPaginaBuscadorLegacy,
  leerPaginaActualBuscadorLegacy, leerResaltadoBBoxLegacy,
  leerResaltadoBusquedaLegacy, leerResaltadoPaginaLegacy,
} from '../../core/runtime/buscadorOcrRuntime';
import type { CoordsBusquedaPdf, MapaResultadosPorPagina, ResultadoBusquedaItem } from '../../core/runtime/buscadorOcrTypes';
import { sincronizarEstadoBuscadorLegacy } from '../../core/runtime/uiRuntimeOps';
import type { PdfBBox } from '../../types/bridge';
import {
  calcularIndiceNavegacionBusqueda, calcularScrollVisorARect, claveCoincidenciaBusqueda,
  extraerRectPrincipalBusqueda, extraerRectsResaltadoBuscador, normalizarRespuestaBusqueda,
  type LoteBusquedaNormalizado,
} from './buscadorPdfPure';

export type EstadoMotorBuscador = 'idle' | 'buscando' | 'vacio' | 'resultados' | 'error';

export interface EstadoBuscadorPdf {
  abierto: boolean;
  query: string;
  estado: EstadoMotorBuscador;
  resultados: ResultadoBusquedaItem[];
  idxActual: number;
  hayMas: boolean;
  cargandoMas: boolean;
  siguientePagina: number | null;
  siguienteOffset: number;
}

const ESTADO_INICIAL: EstadoBuscadorPdf = {
  abierto: false, query: '', estado: 'idle', resultados: [], idxActual: -1,
  hayMas: false, cargandoMas: false, siguientePagina: null, siguienteOffset: 0,
};

export const $buscadorPdf = atom<EstadoBuscadorPdf>(ESTADO_INICIAL);

let queryPaginacion = '';
let clavesVistas = new Set<string>();
let mapaPorPagina: MapaResultadosPorPagina | null = null;
let seqBusqueda = 0;

function ejecutarScrollVisorARect(rect: PdfBBox, intentos: number): void {
  if (typeof document === 'undefined') return;
  const visor = document.getElementById('visor-container');
  const canvas = document.getElementById('lienzo-pdf');
  if (!visor || !canvas || canvas.offsetHeight === 0) {
    if (intentos > 0) setTimeout(() => ejecutarScrollVisorARect(rect, intentos - 1), 80);
    return;
  }
  const dims = leerDimensionesPaginaBuscadorLegacy();
  const pos = calcularScrollVisorARect(rect, {
    ...dims, offsetHeight: canvas.offsetHeight, offsetWidth: canvas.offsetWidth,
    offsetTop: canvas.offsetTop, offsetLeft: canvas.offsetLeft,
    clientHeight: visor.clientHeight, clientWidth: visor.clientWidth,
  });
  visor.scrollTo({ top: pos.top, left: pos.left, behavior: 'smooth' });
}

function scrollAResultadoBusqueda(coords: CoordsBusquedaPdf | null | undefined): void {
  const rect = extraerRectPrincipalBusqueda(coords);
  if (!rect || rect.length < 4) return;
  setTimeout(() => ejecutarScrollVisorARect(rect, 6), 120);
}

function agregarResultadoAMapa(mapa: MapaResultadosPorPagina, res: ResultadoBusquedaItem): void {
  const pIdx = Number.parseInt(String(res.pagina), 10) - 1;
  if (!mapa[pIdx]) mapa[pIdx] = [];
  if (res.coords) mapa[pIdx].push(res.coords);
}

function anexarLoteResultados(lote: LoteBusquedaNormalizado, esNuevo: boolean): void {
  const actual = $buscadorPdf.get();
  const lista = esNuevo ? [] : [...actual.resultados];
  const mapa: MapaResultadosPorPagina = esNuevo || !mapaPorPagina ? {} : { ...mapaPorPagina };
  for (const res of lote.resultados) {
    const clave = claveCoincidenciaBusqueda(res);
    if (clavesVistas.has(clave)) continue;
    clavesVistas.add(clave);
    lista.push(res);
    agregarResultadoAMapa(mapa, res);
  }
  mapaPorPagina = mapa;
  sincronizarEstadoBuscadorLegacy({ busquedaResultadosPorPagina: mapa });
  $buscadorPdf.set({
    ...actual, abierto: true, estado: 'resultados', resultados: lista,
    idxActual: esNuevo ? 0 : actual.idxActual, hayMas: lote.hayMas, cargandoMas: false,
    siguientePagina: lote.siguientePagina, siguienteOffset: lote.siguienteOffset,
  });
  dibujarBuscadorLegacy();
}

function leerQueryInputODominio(fallback: string): string {
  if (typeof document === 'undefined') return fallback.trim();
  const inp = document.getElementById('input-busqueda-pdf');
  if (inp instanceof HTMLInputElement) {
    const val = inp.value.trim();
    if (val) return val;
  }
  return fallback.trim();
}

export function actualizarQueryBusqueda(query: string): void { $buscadorPdf.set({ ...$buscadorPdf.get(), query }); }
export function abrirBuscadorPDF(): void { $buscadorPdf.set({ ...$buscadorPdf.get(), abierto: true }); }

export function cerrarBuscadorPDF(): void {
  const panel = typeof document !== 'undefined' ? document.getElementById('panel-busqueda') : null;
  if (panel) panel.style.display = 'none';
  seqBusqueda += 1; queryPaginacion = ''; clavesVistas = new Set(); mapaPorPagina = null;
  $buscadorPdf.set({
    ...$buscadorPdf.get(), abierto: false, estado: 'idle', resultados: [], idxActual: -1,
    hayMas: false, cargandoMas: false, siguientePagina: null, siguienteOffset: 0,
  });
  sincronizarEstadoBuscadorLegacy({ busquedaResultadosPorPagina: null });
  limpiarResaltadoBusqueda(true);
}

export function limpiarResaltadoBusqueda(redibujar = false): void {
  sincronizarEstadoBuscadorLegacy({ resaltadoBusqueda: null, resaltadoBBox: null, resaltadoPagina: null, _preservarResaltadoEnSalto: false });
  if (redibujar) dibujarBuscadorLegacy();
}

export function seleccionarCoincidenciaBusqueda(res: ResultadoBusquedaItem, idxRes: number): void {
  $buscadorPdf.set({ ...$buscadorPdf.get(), idxActual: idxRes });
  const pagIdx = Number.parseInt(String(res.pagina), 10) - 1;
  sincronizarEstadoBuscadorLegacy({
    resaltadoBusqueda: res.coords ?? null, resaltadoBBox: null,
    resaltadoPagina: Number.isFinite(pagIdx) ? pagIdx : null, _preservarResaltadoEnSalto: true,
  });
  const inpPag = typeof document !== 'undefined' ? document.getElementById('input-pagina-actual') : null;
  if (inpPag instanceof HTMLInputElement) inpPag.value = String(res.pagina);
  irAPaginaDirectaBuscadorLegacy();
  scrollAResultadoBusqueda(res.coords);
}

export async function ejecutarBusquedaPDF(): Promise<void> {
  const actual = $buscadorPdf.get();
  const query = leerQueryInputODominio(actual.query);
  if (query.length < 3) return;
  const miSeq = ++seqBusqueda;
  $buscadorPdf.set({
    ...actual, abierto: true, query, estado: 'buscando',
    resultados: [], idxActual: -1, hayMas: false, cargandoMas: false,
  });
  try {
    const resp = await eelBuscarTextoAvanzadoLegacy(query, 0, 0);
    if (miSeq !== seqBusqueda) return;
    const lote = normalizarRespuestaBusqueda(resp);
    if (lote.resultados.length === 0) {
      queryPaginacion = ''; clavesVistas = new Set(); mapaPorPagina = null;
      sincronizarEstadoBuscadorLegacy({ busquedaResultadosPorPagina: null });
      $buscadorPdf.set({ ...$buscadorPdf.get(), estado: 'vacio', resultados: [], idxActual: -1, hayMas: false, siguientePagina: null, siguienteOffset: 0 });
      dibujarBuscadorLegacy();
      return;
    }
    queryPaginacion = query; clavesVistas = new Set(); mapaPorPagina = {};
    anexarLoteResultados(lote, true);
  } catch (error) {
    if (miSeq !== seqBusqueda) return;
    console.error('Error en búsqueda:', error);
    $buscadorPdf.set({ ...$buscadorPdf.get(), estado: 'error', cargandoMas: false });
  }
}

export async function buscarMasResultadosPDF(): Promise<void> {
  const est = $buscadorPdf.get();
  if (!est.hayMas || est.cargandoMas || !queryPaginacion) return;
  const miSeq = seqBusqueda;
  $buscadorPdf.set({ ...est, cargandoMas: true });
  try {
    const resp = await eelBuscarTextoAvanzadoLegacy(queryPaginacion, est.siguientePagina || 0, est.siguienteOffset || 0);
    if (miSeq !== seqBusqueda) return;
    anexarLoteResultados(normalizarRespuestaBusqueda(resp), false);
  } catch (error) {
    console.error('Error cargando más resultados:', error);
    $buscadorPdf.set({ ...$buscadorPdf.get(), cargandoMas: false });
  }
}

export function navegarBusquedaPDF(delta: number): void {
  const est = $buscadorPdf.get();
  if (est.resultados.length === 0) return;
  const idx = calcularIndiceNavegacionBusqueda(est.idxActual, est.resultados.length, delta);
  const res = est.resultados[idx];
  if (res) seleccionarCoincidenciaBusqueda(res, idx);
}

function dibujarCoincidenciasPagina(ctx: CanvasRenderingContext2D, todasEnPag: CoordsBusquedaPdf[], factorZoom: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 213, 0, 0.35)';
  ctx.strokeStyle = 'rgba(243, 156, 18, 0.75)';
  ctx.lineWidth = 1;
  for (const item of todasEnPag) {
    for (const [x0, y0, x1, y1] of extraerRectsResaltadoBuscador(item).rects) {
      ctx.fillRect(x0 * factorZoom - 2, y0 * factorZoom - 1.5, Math.max(8, (x1 - x0) * factorZoom + 4), Math.max(8, (y1 - y0) * factorZoom + 3));
    }
  }
  ctx.restore();
}

function dibujarRectActivo(ctx: CanvasRenderingContext2D, r: PdfBBox, factorZoom: number): void {
  const [x0, y0, x1, y1] = r;
  const rx = x0 * factorZoom - 2.0;
  const ry = y0 * factorZoom - 1.5;
  const rw = Math.max(8, (x1 - x0) * factorZoom + 4.0);
  const rh = Math.max(8, (y1 - y0) * factorZoom + 3.0);
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 3); ctx.fill(); ctx.stroke();
    return;
  }
  ctx.fillRect(rx, ry, rw, rh); ctx.strokeRect(rx, ry, rw, rh);
}

export function aplicarResaltadoBuscador(ctx: CanvasRenderingContext2D, factorZoom: number): void {
  const pagIdxActual = leerPaginaActualBuscadorLegacy();
  const porPagina = leerBusquedaResultadosPorPaginaLegacy();
  const todasEnPag = porPagina ? porPagina[pagIdxActual] : null;
  if (Array.isArray(todasEnPag) && todasEnPag.length > 0) dibujarCoincidenciasPagina(ctx, todasEnPag, factorZoom);

  const resaltadoPag = leerResaltadoPaginaLegacy();
  if (resaltadoPag !== null && resaltadoPag !== pagIdxActual) return;
  const { rects, bbox } = extraerRectsResaltadoBuscador(leerResaltadoBusquedaLegacy(), leerResaltadoBBoxLegacy());
  if (rects.length === 0) return;

  ctx.save();
  ctx.fillStyle = 'rgba(108, 92, 231, 0.28)';
  ctx.strokeStyle = 'rgba(95, 39, 205, 0.85)';
  ctx.lineWidth = 1.5;
  for (const r of rects) dibujarRectActivo(ctx, r, factorZoom);
  if (bbox) {
    ctx.fillStyle = '#6c5ce7';
    ctx.fillRect(Math.max(0, bbox[0] * factorZoom - 8), bbox[1] * factorZoom, 4, Math.max(16, (bbox[3] - bbox[1]) * factorZoom));
  }
  ctx.restore();
}
