import {
  leerContextoDocumentoSubrayadoLegacy,
  leerEstadoSubrayadorLegacy,
  obtenerVistaRapidaPaginaEel,
  redibujarCanvasSubrayadoLegacy,
} from '../../compat/subrayadorLegacyHelpers';
import {
  calcularRectOverlaySubrayado,
  obtenerCursorBorradorSvg,
  obtenerCursorSubrayadorSvg,
  sanitizarColorHexSubrayado,
} from './subrayadorPure';
import type { SubrayadorMountRefs } from './types';

export interface OverlaysSubrayadorController {
  obtenerCursorSubrayador: () => string;
  actualizarCursorSubrayador: () => void;
  restaurarCursorCanvas: () => void;
  limpiarOverlaysSubrayado: () => void;
  refrescarLienzoSinRecarga: () => Promise<void>;
  dibujarSubrayadoVisual: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color?: string
  ) => void;
}

function resolverElemento<T extends HTMLElement>(ref: T | null, id: string): T | null {
  if (ref) return ref;
  if (typeof document === 'undefined') return null;
  return document.getElementById(id) as T | null;
}

export function crearControladorOverlaysSubrayado(
  getRefs: () => SubrayadorMountRefs
): OverlaysSubrayadorController {
  function obtenerCursorSubrayador(): string {
    const { colorSubrayadorActual } = leerEstadoSubrayadorLegacy();
    return obtenerCursorSubrayadorSvg(colorSubrayadorActual);
  }

  function actualizarCursorSubrayador(): void {
    const canvas = resolverElemento(getRefs().canvas, 'lienzo-pdf');
    if (!canvas) return;
    const estado = leerEstadoSubrayadorLegacy();
    if (estado.modoSubrayadorActivo) {
      canvas.style.cursor = obtenerCursorSubrayadorSvg(estado.colorSubrayadorActual);
    } else if (estado.modoBorradorActivo) {
      canvas.style.cursor = obtenerCursorBorradorSvg();
    } else {
      canvas.style.cursor = 'default';
    }
  }

  function restaurarCursorCanvas(): void {
    const estado = leerEstadoSubrayadorLegacy();
    if (!estado.modoSubrayadorActivo && !estado.modoBorradorActivo) {
      const canvas = resolverElemento(getRefs().canvas, 'lienzo-pdf');
      if (canvas) canvas.style.cursor = 'default';
      return;
    }
    actualizarCursorSubrayador();
  }

  function limpiarOverlaysSubrayado(): void {
    if (typeof document === 'undefined') return;
    const container = getRefs().visorContainer;
    const nodes = container
      ? container.querySelectorAll('.subrayado-visual')
      : document.querySelectorAll('.subrayado-visual');
    nodes.forEach((el) => el.remove());
  }

  function dibujarSubrayadoVisual(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color?: string
  ): void {
    if (typeof document === 'undefined') return;
    const refs = getRefs();
    const canvas = resolverElemento(refs.canvas, 'lienzo-pdf');
    const wrapper = resolverElemento(refs.cropWrapper, 'pdf-crop-wrapper');
    const container = resolverElemento(refs.visorContainer, 'visor-container');
    if (!canvas || !wrapper || !container) return;

    const { datosPagina } = leerContextoDocumentoSubrayadoLegacy();
    const rect = calcularRectOverlaySubrayado({
      x0,
      y0,
      x1,
      y1,
      factorZoom: datosPagina?.factor_zoom ?? 1.0,
      wrapperLeft: wrapper.offsetLeft,
      wrapperTop: wrapper.offsetTop,
      canvasLeft: canvas.offsetLeft,
      canvasTop: canvas.offsetTop,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      clientWidth: canvas.clientWidth,
      clientHeight: canvas.clientHeight,
    });

    const overlay = document.createElement('div');
    overlay.className = 'subrayado-visual';
    overlay.style.position = 'absolute';
    overlay.style.backgroundColor = sanitizarColorHexSubrayado(color);
    overlay.style.opacity = '0.4';
    overlay.style.pointerEvents = 'none';
    overlay.style.left = `${rect.left}px`;
    overlay.style.top = `${rect.top}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;
    container.appendChild(overlay);
  }

  async function refrescarLienzoSinRecarga(): Promise<void> {
    const { paginaActual } = leerContextoDocumentoSubrayadoLegacy();
    if (paginaActual === undefined) return;
    const vistaRapida = await obtenerVistaRapidaPaginaEel(paginaActual);
    if (!vistaRapida?.imagen) return;
    const { datosPagina } = leerContextoDocumentoSubrayadoLegacy();
    if (datosPagina) datosPagina.imagen = vistaRapida.imagen;
    redibujarCanvasSubrayadoLegacy();
  }

  return {
    obtenerCursorSubrayador,
    actualizarCursorSubrayador,
    restaurarCursorCanvas,
    limpiarOverlaysSubrayado,
    refrescarLienzoSinRecarga,
    dibujarSubrayadoVisual,
  };
}
