import {
  dibujarAudioLegacy, eelObtenerPaginaDataSoloLecturaLegacy, eelObtenerVistaRapidaSoloLecturaLegacy,
  existeFuncionWindowAudioLegacy, leerContextoSoloLecturaLegacy, leerDatosPaginaAudioLegacy,
  leerModoSoloLecturaAudioLegacy, limpiarResaltadoBusquedaSoloLecturaLegacy, sincronizarCursorVisorSoloLecturaLegacy,
} from '../../compat/audioLegacyHelpers';
import {
  invocarFuncionWindowPorNombre, registrarPuenteSoloLecturaRapida, sincronizarSoloLecturaPaginaLegacy,
} from '../../compat/tutorialBridge';
import { detenerLectura } from './karaokeEngine';
import {
  calcularGeometriaPalabraSoloLectura, construirDatosPaginaSoloLectura,
  hayHerramientaEdicionActiva, normalizarPalabrasRapidas, type VistaRapidaSoloLecturaInput,
} from './soloLecturaPure';
import type { PalabraKaraokeVisual } from './types';

const OVERLAY_STYLE =
  'position:fixed;inset:0;z-index:94000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,0.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#f8fafc;font-size:14px;font-weight:600;pointer-events:all';
const OVERLAY_CAJA_STYLE =
  'padding:12px 20px;border-radius:12px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.3);box-shadow:0 8px 24px rgba(0,0,0,0.3)';

function refrescarCursorSubrayadorSiAplica(): void {
  const { flagsEdicion } = leerContextoSoloLecturaLegacy();
  if (flagsEdicion.modoSubrayadorActivo || flagsEdicion.modoBorradorActivo) {
    invocarFuncionWindowPorNombre('actualizarCursorSubrayador');
  }
}

function aplicarInteractividadCapaTexto(capa: HTMLElement, herramientaActiva: boolean): void {
  capa.style.display = herramientaActiva ? 'none' : 'block';
  capa.style.pointerEvents = herramientaActiva ? 'none' : 'auto';
  capa.style.userSelect = herramientaActiva ? 'none' : 'text';
  capa.style.setProperty('-webkit-user-select', herramientaActiva ? 'none' : 'text');
  capa.style.cursor = herramientaActiva ? 'inherit' : 'text';
}

export function limpiarCapaTextoSoloLectura(): void { document.getElementById('lira-solo-lectura-text-layer')?.remove(); }

export function actualizarEstadoInteractivoCapaSoloLectura(): void {
  const capa = document.getElementById('lira-solo-lectura-text-layer');
  if (capa) {
    if (!leerModoSoloLecturaAudioLegacy()) capa.remove();
    else {
      aplicarInteractividadCapaTexto(capa, hayHerramientaEdicionActiva(leerContextoSoloLecturaLegacy().flagsEdicion));
      refrescarCursorSubrayadorSiAplica();
    }
  }
  sincronizarCursorVisorSoloLecturaLegacy();
}

export function mostrarOverlayCargaAudio(mostrar: boolean): void {
  const existente = document.getElementById('lira-overlay-carga-audio');
  if (!mostrar) { existente?.remove(); return; }
  if (existente) return;
  const overlay = document.createElement('div');
  overlay.id = 'lira-overlay-carga-audio';
  overlay.style.cssText = OVERLAY_STYLE;
  const caja = document.createElement('div');
  caja.style.cssText = OVERLAY_CAJA_STYLE;
  caja.textContent = 'Preparando modo lectura con audio...';
  overlay.appendChild(caja);
  document.body.appendChild(overlay);
}

function crearSpanPalabraSoloLectura(
  texto: string, bbox: readonly [number, number, number, number], escala: number
): HTMLSpanElement {
  const g = calcularGeometriaPalabraSoloLectura(bbox, escala);
  const span = document.createElement('span');
  span.textContent = `${texto || ''} `;
  span.style.cssText =
    `position:absolute;left:${g.left.toFixed(1)}px;top:${g.top.toFixed(1)}px;` +
    `width:${g.width.toFixed(1)}px;height:${g.height.toFixed(1)}px;` +
    `font-size:${g.fontSize.toFixed(1)}px;line-height:${g.height.toFixed(1)}px;color:transparent;white-space:pre`;
  return span;
}

function construirFragmentoPalabrasSoloLectura(palabras: PalabraKaraokeVisual[], escala: number): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const p of palabras) {
    if (p && Array.isArray(p.bbox) && p.bbox.length >= 4) {
      frag.appendChild(crearSpanPalabraSoloLectura(p.texto, p.bbox, escala));
    }
  }
  return frag;
}

