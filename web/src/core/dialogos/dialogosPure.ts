import {
  ALIAS_CLAVES,
  CUERPOS_SVG,
  MAPA_EMOJI_UNICODE,
} from './iconosSvgData';
import type { ClaveIconoDialogo, ResultadoEmojiLimpio } from './types';

const REGEX_EMOJI_INICIAL =
  /^\s*([\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2139\u2195]\uFE0F?(?:\u200D[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2300-\u23FF\u2B00-\u2BFF]\uFE0F?)*)\s*/u;

export function normalizarEmoji(texto: unknown): string {
  return String(texto ?? '')
    .replace(/\uFE0F/g, '')
    .trim();
}

export function resolverClaveIcono(iconoOClave: unknown): ClaveIconoDialogo;
export function resolverClaveIcono(
  iconoOClave: unknown,
  fallback: ClaveIconoDialogo
): ClaveIconoDialogo;
export function resolverClaveIcono(
  iconoOClave: unknown,
  fallback: null
): ClaveIconoDialogo | null;
export function resolverClaveIcono(
  iconoOClave: unknown,
  fallback: ClaveIconoDialogo | null = 'info'
): ClaveIconoDialogo | null {
  if (typeof iconoOClave !== 'string' || !iconoOClave.trim()) {
    return fallback;
  }
  const raw = iconoOClave.trim();
  const lower = raw.toLowerCase();
  if (Object.hasOwn(ALIAS_CLAVES, lower)) {
    return ALIAS_CLAVES[lower];
  }
  const sinVS = normalizarEmoji(raw);
  if (Object.hasOwn(MAPA_EMOJI_UNICODE, sinVS)) {
    return MAPA_EMOJI_UNICODE[sinVS];
  }
  return fallback;
}

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function limpiarTextoEmoji(texto: unknown): ResultadoEmojiLimpio {
  const raw = String(texto ?? '');
  const match = raw.match(REGEX_EMOJI_INICIAL);
  if (!match) {
    return { texto: raw, clave: null };
  }
  const clave = resolverClaveIcono(match[1], null);
  const textoLimpio = raw.slice(match[0].length);
  return { texto: textoLimpio, clave };
}

export function sanitizarClaseSvg(extraClass?: string): string {
  return String(extraClass ?? '')
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim();
}

export function crearSvgString(cuerpo: string, extraClass?: string): string {
  const clsLimpia = sanitizarClaseSvg(extraClass);
  const clsAttr = clsLimpia ? `lira-svg-icon ${clsLimpia}` : 'lira-svg-icon';
  return `<svg class="${clsAttr}" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cuerpo}</svg>`;
}

export function obtenerIconoDialogoSVG(
  iconoOClave = 'info',
  extraClass = ''
): string {
  const clave = resolverClaveIcono(iconoOClave, 'info');
  const cuerpo = CUERPOS_SVG[clave] || CUERPOS_SVG.info;
  return crearSvgString(cuerpo, extraClass);
}

export function construirMapaIconosDialogoSVG(): Record<string, string> {
  const mapa: Record<string, string> = {};
  for (const clave of Object.keys(CUERPOS_SVG) as ClaveIconoDialogo[]) {
    mapa[clave] = crearSvgString(CUERPOS_SVG[clave]);
  }
  for (const [alias, canonica] of Object.entries(ALIAS_CLAVES)) {
    if (mapa[canonica] && !mapa[alias]) {
      mapa[alias] = mapa[canonica];
    }
  }
  return mapa;
}
