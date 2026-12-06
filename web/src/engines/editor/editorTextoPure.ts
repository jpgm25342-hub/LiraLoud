import type { PdfBBox } from '../../types/bridge';
import type {
  BloqueTextoPdf,
  EstiloSegmentoEditor,
  RectCanvasConClick,
  RectVisualEditor,
  SegmentoPartidoSeleccion,
  SegmentoTextoEditor,
  SpanTextoPdf,
} from './types';

const MAPA_BASE_FUENTES: Readonly<Record<string, string>> = {
  helv: 'Helvetica',
  hebo: 'Helvetica',
  heit: 'Helvetica',
  hebi: 'Helvetica',
  tiro: 'Times New Roman',
  tibo: 'Times New Roman',
  tiit: 'Times New Roman',
  tibi: 'Times New Roman',
  cour: 'Courier New',
  cobo: 'Courier New',
  coit: 'Courier New',
  cobi: 'Courier New',
  symb: 'Symbol',
  zadb: 'ZapfDingbats',
};

const MAPA_FAMILIA_CSS: Readonly<Record<string, string>> = {
  helv: 'Helvetica, Arial, sans-serif',
  tiro: '"Times New Roman", Times, serif',
  cour: '"Courier New", Courier, monospace',
  symb: 'Symbol',
  zadb: 'ZapfDingbats',
  zb: 'ZapfDingbats',
  zi: 'ZapfDingbats',
};

