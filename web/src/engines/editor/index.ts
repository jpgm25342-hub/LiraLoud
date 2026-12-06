import {
  registrarPuenteEditorTextoEngine,
  sincronizarEstadoEditorLegacy,
} from '../../compat/tutorialBridge';
import { crearMotorEditorTexto } from './editorTextoEngine';
import type { EditorTextoEngineAPI, EditorTextoMountRefs } from './types';

export type {
  BloqueTextoPdf,
  EditorPopupContext,
  EditorPopupDOMRefs,
  EditorTextoEngineAPI,
  EditorTextoEngineCallbacks,
  EditorTextoMountRefs,
  EstiloSegmentoEditor,
  InfoFuenteCatalogo,
  RectCanvasConClick,
  RectVisualEditor,
  SegmentoPartidoSeleccion,
  SegmentoTextoEditor,
  SpanTextoPdf,
} from './types';

export {
  calcularContrasteBotonColor,
  calcularContrasteEditor,
  calcularLuminanciaHex,
  calcularPdfRectDesdeCanvas,
  calcularRectCanvasEditor,
  construirSpansInicialesEditor,
  dividirSegmentosPorSeleccion,
  fusionarSegmentosContiguos,
  getFontFamilyName,
  hexToRgb255,
  hexToRgbPdf,
  limpiarNombreFuenteJS,
  mismoEstiloSegmento,
  normalizarClaveFamiliaJS,
  normalizarColorHex,
  rgbPdfToHex,
} from './editorTextoPure';

export {
  actualizarBotonDescargaFuenteEditor,
  buscarInfoFuenteCatalogo,
  cargarCatalogoFuentesEditor,
  descargarFuenteDesdeEditor,
  poblarSelectFuentesEditor,
  seleccionarFamiliaEnSelect,
} from './editorTextoFuentes';

export { crearMotorEditorTexto } from './editorTextoEngine';

let instanciaMotorEditorTexto: EditorTextoEngineAPI | null = null;

function leerRefsEditorDOM(): Partial<EditorTextoMountRefs> {
  if (typeof document === 'undefined') return {};
  return {
    capa: document.getElementById('lira-pdf-text-editor-layer'),
    canvas: document.getElementById('lienzo-pdf') as HTMLCanvasElement | null,
    wrapper: document.getElementById('pdf-crop-wrapper'),
    container: document.getElementById('visor-container'),
  };
}

export function inicializarMotorEditorTexto(): EditorTextoEngineAPI {
  if (instanciaMotorEditorTexto) {
    instanciaMotorEditorTexto.update(leerRefsEditorDOM());
    return instanciaMotorEditorTexto;
  }

  sincronizarEstadoEditorLegacy({
    modoEditorTextoActivo: false,
    catalogoFuentesEditor: [],
  });

  const motor = crearMotorEditorTexto();
  motor.mount(leerRefsEditorDOM());
  registrarPuenteEditorTextoEngine(motor.callbacks);
  instanciaMotorEditorTexto = motor;
  return motor;
}
