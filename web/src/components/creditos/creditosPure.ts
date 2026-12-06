export type TipoBloqueCreditos = 'banner' | 'h4' | 'h5' | 'item' | 'subitem' | 'p';

export interface SegmentoCreditos {
  tipo: 'texto' | 'url';
  valor: string;
}

export interface BloqueCreditos {
  tipo: TipoBloqueCreditos;
  segmentos: SegmentoCreditos[];
}

const REGEX_URL = /(https?:\/\/[^\s<]+)/g;
const REGEX_SEPARADOR = /^[=-]{5,}$/;
const REGEX_BANNER = /^(?:LIRALOUD\b|Copyright\s+\(C\))/i;
const REGEX_H4 = /^\d+\.\s+[A-Z0-9\s&/()-]+$/;
const REGEX_H5 = /^---\s*(.+?)\s*---$/;
const REGEX_ITEM = /^[-*]\s+/;
const REGEX_SUBITEM = /^\s{2,}/;

export function dividirSegmentosConUrls(texto: string): SegmentoCreditos[] {
  if (!texto) return [];
  const segmentos: SegmentoCreditos[] = [];
  let cursor = 0;
  for (const match of texto.matchAll(REGEX_URL)) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      segmentos.push({ tipo: 'texto', valor: texto.slice(cursor, idx) });
    }
    segmentos.push({ tipo: 'url', valor: match[0] });
    cursor = idx + match[0].length;
  }
  if (cursor < texto.length) {
    segmentos.push({ tipo: 'texto', valor: texto.slice(cursor) });
  }
  return segmentos;
}

function clasificarEncabezadoCreditos(trim: string): BloqueCreditos | null {
  if (REGEX_BANNER.test(trim)) {
    return { tipo: 'banner', segmentos: [{ tipo: 'texto', valor: trim }] };
  }
  if (REGEX_H4.test(trim)) {
    return { tipo: 'h4', segmentos: [{ tipo: 'texto', valor: trim }] };
  }
  const subMatch = trim.match(REGEX_H5);
  if (subMatch) {
    return { tipo: 'h5', segmentos: [{ tipo: 'texto', valor: subMatch[1] }] };
  }
  return null;
}

function clasificarLineaCreditos(raw: string): BloqueCreditos | null {
  const trim = raw.trim();
  if (!trim || REGEX_SEPARADOR.test(trim)) return null;
  const encabezado = clasificarEncabezadoCreditos(trim);
  if (encabezado) return encabezado;
  if (REGEX_ITEM.test(trim)) {
    return { tipo: 'item', segmentos: dividirSegmentosConUrls(trim.replace(REGEX_ITEM, '')) };
  }
  if (REGEX_SUBITEM.test(raw)) {
    return { tipo: 'subitem', segmentos: dividirSegmentosConUrls(trim) };
  }
  return { tipo: 'p', segmentos: dividirSegmentosConUrls(trim) };
}

export function parsearCreditosTxt(textoPlano: string): BloqueCreditos[] {
  const lineas = textoPlano.replace(/\r\n/g, '\n').split('\n');
  const bloques: BloqueCreditos[] = [];
  for (const raw of lineas) {
    const bloque = clasificarLineaCreditos(raw);
    if (bloque) bloques.push(bloque);
  }
  return bloques;
}
