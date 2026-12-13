import {
  leerEstadoPdfLegacy } from '../../core/runtime/pdfRuntime';
import type { PdfEstadoLegacyParcial } from '../../core/runtime/pdfRuntimeTypes';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { $paginaActual, $rutaPDFActual, $totalPaginas } from '../../store';
import type {
  CorteVertical,
  DatosPaginaPdf,
  LimitesHorizontalesMapa,
  MemoriaLayoutLibro,
  PdfEngineMountRefs,
  ZonaExcluida,
} from './types';

interface EstadoInternoPdf {
  rutaPDFActual: string;
  paginaActual: number;
  totalPaginas: number;
  datosPagina: DatosPaginaPdf | null;
  cortesV: CorteVertical[];
  limitesH: LimitesHorizontalesMapa;
  zonasExcluidas: ZonaExcluida[];
  memoriaLayout: MemoriaLayoutLibro;
  bloqueoCambioPagina: boolean;
  tipoDocumento: string;
}

export interface PromesaCargaToken {
  token: number;
  resolve: () => void;
}

function crearEstadoInicial(): EstadoInternoPdf {
  return {
    rutaPDFActual: '',
    paginaActual: 0,
    totalPaginas: 0,
    datosPagina: null,
    cortesV: [],
    limitesH: {},
    zonasExcluidas: [],
    memoriaLayout: {},
    bloqueoCambioPagina: false,
    tipoDocumento: 'pdf',
  };
}

function resolverDomSiNoDestruido<T extends HTMLElement>(
  refActual: T | null,
  destruido: boolean,
  id: string
): T | null {
  if (refActual && refActual.isConnected) return refActual;
  if (destruido || typeof document === 'undefined') return refActual;
  return document.getElementById(id) as T | null;
}

function sincronizarAtomsStore(parcial: PdfEstadoLegacyParcial): void {
  if (parcial.rutaPDFActual !== undefined) {
    $rutaPDFActual.set(parcial.rutaPDFActual ? parcial.rutaPDFActual : null);
  }
  if (parcial.paginaActual !== undefined) {
    $paginaActual.set(parcial.paginaActual);
  }
  if (parcial.totalPaginas !== undefined) {
    $totalPaginas.set(parcial.totalPaginas);
  }
}

const INTERNAL_KEYS: ReadonlyArray<keyof EstadoInternoPdf> = [
  'rutaPDFActual', 'paginaActual', 'totalPaginas', 'datosPagina', 'cortesV',
  'limitesH', 'zonasExcluidas', 'memoriaLayout', 'bloqueoCambioPagina', 'tipoDocumento',
];

function actualizarCamposInternos(estado: EstadoInternoPdf, p: PdfEstadoLegacyParcial): void {
  const dst = estado as unknown as Record<string, unknown>;
  const src = p as unknown as Record<string, unknown>;
  for (const k of INTERNAL_KEYS) {
    if (src[k] !== undefined) dst[k] = src[k];
  }
}

export class PdfEngineState {
  private refs: PdfEngineMountRefs = { canvas: null, cropWrapper: null, capaEditor: null };
  private destruido = false;
  private tokenCargaActual = 0;
  private cargaActual: PromiseWithResolvers<void> | null = null;
  private fadeRafId: number | null = null;
  private timerRendimiento: ReturnType<typeof setTimeout> | null = null;
  private timerAutoContinuar: ReturnType<typeof setTimeout> | null = null;
  private estado: EstadoInternoPdf = crearEstadoInicial();

  mount(nuevasRefs: Partial<PdfEngineMountRefs>): void {
    this.destruido = false;
    this.update(nuevasRefs);
  }

  update(nuevasRefs: Partial<PdfEngineMountRefs>): void {
    if (nuevasRefs.canvas !== undefined) this.refs.canvas = nuevasRefs.canvas;
    if (nuevasRefs.cropWrapper !== undefined) this.refs.cropWrapper = nuevasRefs.cropWrapper;
    if (nuevasRefs.capaEditor !== undefined) this.refs.capaEditor = nuevasRefs.capaEditor;
  }

  destroy(): void {
    this.cancelarFadeRaf();
    this.limpiarTimerRendimiento();
    this.limpiarTimerAutoContinuar();
    this.resolverPromesaCargaActual();
    this.refs = { canvas: null, cropWrapper: null, capaEditor: null };
    this.destruido = true;
  }

  dispose(): void {
    this.destroy();
  }

  estaDestruido(): boolean {
    return this.destruido;
  }

