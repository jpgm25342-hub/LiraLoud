import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers tipados de solo lectura e invocación para Cursores, Cuadro de Texto
 * y Menú Contextual de Elementos PDF. Prohibido asignar en `window.*` aquí.
 */
import type { PdfBBox } from '../../types/bridge';
import type { EditorHerramientasLegacyWindowView, ElementoContextualPdf } from './editorHerramTypes';

const runtimeView = crearVistaRuntime<EditorHerramientasLegacyWindowView>();
export function leerEditorHerramientasWin(): EditorHerramientasLegacyWindowView | null {
  return runtimeView;
}

function apagarModoSiActivo(activo: unknown, fn?: (v?: boolean) => void): void {
  if (activo && typeof fn === 'function') fn(false);
}

export function desactivarOtrosModosParaCuadroTextoLegacy(): void {
  const w = leerEditorHerramientasWin();
  if (!w) return;
  apagarModoSiActivo(w.modoEditorTextoActivo, w.toggleModoEditorTexto);
  apagarModoSiActivo(w.modoBorradorActivo, w.toggleModoBorrador);
  apagarModoSiActivo(w.modoSubrayadorActivo, w.toggleModoSubrayador);
  apagarModoSiActivo(w.modoRecorteActivo, w.toggleModoRecorteExtraccion);
  apagarModoSiActivo(w.modoMoverElementosActivo, w.toggleModoMoverElementos);
  apagarModoSiActivo(w.capturandoCorte, w.toggleCapturaCorte);
  if (typeof document === 'undefined') return;
  const chkLimites = document.getElementById('chk-dibujar-limites') as HTMLInputElement | null;
  if (chkLimites?.checked) {
    chkLimites.checked = false;
    if (typeof w.toggleDibujoLimites === 'function') w.toggleDibujoLimites(false);
  }
}

export function notificarCambioCuadroTextoLegacy(guardar = true): void {
  const w = leerEditorHerramientasWin();
  if (!w) return;
  if (typeof w.actualizarEstadoInteractivoCapaSoloLectura === 'function') w.actualizarEstadoInteractivoCapaSoloLectura();
  if (guardar && typeof w.guardarTodosAjustes === 'function') w.guardarTodosAjustes();
}

export function leerRutaYPaginaCuadroTextoLegacy(): { rutaPDFActual: string; paginaActual: number } {
  const w = leerEditorHerramientasWin();
  const rutaPDFActual = typeof w?.rutaPDFActual === 'string' ? w.rutaPDFActual : '';
  const pag = w?.paginaActual;
  return { rutaPDFActual, paginaActual: typeof pag === 'number' && Number.isFinite(pag) ? pag : 0 };
}

export function proyectarRectCuadroTextoLegacy(rectVisual: { x: number; y: number; w: number; h: number }): PdfBBox {
  const fn = leerEditorHerramientasWin()?.pdfRectFromCanvas;
  if (typeof fn === 'function') return fn(rectVisual);
  console.error('No se encontró pdfRectFromCanvas. El guardado podría no ser preciso.');
  return [rectVisual.x, rectVisual.y, rectVisual.x + rectVisual.w, rectVisual.y + rectVisual.h];
}

export function recargarPaginaTrasGuardarCuadroLegacy(pagina: number): void {
  const w = leerEditorHerramientasWin();
  if (!w) return;
  if (typeof w.forzarRenderizadoPDF === 'function') { void w.forzarRenderizadoPDF(pagina); return; }
  if (typeof w.cargarPagina === 'function') void w.cargarPagina(pagina);
}

function invocarRotacionLegacy(
  w: EditorHerramientasLegacyWindowView,
  accion: string,
  el: ElementoContextualPdf,
  extra?: number | string
): void {
  if (accion === 'rotar' && typeof extra === 'number') { w.rotarImagenElementoMover?.(el, extra); return; }
  if (accion === 'restablecer-0') {
    if (typeof w.restablecerRotacionImagenMover === 'function') w.restablecerRotacionImagenMover(el);
    else w.rotarImagenElementoMover?.(el, 0, true);
    return;
  }
  if (accion === 'rotar-libre') w.iniciarRotacionLibreElemento?.(el);
}

export function invocarAccionElementoContextualLegacy(
  accion: string,
  elemento: ElementoContextualPdf,
  extra?: number | string
): void {
  const w = leerEditorHerramientasWin();
  if (!w) return;
  if (accion === 'estilo') { w.abrirPopoverEstiloFigura?.(elemento); return; }
  if (accion === 'reemplazar') { w.reemplazarImagenElementoMover?.(elemento); return; }
  if (accion === 'capas' && typeof extra === 'string') { w.cambiarCapaElementoMover?.(elemento, extra); return; }
  if (accion === 'eliminar') { w.eliminarElementoMover?.(elemento); return; }
  invocarRotacionLegacy(w, accion, elemento, extra);
}
