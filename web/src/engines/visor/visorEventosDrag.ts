import {
  actualizarCursorSubrayadorVisorLegacy,
  borrarSubrayadoPuntualVisorLegacy,
  cargarPaginaVisorLegacy,
  finalizarTrazoBorradoVisorLegacy,
  finalizarTrazoSubrayadoVisorLegacy,
  guardarEstadoPaginaVisorLegacy,
  iniciarTrazoSubrayadoVisorLegacy,
  leerArrastreVisor,
  leerCortesVVisor,
  leerDatosPaginaVisor,
  leerEstadoSubrayadorVisor,
  leerEstadoZonasVisor,
  leerFlagsVisor,
  leerLimitesHVisor,
  leerMemoriaLayoutVisor,
  leerPaginaActualVisor,
  leerPalabraHoverVisor,
  leerZonasExcluidasVisor,
  notificarToastVisorLegacy,
  obtenerLimitesVisiblesRecorteVisorLegacy,
  procesarPalabraSubrayadoVisorLegacy,
  recalcularLayoutVisorLegacy,
  } from '../../core/runtime/visorRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import type { ArrastreCanvas, PalabraPdf } from '../../core/runtime/visorRuntimeTypes';
import type { DatosPaginaPdf, MemoriaLayoutLibro } from '../pdf/types';
import type { CoordsEventoCanvas, RectVisibleCanvas, ResultadoInteraccionZona } from './types';
import {
  buscarPalabraHoverEnPunto, calcularNuevaCajaArrastreZona, detectarHitCorteV,
  detectarHitLimiteH, evaluarInteraccionZonaExcluida, normalizarObjCorteV,
} from './visorGeometriaPure';
import {
  manejarMouseDownEditorVinietas,
  manejarMouseMoveEditorVinietas,
  manejarMouseUpEditorVinietas,
} from '../comic/editorVinietasEngine';

export interface VisorDragContext { canvas: HTMLCanvasElement; visorContainer: HTMLElement | null; dibujar: () => void; }
let handleJustClickedTimer: ReturnType<typeof setTimeout> | null = null;

