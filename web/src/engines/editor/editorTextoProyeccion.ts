import { aplicarCursorHoverBordeEditorLegacy } from '../../compat/editorLegacyHelpers';
import type { BloqueTextoPdf, RectCanvasConClick, RectVisualEditor } from './types';

function leerOffsetCanvas(val: number, styleVal: string): number {
  return typeof val === 'number' ? val : Number.parseFloat(styleVal) || 0;
}

export function calcularOrigenDesdeContainer(
  wrapper: HTMLElement,
  canvas: HTMLCanvasElement,
  container: HTMLElement
): { x: number; y: number } {
  const cRect = container.getBoundingClientRect();
  const wRect = wrapper.getBoundingClientRect();
  const canvasLeft = leerOffsetCanvas(canvas.offsetLeft, canvas.style.left);
  const canvasTop = leerOffsetCanvas(canvas.offsetTop, canvas.style.top);
  const wrapperLeft = wRect.left - cRect.left + (container.scrollLeft || 0) - (container.clientLeft || 0);
  const wrapperTop = wRect.top - cRect.top + (container.scrollTop || 0) - (container.clientTop || 0);
  return { x: wrapperLeft + canvasLeft, y: wrapperTop + canvasTop };
}

function esRectConClick(rect: RectCanvasConClick | RectVisualEditor): rect is RectCanvasConClick {
  return 'clickX' in rect;
}

export function crearDivBloqueEditor(
  bloque: BloqueTextoPdf,
  rect: RectCanvasConClick | RectVisualEditor,
  signal: AbortSignal,
  onAbrir: (b: BloqueTextoPdf, rv: RectVisualEditor) => void
): HTMLDivElement {
  const div = document.createElement('div');
  div.className = 'bbox-overlay bloque-editable-pdf';
  const clickX = esRectConClick(rect) ? rect.clickX : rect.x;
  const clickY = esRectConClick(rect) ? rect.clickY : rect.y;
  const clickW = esRectConClick(rect) ? rect.clickW : rect.w;
  const clickH = esRectConClick(rect) ? rect.clickH : rect.h;

  div.style.left = `${clickX}px`;
  div.style.top = `${clickY}px`;
  div.style.width = `${clickW}px`;
  div.style.height = `${clickH}px`;
  div.dataset.visualX = String(rect.x);
  div.dataset.visualY = String(rect.y);
  div.dataset.visualW = String(rect.w);
  div.dataset.visualH = String(rect.h);

  div.addEventListener('mousemove', (e: MouseEvent) => {
    aplicarCursorHoverBordeEditorLegacy(div, e.clientX, e.clientY, 'text', 6);
  }, { signal });
  div.addEventListener('mouseleave', () => {
    div.style.cursor = '';
  }, { signal });
  div.addEventListener('click', (e: MouseEvent) => {
    e.stopPropagation();
    onAbrir(bloque, {
      x: Number.parseFloat(div.dataset.visualX || '0') || 0,
      y: Number.parseFloat(div.dataset.visualY || '0') || 0,
      w: Number.parseFloat(div.dataset.visualW || '0') || 0,
      h: Number.parseFloat(div.dataset.visualH || '0') || 0,
    });
  }, { signal });
  return div;
}
