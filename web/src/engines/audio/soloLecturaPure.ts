import type { DatosPaginaAudioLegacy } from '../../core/runtime/audioRuntimeTypes';
import type { PalabraKaraokeVisual } from './types';

export interface FlagsHerramientaSoloLectura {
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  modoEditorTextoActivo?: boolean;
  modoCuadroTextoActivo?: boolean;
  modoMoverElementosActivo?: boolean;
  modoFigurasActivo?: boolean;
}

export interface GeometriaPalabraSoloLectura {
  left: number;
  top: number;
  width: number;
  height: number;
  fontSize: number;
}

export interface VistaRapidaSoloLecturaInput {
  imagen?: string;
  ancho_img?: number;
  alto_img?: number;
  ancho_pagina_pdf?: number;
  alto_pagina_pdf?: number;
  total_paginas?: number;
}

export interface DimensionesImagenSoloLectura {
  width: number;
  height: number;
}

export function hayHerramientaEdicionActiva(flags: FlagsHerramientaSoloLectura): boolean {
  return [
    flags.modoSubrayadorActivo,
    flags.modoBorradorActivo,
    flags.modoEditorTextoActivo,
    flags.modoCuadroTextoActivo,
    flags.modoMoverElementosActivo,
    flags.modoFigurasActivo,
  ].some(Boolean);
}

export function calcularGeometriaPalabraSoloLectura(
  bbox: readonly [number, number, number, number],
  escala: number
): GeometriaPalabraSoloLectura {
  const left = bbox[0] * escala;
  const top = bbox[1] * escala;
  const x1 = bbox[2] * escala;
  const y1 = bbox[3] * escala;
  const height = Math.max(8, y1 - top);
  return {
    left,
    top,
    width: Math.max(4, x1 - left),
    height,
    fontSize: height * 0.85,
  };
}

function convertirTuplaPalabraRapida(item: unknown): PalabraKaraokeVisual | null {
  if (!Array.isArray(item) || item.length < 5) return null;
  const [x0, y0, x1, y1, texto] = item;
  return {
    texto: String(texto ?? ''),
    bbox: [Number(x0) || 0, Number(y0) || 0, Number(x1) || 0, Number(y1) || 0],
  };
}

export function normalizarPalabrasRapidas(palabrasRaw: unknown): PalabraKaraokeVisual[] {
  if (!Array.isArray(palabrasRaw)) return [];
  const res: PalabraKaraokeVisual[] = [];
  for (const item of palabrasRaw) {
    const palabra = convertirTuplaPalabraRapida(item);
    if (palabra) res.push(palabra);
  }
  return res;
}

function resolverFactorZoomSoloLectura(vista: VistaRapidaSoloLecturaInput): number {
  return vista.ancho_pagina_pdf && vista.ancho_img ? vista.ancho_img / vista.ancho_pagina_pdf : 1.5;
}

export function construirDatosPaginaSoloLectura(
  vista: VistaRapidaSoloLecturaInput,
  imgDims: DimensionesImagenSoloLectura,
  mapaPalabras: PalabraKaraokeVisual[],
  totalPaginasFallback = 1
): DatosPaginaAudioLegacy {
  const factorZoom = resolverFactorZoomSoloLectura(vista);
  const anchoImg = vista.ancho_img || imgDims.width;
  const altoImg = vista.alto_img || imgDims.height;

  return {
    _esSoloLectura: true,
    imagen: vista.imagen ?? '',
    ancho_img: anchoImg,
    alto_img: altoImg,
    ancho_pagina_pdf: vista.ancho_pagina_pdf || anchoImg / factorZoom,
    alto_pagina_pdf: vista.alto_pagina_pdf || altoImg / factorZoom,
    total_paginas: vista.total_paginas || totalPaginasFallback || 1,
    factor_zoom: factorZoom,
    palabras: mapaPalabras,
    oraciones: [],
  };
}