  obtenerCanvas(): HTMLCanvasElement | null {
    return resolverDomSiNoDestruido(this.refs.canvas, this.destruido, 'lienzo-pdf');
  }

  obtenerCropWrapper(): HTMLElement | null {
    return resolverDomSiNoDestruido(this.refs.cropWrapper, this.destruido, 'pdf-crop-wrapper');
  }

  obtenerCapaEditor(): HTMLElement | null {
    return resolverDomSiNoDestruido(this.refs.capaEditor, this.destruido, 'lira-pdf-text-editor-layer');
  }

  incrementarTokenCarga(): number {
    this.tokenCargaActual += 1;
    return this.tokenCargaActual;
  }

  getTokenCargaActual(): number {
    return this.tokenCargaActual;
  }

  iniciarPromesaCargaActual(): PromesaCargaToken {
    const token = this.incrementarTokenCarga();
    const anterior = this.cargaActual;
    const siguiente = Promise.withResolvers<void>();
    this.cargaActual = siguiente;
    if (anterior) anterior.resolve();
    return {
      token,
      resolve: () => {
        siguiente.resolve();
        if (this.cargaActual === siguiente) {
          this.cargaActual = null;
        }
      },
    };
  }

  resolverPromesaCargaActual(): void {
    if (!this.cargaActual) return;
    this.cargaActual.resolve();
    this.cargaActual = null;
  }

  async esperarCargaPaginaActual(): Promise<void> {
    if (this.cargaActual) {
      await this.cargaActual.promise;
    }
  }

  setFadeRafId(id: number | null): void {
    this.fadeRafId = id;
  }

  cancelarFadeRaf(): void {
    if (this.fadeRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.fadeRafId);
    }
    this.fadeRafId = null;
  }

  setTimerRendimiento(timer: ReturnType<typeof setTimeout> | null): void {
    this.limpiarTimerRendimiento();
    this.timerRendimiento = timer;
  }

  limpiarTimerRendimiento(): void {
    if (this.timerRendimiento !== null) {
      clearTimeout(this.timerRendimiento);
      this.timerRendimiento = null;
    }
  }

  setTimerAutoContinuar(handle: ReturnType<typeof setTimeout> | null): void {
    this.limpiarTimerAutoContinuar();
    this.timerAutoContinuar = handle;
  }

  limpiarTimerAutoContinuar(): void {
    if (this.timerAutoContinuar !== null) {
      clearTimeout(this.timerAutoContinuar);
      this.timerAutoContinuar = null;
    }
  }

  sincronizarDesdeLegacy(): void {
    const leg = leerEstadoPdfLegacy() as unknown as Record<string, unknown>;
    const dst = this.estado as unknown as Record<string, unknown>;
    for (const k of INTERNAL_KEYS) {
      const v = leg[k];
      if (v !== null && v !== undefined) dst[k] = v;
      else if (k === 'datosPagina' && v === null) dst[k] = null;
    }
  }

  setEstado(parcial: PdfEstadoLegacyParcial): void {
    actualizarCamposInternos(this.estado, parcial);
    sincronizarAtomsStore(parcial);
    sincronizarEstadoEngine(parcial);
  }

  getRutaPDFActual(): string { return leerEstadoPdfLegacy().rutaPDFActual ?? this.estado.rutaPDFActual; }
  getPaginaActual(): number { return leerEstadoPdfLegacy().paginaActual ?? this.estado.paginaActual; }
  getTotalPaginas(): number { return leerEstadoPdfLegacy().totalPaginas ?? this.estado.totalPaginas; }
  getDatosPagina(): DatosPaginaPdf | null {
    const d = leerEstadoPdfLegacy().datosPagina;
    return d !== undefined ? d : this.estado.datosPagina;
  }
  getCortesV(): CorteVertical[] { return leerEstadoPdfLegacy().cortesV ?? this.estado.cortesV; }
  getLimitesH(): LimitesHorizontalesMapa { return leerEstadoPdfLegacy().limitesH ?? this.estado.limitesH; }
  getZonasExcluidas(): ZonaExcluida[] { return leerEstadoPdfLegacy().zonasExcluidas ?? this.estado.zonasExcluidas; }
  getMemoriaLayout(): MemoriaLayoutLibro { return leerEstadoPdfLegacy().memoriaLayout ?? this.estado.memoriaLayout; }
  getBloqueoCambioPagina(): boolean { return leerEstadoPdfLegacy().bloqueoCambioPagina ?? this.estado.bloqueoCambioPagina; }
  getTipoDocumento(): string { return leerEstadoPdfLegacy().tipoDocumento ?? this.estado.tipoDocumento; }
}
