import type { AudioSfxVinieta, GloboEditable, PdfBBox, PuntoNorm, VinietaEditable } from '../../types/bridge';
import {
  ordenarGlobosEspacial,
  ordenarVinietasEspacial,
  type DireccionLecturaComic,
} from './editorVinietasOrden.ts';

export { ordenarGlobosEspacial, ordenarVinietasEspacial, type DireccionLecturaComic };

export type TipoElementoComic = 'vinieta' | 'globo';
export type HandleCaja = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'c0' | 'c1' | 'c2' | 'c3' | 'move';
export type ZonaHit = HandleCaja | 'badge';

export interface LayoutEditorComic {
  vinietas: VinietaEditable[];
  globos: GloboEditable[];
}

export interface RefElementoComic {
  tipo: TipoElementoComic;
  id: string;
}

export interface HitEditorComic extends RefElementoComic {
  zona: ZonaHit;
}

export interface BadgeComic extends RefElementoComic {
  etiqueta: string;
  cx: number;
  cy: number;
}

export const MIN_CAJA_NORM = 0.01;
const MAX_DIST_GLOBO_VECINO_NORM = 0.035;
const MAX_DIST_VINIETA_CERCANA_NORM = 0.075;

const HANDLES_REDIMENSION: ReadonlyArray<Exclude<HandleCaja, 'move' | 'c0' | 'c1' | 'c2' | 'c3'>> = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const HANDLES_VINIETA: ReadonlyArray<'c0' | 'c1' | 'c2' | 'c3' | 'n' | 'e' | 's' | 'w'> = ['c0', 'c1', 'c2', 'c3', 'n', 'e', 's', 'w'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function normalizarCaja(a: number, b: number, c: number, d: number): PdfBBox {
  return [clamp01(Math.min(a, c)), clamp01(Math.min(b, d)), clamp01(Math.max(a, c)), clamp01(Math.max(b, d))];
}

export function cajaValida(caja: PdfBBox, min = MIN_CAJA_NORM): boolean {
  return caja[2] - caja[0] >= min && caja[3] - caja[1] >= min;
}

function puntoEnCaja(x: number, y: number, caja: PdfBBox): boolean {
  return x >= caja[0] && x <= caja[2] && y >= caja[1] && y <= caja[3];
}

function areaInterseccion(a: PdfBBox, b: PdfBBox): number {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? w * h : 0;
}

export function obtenerPoligonoVinieta(v: VinietaEditable): PuntoNorm[] {
  if (Array.isArray(v.puntos_norm) && v.puntos_norm.length === 4) {
    return v.puntos_norm.map(([x, y]) => [clamp01(x), clamp01(y)]);
  }
  const [x1, y1, x2, y2] = v.bbox_norm;
  return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
}

export function bboxDesdePoligono(pts: readonly PuntoNorm[]): PdfBBox {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [clamp01(Math.min(...xs)), clamp01(Math.min(...ys)), clamp01(Math.max(...xs)), clamp01(Math.max(...ys))];
}

export function puntoEnPoligono(x: number, y: number, pts: readonly PuntoNorm[]): boolean {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const cruza = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (cruza) dentro = !dentro;
  }
  return dentro;
}

export function posicionHandle(caja: PdfBBox, handle: Exclude<HandleCaja, 'move' | 'c0' | 'c1' | 'c2' | 'c3'>): { x: number; y: number } {
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const x = handle.includes('w') ? caja[0] : handle.includes('e') ? caja[2] : cx;
  const y = handle.includes('n') ? caja[1] : handle.includes('s') ? caja[3] : cy;
  return { x, y };
}

export function posicionHandlePoligono(
  pts: readonly PuntoNorm[],
  handle: 'c0' | 'c1' | 'c2' | 'c3' | 'n' | 'e' | 's' | 'w'
): { x: number; y: number } {
  if (handle === 'c0') return { x: pts[0][0], y: pts[0][1] };
  if (handle === 'c1') return { x: pts[1][0], y: pts[1][1] };
  if (handle === 'c2') return { x: pts[2][0], y: pts[2][1] };
  if (handle === 'c3') return { x: pts[3][0], y: pts[3][1] };
  const pares: Record<'n' | 'e' | 's' | 'w', [number, number]> = { n: [0, 1], e: [1, 2], s: [2, 3], w: [3, 0] };
  const [a, b] = pares[handle];
  return { x: (pts[a][0] + pts[b][0]) / 2, y: (pts[a][1] + pts[b][1]) / 2 };
}

