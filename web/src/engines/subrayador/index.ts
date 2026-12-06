import {
  registrarPuenteSubrayadorEngine,
  sincronizarEstadoSubrayadorLegacy,
} from '../../compat/tutorialBridge';
import { crearMotorSubrayador } from './subrayadorEngine';
import type { SubrayadorEngineAPI, SubrayadorMountRefs } from './types';

export type {
  CoordenadaSubrayadoPdf,
  PalabraSubrayado,
  RectOverlayInput,
  RectOverlaySubrayado,
  ResultadoFiltroTarjeta,
  SubrayadorEngineAPI,
  SubrayadorMountRefs,
  TarjetaExtraccionFiltroInput,
} from './types';
export {
  calcularRectOverlaySubrayado,
  coincideTarjetaExtraccionFiltros,
  COLOR_SUBRAYADO_FALLBACK,
  obtenerCursorBorradorSvg,
  obtenerCursorSubrayadorSvg,
  ordenarPalabrasPorLectura,
  sanitizarColorHexSubrayado,
} from './subrayadorPure';
export { crearMotorSubrayador } from './subrayadorEngine';

let instanciaMotorSubrayador: SubrayadorEngineAPI | null = null;

function leerRefsSubrayadorDOM(): Partial<SubrayadorMountRefs> {
  if (typeof document === 'undefined') return {};
  return {
    canvas: document.getElementById('lienzo-pdf') as HTMLCanvasElement | null,
    cropWrapper: document.getElementById('pdf-crop-wrapper'),
    visorContainer: document.getElementById('visor-container'),
    modalSubrayados: document.getElementById('modal-subrayados'),
    panelSubrayados: document.getElementById('panel-subrayados'),
    extractedTexts: document.getElementById('extracted-texts'),
    colorPalette: document.getElementById('color-palette'),
    colorDropdownBtn: document.getElementById('color-dropdown-btn'),
  };
}

export function inicializarMotorSubrayador(): SubrayadorEngineAPI {
  if (instanciaMotorSubrayador) {
    instanciaMotorSubrayador.update(leerRefsSubrayadorDOM());
    return instanciaMotorSubrayador;
  }

  sincronizarEstadoSubrayadorLegacy({
    modoSubrayadorActivo: false,
    modoBorradorActivo: false,
    colorSubrayadorActual: '#FFFF00',
  });

  const motor = crearMotorSubrayador();
  motor.mount(leerRefsSubrayadorDOM());
  registrarPuenteSubrayadorEngine(motor.callbacks);
  instanciaMotorSubrayador = motor;
  return motor;
}
