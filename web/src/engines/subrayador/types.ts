import type { SubrayadorEngineBridgeCallbacks } from '../../core/runtime/subrayadorRuntimeTypes';
import type { PdfBBox } from '../../types/bridge';

export interface CoordenadaSubrayadoPdf {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface RectOverlayInput {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  factorZoom: number;
  wrapperLeft: number;
  wrapperTop: number;
  canvasLeft: number;
  canvasTop: number;
  canvasWidth: number;
  canvasHeight: number;
  clientWidth: number;
  clientHeight: number;
}

export interface RectOverlaySubrayado {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PalabraSubrayado {
  texto: string;
  bbox: PdfBBox;
}

export interface TarjetaExtraccionFiltroInput {
  esCaptura: boolean;
  colorDataset: string;
  pageDataset: string;
  tabActiva: string;
  colorFilter: string;
  pageFilter: string;
}

export interface ResultadoFiltroTarjeta {
  visible: boolean;
  esCaptura: boolean;
}

export interface SubrayadorMountRefs {
  canvas: HTMLCanvasElement | null;
  cropWrapper: HTMLElement | null;
  visorContainer: HTMLElement | null;
  modalSubrayados: HTMLElement | null;
  panelSubrayados: HTMLElement | null;
  extractedTexts: HTMLElement | null;
  colorPalette: HTMLElement | null;
  colorDropdownBtn: HTMLElement | null;
}

export interface SubrayadorEngineAPI {
  mount: (refs?: Partial<SubrayadorMountRefs>) => void;
  update: (refs?: Partial<SubrayadorMountRefs>) => void;
  destroy: () => void;
  dispose: () => void;
  callbacks: SubrayadorEngineBridgeCallbacks;
}
