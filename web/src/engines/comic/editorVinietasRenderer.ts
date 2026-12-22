import type { PdfBBox, PuntoNorm } from '../../types/bridge';
import {
  $editorVinietas, leerArrastreEditorVinietas, overlayEditorVisible, RADIO_BADGE_CSS, TOL_HANDLE_CSS,
} from './editorVinietasEngine';
import {
  construirBadges, obtenerCaja, obtenerPoligonoVinieta, posicionHandle, posicionHandlePoligono,
  type BadgeComic, type RefElementoComic,
} from './editorVinietasPure';

const COLOR_VINIETA = '#ef4444';
const COLOR_GLOBO = '#06b6d4';
const COLOR_TEMP = '#facc15';
const COLOR_SFX = '#8b5cf6';
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
const HANDLES_ESQUINA = ['c0', 'c1', 'c2', 'c3'] as const;
const HANDLES_BORDE = ['n', 'e', 's', 'w'] as const;

interface Lienzo { ctx: CanvasRenderingContext2D; w: number; h: number; escala: number }

function esMismo(a: RefElementoComic | null, tipo: string, id: string): boolean {
  return Boolean(a && a.tipo === tipo && a.id === id);
}

function trazarCaja(l: Lienzo, caja: PdfBBox, color: string, grosor: number, discontinua: boolean): void {
  const { ctx, w, h, escala } = l;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = grosor * escala;
  ctx.setLineDash(discontinua ? [6 * escala, 4 * escala] : []);
  ctx.strokeRect(caja[0] * w, caja[1] * h, (caja[2] - caja[0]) * w, (caja[3] - caja[1]) * h);
  ctx.restore();
}

function trazarPoligono(l: Lienzo, pts: readonly PuntoNorm[], color: string, grosor: number): void {
  if (pts.length < 3) return;
  const { ctx, w, h, escala } = l;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = grosor * escala;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0] * w, pts[i][1] * h);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function dibujarHandlesPoligono(l: Lienzo, pts: readonly PuntoNorm[], color: string): void {
  const lado = TOL_HANDLE_CSS * l.escala;
  const radio = (TOL_HANDLE_CSS * 0.65) * l.escala;
  l.ctx.save();
  l.ctx.fillStyle = '#ffffff';
  l.ctx.strokeStyle = color;
  l.ctx.lineWidth = 1.5 * l.escala;
  for (const h of HANDLES_BORDE) {
    const p = posicionHandlePoligono(pts, h);
    l.ctx.fillRect(p.x * l.w - lado / 2, p.y * l.h - lado / 2, lado, lado);
    l.ctx.strokeRect(p.x * l.w - lado / 2, p.y * l.h - lado / 2, lado, lado);
  }
  for (const h of HANDLES_ESQUINA) {
    const p = posicionHandlePoligono(pts, h);
    l.ctx.beginPath();
    l.ctx.arc(p.x * l.w, p.y * l.h, radio, 0, Math.PI * 2);
    l.ctx.fill();
    l.ctx.stroke();
  }
  l.ctx.restore();
}

function dibujarHandles(l: Lienzo, caja: PdfBBox, color: string): void {
  const lado = TOL_HANDLE_CSS * l.escala;
  l.ctx.save();
  l.ctx.fillStyle = '#ffffff';
  l.ctx.strokeStyle = color;
  l.ctx.lineWidth = 1.5 * l.escala;
  for (const handle of HANDLES) {
    const p = posicionHandle(caja, handle);
    l.ctx.fillRect(p.x * l.w - lado / 2, p.y * l.h - lado / 2, lado, lado);
    l.ctx.strokeRect(p.x * l.w - lado / 2, p.y * l.h - lado / 2, lado, lado);
  }
  l.ctx.restore();
}

