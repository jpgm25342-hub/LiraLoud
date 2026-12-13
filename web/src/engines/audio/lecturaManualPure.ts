import type { OracionKaraoke, PalabraKaraokeVisual } from './types';

export type BBoxRect = readonly [number, number, number, number];

export function centroBBox(bbox: BBoxRect): [number, number] {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

function esRectanguloNulo(r: BBoxRect): boolean {
  return r[0] === 0 && r[1] === 0 && r[2] === 0 && r[3] === 0;
}

function puntoEnRectangulo(px: number, py: number, r: BBoxRect, tol: number): boolean {
  return px >= r[0] - tol && px <= r[2] + tol && py >= r[1] - tol && py <= r[3] + tol;
}

export function puntoDentroDeRectsOracion(
  px: number,
  py: number,
  rects: ReadonlyArray<BBoxRect> | null | undefined,
  tol: number
): boolean {
  if (!Array.isArray(rects)) return false;
  return rects.some((r) => !esRectanguloNulo(r) && puntoEnRectangulo(px, py, r, tol));
}

export function oracionContienePalabraCercana(
  palabras: ReadonlyArray<PalabraKaraokeVisual> | null | undefined,
  px: number,
  py: number
): boolean {
  if (!Array.isArray(palabras)) return false;
  return palabras.some((p) => {
    if (!p.bbox) return false;
    const [bx, by] = centroBBox(p.bbox);
    return Math.abs(px - bx) <= 5 && Math.abs(py - by) <= 5;
  });
}

export function buscarOracionPorGeometriaPure(
  oraciones: ReadonlyArray<OracionKaraoke> | null | undefined,
  palabra: PalabraKaraokeVisual | null | undefined
): number {
  if (!Array.isArray(oraciones) || !palabra?.bbox) return -1;
  const [px, py] = centroBBox(palabra.bbox);
  const idxRect = oraciones.findIndex((o) => puntoDentroDeRectsOracion(px, py, o.rects, 2));
  if (idxRect !== -1) return idxRect;
  return oraciones.findIndex((o) => oracionContienePalabraCercana(o.palabras, px, py));
}

export function obtenerPalabrasDeOracionPure(
  oracion: OracionKaraoke | null | undefined,
  todasLasPalabrasDoc: ReadonlyArray<PalabraKaraokeVisual> | null | undefined
): PalabraKaraokeVisual[] {
  if (!oracion) return [];
  const palabrasBase = oracion._palabrasOriginales || oracion.palabras;
  if (Array.isArray(palabrasBase) && palabrasBase.length > 0) return [...palabrasBase];
  if (!oracion.rects?.length || !Array.isArray(todasLasPalabrasDoc)) return [];
  return todasLasPalabrasDoc.filter((p) => {
    if (!p.bbox) return false;
    const [px, py] = centroBBox(p.bbox);
    return puntoDentroDeRectsOracion(px, py, oracion.rects, 5);
  });
}

function buscarPorBBoxCercano(
  todasLasPalabras: ReadonlyArray<PalabraKaraokeVisual>,
  bbox: BBoxRect
): number {
  return todasLasPalabras.findIndex((p) => {
    if (!p.bbox) return false;
    return Math.abs(p.bbox[0] - bbox[0]) <= 4 && Math.abs(p.bbox[1] - bbox[1]) <= 4;
  });
}

function buscarPalabraMasCercana(
  todasLasPalabras: ReadonlyArray<PalabraKaraokeVisual>,
  bbox: BBoxRect
): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  const targetX = bbox[0];
  const targetY = (bbox[1] + bbox[3]) / 2;
  for (let k = 0; k < todasLasPalabras.length; k++) {
    const b = todasLasPalabras[k]?.bbox;
    if (!b) continue;
    const d = Math.abs(((b[1] + b[3]) / 2) - targetY) * 4 + Math.abs(b[0] - targetX);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = k;
    }
  }
  return bestIdx;
}

export function buscarIndicePalabraEnOracionPure(
  todasLasPalabras: ReadonlyArray<PalabraKaraokeVisual>,
  palabraObj: PalabraKaraokeVisual | null | undefined
): number {
  if (!palabraObj) return 0;
  const idxExacto = todasLasPalabras.indexOf(palabraObj);
  if (idxExacto !== -1 || !palabraObj.bbox) return idxExacto === -1 ? 0 : idxExacto;
  const idxBBox = buscarPorBBoxCercano(todasLasPalabras, palabraObj.bbox);
  if (idxBBox !== -1) return idxBBox;
  return buscarPalabraMasCercana(todasLasPalabras, palabraObj.bbox);
}

export function acotarValorInput(val: number, min: number, max: number): number {
  let out = val;
  if (Number.isFinite(min) && out < min) out = min;
  if (Number.isFinite(max) && out > max) out = max;
  return out;
}

export function calcularDeltaValorInput(
  valActual: number,
  delta: number,
  min: number,
  max: number
): number | null {
  const nuevoVal = Math.round((valActual + delta) * 10) / 10;
  if (Number.isFinite(nuevoVal) && nuevoVal >= min && nuevoVal <= max) return nuevoVal;
  return null;
}
