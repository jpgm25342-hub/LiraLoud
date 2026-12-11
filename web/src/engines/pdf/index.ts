import type { PdfEngineBridgeCallbacks } from '../../core/runtime/pdfRuntimeTypes';
import {
  registrarServiciosEngine,
} from '../../core/runtime/engineRuntimeOps';
import { crearPdfCargaEngine } from './pdfCargaEngine';
import { crearPdfDocumentoEngine } from './pdfDocumentoEngine';
import { crearPdfLayoutCortesEngine } from './pdfLayoutCortesEngine';
import { tieneLimitesHActivos } from './pdfLayoutPure';
import { PdfEngineState } from './pdfState';
import type { PdfEngineLifecycle } from './types';

export type {
  ContextoCargaPagina,
  ContextoProyeccionPdf,
  CorteVertical,
  DatosPaginaPdf,
  LayoutAutoDetectadoResponse,
  LayoutClonado,
  LayoutPaginaGuardado,
  LimiteHorizontalTuple,
  LimitesHorizontalesMapa,
  MemoriaLayoutLibro,
  OpcionesAbrirDocumento,
  PdfEngineLifecycle,
  PdfEngineMountRefs,
  RectCanvas,
  SegmentacionLibro,
  ZonaExcluida,
} from './types';

export interface MotorPdfInstancia extends PdfEngineLifecycle {
  callbacks: PdfEngineBridgeCallbacks;
}

export function crearMotorPdf(): MotorPdfInstancia {
  const state = new PdfEngineState();

  let cargarPaginaImpl: (num: number) => Promise<void> = async () => {};
  let guardarEstadoImpl: () => void = () => {};

  const cargaEngine = crearPdfCargaEngine(state, () => guardarEstadoImpl());
  cargarPaginaImpl = cargaEngine.cargarPagina;

  const documentoEngine = crearPdfDocumentoEngine(state, (num) => cargarPaginaImpl(num));
  guardarEstadoImpl = documentoEngine.guardarEstadoPaginaActual;

  const layoutCortesEngine = crearPdfLayoutCortesEngine(
    state,
    (num) => cargarPaginaImpl(num),
    () => guardarEstadoImpl()
  );

  const callbacks: PdfEngineBridgeCallbacks = {
    abrirBuscador: documentoEngine.abrirBuscador,
    abrirDocumentoDesdeRuta: documentoEngine.abrirDocumentoDesdeRuta,
    cargarPagina: cargaEngine.cargarPagina,
    cambiarPagina: layoutCortesEngine.cambiarPagina,
    irAPaginaDirecta: layoutCortesEngine.irAPaginaDirecta,
    guardarEstadoPaginaActual: documentoEngine.guardarEstadoPaginaActual,
    tieneLimitesHActivos,
    bloquearControlesNavegacion: cargaEngine.bloquearControlesNavegacion,
    recalcularLayoutPaginaActual: layoutCortesEngine.recalcularLayoutPaginaActual,
    agregarCorteV: layoutCortesEngine.agregarCorteV,
    quitarCorteV: layoutCortesEngine.quitarCorteV,
    limpiarCortesV: layoutCortesEngine.limpiarCortesV,
    eliminarCorteVPorIndice: layoutCortesEngine.eliminarCorteVPorIndice,
    inicializarLimitesH: layoutCortesEngine.inicializarLimitesH,
    restablecerLimitesHorizontales: layoutCortesEngine.restablecerLimitesHorizontales,
    limpiarZonasExcluidas: layoutCortesEngine.limpiarZonasExcluidas,
    autoDetectarLayoutActual: layoutCortesEngine.autoDetectarLayoutActual,
    esperarCargaPaginaActual: () => state.esperarCargaPaginaActual(),
  };

  return {
    mount: (refs) => state.mount(refs),
    update: (refs) => state.update(refs),
    destroy: () => state.destroy(),
    dispose: () => state.dispose(),
    callbacks,
  };
}

export function inicializarMotorPdf(): MotorPdfInstancia {
  const motor = crearMotorPdf();
  if (typeof document !== 'undefined') {
    motor.mount({
      canvas: document.getElementById('lienzo-pdf') as HTMLCanvasElement | null,
      cropWrapper: document.getElementById('pdf-crop-wrapper'),
      capaEditor: document.getElementById('lira-pdf-text-editor-layer'),
    });
  }
  registrarServiciosEngine(motor.callbacks);
  return motor;
}