export function limpiarTimersEventos(): void {
  if (handleJustClickedTimer === null) return;
  clearTimeout(handleJustClickedTimer);
  handleJustClickedTimer = null;
}
function marcarHandleRecienPulsada(): void {
  limpiarTimersEventos();
  sincronizarEstadoEngine({ handleJustClicked: true });
  handleJustClickedTimer = setTimeout(() => { handleJustClickedTimer = null; sincronizarEstadoEngine({ handleJustClicked: false }); }, 150);
}
export function obtenerCoordsCanvasEvento(canvas: HTMLCanvasElement, datos: DatosPaginaPdf, e: MouseEvent): CoordsEventoCanvas {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (rect.width > 0 ? canvas.width / rect.width : 1);
  const y = (e.clientY - rect.top) * (rect.height > 0 ? canvas.height / rect.height : 1);
  const z = datos.factor_zoom ?? 1.0;
  return { x, y, z, pdfX: x / z, pdfY: y / z };
}
export function eliminarZonaExcluidaEnIndice(index: number): void {
  const zonas = leerZonasExcluidasVisor();
  zonas.splice(index, 1);
  sincronizarEstadoEngine({ zonasExcluidas: zonas, zonaExcluidaHoverIndex: -1, hoverTacheZonaExcluida: -1 });
  guardarEstadoPaginaVisorLegacy();
  notificarToastVisorLegacy('Zona excluida eliminada', 'borrar');
  cargarPaginaVisorLegacy(leerPaginaActualVisor());
}
function asegurarObjCorteV(index: number, altoPagina: number): { x: number; yMin: number; yMax: number } {
  const cortesV = leerCortesVVisor();
  const raw = cortesV[index];
  if (typeof raw === 'object' && raw !== null && raw.yMin !== undefined && raw.yMax !== undefined) return raw as { x: number; yMin: number; yMax: number };
  const obj = normalizarObjCorteV(raw, altoPagina);
  cortesV[index] = obj;
  sincronizarEstadoEngine({ cortesV });
  return obj;
}
function manejarMouseDownZonaExcluida(e: MouseEvent, coords: CoordsEventoCanvas): boolean {
  if (e.altKey && e.button === 0) {
    sincronizarEstadoEngine({
      creandoZonaExcluida: true, puntoInicioZona: { x: coords.pdfX, y: coords.pdfY },
      zonaExcluidaTemp: { x0: coords.pdfX, y0: coords.pdfY, x1: coords.pdfX, y1: coords.pdfY }, arrastre: { tipo: null, index: -1 },
    });
    e.preventDefault(); e.stopPropagation();
    return true;
  }
  if (e.button !== 0) return false;
  const zonas = leerZonasExcluidasVisor();
  const inter = evaluarInteraccionZonaExcluida(coords.x, coords.y, coords.z, zonas);
  if (!inter) return false;
  if (inter.tipo === 'delete') eliminarZonaExcluidaEnIndice(inter.index);
  else sincronizarEstadoEngine({
    arrastreZonaExcluida: { index: inter.index, tipo: inter.tipo, handle: inter.handle ?? 'move', origBox: [...zonas[inter.index]], startX: coords.pdfX, startY: coords.pdfY },
    arrastre: { tipo: null, index: -1 },
  });
  e.preventDefault(); e.stopPropagation();
  return true;
}
function iniciarSubrayadoMouseDown(datos: DatosPaginaPdf): boolean {
  const ph = leerPalabraHoverVisor();
  const idx = ph ? ((datos.palabras ?? []) as unknown as PalabraPdf[]).indexOf(ph) : -1;
  sincronizarEstadoEngine({ isDraggingSubrayador: true, startIndexSubrayado: idx, currentIndexSubrayado: idx });
  iniciarTrazoSubrayadoVisorLegacy();
  procesarPalabraSubrayadoVisorLegacy();
  return true;
}
function manejarMouseDownSubrayador(e: MouseEvent, coords: CoordsEventoCanvas, datos: DatosPaginaPdf): boolean {
  const flags = leerFlagsVisor();
  if (flags.modoSubrayadorActivo && e.button === 0) return iniciarSubrayadoMouseDown(datos);
  const borradorClick = flags.modoBorradorActivo && (e.button === 0 || e.button === 2);
  if ((flags.modoSubrayadorActivo && e.button === 2) || borradorClick) {
    borrarSubrayadoPuntualVisorLegacy(coords.pdfX, coords.pdfY);
    return true;
  }
  return false;
}
export function manejarMouseDown(ctx: VisorDragContext, e: MouseEvent): void {
  if (manejarMouseDownEditorVinietas(ctx.canvas, e)) return;
  const datos = leerDatosPaginaVisor();
  if (!datos) return;
  const coords = obtenerCoordsCanvasEvento(ctx.canvas, datos, e);
  if (manejarMouseDownZonaExcluida(e, coords) || manejarMouseDownSubrayador(e, coords, datos)) return;
  const vis = obtenerLimitesVisiblesRecorteVisorLegacy();
  const hitV = detectarHitCorteV(coords.x, coords.y, coords.z, vis, leerCortesVVisor(), datos.alto_pagina_pdf ?? 0);
  if (hitV) { sincronizarEstadoEngine({ arrastre: { tipo: hitV.tipo, index: hitV.index }, corteVSeleccionado: hitV.index }); marcarHandleRecienPulsada(); ctx.dibujar(); return; }
  if (leerFlagsVisor().corteVSeleccionado !== -1) { sincronizarEstadoEngine({ corteVSeleccionado: -1 }); ctx.dibujar(); }
  const hitH = detectarHitLimiteH(coords.x, coords.y, coords.z, vis, leerCortesVVisor(), leerLimitesHVisor(), datos.ancho_pagina_pdf ?? 0);
  if (hitH) { sincronizarEstadoEngine({ arrastre: { ...hitH, index: -1 } }); marcarHandleRecienPulsada(); }
}
function moverCreandoZona(ctx: VisorDragContext, e: MouseEvent, datos: DatosPaginaPdf, coords: CoordsEventoCanvas, pInicio: { x: number; y: number }): void {
  const visor = ctx.visorContainer?.isConnected ? ctx.visorContainer : document.getElementById('visor-container');
  if (visor) {
    const vRect = visor.getBoundingClientRect();
    if (e.clientY > vRect.bottom - 45) visor.scrollTop += 16;
    else if (e.clientY < vRect.top + 45) visor.scrollTop -= 16;
  }
  sincronizarEstadoEngine({ zonaExcluidaTemp: { x0: pInicio.x, y0: pInicio.y, x1: Math.max(0, Math.min(datos.ancho_pagina_pdf ?? 0, coords.pdfX)), y1: Math.max(0, Math.min(datos.alto_pagina_pdf ?? 0, coords.pdfY)) } });
  ctx.dibujar();
}
function aplicarParLimiteH(par: [number, number], cual: 0 | 1 | null | undefined, altoPag: number, coords: CoordsEventoCanvas, vis: RectVisibleCanvas): void {
  if (cual === 0) { par[0] = coords.y <= vis.minY + 15 ? 0 : Math.max(0, Math.min((par[1] > 0 ? par[1] : altoPag) - 15, coords.pdfY)); return; }
  par[1] = coords.y >= vis.maxY - 15 ? altoPag : Math.max((par[0] > 0 ? par[0] : 0) + 15, Math.min(altoPag, coords.pdfY));
}
function moverLimiteH(e: MouseEvent, arr: ArrastreCanvas, altoPag: number, coords: CoordsEventoCanvas, vis: RectVisibleCanvas): void {
  const limitesH = leerLimitesHVisor();
  const todas = Object.keys(limitesH);
  const keys = e.shiftKey && todas.length > 0 ? todas : [arr.colKey ?? '0'];
  for (const k of keys) { if (limitesH[k]) aplicarParLimiteH(limitesH[k], arr.cual, altoPag, coords, vis); }
  sincronizarEstadoEngine({ limitesH });
}
function moverArrastreCorteOLimite(ctx: VisorDragContext, e: MouseEvent, arr: ArrastreCanvas, datos: DatosPaginaPdf, coords: CoordsEventoCanvas, vis: RectVisibleCanvas): void {
  const altoPag = datos.alto_pagina_pdf ?? 0;
  if (arr.tipo === 'V') asegurarObjCorteV(arr.index, altoPag).x = Math.max((vis.minX + 20) / coords.z, Math.min((vis.maxX - 20) / coords.z, coords.pdfX));
  else if (arr.tipo === 'V_TOP' || arr.tipo === 'V_BOTTOM') {
    const cur = asegurarObjCorteV(arr.index, altoPag);
    if (arr.tipo === 'V_TOP') cur.yMin = Math.max(0, Math.min(cur.yMax - 20, coords.pdfY));
    else cur.yMax = Math.max(cur.yMin + 20, Math.min(altoPag, coords.pdfY));
  } else if (arr.tipo === 'H') moverLimiteH(e, arr, altoPag, coords, vis);
  ctx.dibujar();
}
function actualizarCursorHover(canvas: HTMLCanvasElement, e: MouseEvent, interZona: ResultadoInteraccionZona | null, hoveredHandle: boolean, mejor: PalabraPdf | null): void {
  const flags = leerFlagsVisor();
  if (flags.modoCuadroTextoActivo) return;
  if (e.altKey) { canvas.style.cursor = 'crosshair'; return; }
  if (interZona) { canvas.style.cursor = interZona.cursor; return; }
  if (hoveredHandle) return;
  if (flags.modoSubrayadorActivo || flags.modoBorradorActivo) actualizarCursorSubrayadorVisorLegacy();
  else canvas.style.cursor = mejor ? 'pointer' : 'default';
}
function detectarHoverHandle(canvas: HTMLCanvasElement, coords: CoordsEventoCanvas, vis: RectVisibleCanvas, datos: DatosPaginaPdf): boolean {
  const flags = leerFlagsVisor();
  if (flags.modoSubrayadorActivo || flags.modoBorradorActivo) return false;
  const hitV = detectarHitCorteV(coords.x, coords.y, coords.z, vis, leerCortesVVisor(), datos.alto_pagina_pdf ?? 0);
  if (hitV) { canvas.style.cursor = hitV.cursor; return true; }
  if (detectarHitLimiteH(coords.x, coords.y, coords.z, vis, leerCortesVVisor(), leerLimitesHVisor(), datos.ancho_pagina_pdf ?? 0)) { canvas.style.cursor = 'row-resize'; return true; }
  return false;
}
function sincronizarHoverYSubrayado(ctx: VisorDragContext, mejor: PalabraPdf | null, palabras: readonly PalabraPdf[], huboCambioZona: boolean): void {
  if (mejor === leerPalabraHoverVisor() && !huboCambioZona) return;
  sincronizarEstadoEngine({ palabraHover: mejor });
  ctx.dibujar();
  const sub = leerEstadoSubrayadorVisor();
  if (!sub.isDragging) return;
  if (mejor) { const idx = palabras.indexOf(mejor); sincronizarEstadoEngine({ startIndexSubrayado: sub.startIndex === -1 ? idx : sub.startIndex, currentIndexSubrayado: idx }); }
  procesarPalabraSubrayadoVisorLegacy();
}
function procesarHoverMouseMove(ctx: VisorDragContext, e: MouseEvent, datos: DatosPaginaPdf, coords: CoordsEventoCanvas, vis: RectVisibleCanvas): void {
  const ez = leerEstadoZonasVisor();
  const hoveredHandle = detectarHoverHandle(ctx.canvas, coords, vis, datos);
  const interZona = evaluarInteraccionZonaExcluida(coords.x, coords.y, coords.z, leerZonasExcluidasVisor());
  const nuevoHover = interZona ? interZona.index : -1;
  const nuevoTache = interZona?.tipo === 'delete' ? interZona.index : -1;
  const huboCambioZona = ez.hoverIndex !== nuevoHover || ez.hoverTache !== nuevoTache;
  if (huboCambioZona) sincronizarEstadoEngine({ zonaExcluidaHoverIndex: nuevoHover, hoverTacheZonaExcluida: nuevoTache });
  const palabras = (datos.palabras ?? []) as unknown as PalabraPdf[];
  const mejor = !hoveredHandle && !interZona ? buscarPalabraHoverEnPunto(coords.x, coords.y, coords.z, palabras) : null;
  actualizarCursorHover(ctx.canvas, e, interZona, hoveredHandle, mejor);
  sincronizarHoverYSubrayado(ctx, mejor, palabras, huboCambioZona);
}
export function manejarMouseMove(ctx: VisorDragContext, e: MouseEvent): void {
  if (manejarMouseMoveEditorVinietas(ctx.canvas, e)) return;
  const datos = leerDatosPaginaVisor();
  if (!datos) return;
  const coords = obtenerCoordsCanvasEvento(ctx.canvas, datos, e);
  const vis = obtenerLimitesVisiblesRecorteVisorLegacy();
  const ez = leerEstadoZonasVisor();
  if (ez.creando && ez.puntoInicio) { moverCreandoZona(ctx, e, datos, coords, ez.puntoInicio); return; }
  if (ez.arrastreZona) {
    const zonas = leerZonasExcluidasVisor();
    zonas[ez.arrastreZona.index] = calcularNuevaCajaArrastreZona(ez.arrastreZona.origBox, ez.arrastreZona.tipo, ez.arrastreZona.handle, coords.pdfX - ez.arrastreZona.startX, coords.pdfY - ez.arrastreZona.startY, datos.ancho_pagina_pdf ?? 0, datos.alto_pagina_pdf ?? 0);
    sincronizarEstadoEngine({ zonasExcluidas: zonas }); ctx.dibujar(); return;
  }
  const arr = leerArrastreVisor();
  if (arr.tipo) { moverArrastreCorteOLimite(ctx, e, arr, datos, coords, vis); return; }
  procesarHoverMouseMove(ctx, e, datos, coords, vis);
}
export function manejarMouseLeave(dibujar: () => void): void {
  const ez = leerEstadoZonasVisor();
  let redibujar = false;
  if (ez.hoverIndex !== -1 || ez.hoverTache !== -1) { sincronizarEstadoEngine({ zonaExcluidaHoverIndex: -1, hoverTacheZonaExcluida: -1 }); redibujar = true; }
  if (document.getElementById('menu-contextual')?.style.display !== 'block' && leerPalabraHoverVisor() !== null) { sincronizarEstadoEngine({ palabraHover: null }); redibujar = true; }
  if (redibujar) dibujar();
}
function normalizarCajaSiValida(a: number, b: number, c: number, d: number): [number, number, number, number] | null {
  const [x0, x1] = [Math.round(Math.min(a, c)), Math.round(Math.max(a, c))];
  const [y0, y1] = [Math.round(Math.min(b, d)), Math.round(Math.max(b, d))];
  return x1 - x0 > 8 && y1 - y0 > 8 ? [x0, y0, x1, y1] : null;
}
function finalizarZonaUp(dibujar: () => void, idx: number | null): void {
  const ez = leerEstadoZonasVisor();
  const zonas = leerZonasExcluidasVisor();
  if (idx !== null) {
    sincronizarEstadoEngine({ arrastreZonaExcluida: null });
    const b = zonas[idx];
    if (!b) return;
    const caja = normalizarCajaSiValida(b[0], b[1], b[2], b[3]);
    if (caja) { zonas[idx] = caja; sincronizarEstadoEngine({ zonasExcluidas: zonas }); }
  } else {
    sincronizarEstadoEngine({ creandoZonaExcluida: false, zonaExcluidaTemp: null, puntoInicioZona: null });
    const caja = ez.temp ? normalizarCajaSiValida(ez.temp.x0, ez.temp.y0, ez.temp.x1, ez.temp.y1) : null;
    if (!caja) { dibujar(); return; }
    zonas.push(caja);
    sincronizarEstadoEngine({ zonasExcluidas: zonas });
  }
  if (leerFlagsVisor().tutorialActivo) { dibujar(); return; }
  guardarEstadoPaginaVisorLegacy();
  if (idx === null) notificarToastVisorLegacy('Zona excluida creada (texto omitido de lectura)', 'prohibido');
  cargarPaginaVisorLegacy(leerPaginaActualVisor());
}
function marcarMemoriaManual(memoria: MemoriaLayoutLibro, pagKey: string, tipo: string): void {
  if (!memoria[pagKey]) memoria[pagKey] = {};
  if (tipo === 'H') memoria[pagKey].limitesHManual = true;
  else if (tipo === 'V' || tipo === 'V_TOP' || tipo === 'V_BOTTOM') memoria[pagKey].configuradaManualmente = true;
}
export function manejarMouseUp(dibujar: () => void): void {
  if (manejarMouseUpEditorVinietas()) return;
  const ez = leerEstadoZonasVisor();
  if (ez.arrastreZona) { finalizarZonaUp(dibujar, ez.arrastreZona.index); return; }
  if (ez.creando) { finalizarZonaUp(dibujar, null); return; }
  const sub = leerEstadoSubrayadorVisor();
  if (sub.isDragging) { sincronizarEstadoEngine({ isDraggingSubrayador: false }); finalizarTrazoSubrayadoVisorLegacy(); }
  if (sub.isRightClickErasing) { sincronizarEstadoEngine({ isRightClickErasing: false }); finalizarTrazoBorradoVisorLegacy(); }
  const arr = leerArrastreVisor();
  if (!arr.tipo) return;
  const tipo = arr.tipo;
  sincronizarEstadoEngine({ arrastre: { tipo: null, index: -1 } });
  const memoria = leerMemoriaLayoutVisor();
  const pag = leerPaginaActualVisor();
  marcarMemoriaManual(memoria, pag.toString(), tipo);
  sincronizarEstadoEngine({ memoriaLayout: memoria });
  if (leerFlagsVisor().tutorialActivo) { dibujar(); return; }
  if (!recalcularLayoutVisorLegacy()) { guardarEstadoPaginaVisorLegacy(); cargarPaginaVisorLegacy(pag); }
}
export function manejarWheel(canvas: HTMLCanvasElement, dibujar: () => void, e: WheelEvent): void {
  const ez = leerEstadoZonasVisor(), datos = leerDatosPaginaVisor();
  if (!ez.creando || !datos || !ez.temp) return;
  const coords = obtenerCoordsCanvasEvento(canvas, datos, e);
  sincronizarEstadoEngine({ zonaExcluidaTemp: { ...ez.temp, x1: Math.max(0, Math.min(datos.ancho_pagina_pdf ?? 0, coords.pdfX)), y1: Math.max(0, Math.min(datos.alto_pagina_pdf ?? 0, coords.pdfY)) } });
  dibujar();
}
