import { t } from '../../i18n';
import type { OracionPdf, PalabraPdf } from '../../core/runtime/visorRuntimeTypes';
import type { DatosPaginaPdf } from '../../engines/pdf/types';
import { hexToRGBA } from '../../engines/visor/visorGeometriaPure';
import { $modoLectura, $paginaActual } from '../../store';
import {
  esModoTeatroComic,
  normalizarRangoIndices,
  type BBoxGloboTeatro,
  type MarcaTeatroRango,
} from './teatroMarcajePure';
import {
  $colorMarcajeActivo,
  $herramientaMarcajeTeatro,
  $inicioMarcajePendiente,
  $marcasTeatroBorrador,
  $modoMarcajeTeatroActivo,
  $paginaInicioMarcaje,
  manejarClickGloboMarcaje,
  manejarClickPalabraMarcaje,
  resolverColorDePersonaje,
} from './teatroMarcajeStore';

function obtenerPaginaActualVisor(): number {
  const pagStore = $paginaActual.get();
  if (typeof pagStore === 'number' && Number.isFinite(pagStore)) return pagStore;
  if (typeof window === 'undefined') return 0;
  const val = (window as unknown as { paginaActual?: unknown }).paginaActual;
  const num = Number(val);
  return Number.isFinite(num) ? num : 0;
}

export function encontrarIndicePalabraEnDatos(
  datos: DatosPaginaPdf | null | undefined,
  palabra: PalabraPdf | null | undefined
): number {
  if (!datos?.palabras || !palabra) return -1;
  const lista = datos.palabras as unknown as PalabraPdf[];
  const exactIdx = lista.indexOf(palabra);
  if (exactIdx !== -1) return exactIdx;
  if (!palabra.bbox || palabra.bbox.length < 4) return -1;
  return lista.findIndex(
    (p) =>
      p.texto === palabra.texto &&
      p.bbox &&
      Math.abs(p.bbox[0] - palabra.bbox[0]) < 0.5 &&
      Math.abs(p.bbox[1] - palabra.bbox[1]) < 0.5 &&
      Math.abs(p.bbox[2] - palabra.bbox[2]) < 0.5 &&
      Math.abs(p.bbox[3] - palabra.bbox[3]) < 0.5
  );
}

function encontrarIndicePalabraPorCoords(
  datos: DatosPaginaPdf | null | undefined,
  pdfCoords?: { pdfX: number; pdfY: number } | null
): number {
  if (!datos?.palabras || !pdfCoords) return -1;
  const lista = datos.palabras as unknown as PalabraPdf[];
  const pad = 4;
  return lista.findIndex(
    (p) =>
      Boolean(p.bbox) &&
      p.bbox.length >= 4 &&
      pdfCoords.pdfX >= p.bbox[0] - pad &&
      pdfCoords.pdfX <= p.bbox[2] + pad &&
      pdfCoords.pdfY >= p.bbox[1] - pad &&
      pdfCoords.pdfY <= p.bbox[3] + pad
  );
}

