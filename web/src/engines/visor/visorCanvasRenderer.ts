import {
  aplicarRecorteDinamicoVisorLegacy,
  aplicarResaltadoBuscadorVisorLegacy,
  leerArrastreVisor,
  leerCortesVVisor,
  leerDatosPaginaVisor,
  leerEstadoZonasVisor,
  leerFlagsVisor,
  leerGuiasTutorialVisor,
  leerImagenCacheadaVisor,
  leerLimitesHVisor,
  leerNivelZoomVisor,
  leerOracionActivaVisor,
  leerPalabraHoverVisor,
  leerPalabraKaraokeVisor,
  leerProgresoKaraokeVisor,
  leerZonasExcluidasVisor,
  limpiarCapaTextoSoloLecturaVisorLegacy,
  obtenerLimitesVisiblesRecorteVisorLegacy,
  } from '../../core/runtime/visorRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import type { OracionPdf } from '../../core/runtime/visorRuntimeTypes';
import type { PdfBBox } from '../../types/bridge';
import type { DatosPaginaPdf } from '../pdf/types';
import type { RectVisibleCanvas } from './types';
import { calcularAnchoKaraoke, hexToRGBA, normalizarObjCorteV } from './visorGeometriaPure';
import { dibujarLinea, dibujarRecuadroExclusion } from './visorZonasRenderer';
import { dibujarOverlayEditorVinietas } from '../comic/editorVinietasRenderer';
import { dibujarOverlayMarcajeTeatro } from '../../components/teatro/teatroMarcajeRenderer';
import { $leyendo } from '../../store';

