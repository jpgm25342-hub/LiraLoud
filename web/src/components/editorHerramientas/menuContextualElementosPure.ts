import type { TipoElementoContextualPdf } from '../../compat/editorHerramientasLegacyTypes';

export interface AnguloRotarOpcion {
  key: string;
  label: string;
  deg: number;
}

export interface CapaElementoOpcion {
  accion: 'frente' | 'subir' | 'bajar' | 'fondo';
  key: string;
  label: string;
}

export const ANGULOS_ROTAR_ELEMENTO: ReadonlyArray<AnguloRotarOpcion> = [
  { key: 'ctx-mover-rotar-90', label: '90° derecha', deg: 90 },
  { key: 'ctx-mover-rotar-neg90', label: '-90° izquierda', deg: -90 },
  { key: 'ctx-mover-rotar-180', label: '180°', deg: 180 },
  { key: 'ctx-mover-rotar-270', label: '270°', deg: 270 },
];

export const OPCIONES_CAPAS_ELEMENTO: ReadonlyArray<CapaElementoOpcion> = [
  { accion: 'frente', key: 'ctx-capa-frente', label: 'Traer al frente' },
  { accion: 'subir', key: 'ctx-capa-subir', label: 'Subir una capa' },
  { accion: 'bajar', key: 'ctx-capa-bajar', label: 'Bajar una capa' },
  { accion: 'fondo', key: 'ctx-capa-fondo', label: 'Enviar al fondo' },
];

export function esTipoElementoContextualValido(
  tipo: unknown
): tipo is TipoElementoContextualPdf {
  return tipo === 'imagen' || tipo === 'freetext' || tipo === 'figura';
}

export function calcularPosicionMenuContextual(
  clientX: number,
  clientY: number,
  menuW: number,
  menuH: number,
  vpW: number,
  vpH: number
): { left: number; top: number } {
  const w = menuW > 0 ? menuW : 195;
  const h = menuH > 0 ? menuH : 120;
  const left = Math.round(Math.max(8, Math.min(vpW - w - 8, clientX)));
  const top = Math.round(Math.max(8, Math.min(vpH - h - 8, clientY)));
  return { left, top };
}

export function calcularAjusteSubmenu(
  rowRect: { top: number; right: number },
  subW: number,
  subH: number,
  vpW: number,
  vpH: number
): { flipLeft: boolean; topPx: number } {
  const w = subW > 0 ? subW : 170;
  const h = subH > 0 ? subH : 180;
  const flipLeft = rowRect.right + w > vpW - 8;
  const overflowBottom = rowRect.top + h - (vpH - 8);
  const topPx = overflowBottom > 0 ? Math.max(-rowRect.top + 8, -4 - overflowBottom) : -4;
  return { flipLeft, topPx };
}
