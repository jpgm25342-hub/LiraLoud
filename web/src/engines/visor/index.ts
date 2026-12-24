import type { VisorEngineBridgeCallbacks } from '../../core/runtime/visorRuntimeTypes';
import {
  registrarServiciosEngine,
} from '../../core/runtime/engineRuntimeOps';
import type { VisorEngineLifecycle, VisorMountRefs } from './types';
import { crearVisorCanvasRenderer } from './visorCanvasRenderer';
import { crearMenuContextualState, manejarClickCanvas, manejarContextMenuCanvas } from './visorEventosClick';
import {
  limpiarTimersEventos, manejarMouseDown, manejarMouseLeave, manejarMouseMove, manejarMouseUp,
  manejarWheel, type VisorDragContext,
} from './visorEventosDrag';
import { evaluarInteraccionZonaExcluida, hexToRGBA } from './visorGeometriaPure';
import {
  manejarMouseMoveEditorVinietas,
  tieneArrastreActivoEditorVinietas,
} from '../comic/editorVinietasEngine';
import { leerDatosPaginaVisor, leerZonasExcluidasVisor } from '../../core/runtime/visorRuntime';
import { crearDibujarLineaLegacy, dibujarRecuadroExclusion } from './visorZonasRenderer';

export type {
  CoordsEventoCanvas, HitCorteV, HitLimiteH, ProgresoKaraokeCanvas, RectVisibleCanvas,
  ResultadoInteraccionZona, TipoInteraccionZona, VisorEngineLifecycle, VisorMountRefs,
} from './types';

export interface MotorVisorInstancia extends VisorEngineLifecycle {
  dibujar: () => void;
  callbacks: VisorEngineBridgeCallbacks;
}

function crearCallbacksPuenteVisor(
  dibujar: () => void,
  getCtx: () => CanvasRenderingContext2D | null
): VisorEngineBridgeCallbacks {
  return {
    dibujar,
    hexToRGBA,
    dibujarRecuadroExclusion: (ctx, bx0, by0, bw, bh, esTemp, indiceZona) => {
      dibujarRecuadroExclusion(ctx, bx0, by0, bw, bh, esTemp, indiceZona);
    },
    obtenerInteraccionZonaExcluida: (xCanvas, yCanvas, z) => {
      if (!leerDatosPaginaVisor()) return null;
      return evaluarInteraccionZonaExcluida(xCanvas, yCanvas, z, leerZonasExcluidasVisor());
    },
    dibujarLinea: crearDibujarLineaLegacy(getCtx),
  };
}

export function crearMotorVisor(): MotorVisorInstancia {
  const renderer = crearVisorCanvasRenderer();
  const menuState = crearMenuContextualState();
  let refs: VisorMountRefs = { canvas: null, cropWrapper: null, visorContainer: null };
  let eventsController: AbortController | null = null;

  function desvincularListeners(): void {
    eventsController?.abort();
    eventsController = null;
    menuState.abortMenu();
    limpiarTimersEventos();
  }

  function vincularListeners(canvas: HTMLCanvasElement, visorContainer: HTMLElement | null): void {
    desvincularListeners();
    const ctrl = new AbortController();
    eventsController = ctrl;
    const { signal } = ctrl;
    const dragCtx: VisorDragContext = { canvas, visorContainer, dibujar: renderer.dibujar };

    canvas.addEventListener('mousedown', (e) => manejarMouseDown(dragCtx, e), { signal });
    canvas.addEventListener('mousemove', (e) => manejarMouseMove(dragCtx, e), { signal });
    canvas.addEventListener('mouseleave', () => manejarMouseLeave(renderer.dibujar), { signal });
    canvas.addEventListener('wheel', (e) => manejarWheel(canvas, renderer.dibujar, e), { passive: true, signal });
    canvas.addEventListener('contextmenu', (e) => manejarContextMenuCanvas(canvas, e, menuState), { signal });
    canvas.addEventListener('click', (e) => manejarClickCanvas(canvas, e), { signal });
    if (typeof window !== 'undefined') {
      window.addEventListener('mousemove', (e) => {
        if (tieneArrastreActivoEditorVinietas()) manejarMouseMoveEditorVinietas(canvas, e);
      }, { signal });
      window.addEventListener('mouseup', () => manejarMouseUp(renderer.dibujar), { signal });
    }
  }

  function mount(nuevasRefs: Partial<VisorMountRefs>): void {
    refs = {
      canvas: nuevasRefs.canvas !== undefined ? nuevasRefs.canvas : refs.canvas,
      cropWrapper: nuevasRefs.cropWrapper !== undefined ? nuevasRefs.cropWrapper : refs.cropWrapper,
      visorContainer: nuevasRefs.visorContainer !== undefined ? nuevasRefs.visorContainer : refs.visorContainer,
    };
    renderer.mount(refs.canvas, refs.cropWrapper);
    if (refs.canvas) vincularListeners(refs.canvas, refs.visorContainer);
    else desvincularListeners();
  }

  function update(nuevasRefs: Partial<VisorMountRefs>): void {
    const prevCanvas = refs.canvas;
    const prevVisor = refs.visorContainer;
    mount(nuevasRefs);
    if (refs.canvas && refs.canvas === prevCanvas && refs.visorContainer === prevVisor && !eventsController) {
      vincularListeners(refs.canvas, refs.visorContainer);
    }
  }

  function destroy(): void {
    desvincularListeners();
    renderer.destroy();
    refs = { canvas: null, cropWrapper: null, visorContainer: null };
  }

  return {
    mount,
    update,
    destroy,
    dispose: destroy,
    dibujar: renderer.dibujar,
    callbacks: crearCallbacksPuenteVisor(renderer.dibujar, renderer.getContext2d),
  };
}

export function inicializarMotorVisor(): MotorVisorInstancia {
  const motor = crearMotorVisor();
  if (typeof document !== 'undefined') {
    motor.mount({
      canvas: document.getElementById('lienzo-pdf') as HTMLCanvasElement | null,
      cropWrapper: document.getElementById('pdf-crop-wrapper'),
      visorContainer: document.getElementById('visor-container'),
    });
  }
  registrarServiciosEngine(motor.callbacks);
  return motor;
}