export function posicionBadge(caja: PdfBBox, radio: number): { cx: number; cy: number } {
  return { cx: clamp01(caja[0] + radio), cy: clamp01(caja[1] + radio) };
}

export function posicionBadgePoligono(pts: readonly PuntoNorm[], radio: number): { cx: number; cy: number } {
  const cxMed = pts.reduce((acc, p) => acc + p[0], 0) / pts.length;
  const cyMed = pts.reduce((acc, p) => acc + p[1], 0) / pts.length;
  const dx = cxMed - pts[0][0];
  const dy = cyMed - pts[0][1];
  const dist = Math.hypot(dx, dy) || 1;
  return { cx: clamp01(pts[0][0] + (dx / dist) * radio), cy: clamp01(pts[0][1] + (dy / dist) * radio) };
}

export function vinietasOrdenadas(layout: LayoutEditorComic): VinietaEditable[] {
  return [...layout.vinietas].sort((a, b) => a.orden - b.orden);
}

export function globosDeVinieta(layout: LayoutEditorComic, vinietaId: string | null): GloboEditable[] {
  return layout.globos.filter((g) => g.vinieta_id === vinietaId).sort((a, b) => a.orden - b.orden);
}

export function densificarOrden(layout: LayoutEditorComic): LayoutEditorComic {
  const vinietas = vinietasOrdenadas(layout).map((v, i) => ({ ...v, orden: i }));
  const ids = new Set(vinietas.map((v) => v.id));
  const globosNorm = layout.globos.map((g) => (g.vinieta_id && !ids.has(g.vinieta_id) ? { ...g, vinieta_id: null } : g));
  const base: LayoutEditorComic = { vinietas, globos: globosNorm };
  const grupos: Array<string | null> = [...vinietas.map((v) => v.id), null];
  const globos = grupos.flatMap((vid) => globosDeVinieta(base, vid).map((g, i) => ({ ...g, orden: i })));
  return { vinietas, globos };
}

function distanciaCajasNorm(a: PdfBBox, b: PdfBBox): number {
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]);
  const dy = Math.max(0, a[1] - b[3], b[1] - a[3]);
  return Math.hypot(dx, dy);
}

function resolverPorGloboVecino(caja: PdfBBox, asignados: ReadonlyArray<{ bbox_norm: PdfBBox; vinieta_id: string }>): string | null {
  let mejor: string | null = null;
  let mejorDist = MAX_DIST_GLOBO_VECINO_NORM;
  for (const otro of asignados) {
    const d = distanciaCajasNorm(caja, otro.bbox_norm);
    if (d <= mejorDist) { mejorDist = d; mejor = otro.vinieta_id; }
  }
  return mejor;
}

function resolverPorVinietaCercana(vinietas: readonly VinietaEditable[], caja: PdfBBox): string | null {
  let mejor: string | null = null;
  let mejorScore = MAX_DIST_VINIETA_CERCANA_NORM + 1;
  for (const v of vinietas) {
    const d = distanciaCajasNorm(caja, v.bbox_norm);
    if (d > MAX_DIST_VINIETA_CERCANA_NORM) continue;
    const solapaH = Math.min(caja[3], v.bbox_norm[3]) > Math.max(caja[1], v.bbox_norm[1]);
    const score = d * (solapaH ? 0.85 : 1);
    if (score < mejorScore) { mejorScore = score; mejor = v.id; }
  }
  return mejor;
}

export function resolverVinietaParaCaja(
  vinietas: readonly VinietaEditable[],
  caja: PdfBBox,
  globosExistentes: readonly GloboEditable[] = []
): string | null {
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const contenedora = vinietas.find((v) => puntoEnPoligono(cx, cy, obtenerPoligonoVinieta(v)));
  if (contenedora) return contenedora.id;
  let mejor: string | null = null;
  let mejorArea = 0;
  for (const v of vinietas) {
    const area = areaInterseccion(caja, v.bbox_norm);
    if (area > mejorArea) { mejorArea = area; mejor = v.id; }
  }
  if (mejor) return mejor;
  const asignados = globosExistentes.filter((g): g is GloboEditable & { vinieta_id: string } => Boolean(g.vinieta_id));
  return resolverPorGloboVecino(caja, asignados) ?? resolverPorVinietaCercana(vinietas, caja);
}