function crearContenedorCapaSoloLectura(
  canvas: HTMLElement, datos: { ancho_img?: number; alto_img?: number }, nivelZoomPDF: number
): HTMLDivElement {
  const capa = document.createElement('div');
  capa.id = 'lira-solo-lectura-text-layer';
  capa.style.cssText =
    `position:absolute;left:${canvas.offsetLeft || 0}px;top:${canvas.offsetTop || 0}px;` +
    `width:${((datos.ancho_img || 0) * nivelZoomPDF).toFixed(1)}px;` +
    `height:${((datos.alto_img || 0) * nivelZoomPDF).toFixed(1)}px;z-index:6;overflow:hidden`;
  return capa;
}

export function sincronizarCapaTextoSoloLectura(): void {
  const datos = leerDatosPaginaAudioLegacy();
  if (!leerModoSoloLecturaAudioLegacy() || !datos) { limpiarCapaTextoSoloLectura(); return; }
  const wrapper = document.getElementById('pdf-crop-wrapper');
  const canvas = document.getElementById('lienzo-pdf');
  if (!wrapper || !canvas) return;
  const palabras = Array.isArray(datos.palabras) ? datos.palabras : [];
  limpiarCapaTextoSoloLectura();
  if (palabras.length === 0) return;

  const { nivelZoomPDF, flagsEdicion } = leerContextoSoloLecturaLegacy();
  const capa = crearContenedorCapaSoloLectura(canvas, datos, nivelZoomPDF);
  aplicarInteractividadCapaTexto(capa, hayHerramientaEdicionActiva(flagsEdicion));
  capa.appendChild(construirFragmentoPalabrasSoloLectura(palabras, (datos.factor_zoom || 1.5) * nivelZoomPDF));
  wrapper.appendChild(capa);
}

function guardarEstadoPaginaAntesDeSoloLectura(): void {
  const datos = leerDatosPaginaAudioLegacy();
  if (!datos || datos._esSoloLectura || !existeFuncionWindowAudioLegacy('guardarEstadoPaginaActual')) return;
  const flagPrev = leerModoSoloLecturaAudioLegacy();
  try {
    sincronizarSoloLecturaPaginaLegacy({ modoSoloLecturaActivo: false });
    invocarFuncionWindowPorNombre('guardarEstadoPaginaActual');
  } catch { /* ignorar error al guardar estado previo */ }
  sincronizarSoloLecturaPaginaLegacy({ modoSoloLecturaActivo: flagPrev });
}

function prepararTransicionSoloLectura(num: number): { editorEstabaActivo: boolean; moverEstabaActivo: boolean } {
  detenerLectura();
  const ctx = leerContextoSoloLecturaLegacy();
  if (ctx.preservarResaltado && ctx.resaltadoPagina === num) {
    sincronizarSoloLecturaPaginaLegacy({ _preservarResaltadoEnSalto: false });
  } else {
    limpiarResaltadoBusquedaSoloLecturaLegacy();
  }
  const editorEstabaActivo = ctx.flagsEdicion.modoEditorTextoActivo;
  const moverEstabaActivo = ctx.flagsEdicion.modoMoverElementosActivo;
  invocarFuncionWindowPorNombre('cerrarEditorTexto');
  document.getElementById('lira-pdf-text-editor-layer')?.replaceChildren();
  invocarFuncionWindowPorNombre('limpiarCapaMoverElementos');
  guardarEstadoPaginaAntesDeSoloLectura();
  return { editorEstabaActivo, moverEstabaActivo };
}

function restaurarLayoutMemoriaSoloLectura(clave: string): void {
  const layout = leerContextoSoloLecturaLegacy().memoriaLayout?.[clave] as
    | { cortesV?: unknown[]; limitesH?: Record<string, unknown>; zonasExcluidas?: unknown[] }
    | undefined;
  sincronizarSoloLecturaPaginaLegacy({
    cortesV: Array.isArray(layout?.cortesV) ? [...layout.cortesV] : [],
    limitesH: layout?.limitesH ? structuredClone(layout.limitesH) : {},
    zonasExcluidas: Array.isArray(layout?.zonasExcluidas) ? structuredClone(layout.zonasExcluidas) : [],
  });
}