interface OpcionesCajaTutorial {
  fill?: string; lineWidth?: number; dash?: number[]; font?: string;
  pad?: number; pillH?: number; labelX?: number; labelY?: number;
}
export interface VisorCanvasRenderer {
  mount: (canvas: HTMLCanvasElement | null, cropWrapper: HTMLElement | null) => void;
  update: (canvas: HTMLCanvasElement | null, cropWrapper: HTMLElement | null) => void;
  destroy: () => void;
  getContext2d: () => CanvasRenderingContext2D | null;
  dibujar: () => void;
}
function leerInputValor(id: string, def: string): string {
  const el = document.getElementById(id) as HTMLInputElement | null;
  return el?.value ? el.value : def;
}
function leerInputEntero(id: string, def: number): number {
  const el = document.getElementById(id) as HTMLInputElement | null;
  const p = Number.parseInt(el?.value ?? '', 10);
  return Number.isFinite(p) ? p : def;
}
function actualizarLabelPadSinPreact(id: string, texto: string): void {
  const el = document.getElementById(id);
  if (el && !el.closest('[data-v3-tab]')) el.innerText = texto;
}
function obtenerRectsOracion(oracion: OracionPdf): PdfBBox[] {
  const rects = (oracion.rects ?? []).filter((r) => !(r[0] === 0 && r[1] === 0 && r[2] === 0 && r[3] === 0));
  if (rects.length > 0) return rects;
  return oracion.palabras?.length ? oracion.palabras.map((p) => p.bbox).filter((b): b is PdfBBox => Boolean(b)) : [];
}
function dibujarGuiaOracion(
  ctx: CanvasRenderingContext2D, z: number, colorGuia: string, padGuia: number, offH: number, offV: number, soloLectura: boolean
): void {
  const oracion = leerOracionActivaVisor();
  if (soloLectura || !oracion) return;
  ctx.fillStyle = hexToRGBA(colorGuia, 0.15); ctx.strokeStyle = hexToRGBA(colorGuia, 0.30); ctx.lineWidth = 1;
  for (const r of obtenerRectsOracion(oracion)) {
    const x = (r[0] * z) - padGuia + offH, y = (r[1] * z) - padGuia + offV;
    const w = ((r[2] - r[0]) * z) + (padGuia * 2) - (offH * 2), h = ((r[3] - r[1]) * z) + (padGuia * 2) - (offV * 2);
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
  }
}
function dibujarKaraoke(
  ctx: CanvasRenderingContext2D, z: number, colorKaraoke: string, padKaraoke: number,
  modoLlenado: boolean, offH: number, offV: number, soloLectura: boolean
): void {
  const pk = leerPalabraKaraokeVisor();
  if (soloLectura || !pk?.bbox) return;
  const k = pk.bbox, { subI, subT, progreso } = leerProgresoKaraokeVisor(), s = pk._cjkSlice;
  const kStartX = s ? k[0] + (k[2] - k[0]) * s.startFrac : k[0], kEndX = s ? k[0] + (k[2] - k[0]) * s.endFrac : k[2];
  const x0 = (kStartX * z) - padKaraoke + offH, y0 = (k[1] * z) - padKaraoke + offV;
  const anchoTotal = ((kEndX - kStartX) * z) + (padKaraoke * 2) - (offH * 2), altoTotal = ((k[3] - k[1]) * z) + (padKaraoke * 2) - (offV * 2);
  const anchoActual = calcularAnchoKaraoke(anchoTotal, modoLlenado, subI, subT, progreso);
  ctx.fillStyle = hexToRGBA(colorKaraoke, 0.75);
  ctx.fillRect(x0, y0, anchoActual, altoTotal);
  if (modoLlenado) { ctx.strokeStyle = hexToRGBA(colorKaraoke, 1.0); ctx.lineWidth = 2; ctx.strokeRect(x0, y0, anchoActual, altoTotal); }
}
function dibujarTextoCajaGuia(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, texto: string, opts: OpcionesCajaTutorial): void {
  ctx.font = opts.font ?? 'bold 13px system-ui, sans-serif';
  const pad = opts.pad ?? 16, tw = ctx.measureText(texto).width + pad, pillH = opts.pillH ?? 24;
  const tx = opts.labelX !== undefined ? opts.labelX - tw / 2 : (x + w / 2 - tw / 2);
  const ty = opts.labelY !== undefined ? opts.labelY : (y + h / 2 - pillH / 2);
  ctx.fillStyle = '#16a34a'; ctx.fillRect(tx, ty, tw, pillH);
  ctx.fillStyle = '#ffffff'; ctx.fillText(texto, tx + pad / 2, ty + pillH - 8);
}
function dibujarCajaGuiaTutorial(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, texto?: string, opts: OpcionesCajaTutorial = {}): void {
  ctx.save();
  ctx.fillStyle = opts.fill ?? 'rgba(34, 197, 94, 0.22)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(22, 163, 74, 0.95)'; ctx.lineWidth = opts.lineWidth ?? 2;
  ctx.setLineDash(opts.dash ?? [8, 6]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
  if (texto) dibujarTextoCajaGuia(ctx, x, y, w, h, texto, opts);
  ctx.restore();
}
function dibujarGuiasTutorial(ctx: CanvasRenderingContext2D, z: number, vis: RectVisibleCanvas): void {
  const guias = leerGuiasTutorialVisor();
  if (!guias.tutorialActivo) return;
  if (guias.guiaCorteV) {
    const g = guias.guiaCorteV;
    dibujarCajaGuiaTutorial(ctx, g.min * z, vis.minY, (g.max - g.min) * z, vis.maxY - vis.minY, g.texto, {
      font: 'bold 14px system-ui, sans-serif', pillH: 26, labelX: g.centro * z, labelY: Math.max(vis.minY, 0) + 90,
    });
  }
  if (guias.guiaLimiteH) {
    const gh = guias.guiaLimiteH;
    const gxMin = gh.xMin !== undefined ? gh.xMin * z : vis.minX, gxMax = gh.xMax !== undefined ? gh.xMax * z : vis.maxX;
    dibujarCajaGuiaTutorial(ctx, gxMin, gh.min * z, gxMax - gxMin, (gh.max - gh.min) * z, gh.texto);
  }
  if (guias.guiaZonaExcluida) {
    const gz = guias.guiaZonaExcluida;
    dibujarCajaGuiaTutorial(ctx, gz.x0 * z, gz.y0 * z, (gz.x1 - gz.x0) * z, (gz.y1 - gz.y0) * z, gz.texto, {
      fill: 'rgba(34, 197, 94, 0.20)', lineWidth: 2.5, dash: [8, 5],
      font: 'bold 12px system-ui, sans-serif', pad: 14, pillH: 22, labelY: gz.y0 * z - 26,
    });
  }
}
function esCorteVSeleccionado(i: number, corteVSeleccionado: number): boolean {
  if (corteVSeleccionado === i) return true;
  const arr = leerArrastreVisor();
  return arr.index === i && (arr.tipo === 'V' || arr.tipo === 'V_TOP' || arr.tipo === 'V_BOTTOM');
}
function dibujarCortesVerticales(ctx: CanvasRenderingContext2D, z: number, vis: RectVisibleCanvas, altoPag: number, corteVSel: number): void {
  const cortesV = leerCortesVVisor();
  for (let i = 0; i < cortesV.length; i++) {
    const obj = normalizarObjCorteV(cortesV[i], altoPag), x = obj.x * z;
    const y0 = Math.max(vis.minY, obj.yMin * z), y1 = Math.min(vis.maxY, obj.yMax * z), yMid = (y0 + y1) / 2;
    const sel = esCorteVSeleccionado(i, corteVSel);
    dibujarLinea(ctx, x, y0, x, y1, sel ? 'rgba(255,40,40,0.95)' : 'rgba(255,0,0,0.75)', true);
    ctx.fillStyle = sel ? '#ff1f1f' : 'red';
    ctx.fillRect(x - 9, y0, 18, 14); ctx.fillRect(x - 8, yMid - 8, 16, 16); ctx.fillRect(x - 9, y1 - 14, 18, 14);
    if (!sel) continue;
    ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.strokeRect(x - 9, y0, 18, 14); ctx.strokeRect(x - 8, yMid - 8, 16, 16); ctx.strokeRect(x - 9, y1 - 14, 18, 14);
    ctx.restore();
  }
}
function dibujarColumnaLimiteH(ctx: CanvasRenderingContext2D, z: number, vis: RectVisibleCanvas, x0: number, x1: number, lim: readonly [number, number], altoPag: number): void {
  const xMinVis = Math.max(x0 * z, vis.minX), xMaxVis = Math.min(x1 * z, vis.maxX);
  if (xMaxVis <= xMinVis) return;
  const yTopReal = lim[0] * z, yBotReal = lim[1] * z;
  const yTopVis = Math.max(vis.minY, yTopReal), yBotVis = Math.min(vis.maxY, yBotReal);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  if (yTopReal > 0 && yTopReal > vis.minY) ctx.fillRect(xMinVis, vis.minY, xMaxVis - xMinVis, yTopReal - vis.minY);
  if (yBotReal < altoPag * z && vis.maxY > yBotReal) ctx.fillRect(xMinVis, yBotReal, xMaxVis - xMinVis, vis.maxY - yBotReal);
  dibujarLinea(ctx, xMinVis, yTopVis, xMaxVis, yTopVis, '#00ccff', false);
  dibujarLinea(ctx, xMinVis, yBotVis, xMaxVis, yBotVis, '#00ccff', false);
  ctx.fillStyle = '#00ccff';
  ctx.fillRect(xMinVis, Math.max(vis.minY, Math.min(vis.maxY - 20, yTopVis - 10)), 40, 20);
  ctx.fillRect(xMaxVis - 40, Math.min(vis.maxY - 20, Math.max(vis.minY, yBotVis - 10)), 40, 20);
}
function dibujarLimitesHorizontales(ctx: CanvasRenderingContext2D, z: number, vis: RectVisibleCanvas, sortedV: readonly number[], altoPag: number): void {
  const cortesV = leerCortesVVisor(), limitesH = leerLimitesHVisor(), numCols = cortesV.length > 0 ? cortesV.length + 1 : 1;
  for (let i = 0; i < numCols; i++) {
    const lim = limitesH[i.toString()];
    if (lim) dibujarColumnaLimiteH(ctx, z, vis, sortedV[i], sortedV[i + 1], lim, altoPag);
  }
}
function dibujarZonasExcluidas(ctx: CanvasRenderingContext2D, z: number): void {
  const zonas = leerZonasExcluidasVisor(), ez = leerEstadoZonasVisor();
  for (let i = 0; i < zonas.length; i++) {
    const zb = zonas[i];
    if (!zb || zb.length < 4) continue;
    dibujarRecuadroExclusion(ctx, Math.min(zb[0], zb[2]) * z, Math.min(zb[1], zb[3]) * z, Math.abs(zb[2] - zb[0]) * z, Math.abs(zb[3] - zb[1]) * z, false, i, ez.hoverIndex, ez.hoverTache);
  }
  if (!ez.temp) return;
  const t = ez.temp;
  dibujarRecuadroExclusion(ctx, Math.min(t.x0, t.x1) * z, Math.min(t.y0, t.y1) * z, Math.abs(t.x1 - t.x0) * z, Math.abs(t.y1 - t.y0) * z, true, -1);
}
function dibujarPalabraHover(ctx: CanvasRenderingContext2D, z: number, soloLectura: boolean, subrayador: boolean): void {
  const ph = leerPalabraHoverVisor();
  if (!ph || (soloLectura && !subrayador)) return;
  const b = ph.bbox;
  ctx.fillStyle = 'rgba(255, 200, 0, 0.30)';
  ctx.fillRect(b[0] * z, b[1] * z, (b[2] - b[0]) * z, (b[3] - b[1]) * z);
}
function dibujarControlesLayoutCanvas(ctx: CanvasRenderingContext2D, z: number, datos: DatosPaginaPdf, corteVSel: number): void {
  limpiarCapaTextoSoloLecturaVisorLegacy();
  const vis = obtenerLimitesVisiblesRecorteVisorLegacy(), altoPag = datos.alto_pagina_pdf ?? 0, anchoPag = datos.ancho_pagina_pdf ?? 0;
  const sortedV = [0, ...leerCortesVVisor().map((c) => normalizarObjCorteV(c, altoPag).x).sort((a, b) => a - b), anchoPag];
  dibujarGuiasTutorial(ctx, z, vis); dibujarCortesVerticales(ctx, z, vis, altoPag, corteVSel);
  dibujarLimitesHorizontales(ctx, z, vis, sortedV, altoPag); dibujarZonasExcluidas(ctx, z);
}
export function crearVisorCanvasRenderer(): VisorCanvasRenderer {
  let canvasRef: HTMLCanvasElement | null = null, cropWrapperRef: HTMLElement | null = null, ctxRef: CanvasRenderingContext2D | null = null;
  let imagenCacheada: HTMLImageElement | null = null, imagenSrc: string | null = null, recorteRafId: number | null = null, destruido = false;
  const cancelarRecorteRaf = (): void => {
    if (recorteRafId !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(recorteRafId);
    recorteRafId = null;
  };
  const resolverCanvas = (): HTMLCanvasElement | null => (
    canvasRef?.isConnected ? canvasRef : (!destruido && typeof document !== 'undefined' ? (document.getElementById('lienzo-pdf') as HTMLCanvasElement | null) : canvasRef)
  );
  const resolverCtx = (): CanvasRenderingContext2D | null => {
    const canvas = resolverCanvas();
    if (!canvas) return null;
    if (!ctxRef || canvasRef !== canvas) { canvasRef = canvas; ctxRef = canvas.getContext('2d'); }
    return ctxRef;
  };
  function configurarDimensionesYRecorte(canvas: HTMLCanvasElement, datos: DatosPaginaPdf): void {
    const nivelZoom = leerNivelZoomVisor(), wImg = datos.ancho_img ?? 0, hImg = datos.alto_img ?? 0;
    canvas.width = wImg; canvas.height = hImg;
    canvas.style.width = `${wImg * nivelZoom}px`; canvas.style.height = `${hImg * nivelZoom}px`;
    const recorte = leerInputEntero('rng-recorte-pdf', 0);
    if (recorte > 0) {
      cancelarRecorteRaf();
      recorteRafId = requestAnimationFrame(() => { recorteRafId = null; if (!destruido) aplicarRecorteDinamicoVisorLegacy(recorte); });
      return;
    }
    const wrapper = cropWrapperRef?.isConnected ? cropWrapperRef : document.getElementById('pdf-crop-wrapper');
    if (wrapper) { wrapper.style.width = ''; wrapper.style.height = ''; }
    canvas.style.position = ''; canvas.style.left = ''; canvas.style.top = '';
  }
  function renderizarEscenaCanvas(img: HTMLImageElement, datos: DatosPaginaPdf): void {
    const canvas = resolverCanvas(), ctx = resolverCtx();
    if (!canvas || !ctx || destruido) return;
    configurarDimensionesYRecorte(canvas, datos); ctx.drawImage(img, 0, 0);
    const z = datos.factor_zoom ?? 1.0, padGuia = leerInputEntero('rng-pad-guia', 2), padKaraoke = leerInputEntero('rng-pad-karaoke', 2);
    actualizarLabelPadSinPreact('val-pad-guia', `${padGuia}px`); actualizarLabelPadSinPreact('val-pad-karaoke', `${padKaraoke}px`);
    const flags = leerFlagsVisor(), llenado = Boolean((document.getElementById('chk-llenado-fluido') as HTMLInputElement | null)?.checked);
    dibujarGuiaOracion(ctx, z, leerInputValor('color-guia-oracion', '#00b4ff'), padGuia, 1, 2.5, flags.modoSoloLecturaActivo);
    dibujarKaraoke(ctx, z, leerInputValor('color-resaltado', '#ffff00'), padKaraoke, llenado, 1, 2.5, flags.modoSoloLecturaActivo);
    dibujarPalabraHover(ctx, z, flags.modoSoloLecturaActivo, flags.modoSubrayadorActivo);
    dibujarOverlayMarcajeTeatro(ctx, z, datos, leerPalabraHoverVisor(), $leyendo.get());
    aplicarResaltadoBuscadorVisorLegacy(ctx, z);
    if (!flags.modoSoloLecturaActivo) dibujarControlesLayoutCanvas(ctx, z, datos, flags.corteVSeleccionado);
    dibujarOverlayEditorVinietas(ctx, canvas);
  }
  function notificarCanvasDibujado(): void {
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lira:canvas-dibujado'));
  }
  function dibujar(): void {
    const datos = leerDatosPaginaVisor();
    if (!datos?.imagen || destruido) return;
    const leg = leerImagenCacheadaVisor();
    const enCache = imagenCacheada && imagenSrc === datos.imagen ? imagenCacheada : (leg.canvas && leg.src === datos.imagen ? leg.canvas : null);
    if (enCache) { imagenCacheada = enCache; imagenSrc = datos.imagen; renderizarEscenaCanvas(enCache, datos); notificarCanvasDibujado(); return; }
    const srcCarga = datos.imagen, img = new Image();
    img.onload = () => {
      if (destruido) return;
      imagenCacheada = img; imagenSrc = srcCarga;
      sincronizarEstadoEngine({ imagenCacheadaCanvas: img, imagenCacheadaSrc: srcCarga });
      const actuales = leerDatosPaginaVisor();
      if (actuales?.imagen === srcCarga) { renderizarEscenaCanvas(img, actuales); notificarCanvasDibujado(); }
    };
    img.src = srcCarga;
  }
  return {
    mount: (c, w) => { destruido = false; canvasRef = c; cropWrapperRef = w; ctxRef = c ? c.getContext('2d') : null; },
    update: (c, w) => { canvasRef = c; cropWrapperRef = w; ctxRef = c ? c.getContext('2d') : null; },
    destroy: () => { cancelarRecorteRaf(); destruido = true; canvasRef = null; cropWrapperRef = null; ctxRef = null; },
    getContext2d: resolverCtx, dibujar,
  };
}