function siguienteId(prefijo: string, existentes: readonly { id: string }[]): string {
  const usados = new Set(existentes.map((e) => e.id));
  let n = existentes.length + 1;
  while (usados.has(`${prefijo}${n}`)) n += 1;
  return `${prefijo}${n}`;
}

/**
 * Reasigna todos los globos a su viñeta contenedora actual.
 * Si `reordenarTodos` es true, reinicia el orden de los globos dentro de cada viñeta según `direccion`.
 */
export function reasignarGlobosAVinietas(
  layout: LayoutEditorComic,
  direccion: DireccionLecturaComic = 'ltr',
  reordenarTodos = false
): LayoutEditorComic {
  const vinietas = vinietasOrdenadas(layout);
  const actualizados = layout.globos.map((g) => ({
    globo: g,
    anterior: g.vinieta_id,
    nueva: resolverVinietaParaCaja(vinietas, g.bbox_norm),
  }));
  const grupos: Array<string | null> = [...vinietas.map((v) => v.id), null];
  const globos: GloboEditable[] = [];
  for (const vid of grupos) {
    const delGrupo = actualizados.filter((item) => item.nueva === vid);
    if (reordenarTodos) {
      const ordenados = ordenarGlobosEspacial(
        delGrupo.map((item) => ({ ...item.globo, vinieta_id: vid })),
        direccion
      );
      globos.push(...ordenados);
    } else {
      const conservados = delGrupo
        .filter((item) => item.anterior === vid)
        .map((item) => ({ ...item.globo, vinieta_id: vid }))
        .sort((a, b) => a.orden - b.orden);
      const entrantes = ordenarGlobosEspacial(
        delGrupo.filter((item) => item.anterior !== vid).map((item) => ({ ...item.globo, vinieta_id: vid })),
        direccion
      );
      globos.push(...[...conservados, ...entrantes].map((g, i) => ({ ...g, orden: i })));
    }
  }
  return densificarOrden({ vinietas, globos });
}

export function agregarElemento(
  layout: LayoutEditorComic,
  tipo: TipoElementoComic,
  caja: PdfBBox,
  direccion: DireccionLecturaComic = 'ltr'
): { layout: LayoutEditorComic; id: string | null } {
  if (!cajaValida(caja)) return { layout, id: null };
  if (tipo === 'vinieta') {
    const id = siguienteId('v', layout.vinietas);
    const nueva: VinietaEditable = { id, orden: layout.vinietas.length, bbox_norm: caja };
    const vinietas = ordenarVinietasEspacial([...layout.vinietas, nueva], direccion);
    return { layout: reasignarGlobosAVinietas({ vinietas, globos: layout.globos }, direccion, true), id };
  }
  const id = siguienteId('g', layout.globos);
  const vinietaId = resolverVinietaParaCaja(layout.vinietas, caja, layout.globos);
  const orden = globosDeVinieta(layout, vinietaId).length;
  const nuevo: GloboEditable = { id, orden, bbox_norm: caja, vinieta_id: vinietaId, label: 'text_bubble' };
  return { layout: densificarOrden({ ...layout, globos: [...layout.globos, nuevo] }), id };
}

export function eliminarElemento(layout: LayoutEditorComic, ref: RefElementoComic): LayoutEditorComic {
  if (ref.tipo === 'globo') {
    return densificarOrden({ ...layout, globos: layout.globos.filter((g) => g.id !== ref.id) });
  }
  const vinietas = layout.vinietas.filter((v) => v.id !== ref.id);
  const globos = layout.globos.map((g) =>
    g.vinieta_id === ref.id ? { ...g, vinieta_id: resolverVinietaParaCaja(vinietas, g.bbox_norm) } : g
  );
  return densificarOrden({ vinietas, globos });
}

export function obtenerCaja(layout: LayoutEditorComic, ref: RefElementoComic): PdfBBox | null {
  const lista: ReadonlyArray<{ id: string; bbox_norm: PdfBBox }> = ref.tipo === 'vinieta' ? layout.vinietas : layout.globos;
  return lista.find((e) => e.id === ref.id)?.bbox_norm ?? null;
}

