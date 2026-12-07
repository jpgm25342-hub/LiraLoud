import type {
  ElementoPdfMover,
  HandleDireccionPdf,
  LimitesCanvasPdf,
  MoverFigurasEstadoLegacyParcial,
  RectVisualPdf,
  RotacionLibreTarget,
  SeleccionPendienteMover,
} from '../../compat/moverFigurasLegacyTypes';

export interface OperacionMoverActiva {
  modo: 'move' | 'resize';
  handle: HandleDireccionPdf | string | null;
  el: ElementoPdfMover;
  boxEl: HTMLElement;
  startClientX: number;
  startClientY: number;
  origRect: RectVisualPdf;
  currentRect: RectVisualPdf;
  bounds: LimitesCanvasPdf;
}

type SyncMoverLegacyFn = (parcial: MoverFigurasEstadoLegacyParcial) => void;

const state = {
  modoMoverElementosActivo: false,
  rotacionLibreActiva: false,
  elementosPaginaActual: [] as ElementoPdfMover[],
  elementoSeleccionadoId: null as string | null,
  pendienteSeleccion: null as SeleccionPendienteMover | null,
  operacionActiva: null as OperacionMoverActiva | null,
  rotacionLibreTarget: null as RotacionLibreTarget | null,
  cargaToken: 0,
  mutacionEnCurso: false,
};

let syncMoverLegacyFn: SyncMoverLegacyFn | null = null;

export function registrarSyncMoverLegacy(fn: SyncMoverLegacyFn | null): void { syncMoverLegacyFn = fn; }
export function emitirSyncMoverFigurasLegacy(parcial: MoverFigurasEstadoLegacyParcial): void { syncMoverLegacyFn?.(parcial); }

export function getModoMoverElementosActivo(): boolean { return state.modoMoverElementosActivo; }
export function setModoMoverElementosActivo(activo: boolean): void {
  state.modoMoverElementosActivo = activo;
  syncMoverLegacyFn?.({ modoMoverElementosActivo: activo });
}

export function getRotacionLibreActiva(): boolean { return state.rotacionLibreActiva; }
export function setRotacionLibreActiva(activo: boolean): void {
  state.rotacionLibreActiva = activo;
  syncMoverLegacyFn?.({ rotacionLibreActiva: activo });
}

export function getElementosPaginaActual(): ElementoPdfMover[] { return state.elementosPaginaActual; }
export function setElementosPaginaActual(elementos: ElementoPdfMover[]): void { state.elementosPaginaActual = elementos; }

export function getElementoSeleccionadoId(): string | null { return state.elementoSeleccionadoId; }
export function setElementoSeleccionadoId(id: string | null): void { state.elementoSeleccionadoId = id; }

export function getPendienteSeleccionMover(): SeleccionPendienteMover | null { return state.pendienteSeleccion; }
export function setPendienteSeleccionMover(sel: SeleccionPendienteMover | null): void { state.pendienteSeleccion = sel; }

export function getOperacionActivaMover(): OperacionMoverActiva | null { return state.operacionActiva; }
export function setOperacionActivaMover(op: OperacionMoverActiva | null): void { state.operacionActiva = op; }

export function getRotacionLibreTarget(): RotacionLibreTarget | null { return state.rotacionLibreTarget; }
export function setRotacionLibreTarget(target: RotacionLibreTarget | null): void { state.rotacionLibreTarget = target; }

export function incrementarCargaTokenMover(): number {
  state.cargaToken += 1;
  return state.cargaToken;
}
export function getCargaTokenMover(): number { return state.cargaToken; }

export function getMutacionEnCursoMover(): boolean { return state.mutacionEnCurso; }
export function setMutacionEnCursoMover(enCurso: boolean): void { state.mutacionEnCurso = enCurso; }

export function obtenerElementoMoverPorId(id: string | null | undefined): ElementoPdfMover | null {
  if (!id) return null;
  return state.elementosPaginaActual.find((el) => el.id === id) || null;
}
