import { atom } from 'nanostores';
import { leerContextoProyeccionPdfLegacy } from '../../compat/moverFigurasLegacyHelpers';
import type { ElementoPdfMover, TipoFiguraPdf } from '../../compat/moverFigurasLegacyTypes';
import type { PdfBBox } from '../../types/bridge';
import { actualizarEstiloToolbarFiguras, aplicarCambioEstiloFiguraPdf, seleccionarTipoFiguraPdf } from '../../engines/herramientas/figurasPdfEngine';
import { calcularPosicionPopoverEstilo, type CambiosEstiloFigura, type RectAnclaPopover } from '../../engines/herramientas/figurasPdfPure';

export interface EstadoFigurasUi {
  toolbarVisible: boolean; toolbarTop: number; tipoSeleccionado: TipoFiguraPdf;
  colorBorde: string; colorRelleno: string; grosorBorde: number; insertandoImagen: boolean;
  popoverAbierto: boolean; popoverElemento: ElementoPdfMover | null;
  popoverLeft: number; popoverTop: number; popoverCentered: boolean; manipulandoPopover: boolean;
  popoverColorBorde: string; popoverColorRelleno: string; popoverGrosor: number;
}

export const $figurasUi = atom<EstadoFigurasUi>({
  toolbarVisible: false, toolbarTop: 54, tipoSeleccionado: 'rect',
  colorBorde: '#e74c3c', colorRelleno: 'none', grosorBorde: 2, insertandoImagen: false,
  popoverAbierto: false, popoverElemento: null, popoverLeft: 0, popoverTop: 100,
  popoverCentered: true, manipulandoPopover: false,
  popoverColorBorde: '#000000', popoverColorRelleno: 'none', popoverGrosor: 2,
});

function patchUi(parcial: Partial<EstadoFigurasUi>): void { $figurasUi.set({ ...$figurasUi.get(), ...parcial }); }

export function mostrarToolbarFigurasUi(mostrar: boolean): void { patchUi({ toolbarVisible: mostrar }); }
export function actualizarTopToolbarFigurasUi(top: number): void { patchUi({ toolbarTop: top }); }
export function setInsertandoImagenFiguraUi(activo: boolean): void { patchUi({ insertandoImagen: activo }); }
export function setManipulandoPopoverFiguraUi(activo: boolean): void { patchUi({ manipulandoPopover: activo }); }

export function sincronizarToolbarFigurasDesdeEngineUi(cambios: {
  tipo?: TipoFiguraPdf; colorBorde?: string; colorRelleno?: string; grosor?: number; insertandoImagen?: boolean;
}): void {
  const patch: Partial<EstadoFigurasUi> = {};
  if (cambios.tipo !== undefined) patch.tipoSeleccionado = cambios.tipo;
  if (cambios.colorBorde !== undefined) patch.colorBorde = cambios.colorBorde;
  if (cambios.colorRelleno !== undefined) patch.colorRelleno = cambios.colorRelleno;
  if (cambios.grosor !== undefined) patch.grosorBorde = cambios.grosor;
  if (cambios.insertandoImagen !== undefined) patch.insertandoImagen = cambios.insertandoImagen;
  if (Object.keys(patch).length > 0) patchUi(patch);
}

export function seleccionarTipoFiguraUi(tipo: TipoFiguraPdf): void { seleccionarTipoFiguraPdf(tipo); }
export function setColorBordeFiguraUi(color: string): void { actualizarEstiloToolbarFiguras({ colorBorde: color }); }
export function setColorRellenoFiguraUi(color: string): void { actualizarEstiloToolbarFiguras({ colorRelleno: color }); }
export function toggleSinRellenoFiguraUi(fallbackColor = '#3498db'): void {
  const actual = $figurasUi.get().colorRelleno;
  actualizarEstiloToolbarFiguras({ colorRelleno: actual === 'none' ? fallbackColor : 'none' });
}
export function setGrosorBordeFiguraUi(grosor: number): void { actualizarEstiloToolbarFiguras({ grosor }); }