export function reemplazarCaja(layout: LayoutEditorComic, ref: RefElementoComic, caja: PdfBBox): LayoutEditorComic {
  if (ref.tipo === 'vinieta') {
    return { ...layout, vinietas: layout.vinietas.map((v) => (v.id === ref.id ? { ...v, bbox_norm: caja } : v)) };
  }
  return { ...layout, globos: layout.globos.map((g) => (g.id === ref.id ? { ...g, bbox_norm: caja } : g)) };
}

export function reemplazarPoligonoVinieta(layout: LayoutEditorComic, id: string, puntos: PuntoNorm[]): LayoutEditorComic {
  const bbox = bboxDesdePoligono(puntos);
  return {
    ...layout,
    vinietas: layout.vinietas.map((v) => (v.id === id ? { ...v, puntos_norm: puntos, bbox_norm: bbox } : v)),
  };
}

export function obtenerAudiosSfxVinieta(v: VinietaEditable): AudioSfxVinieta[] {
  if (Array.isArray(v.audios_sfx) && v.audios_sfx.length > 0) {
    return v.audios_sfx.map((a) => ({ ...a, paso: Math.max(1, Math.round(a.paso ?? 1)) }));
  }
  if (v.audio_sfx?.archivo) {
    return [{ ...v.audio_sfx, paso: Math.max(1, Math.round(v.audio_sfx.paso ?? 1)) }];
  }
  return [];
}

export function actualizarSecuenciaAudioVinieta(
  layout: LayoutEditorComic,
  vinietaId: string,
  audiosSfx: readonly AudioSfxVinieta[],
  pasoVoz?: number
): LayoutEditorComic {
  const limpios = audiosSfx
    .filter((a) => Boolean(a.archivo))
    .map((a) => ({
      archivo: a.archivo,
      nombre: a.nombre,
      volumen: Math.max(0, Math.min(1, a.volumen ?? 0.7)),
      paso: Math.max(1, Math.min(20, Math.round(a.paso ?? 1))),
    }));
  const pasoVozNorm = pasoVoz !== undefined ? Math.max(1, Math.min(20, Math.round(pasoVoz))) : undefined;
  return {
    ...layout,
    vinietas: layout.vinietas.map((v) => {
      if (v.id !== vinietaId) return v;
      const { audio_sfx: _a, audios_sfx: _l, paso_voz: _pv, ...resto } = v;
      const next: VinietaEditable = { ...resto };
      if (limpios.length > 0) {
        next.audios_sfx = limpios;
        next.audio_sfx = limpios[0];
      }
      if (pasoVozNorm !== undefined) next.paso_voz = pasoVozNorm;
      else if (v.paso_voz !== undefined) next.paso_voz = v.paso_voz;
      return next;
    }),
  };
}

export function asignarAudioSfxVinieta(
  layout: LayoutEditorComic,
  vinietaId: string,
  audioSfx: AudioSfxVinieta | null
): LayoutEditorComic {
  return actualizarSecuenciaAudioVinieta(layout, vinietaId, audioSfx ? [audioSfx] : []);
}

export function actualizarPasoGlobo(
  layout: LayoutEditorComic,
  globoId: string,
  paso: number
): LayoutEditorComic {
  const pasoNorm = Math.max(1, Math.min(20, Math.round(paso)));
  return {
    ...layout,
    globos: layout.globos.map((g) => (g.id === globoId ? { ...g, paso: pasoNorm } : g)),
  };
}

/** Reasigna la viñeta de un globo tras moverlo, colocándolo al final de su nueva viñeta si cambió. */
export function reubicarGloboTrasEdicion(layout: LayoutEditorComic, globoId: string): LayoutEditorComic {
  const globo = layout.globos.find((g) => g.id === globoId);
  if (!globo) return layout;
  const otros = layout.globos.filter((g) => g.id !== globoId);
  const nuevaVinieta = resolverVinietaParaCaja(layout.vinietas, globo.bbox_norm, otros);
  if (nuevaVinieta === globo.vinieta_id) return layout;
  const orden = globosDeVinieta(layout, nuevaVinieta).length;
  const globos = layout.globos.map((g) => (g.id === globoId ? { ...g, vinieta_id: nuevaVinieta, orden } : g));
  return densificarOrden({ ...layout, globos });
}