async function obtenerVistaYPalabrasRapidas(
  num: number
): Promise<{ vista: VistaRapidaSoloLecturaInput; mapaPalabras: PalabraKaraokeVisual[] } | null> {
  const vista = await eelObtenerVistaRapidaSoloLecturaLegacy(num);
  if (!vista || typeof vista.imagen !== 'string' || !vista.imagen) return null;
  let mapaPalabras: PalabraKaraokeVisual[] = [];
  if (Array.isArray(vista.palabras_rapidas)) {
    mapaPalabras = normalizarPalabrasRapidas(vista.palabras_rapidas);
  } else {
    const dFallback = await eelObtenerPaginaDataSoloLecturaLegacy(num);
    if (dFallback && Array.isArray(dFallback.palabras)) mapaPalabras = dFallback.palabras as PalabraKaraokeVisual[];
  }
  return { vista: vista as VistaRapidaSoloLecturaInput, mapaPalabras };
}

function cargarImagenSoloLectura(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  return new Promise((resolve, reject) => { img.onload = () => resolve(img); img.onerror = reject; img.src = src; });
}

function aplicarDatosPaginaSoloLectura(
  vista: VistaRapidaSoloLecturaInput, img: HTMLImageElement, mapaPalabras: PalabraKaraokeVisual[], clave: string
): void {
  const ctx = leerContextoSoloLecturaLegacy();
  const datosPag = construirDatosPaginaSoloLectura(vista, img, mapaPalabras, ctx.totalPaginas);
  const totalPaginas = typeof datosPag.total_paginas === 'number' ? datosPag.total_paginas : ctx.totalPaginas;
  const totEl = document.getElementById('total-paginas-texto');
  if (totEl) totEl.textContent = `/ ${totalPaginas}`;
  const layoutClave = ctx.memoriaLayout?.[clave];
  if (layoutClave) {
    Object.assign(layoutClave, {
      width: datosPag.ancho_pagina_pdf, height: datosPag.alto_pagina_pdf,
      escala: datosPag.factor_zoom, canvasWidth: datosPag.ancho_img, canvasHeight: datosPag.alto_img,
    });
  }
  sincronizarSoloLecturaPaginaLegacy({
    imagenCacheadaCanvas: img, imagenCacheadaSrc: vista.imagen ?? null, datosPagina: datosPag, totalPaginas,
  });
}

function finalizarRenderSoloLectura(canvas: HTMLElement, editorEstabaActivo: boolean, moverEstabaActivo: boolean): void {
  canvas.classList.remove('canvas-sin-imagen', 'canvas-procesando-layout');
  dibujarAudioLegacy();
  sincronizarCapaTextoSoloLectura();
  refrescarCursorSubrayadorSiAplica();
  if (editorEstabaActivo) invocarFuncionWindowPorNombre('renderizarBloquesEditor');
  if (moverEstabaActivo || leerContextoSoloLecturaLegacy().flagsEdicion.modoMoverElementosActivo) {
    invocarFuncionWindowPorNombre('cargarYRenderizarElementosMover');
  }
}

function estaVistaRapidaDisponible(): boolean {
  return typeof window !== 'undefined' && typeof window.eel?.obtener_vista_rapida_pagina === 'function';
}

export async function cargarPaginaSoloLecturaRapida(num: number): Promise<boolean> {
  if (!estaVistaRapidaDisponible()) return false;
  const { editorEstabaActivo, moverEstabaActivo } = prepararTransicionSoloLectura(num);
  const miToken = leerContextoSoloLecturaLegacy().tokenCargaActual + 1;
  sincronizarSoloLecturaPaginaLegacy({ tokenCargaActual: miToken, paginaActual: num, indiceOracion: -1, palabraHover: null });
  const clave = String(num);
  restaurarLayoutMemoriaSoloLectura(clave);
  const inpPag = document.getElementById('input-pagina-actual') as HTMLInputElement | null;
  if (inpPag) inpPag.value = String(num + 1);
  const canvas = document.getElementById('lienzo-pdf');
  try {
    const resVista = await obtenerVistaYPalabrasRapidas(num);
    if (miToken !== leerContextoSoloLecturaLegacy().tokenCargaActual) return true;
    if (!resVista || !canvas) return false;
    const img = await cargarImagenSoloLectura(resVista.vista.imagen ?? '');
    if (miToken !== leerContextoSoloLecturaLegacy().tokenCargaActual) return true;
    aplicarDatosPaginaSoloLectura(resVista.vista, img, resVista.mapaPalabras, clave);
    finalizarRenderSoloLectura(canvas, editorEstabaActivo, moverEstabaActivo);
    return true;
  } catch (e) { console.warn('[SoloLecturaRapida] Error cargando vista rápida:', e); return false; }
}

export function inicializarSoloLecturaRapida(): void {
  registrarPuenteSoloLecturaRapida({
    limpiarCapaTextoSoloLectura, actualizarEstadoInteractivoCapaSoloLectura,
    mostrarOverlayCargaAudio, sincronizarCapaTextoSoloLectura, cargarPaginaSoloLecturaRapida,
  });
}