function dibujarBadge(l: Lienzo, b: BadgeComic, resaltado: boolean): void {
  const r = RADIO_BADGE_CSS * l.escala * (b.etiqueta.length > 2 ? 1.25 : 1);
  const { ctx } = l;
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.cx * l.w, b.cy * l.h, r, 0, Math.PI * 2);
  ctx.fillStyle = b.tipo === 'vinieta' ? COLOR_VINIETA : COLOR_GLOBO;
  ctx.fill();
  ctx.lineWidth = (resaltado ? 3 : 1.5) * l.escala;
  ctx.strokeStyle = resaltado ? COLOR_TEMP : '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(11 * l.escala)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.etiqueta, b.cx * l.w, b.cy * l.h + 0.5 * l.escala);
  ctx.restore();
}

function crearLienzo(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): Lienzo | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || canvas.width <= 0) return null;
  return { ctx, w: canvas.width, h: canvas.height, escala: canvas.width / rect.width };
}

function dibujarIndicadorSfx(l: Lienzo, b: BadgeComic): void {
  const r = RADIO_BADGE_CSS * l.escala * 0.85;
  const cx = b.cx * l.w + RADIO_BADGE_CSS * l.escala * 2.15;
  const cy = b.cy * l.h;
  const { ctx } = l;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = COLOR_SFX;
  ctx.fill();
  ctx.lineWidth = 1.5 * l.escala;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(11 * l.escala)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('♪', cx, cy + 0.5 * l.escala);
  ctx.restore();
}

function dibujarSeleccionEditor(
  l: ReturnType<typeof crearLienzo>,
  layout: ReturnType<typeof $editorVinietas.get>['layout'],
  seleccion: ReturnType<typeof $editorVinietas.get>['seleccion']
): void {
  if (!l || !seleccion) return;
  if (seleccion.tipo === 'vinieta') {
    const vSel = layout.vinietas.find((v) => v.id === seleccion.id);
    if (vSel) dibujarHandlesPoligono(l, obtenerPoligonoVinieta(vSel), COLOR_VINIETA);
    return;
  }
  const cajaSel = obtenerCaja(layout, seleccion);
  if (cajaSel) dibujarHandles(l, cajaSel, COLOR_GLOBO);
}

function dibujarBadgesConSfx(
  l: NonNullable<ReturnType<typeof crearLienzo>>,
  layout: ReturnType<typeof $editorVinietas.get>['layout'],
  destino: ReturnType<typeof leerArrastreEditorVinietas>['destino']
): void {
  const radioNorm = RADIO_BADGE_CSS / (l.w / l.escala);
  const conSfx = new Set(
    layout.vinietas
      .filter((v) => Boolean(v.audios_sfx?.length || v.audio_sfx?.archivo))
      .map((v) => v.id)
  );
  for (const b of construirBadges(layout, radioNorm)) {
    dibujarBadge(l, b, esMismo(destino, b.tipo, b.id));
    if (b.tipo === 'vinieta' && conSfx.has(b.id)) dibujarIndicadorSfx(l, b);
  }
}

/** Dibuja viñetas (rojo), globos (cian) y sus números de orden. No dibuja nada durante la lectura. */
export function dibujarOverlayEditorVinietas(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
  if (!overlayEditorVisible()) return;
  const l = crearLienzo(ctx, canvas);
  if (!l) return;
  const { layout, seleccion } = $editorVinietas.get();
  const { cajaTemp, destino } = leerArrastreEditorVinietas();
  for (const v of layout.vinietas) {
    trazarPoligono(l, obtenerPoligonoVinieta(v), COLOR_VINIETA, esMismo(seleccion, 'vinieta', v.id) ? 3 : 2);
  }
  for (const g of layout.globos) {
    trazarCaja(l, g.bbox_norm, COLOR_GLOBO, esMismo(seleccion, 'globo', g.id) ? 2.5 : 1.5, true);
  }
  dibujarSeleccionEditor(l, layout, seleccion);
  if (cajaTemp) trazarCaja(l, cajaTemp, COLOR_TEMP, 2, true);
  dibujarBadgesConSfx(l, layout, destino);
}