function desplazarCaja(orig: PdfBBox, dx: number, dy: number): PdfBBox {
  const w = orig[2] - orig[0];
  const h = orig[3] - orig[1];
  const x1 = Math.max(0, Math.min(1 - w, orig[0] + dx));
  const y1 = Math.max(0, Math.min(1 - h, orig[1] + dy));
  return [x1, y1, x1 + w, y1 + h];
}

export function transformarCaja(orig: PdfBBox, handle: HandleCaja, dx: number, dy: number): PdfBBox {
  if (handle === 'move') return desplazarCaja(orig, dx, dy);
  let [x1, y1, x2, y2] = orig;
  if (handle.includes('w')) x1 = Math.min(x2 - MIN_CAJA_NORM, clamp01(x1 + dx));
  if (handle.includes('e')) x2 = Math.max(x1 + MIN_CAJA_NORM, clamp01(x2 + dx));
  if (handle.includes('n')) y1 = Math.min(y2 - MIN_CAJA_NORM, clamp01(y1 + dy));
  if (handle.includes('s')) y2 = Math.max(y1 + MIN_CAJA_NORM, clamp01(y2 + dy));
  return [x1, y1, x2, y2];
}

const INDICE_ESQUINA: Partial<Record<HandleCaja, number>> = { c0: 0, c1: 1, c2: 2, c3: 3 };

export function transformarPoligono(
  orig: readonly PuntoNorm[],
  handle: HandleCaja,
  dx: number,
  dy: number
): { puntos: PuntoNorm[]; bbox: PdfBBox } {
  let puntos: PuntoNorm[] = orig.map(([x, y]) => [x, y]);
  if (handle === 'move') {
    const b = bboxDesdePoligono(orig);
    const sx = Math.max(-b[0], Math.min(1 - b[2], dx));
    const sy = Math.max(-b[1], Math.min(1 - b[3], dy));
    puntos = orig.map(([x, y]) => [clamp01(x + sx), clamp01(y + sy)]);
  } else if (INDICE_ESQUINA[handle] !== undefined) {
    const idx = INDICE_ESQUINA[handle]!;
    puntos[idx] = [clamp01(orig[idx][0] + dx), clamp01(orig[idx][1] + dy)];
  } else if (handle === 'n' || handle === 's') {
    const idxs = handle === 'n' ? [0, 1] : [2, 3];
    for (const i of idxs) puntos[i] = [orig[i][0], clamp01(orig[i][1] + dy)];
  } else if (handle === 'w' || handle === 'e') {
    const idxs = handle === 'w' ? [0, 3] : [1, 2];
    for (const i of idxs) puntos[i] = [clamp01(orig[i][0] + dx), orig[i][1]];
  }
  return { puntos, bbox: bboxDesdePoligono(puntos) };
}

/** Mueve un elemento a la posición `destino` dentro de su lista (viñetas o globos de la viñeta indicada). */
export function moverAPosicion(
  layout: LayoutEditorComic,
  ref: RefElementoComic,
  destino: number,
  vinietaDestino?: string | null
): LayoutEditorComic {
  if (ref.tipo === 'vinieta') {
    const lista = vinietasOrdenadas(layout).filter((v) => v.id !== ref.id);
    const item = layout.vinietas.find((v) => v.id === ref.id);
    if (!item) return layout;
    lista.splice(Math.max(0, Math.min(lista.length, destino)), 0, item);
    return densificarOrden({ ...layout, vinietas: lista.map((v, i) => ({ ...v, orden: i })) });
  }
  const globo = layout.globos.find((g) => g.id === ref.id);
  if (!globo) return layout;
  const vid = vinietaDestino === undefined ? globo.vinieta_id : vinietaDestino;
  const grupo = globosDeVinieta(layout, vid).filter((g) => g.id !== ref.id);
  grupo.splice(Math.max(0, Math.min(grupo.length, destino)), 0, { ...globo, vinieta_id: vid });
  const reordenado = new Map(grupo.map((g, i) => [g.id, { ...g, orden: i }]));
  const globos = layout.globos.map((g) => reordenado.get(g.id) ?? g);
  return densificarOrden({ ...layout, globos });
}