function dibujarPillEtiqueta(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  texto: string,
  colorHex: string
): void {
  ctx.save();
  ctx.font = 'bold 10px system-ui, sans-serif';
  const padX = 5;
  const h = 15;
  const w = ctx.measureText(texto).width + padX * 2;
  const py = Math.max(2, y - h - 2);
  ctx.fillStyle = colorHex;
  ctx.fillRect(x, py, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(texto, x + padX, py + h - 4);
  ctx.restore();
}

function dibujarRangoPalabras(
  ctx: CanvasRenderingContext2D,
  z: number,
  palabras: ReadonlyArray<PalabraPdf>,
  inicioRaw: number,
  finRaw: number,
  colorHex: string,
  esPreview: boolean
): void {
  if (palabras.length === 0) return;
  const [ini, fin] = normalizarRangoIndices(inicioRaw, finRaw);
  const clampedIni = Math.min(ini, palabras.length - 1);
  const clampedFin = Math.min(fin, palabras.length - 1);

  ctx.save();
  ctx.fillStyle = hexToRGBA(colorHex, esPreview ? 0.25 : 0.34);
  ctx.strokeStyle = hexToRGBA(colorHex, esPreview ? 0.9 : 0.75);
  ctx.lineWidth = esPreview ? 1.5 : 1;
  if (esPreview) ctx.setLineDash([4, 3]);

  for (let i = clampedIni; i <= clampedFin; i++) {
    const b = palabras[i]?.bbox;
    if (!b || b.length < 4) continue;
    const x = b[0] * z;
    const y = b[1] * z;
    const w = (b[2] - b[0]) * z;
    const h = (b[3] - b[1]) * z;
    ctx.fillRect(x, y, w, h);
    if (esPreview) ctx.strokeRect(x, y, w, h);
  }
  ctx.restore();

  const bIni = palabras[clampedIni]?.bbox;
  const bFin = palabras[clampedFin]?.bbox;
  if (bIni) dibujarPillEtiqueta(ctx, bIni[0] * z, bIni[1] * z, t('teatro-marcaje-pill-inicio', 'Inicio'), colorHex);
  if (bFin && clampedFin !== clampedIni) {
    dibujarPillEtiqueta(ctx, bFin[0] * z, bFin[1] * z, t('teatro-marcaje-pill-fin', 'Fin'), colorHex);
  }
}

function obtenerBboxUnionOracion(oracion: OracionPdf): BBoxGloboTeatro | null {
  const cajas: Array<[number, number, number, number]> = [];
  if (Array.isArray(oracion.rects)) {
    for (const r of oracion.rects) {
      if (Array.isArray(r) && r.length >= 4 && !(r[0] === 0 && r[1] === 0 && r[2] === 0 && r[3] === 0)) {
        cajas.push([r[0], r[1], r[2], r[3]]);
      }
    }
  }
  if (cajas.length === 0 && Array.isArray(oracion.palabras)) {
    for (const p of oracion.palabras) {
      if (p?.bbox && p.bbox.length >= 4) {
        cajas.push([p.bbox[0], p.bbox[1], p.bbox[2], p.bbox[3]]);
      }
    }
  }
  if (cajas.length === 0) return null;
  return [
    Math.min(...cajas.map((c) => c[0])),
    Math.min(...cajas.map((c) => c[1])),
    Math.max(...cajas.map((c) => c[2])),
    Math.max(...cajas.map((c) => c[3])),
  ];
}

function buscarGloboBboxEnPunto(
  datos: DatosPaginaPdf | null | undefined,
  pdfX: number,
  pdfY: number
): BBoxGloboTeatro | null {
  if (!Array.isArray(datos?.oraciones)) return null;
  const oraciones = datos.oraciones as unknown as OracionPdf[];
  const pad = 6;
  for (const orac of oraciones) {
    const b = obtenerBboxUnionOracion(orac);
    if (!b) continue;
    if (pdfX >= b[0] - pad && pdfX <= b[2] + pad && pdfY >= b[1] - pad && pdfY <= b[3] + pad) {
      return b;
    }
  }
  return null;
}

function dibujarGloboMarcado(
  ctx: CanvasRenderingContext2D,
  z: number,
  bbox: readonly number[],
  colorHex: string,
  etiqueta?: string
): void {
  const pad = 4;
  const x = bbox[0] * z - pad;
  const y = bbox[1] * z - pad;
  const w = (bbox[2] - bbox[0]) * z + pad * 2;
  const h = (bbox[3] - bbox[1]) * z + pad * 2;
  ctx.save();
  ctx.fillStyle = hexToRGBA(colorHex, 0.30);
  ctx.strokeStyle = hexToRGBA(colorHex, 0.92);
  ctx.lineWidth = 2.5;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
  if (etiqueta) {
    dibujarPillEtiqueta(ctx, x, y, etiqueta, colorHex);
  }
}

function dibujarGloboNoMarcado(
  ctx: CanvasRenderingContext2D,
  z: number,
  bbox: readonly number[],
  etiqueta: string
): void {
  const pad = 4;
  const x = bbox[0] * z - pad;
  const y = bbox[1] * z - pad;
  const w = (bbox[2] - bbox[0]) * z + pad * 2;
  const h = (bbox[3] - bbox[1]) * z + pad * 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
  ctx.lineWidth = 1.75;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
  if (etiqueta) {
    dibujarPillEtiqueta(ctx, x, y, etiqueta, '#334155');
  }
}

function dibujarOverlayMarcajeComic(
  ctx: CanvasRenderingContext2D,
  z: number,
  datos: DatosPaginaPdf,
  marcasPag: MarcaTeatroRango[],
  palabraHover: PalabraPdf | null | undefined
): void {
  const oraciones = datos.oraciones || [];
  for (let idx = 0; idx < oraciones.length; idx++) {
    const orac = oraciones[idx];
    const bbox = obtenerBboxUnionOracion(orac);
    if (!bbox) continue;
    const yaMarcado = marcasPag.some(
      (m) => m.tipo === 'globo' && m.bbox && Math.abs(m.bbox[0] - bbox[0]) < 2 && Math.abs(m.bbox[1] - bbox[1]) < 2
    );
    if (yaMarcado) continue;
    const etiqueta = (orac as { etiqueta_globo?: string }).etiqueta_globo || String(idx + 1);
    dibujarGloboNoMarcado(ctx, z, bbox, etiqueta);
  }
  for (const marca of marcasPag) {
    if (marca.tipo !== 'globo' || !marca.bbox) continue;
    dibujarGloboMarcado(ctx, z, marca.bbox, resolverColorDePersonaje(marca.personaje), marca.personaje);
  }
  if (!palabraHover?.bbox) return;
  const cx = (palabraHover.bbox[0] + palabraHover.bbox[2]) * 0.5;
  const cy = (palabraHover.bbox[1] + palabraHover.bbox[3]) * 0.5;
  const hoverGlobo = buscarGloboBboxEnPunto(datos, cx, cy);
  if (!hoverGlobo) return;
  ctx.save();
  ctx.strokeStyle = hexToRGBA($colorMarcajeActivo.get(), 0.9);
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(
    hoverGlobo[0] * z - 4,
    hoverGlobo[1] * z - 4,
    (hoverGlobo[2] - hoverGlobo[0]) * z + 8,
    (hoverGlobo[3] - hoverGlobo[1]) * z + 8
  );
  ctx.restore();
}

function dibujarOverlayMarcajeTexto(
  ctx: CanvasRenderingContext2D,
  z: number,
  datos: DatosPaginaPdf,
  pagina: number,
  marcasPag: MarcaTeatroRango[],
  palabraHover: PalabraPdf | null | undefined
): void {
  if (!datos.palabras) return;
  const palabras = datos.palabras as unknown as PalabraPdf[];
  for (const marca of marcasPag) {
    if (marca.tipo === 'globo') continue;
    dibujarRangoPalabras(ctx, z, palabras, marca.inicio, marca.fin, resolverColorDePersonaje(marca.personaje), false);
  }
  const inicioPend = $inicioMarcajePendiente.get();
  const esPreviewActivo =
    $herramientaMarcajeTeatro.get() === 'marcar' &&
    inicioPend !== null &&
    $paginaInicioMarcaje.get() === pagina;
  if (!esPreviewActivo) return;
  const hoverIdx = encontrarIndicePalabraEnDatos(datos, palabraHover);
  const finPreview = hoverIdx !== -1 ? hoverIdx : inicioPend;
  dibujarRangoPalabras(ctx, z, palabras, inicioPend, finPreview, $colorMarcajeActivo.get(), true);
}

export function dibujarOverlayMarcajeTeatro(
  ctx: CanvasRenderingContext2D,
  z: number,
  datos: DatosPaginaPdf | null | undefined,
  palabraHover: PalabraPdf | null | undefined,
  leyendo: boolean
): void {
  // Al dar Play se ocultan los colores visuales de marcaje
  if (leyendo || !$modoMarcajeTeatroActivo.get() || !datos) return;

  const pagina = obtenerPaginaActualVisor();
  const marcasPag = $marcasTeatroBorrador.get()[String(pagina)] ?? [];

  if (esModoTeatroComic($modoLectura.get())) {
    dibujarOverlayMarcajeComic(ctx, z, datos, marcasPag, palabraHover);
    return;
  }
  dibujarOverlayMarcajeTexto(ctx, z, datos, pagina, marcasPag, palabraHover);
}

export function manejarClickMarcajeTeatroEnCanvas(
  datos: DatosPaginaPdf | null | undefined,
  palabraHover: PalabraPdf | null | undefined,
  pdfCoords?: { pdfX: number; pdfY: number } | null
): boolean {
  if (!$modoMarcajeTeatroActivo.get()) return false;
  const pagina = obtenerPaginaActualVisor();

  if (esModoTeatroComic($modoLectura.get())) {
    let globoBbox: BBoxGloboTeatro | null = null;
    if (pdfCoords) {
      globoBbox = buscarGloboBboxEnPunto(datos, pdfCoords.pdfX, pdfCoords.pdfY);
    }
    if (!globoBbox && palabraHover?.bbox) {
      const cx = (palabraHover.bbox[0] + palabraHover.bbox[2]) * 0.5;
      const cy = (palabraHover.bbox[1] + palabraHover.bbox[3]) * 0.5;
      globoBbox = buscarGloboBboxEnPunto(datos, cx, cy);
    }
    if (globoBbox) {
      manejarClickGloboMarcaje(pagina, globoBbox);
    }
    return true;
  }

  const idxHover = encontrarIndicePalabraEnDatos(datos, palabraHover);
  const wordIndex = idxHover !== -1 ? idxHover : encontrarIndicePalabraPorCoords(datos, pdfCoords);
  if (wordIndex === -1) return true;
  manejarClickPalabraMarcaje(pagina, wordIndex);
  return true;
}