export function normalizarClaveFamiliaJS(nombre?: string): string {
  return String(nombre || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function limpiarNombreFuenteJS(nombreRaw?: string): string {
  if (!nombreRaw) return 'Helvetica';
  let s = String(nombreRaw).trim().replace(/^[A-Z]{6}\+/, '');
  const base = MAPA_BASE_FUENTES[s.toLowerCase()];
  if (base) return base;
  s = s.replace(
    /[-,](BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular|Roman|MediumItalic|Medium|SemiBoldItalic|SemiBold|LightItalic|Light|ExtraBold|Black|PSMT|MT)$/i,
    ''
  );
  s = s.replace(/(PSMT|MT)$/i, '');
  s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return s || 'Helvetica';
}

export function getFontFamilyName(key?: string): string {
  if (!key) return 'Helvetica, Arial, sans-serif';
  const mapped = MAPA_FAMILIA_CSS[key.toLowerCase()];
  if (mapped) return mapped;
  const limpia = limpiarNombreFuenteJS(key).replace(/"/g, '');
  return `"${limpia}", Helvetica, Arial, sans-serif`;
}

function parseHexByte(hexPair: string): number {
  const n = Number.parseInt(hexPair, 16);
  return Number.isFinite(n) ? n : 0;
}

export function hexToRgb255(hex: unknown): [number, number, number] {
  if (typeof hex !== 'string' || !hex) return [0, 0, 0];
  let clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  if (clean.length !== 6) return [0, 0, 0];
  return [
    parseHexByte(clean.substring(0, 2)),
    parseHexByte(clean.substring(2, 4)),
    parseHexByte(clean.substring(4, 6)),
  ];
}

function canalRgbaAHex(raw: string): string {
  const val = Math.max(0, Math.min(255, Number.parseInt(raw, 10)));
  return (Number.isFinite(val) ? val : 0).toString(16).padStart(2, '0');
}

function normalizarCadenaHex(s: string): string {
  if (s.length === 4) {
    return `#${s.slice(1).split('').map((c) => c + c).join('').toLowerCase()}`;
  }
  return s.slice(0, 7).toLowerCase();
}

export function normalizarColorHex(colorVal: unknown): string {
  if (!colorVal) return '#000000';
  if (typeof colorVal === 'string') {
    const s = colorVal.trim();
    if (s.startsWith('#')) return normalizarCadenaHex(s);
    const m = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) {
      return `#${canalRgbaAHex(m[1])}${canalRgbaAHex(m[2])}${canalRgbaAHex(m[3])}`;
    }
  }
  return rgbPdfToHex(colorVal).toLowerCase();
}

export function calcularLuminanciaHex(hexColor: unknown): number {
  const rgb = hexToRgb255(normalizarColorHex(hexColor));
  return 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
}

function canalPdfAHex(val: unknown): string {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : 0;
  const clamped = Math.max(0, Math.min(255, Math.round(num * 255)));
  return clamped.toString(16).padStart(2, '0');
}

function pdfNumAHex(num: number): string {
  return `#${(num & 0xFFFFFF).toString(16).padStart(6, '0')}`;
}

export function rgbPdfToHex(pdfColor: unknown): string {
  if (!pdfColor) return '#000000';
  if (typeof pdfColor === 'number' && Number.isFinite(pdfColor)) return pdfNumAHex(pdfColor);
  if (Array.isArray(pdfColor) && pdfColor.length >= 3) {
    return `#${canalPdfAHex(pdfColor[0])}${canalPdfAHex(pdfColor[1])}${canalPdfAHex(pdfColor[2])}`;
  }
  if (typeof pdfColor === 'string' && pdfColor.startsWith('#')) return normalizarCadenaHex(pdfColor);
  return '#000000';
}

export function hexToRgbPdf(hex: unknown): [number, number, number] {
  if (typeof hex !== 'string' || !hex) return [0, 0, 0];
  let clean = hex.replace('#', '');
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  if (clean.length < 6) return [0, 0, 0];
  return [
    parseHexByte(clean.substring(0, 2)) / 255,
    parseHexByte(clean.substring(2, 4)) / 255,
    parseHexByte(clean.substring(4, 6)) / 255,
  ];
}

export function mismoEstiloSegmento(a: EstiloSegmentoEditor, b: EstiloSegmentoEditor): boolean {
  return normalizarClaveFamiliaJS(a.fuente) === normalizarClaveFamiliaJS(b.fuente)
    && Math.abs(Number(a.tamano) - Number(b.tamano)) < 0.05
    && normalizarColorHex(a.color) === normalizarColorHex(b.color)
    && Boolean(a.negrita) === Boolean(b.negrita)
    && Boolean(a.cursiva) === Boolean(b.cursiva)
    && Boolean(a.subrayado) === Boolean(b.subrayado);
}

function normalizarSegmentoParaFusion(seg: Partial<SegmentoTextoEditor>): SegmentoTextoEditor {
  return {
    texto: String(seg.texto),
    fuente: limpiarNombreFuenteJS(seg.fuente || 'Helvetica'),
    tamano: Number(seg.tamano || 12),
    color: normalizarColorHex(seg.color || '#000000'),
    negrita: Boolean(seg.negrita),
    cursiva: Boolean(seg.cursiva),
    subrayado: Boolean(seg.subrayado),
  };
}

export function fusionarSegmentosContiguos(
  segmentos: ReadonlyArray<Partial<SegmentoTextoEditor>>
): SegmentoTextoEditor[] {
  const res: SegmentoTextoEditor[] = [];
  for (const seg of segmentos) {
    if (!seg || seg.texto === undefined || seg.texto === null || seg.texto === '') continue;
    const limpio = normalizarSegmentoParaFusion(seg);
    const ultimo = res[res.length - 1];
    if (ultimo && mismoEstiloSegmento(ultimo, limpio)) {
      ultimo.texto += limpio.texto;
    } else {
      res.push(limpio);
    }
  }
  return res;
}

export function dividirSegmentosPorSeleccion(
  segmentos: ReadonlyArray<SegmentoTextoEditor>,
  start: number,
  end: number
): SegmentoPartidoSeleccion[] {
  const partidos: SegmentoPartidoSeleccion[] = [];
  let pos = 0;
  for (const seg of segmentos) {
    const len = seg.texto.length;
    const segStart = pos;
    const segEnd = pos + len;
    pos = segEnd;
    if (segEnd <= start || segStart >= end) {
      partidos.push({ ...seg, enSeleccion: false });
      continue;
    }
    const cut0 = Math.max(0, start - segStart);
    const cut1 = Math.min(len, end - segStart);
    if (cut0 > 0) partidos.push({ ...seg, texto: seg.texto.slice(0, cut0), enSeleccion: false });
    if (cut1 > cut0) partidos.push({ ...seg, texto: seg.texto.slice(cut0, cut1), enSeleccion: true });
    if (cut1 < len) partidos.push({ ...seg, texto: seg.texto.slice(cut1), enSeleccion: false });
  }
  return partidos;
}

export function calcularRectCanvasEditor(
  bboxPdf: PdfBBox,
  escala: number,
  offsetX: number,
  offsetY: number
): RectCanvasConClick {
  if (!Number.isFinite(escala) || escala <= 0) {
    return { x: 0, y: 0, w: 0, h: 0, clickX: 0, clickY: 0, clickW: 0, clickH: 0 };
  }
  const x0 = bboxPdf[0] * escala;
  const y0 = bboxPdf[1] * escala;
  const w = Math.max(bboxPdf[2] * escala - x0, 1);
  const h = Math.max(bboxPdf[3] * escala - y0, 1);
  const x = offsetX + x0;
  const y = offsetY + y0;
  const clickW = Math.max(w, 24);
  const clickH = Math.max(h, 24);
  return {
    x,
    y,
    w,
    h,
    clickX: x + (w - clickW) / 2,
    clickY: y + (h - clickH) / 2,
    clickW,
    clickH,
  };
}

export function calcularPdfRectDesdeCanvas(
  rectVisual: RectVisualEditor,
  escala: number,
  originX: number,
  originY: number
): PdfBBox {
  if (!Number.isFinite(escala) || escala <= 0) return [0, 0, 0, 0];
  return [
    (rectVisual.x - originX) / escala,
    (rectVisual.y - originY) / escala,
    (rectVisual.x + rectVisual.w - originX) / escala,
    (rectVisual.y + rectVisual.h - originY) / escala,
  ];
}

export function calcularContrasteBotonColor(hexColor: unknown): {
  background: string;
  color: string;
  borderColor: string;
  textShadow: string;
} {
  const hex = normalizarColorHex(hexColor);
  const lum = calcularLuminanciaHex(hex);
  if (lum > 165) {
    return { background: hex, color: '#0f172a', borderColor: '#64748b', textShadow: 'none' };
  }
  return {
    background: hex,
    color: '#f8fafc',
    borderColor: '#3d444d',
    textShadow: '0 1px 1px rgba(0,0,0,0.45)',
  };
}

export function calcularContrasteEditor(
  colores: ReadonlyArray<string>,
  fallbackHex = '#000000'
): { background: string; caretColor: string } {
  const lista = colores.length > 0 ? colores : [normalizarColorHex(fallbackHex)];
  const lums = lista.map((c) => calcularLuminanciaHex(c));
  const tieneMuyClaro = lums.some((l) => l > 180);
  const tieneMuyOscuro = lums.some((l) => l < 80);
  if (tieneMuyClaro && tieneMuyOscuro) {
    return { background: '#64748b', caretColor: '#f8fafc' };
  }
  if (lums.every((l) => l > 165)) {
    return { background: '#1e293b', caretColor: '#38bdf8' };
  }
  return { background: '#ffffff', caretColor: '#0f172a' };
}

function normalizarSpanInicial(
  sp: SpanTextoPdf,
  bloqueColor: unknown,
  defaults: { fam: string; tam: number; neg: boolean; cur: boolean }
): SegmentoTextoEditor {
  return {
    texto: sp.texto ?? '',
    fuente: limpiarNombreFuenteJS(sp.fuente_limpia || sp.fuente || defaults.fam),
    tamano: Number(sp.tamano || defaults.tam),
    color: normalizarColorHex(rgbPdfToHex(sp.color ?? bloqueColor)),
    negrita: sp.negrita !== undefined ? Boolean(sp.negrita) : defaults.neg,
    cursiva: sp.cursiva !== undefined ? Boolean(sp.cursiva) : defaults.cur,
    subrayado: Boolean(sp.subrayado),
  };
}

export function construirSpansInicialesEditor(bloquePdf: BloqueTextoPdf): {
  familiaInicial: string;
  tamanoInicial: number;
  colorInicial: string;
  spansIniciales: SegmentoTextoEditor[];
} {
  const fam = limpiarNombreFuenteJS(bloquePdf.fuente_limpia || bloquePdf.fuente || 'Helvetica');
  const tam = Number(bloquePdf.tamano || 12);
  const col = normalizarColorHex(rgbPdfToHex(bloquePdf.color));
  const flags = Number(bloquePdf.flags || 0);
  const neg = Boolean(flags & 16);
  const cur = Boolean(flags & 2);
  const rawSpans = Array.isArray(bloquePdf.spans) && bloquePdf.spans.length > 0 ? bloquePdf.spans : null;
  const spansIniciales = rawSpans
    ? rawSpans.map((sp) => normalizarSpanInicial(sp, bloquePdf.color, { fam, tam, neg, cur }))
    : [{ texto: bloquePdf.texto ?? '', fuente: fam, tamano: tam, color: col, negrita: neg, cursiva: cur, subrayado: false }];
  return { familiaInicial: fam, tamanoInicial: tam, colorInicial: col, spansIniciales };
}