/** Lleva el elemento origen a la posición que ocupa el destino (arrastrar badge sobre badge). */
export function intercambiarOrden(layout: LayoutEditorComic, origen: RefElementoComic, destino: RefElementoComic): LayoutEditorComic {
  if (origen.tipo !== destino.tipo || origen.id === destino.id) return layout;
  if (origen.tipo === 'vinieta') {
    const pos = layout.vinietas.find((v) => v.id === destino.id)?.orden;
    return pos === undefined ? layout : moverAPosicion(layout, origen, pos);
  }
  const dest = layout.globos.find((g) => g.id === destino.id);
  return dest ? moverAPosicion(layout, origen, dest.orden, dest.vinieta_id) : layout;
}

export function construirBadges(layout: LayoutEditorComic, radio: number): BadgeComic[] {
  const badges: BadgeComic[] = [];
  const vinietas = vinietasOrdenadas(layout);
  vinietas.forEach((v, i) => {
    badges.push({ tipo: 'vinieta', id: v.id, etiqueta: String(i + 1), ...posicionBadgePoligono(obtenerPoligonoVinieta(v), radio) });
  });
  const grupos: Array<[string | null, string]> = [...vinietas.map((v, i): [string, string] => [v.id, String(i + 1)]), [null, '•']];
  for (const [vid, prefijo] of grupos) {
    globosDeVinieta(layout, vid).forEach((g, j) => {
      badges.push({ tipo: 'globo', id: g.id, etiqueta: `${prefijo}.${j + 1}`, ...posicionBadge(g.bbox_norm, radio) });
    });
  }
  return badges;
}

function hitBadge(badges: readonly BadgeComic[], x: number, y: number, radio: number): HitEditorComic | null {
  for (let i = badges.length - 1; i >= 0; i -= 1) {
    const b = badges[i];
    if (Math.hypot(x - b.cx, y - b.cy) <= radio) return { tipo: b.tipo, id: b.id, zona: 'badge' };
  }
  return null;
}

function hitHandles(layout: LayoutEditorComic, sel: RefElementoComic | null, x: number, y: number, tol: number): HitEditorComic | null {
  if (!sel) return null;
  if (sel.tipo === 'vinieta') {
    const v = layout.vinietas.find((item) => item.id === sel.id);
    if (!v) return null;
    const pts = obtenerPoligonoVinieta(v);
    const handle = HANDLES_VINIETA.find((h) => {
      const p = posicionHandlePoligono(pts, h);
      return Math.abs(x - p.x) <= tol && Math.abs(y - p.y) <= tol;
    });
    return handle ? { ...sel, zona: handle } : null;
  }
  const caja = obtenerCaja(layout, sel);
  if (!caja) return null;
  const handle = HANDLES_REDIMENSION.find((h) => {
    const p = posicionHandle(caja, h);
    return Math.abs(x - p.x) <= tol && Math.abs(y - p.y) <= tol;
  });
  return handle ? { ...sel, zona: handle } : null;
}

function hitInterior(layout: LayoutEditorComic, x: number, y: number): HitEditorComic | null {
  const globo = [...layout.globos].reverse().find((g) => puntoEnCaja(x, y, g.bbox_norm));
  if (globo) return { tipo: 'globo', id: globo.id, zona: 'move' };
  const vinieta = [...layout.vinietas].reverse().find((v) => puntoEnPoligono(x, y, obtenerPoligonoVinieta(v)));
  return vinieta ? { tipo: 'vinieta', id: vinieta.id, zona: 'move' } : null;
}

/** Hit-test en coordenadas normalizadas: badges > handles del seleccionado > interior (globos antes que viñetas). */
export function hitTestEditor(
  layout: LayoutEditorComic,
  seleccion: RefElementoComic | null,
  x: number,
  y: number,
  radioBadge: number,
  tolHandle: number
): HitEditorComic | null {
  return (
    hitBadge(construirBadges(layout, radioBadge), x, y, radioBadge) ??
    hitHandles(layout, seleccion, x, y, tolHandle) ??
    hitInterior(layout, x, y)
  );
}

const CURSORES: Record<ZonaHit, string> = {
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize',
  c0: 'nwse-resize', c2: 'nwse-resize', c1: 'nesw-resize', c3: 'nesw-resize',
  n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', move: 'move', badge: 'grab',
};

export function cursorParaZona(zona: ZonaHit | null): string {
  return zona ? CURSORES[zona] : 'crosshair';
}
