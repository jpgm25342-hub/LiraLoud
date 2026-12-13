export interface EstiloInlineCuadroTexto {
  fontFamily?: string;
  fontSize?: string;
  color?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
}

export interface ConfigFuenteFreeText {
  fuente: string;
  tamano: number;
  color: string;
  negrita: boolean;
  cursiva: boolean;
  subrayado: boolean;
  [key: string]: unknown;
}

export function rgbToHexCuadroTexto(rgb: string): string {
  if (rgb.startsWith('#')) return rgb;
  const match = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (!match) return '#000000';
  const r = Number.parseInt(match[1], 10);
  const g = Number.parseInt(match[2], 10);
  const b = Number.parseInt(match[3], 10);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1).toUpperCase()}`;
}

export function esFuenteNegrita(fontWeight: string | null | undefined): boolean {
  if (!fontWeight) return false;
  return fontWeight === 'bold' || Number(fontWeight) > 600;
}

export function extraerNombreFuentePrimaria(fontFamily: string | null | undefined): string {
  const raw = (fontFamily || 'Arial').replace(/['"]/g, '').split(',')[0]?.trim();
  return raw || 'Arial';
}

export function construirConfigFuenteFreeText(
  estilo: EstiloInlineCuadroTexto
): ConfigFuenteFreeText {
  const colorRaw = estilo.color || '#000000';
  const color = colorRaw.startsWith('rgb') ? rgbToHexCuadroTexto(colorRaw) : colorRaw;
  const tamano = Number.parseInt(estilo.fontSize || '', 10) || 16;
  const fuente = extraerNombreFuentePrimaria(estilo.fontFamily);
  const negrita = esFuenteNegrita(estilo.fontWeight);
  const cursiva = estilo.fontStyle === 'italic';
  const subrayado = Boolean(estilo.textDecoration?.includes('underline'));
  return { fuente, tamano, color, negrita, cursiva, subrayado };
}

export function calcularPosicionToolbarFormato(
  divRect: { top: number; bottom: number; left: number },
  tbWidth: number,
  tbHeight: number,
  minTop: number,
  viewportW: number,
  viewportH: number
): { top: number; left: number } {
  let top = divRect.top - tbHeight - 10;
  if (top < minTop) {
    top = divRect.bottom + 10;
  }
  top = Math.max(10, Math.min(viewportH - tbHeight - 10, top));
  const left = Math.max(10, Math.min(viewportW - tbWidth - 10, divRect.left));
  return { top: Math.round(top), left: Math.round(left) };
}
