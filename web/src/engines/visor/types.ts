export interface RectVisibleCanvas {
  minY: number;
  maxY: number;
  minX: number;
  maxX: number;
  cropH?: number;
  cropV?: number;
  activo?: boolean;
}

export interface CoordsEventoCanvas {
  x: number;
  y: number;
  z: number;
  pdfX: number;
  pdfY: number;
}

export interface HitCorteV {
  tipo: 'V' | 'V_TOP' | 'V_BOTTOM';
  index: number;
  cursor: 'col-resize' | 'row-resize';
}

export interface HitLimiteH {
  tipo: 'H';
  colKey: string;
  cual: 0 | 1;
}

export type TipoInteraccionZona = 'delete' | 'resize' | 'move';

export interface ResultadoInteraccionZona {
  index: number;
  tipo: TipoInteraccionZona;
  handle?: string;
  cursor: string;
}

export interface VisorMountRefs {
  canvas: HTMLCanvasElement | null;
  cropWrapper: HTMLElement | null;
  visorContainer: HTMLElement | null;
}

export interface VisorEngineLifecycle {
  mount: (refs: Partial<VisorMountRefs>) => void;
  update: (refs: Partial<VisorMountRefs>) => void;
  destroy: () => void;
  dispose: () => void;
}

export interface ProgresoKaraokeCanvas {
  subI: number;
  subT: number;
  progreso: number;
}