function proyectarBboxPdfAPantalla(bboxPdf: PdfBBox): RectAnclaPopover | null {
  const ctx = leerContextoProyeccionPdfLegacy();
  if (!ctx.canvas) return null;
  const memPag = ctx.memoriaLayout ? ctx.memoriaLayout[ctx.paginaActual.toString()] ?? null : null;
  const baseEscala = memPag?.escala || ctx.datosPagina?.factor_zoom || 1.5;
  const sc = baseEscala * ctx.nivelZoomPDF;
  const cRect = ctx.canvas.getBoundingClientRect();
  return { left: cRect.left + bboxPdf[0] * sc, top: cRect.top + bboxPdf[1] * sc, right: cRect.left + bboxPdf[2] * sc };
}

function obtenerRectAnclaPopover(elemento: ElementoPdfMover, anchorEl?: HTMLElement | null): RectAnclaPopover | null {
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') return anchorEl.getBoundingClientRect();
  if (typeof document === 'undefined') return null;
  const marco = document.getElementById('figura-recien-creada-box');
  if (marco) return marco.getBoundingClientRect();
  if (!Array.isArray(elemento.bbox) || elemento.bbox.length < 4) return null;
  const boxEl = document.querySelector(`.mover-el-box[data-el-id="${elemento.id}"]`);
  return boxEl ? boxEl.getBoundingClientRect() : proyectarBboxPdfAPantalla(elemento.bbox);
}

function leerDimensionesPopover(): { popW: number; popH: number; vw: number; vh: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const popEl = typeof document !== 'undefined' ? document.getElementById('popover-estilo-figura') : null;
  return { popW: popEl?.offsetWidth || 230, popH: popEl?.offsetHeight || 220, vw, vh };
}

function normalizarGrosorPopover(grosor: number | undefined): number {
  const redondeado = Math.round(grosor ?? 2);
  return redondeado > 0 ? redondeado : 2;
}

function normalizarRellenoPopover(color: string | null | undefined): string {
  return color && color !== 'none' ? color : 'none';
}

export function abrirPopoverEstiloFigura(elemento: ElementoPdfMover, anchorEl?: HTMLElement | null): void {
  if (!elemento || elemento.tipo !== 'figura') return;
  const dim = leerDimensionesPopover();
  const pos = calcularPosicionPopoverEstilo(obtenerRectAnclaPopover(elemento, anchorEl), dim.popW, dim.popH, dim.vw, dim.vh);
  patchUi({
    popoverAbierto: true, popoverElemento: elemento,
    popoverLeft: pos.left, popoverTop: pos.top, popoverCentered: pos.centered, manipulandoPopover: false,
    popoverColorBorde: elemento.color_borde ?? '#000000',
    popoverColorRelleno: normalizarRellenoPopover(elemento.color_relleno),
    popoverGrosor: normalizarGrosorPopover(elemento.grosor),
  });
}

export function cerrarPopoverEstiloFigura(): void {
  patchUi({ popoverAbierto: false, popoverElemento: null, manipulandoPopover: false });
}

export async function aplicarCambioEstiloFigura(cambios: CambiosEstiloFigura): Promise<void> {
  const s = $figurasUi.get();
  if (!s.popoverElemento) return;
  const sinRelleno = s.popoverColorRelleno === 'none';
  const patch: Partial<EstadoFigurasUi> = {};
  if (cambios.color_borde !== undefined) patch.popoverColorBorde = cambios.color_borde;
  if (cambios.color_relleno !== undefined) patch.popoverColorRelleno = cambios.color_relleno;
  if (cambios.grosor !== undefined) patch.popoverGrosor = cambios.grosor;
  if (Object.keys(patch).length > 0) patchUi(patch);
  const updated = await aplicarCambioEstiloFiguraPdf(s.popoverElemento, cambios, {
    colorBordeActual: s.popoverColorBorde,
    colorRellenoActual: sinRelleno ? '#ffffff' : s.popoverColorRelleno,
    sinRellenoActual: sinRelleno,
    grosorActual: s.popoverGrosor,
  });
  if (updated) patchUi({ popoverElemento: { ...updated } });
}
