import type {
  RectOverlayInput,
  RectOverlaySubrayado,
  ResultadoFiltroTarjeta,
  TarjetaExtraccionFiltroInput,
} from './types';

export const COLOR_SUBRAYADO_FALLBACK = '#FFFF00';

const HEX_COLOR_STRICT_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizarColorHexSubrayado(colorHex: unknown): string {
  if (typeof colorHex !== 'string') return COLOR_SUBRAYADO_FALLBACK;
  const trimmed = colorHex.trim();
  return HEX_COLOR_STRICT_RE.test(trimmed) ? trimmed : COLOR_SUBRAYADO_FALLBACK;
}

export function obtenerCursorSubrayadorSvg(colorHex: unknown): string {
  const hexSinNumeral = sanitizarColorHexSubrayado(colorHex).slice(1);
  return (
    `url("data:image/svg+xml;utf8,<svg width='24' height='24' viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'>` +
    `<path fill='%23888' d='M451.4692,125.4041,380.5656,54.5016a13.1093,13.1093,0,0,0-17.7457-.7327L164.9985,221.3722,284.6018,340.9744l167.6-197.8225A13.11,13.11,0,0,0,451.4692,125.4041Z'></path>` +
    `<rect fill='%23bbb' height='172.7608' transform='translate(-166.0416 227.6148) rotate(-45)' width='41.0143' x='171.2274' y='227.8569'></rect>` +
    `<path fill='%23999' d='M94.5521,363.7306,142.2413,411.42c18.5232-11.008,40.65-15.58,63.1619-17.3911l-93.46-93.46C110.1316,323.08,105.56,345.2073,94.5521,363.7306Z'></path>` +
    `<path fill='%23${hexSinNumeral}' d='M58.6143,403.6279a6.5743,6.5743,0,0,0-1.2732,7.5013l22.3748,46.4866a6.5746,6.5746,0,0,0,10.5723,1.7965l31.4111-31.4111L77.9706,384.2726Z'></path>` +
    `</svg>") 0 24, auto`
  );
}

export function obtenerCursorBorradorSvg(): string {
  return (
    `url("data:image/svg+xml;utf8,<svg width='24' height='24' viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'>` +
    `<rect x='75.264' y='277.317' transform='matrix(0.7071 -0.7071 0.7071 0.7071 -229.5849 204.8263)' fill='%23ebe9e5' width='114.382' height='204.46'></rect>` +
    `<path fill='%23d6d6d6' d='M281.767,297.776l164.291-164.29l-67.544-67.544l-227.84,227.84l67.544,67.544l40.44-40.44 c3.19-3.19,8.362-3.191,11.553-0.002l11.555-11.555C278.576,306.138,278.577,300.966,281.767,297.776z'></path>` +
    `<path fill='%23a0a7ac' d='M293.321,309.331c-1.595,1.595-3.686,2.393-5.777,2.393s-4.182-0.797-5.777-2.393 c-0.001-0.002-11.556,11.553-11.556,11.553c3.193,3.192,3.193,8.365,0.002,11.556l-40.44,40.44l34.663,34.664l227.84-227.84 l-34.664-34.663L293.321,309.331z'></path>` +
    `<rect x='74.609' y='126.462' transform='matrix(0.7071 -0.7071 0.7071 0.7071 -37.7149 210.8935)' fill='%23a0a7ac' width='322.208' height='49.021'></rect>` +
    `<path fill='%236b6b6b' d='M509.607,173.926L338.073,2.393C336.542,0.861,334.463,0,332.297,0c-2.167,0-4.245,0.861-5.777,2.393 L87.126,241.787c-3.191,3.191-3.191,8.364,0,11.554l1.926,1.926L2.393,341.926c-3.191,3.191-3.191,8.364,0,11.554l156.127,156.127 c1.595,1.595,3.686,2.393,5.777,2.393c2.09,0,4.182-0.797,5.777-2.393l86.659-86.659l1.926,1.926 c1.595,1.595,3.686,2.393,5.777,2.393s4.182-0.797,5.777-2.393L509.607,185.48c1.533-1.532,2.393-3.61,2.393-5.777 C512,177.537,511.139,175.458,509.607,173.926z M264.436,407.543l-34.663-34.664l40.44-40.44c3.191-3.191,3.191-8.364,0-11.554 c-3.193-3.191-8.364-3.19-11.554,0l-40.44,40.44l-67.544-67.544l227.84-227.84l67.544,67.544l-164.292,164.29 c-3.191,3.19-3.191,8.362-0.001,11.553c1.597,1.597,3.688,2.394,5.779,2.394s4.182-0.797,5.777-2.393l164.291-164.29l34.664,34.663 L264.436,407.543z M366.96,54.387l-227.84,227.84l-34.663-34.663l227.84-227.84L366.96,54.387z M245.178,411.394l-80.881,80.881 L19.725,347.702l80.881-80.881L245.178,411.394z'></path>` +
    `</svg>") 0 24, auto`
  );
}

export function ordenarPalabrasPorLectura<T extends { bbox: readonly number[] }>(
  palabras: readonly T[]
): T[] {
  return [...palabras].sort((a, b) => {
    const deltaY = a.bbox[1] - b.bbox[1];
    if (Math.abs(deltaY) > 5) return deltaY;
    return a.bbox[0] - b.bbox[0];
  });
}

export function calcularRectOverlaySubrayado(input: RectOverlayInput): RectOverlaySubrayado {
  const z = Number.isFinite(input.factorZoom) && input.factorZoom > 0 ? input.factorZoom : 1.0;
  const domScaleX = input.canvasWidth > 0 ? input.clientWidth / input.canvasWidth : 1.0;
  const domScaleY = input.canvasHeight > 0 ? input.clientHeight / input.canvasHeight : 1.0;

  return {
    left: input.wrapperLeft + input.canvasLeft + input.x0 * z * domScaleX,
    top: input.wrapperTop + input.canvasTop + input.y0 * z * domScaleY,
    width: (input.x1 - input.x0) * z * domScaleX,
    height: (input.y1 - input.y0) * z * domScaleY,
  };
}

function coincideTabExtraccion(tabActiva: string, esCaptura: boolean): boolean {
  if (tabActiva === 'todas' || !tabActiva) return true;
  return tabActiva === 'capturas' ? esCaptura : !esCaptura;
}

export function coincideTarjetaExtraccionFiltros(
  input: TarjetaExtraccionFiltroInput
): ResultadoFiltroTarjeta {
  const matchTab = coincideTabExtraccion(input.tabActiva, input.esCaptura);
  const colorFiltro = input.colorFilter.trim().toUpperCase();
  const matchColor = !colorFiltro || input.esCaptura || input.colorDataset.toUpperCase() === colorFiltro;
  const pageFiltro = input.pageFilter.trim();
  const matchPage = !pageFiltro || input.pageDataset === pageFiltro;
  return {
    visible: matchTab && matchColor && matchPage,
    esCaptura: input.esCaptura,
  };
}
