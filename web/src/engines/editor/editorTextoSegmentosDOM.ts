import {
  fusionarSegmentosContiguos,
  getFontFamilyName,
  limpiarNombreFuenteJS,
  normalizarColorHex,
  ptAPxVisualEditor,
} from './editorTextoPure';
import type { EstiloSegmentoEditor, SegmentoTextoEditor } from './types';

function leerEscalaCanvasEditor(el: HTMLElement | null): number {
  const area = el?.closest?.('.editor-contenteditable') as HTMLElement | null;
  const raw = area?.dataset.escalaCanvas || el?.dataset.escalaCanvas;
  const num = raw ? Number.parseFloat(raw) : 0;
  return num > 0 ? num : 96 / 72;
}

export function aplicarEstilosSpanDOM(span: HTMLElement): void {
  const fam = span.dataset.fuente || 'Helvetica';
  const tam = Math.max(4, Number.parseFloat(span.dataset.tamano || '') || 12);
  const col = normalizarColorHex(span.dataset.color || '#000000');
  const escala = leerEscalaCanvasEditor(span);
  const tamPx = ptAPxVisualEditor(tam, escala);
  span.style.fontFamily = getFontFamilyName(fam);
  span.style.fontSize = `${tamPx}px`;
  span.style.color = col;
  span.style.fontWeight = span.dataset.negrita === '1' ? '700' : '400';
  span.style.fontStyle = span.dataset.cursiva === '1' ? 'italic' : 'normal';
  span.style.textDecoration = span.dataset.subrayado === '1' ? 'underline' : 'none';
}

export function aplicarMetaASpanDOM(
  span: HTMLElement,
  meta: Partial<SegmentoTextoEditor> & { fuente_limpia?: string }
): void {
  span.dataset.fuente = limpiarNombreFuenteJS(meta.fuente_limpia || meta.fuente || 'Helvetica');
  span.dataset.tamano = String(Number(meta.tamano || 12));
  span.dataset.color = normalizarColorHex(meta.color || '#000000');
  span.dataset.negrita = meta.negrita ? '1' : '0';
  span.dataset.cursiva = meta.cursiva ? '1' : '0';
  span.dataset.subrayado = meta.subrayado ? '1' : '0';
  aplicarEstilosSpanDOM(span);
}

export function crearSpanDOM(
  meta: Partial<SegmentoTextoEditor> & { fuente_limpia?: string }
): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'editor-rich-span';
  span.textContent = meta.texto ?? '';
  aplicarMetaASpanDOM(span, meta);
  return span;
}

function leerBoolDataset(valor: string | undefined, fallback: boolean): boolean {
  return valor !== undefined ? valor === '1' : Boolean(fallback);
}

function leerColorSpan(dsColor: string | undefined, styleColor: string, fallbackColor: string): string {
  return normalizarColorHex(dsColor || styleColor || fallbackColor || '#000000');
}

export function leerMetaDeSpanDOM(
  el: HTMLElement | null,
  fallback: EstiloSegmentoEditor
): EstiloSegmentoEditor {
  if (!el?.dataset) return { ...fallback };
  const ds = el.dataset;
  return {
    fuente: limpiarNombreFuenteJS(ds.fuente || fallback.fuente || 'Helvetica'),
    tamano: Number.parseFloat(ds.tamano || '') || fallback.tamano || 12,
    color: leerColorSpan(ds.color, el.style.color, fallback.color),
    negrita: leerBoolDataset(ds.negrita, fallback.negrita),
    cursiva: leerBoolDataset(ds.cursiva, fallback.cursiva),
    subrayado: leerBoolDataset(ds.subrayado, fallback.subrayado),
  };
}

function heredarMetaElemento(
  el: HTMLElement,
  tag: string,
  meta: EstiloSegmentoEditor
): EstiloSegmentoEditor {
  if (el.classList.contains('editor-rich-span')) return leerMetaDeSpanDOM(el, meta);
  const nuevo = { ...meta };
  if (tag === 'B' || tag === 'STRONG') nuevo.negrita = true;
  if (tag === 'I' || tag === 'EM') nuevo.cursiva = true;
  if (tag === 'U') nuevo.subrayado = true;
  if (el.style.color) nuevo.color = normalizarColorHex(el.style.color);
  return nuevo;
}

function esBloqueConSaltoPendiente(
  tag: string,
  el: HTMLElement,
  editorArea: HTMLElement,
  raw: SegmentoTextoEditor[]
): boolean {
  const ultimo = raw[raw.length - 1];
  return (tag === 'DIV' || tag === 'P') && el !== editorArea && Boolean(ultimo && !ultimo.texto.endsWith('\n'));
}

function recorrerNodoSegmentos(
  nodo: Node,
  metaActual: EstiloSegmentoEditor,
  editorArea: HTMLElement,
  raw: SegmentoTextoEditor[]
): void {
  if (nodo.nodeType === Node.TEXT_NODE) {
    const txt = (nodo.nodeValue || '').replace(/\u200B/g, '');
    if (txt.length > 0) raw.push({ ...metaActual, texto: txt });
    return;
  }
  if (nodo.nodeType !== Node.ELEMENT_NODE) return;
  const el = nodo as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') { raw.push({ ...metaActual, texto: '\n' }); return; }

  const nuevoMeta = heredarMetaElemento(el, tag, metaActual);
  if (esBloqueConSaltoPendiente(tag, el, editorArea, raw)) {
    raw.push({ ...nuevoMeta, texto: '\n' });
  }
  for (const h of Array.from(el.childNodes)) recorrerNodoSegmentos(h, nuevoMeta, editorArea, raw);
}

export function extraerSegmentosPlanos(
  editorArea: HTMLElement,
  fallbackMeta: EstiloSegmentoEditor
): SegmentoTextoEditor[] {
  const raw: SegmentoTextoEditor[] = [];
  recorrerNodoSegmentos(editorArea, fallbackMeta, editorArea, raw);
  return fusionarSegmentosContiguos(raw);
}

export function renderizarSegmentosEnEditor(
  editorArea: HTMLElement,
  segmentos: ReadonlyArray<Partial<SegmentoTextoEditor>>,
  fallbackMeta: EstiloSegmentoEditor
): void {
  const lista = segmentos.length > 0
    ? fusionarSegmentosContiguos(segmentos)
    : [{ ...fallbackMeta, texto: '' }];
  editorArea.replaceChildren(...lista.map((seg) => crearSpanDOM(seg)));
}

export function obtenerOffsetsSeleccionEnEditor(
  editorArea: HTMLElement,
  range: Range | null
): { start: number; end: number } | null {
  if (!range || !editorArea.contains(range.commonAncestorContainer)) return null;
  try {
    const rStart = document.createRange();
    rStart.selectNodeContents(editorArea);
    rStart.setEnd(range.startContainer, range.startOffset);
    const s = rStart.toString().replace(/\u200B/g, '').length;
    const rEnd = document.createRange();
    rEnd.selectNodeContents(editorArea);
    rEnd.setEnd(range.endContainer, range.endOffset);
    const e = rEnd.toString().replace(/\u200B/g, '').length;
    return e < s ? { start: e, end: s } : { start: s, end: e };
  } catch {
    return null;
  }
}

interface PuntoTextoOffset {
  node: Node | null;
  local: number;
}

function buscarPuntoTextoPorOffset(
  editorArea: HTMLElement,
  targetOffset: number
): PuntoTextoOffset {
  const walker = document.createTreeWalker(editorArea, NodeFilter.SHOW_TEXT, null);
  let nodo: Node | null;
  let acumulado = 0;
  let ultimo: Node | null = null;
  while ((nodo = walker.nextNode())) {
    ultimo = nodo;
    const len = (nodo.nodeValue || '').length;
    if (targetOffset <= acumulado + len) {
      return { node: nodo, local: Math.max(0, targetOffset - acumulado) };
    }
    acumulado += len;
  }
  return { node: ultimo, local: ultimo ? (ultimo.nodeValue || '').length : 0 };
}

export function restaurarSeleccionPorOffsets(
  editorArea: HTMLElement,
  startOffset: number,
  endOffset: number
): Range | null {
  const inicio = buscarPuntoTextoPorOffset(editorArea, startOffset);
  const fin = buscarPuntoTextoPorOffset(editorArea, endOffset);
  const range = document.createRange();
  if (inicio.node && fin.node) {
    range.setStart(inicio.node, inicio.local);
    range.setEnd(fin.node, fin.local);
  } else {
    range.selectNodeContents(editorArea);
    range.collapse(false);
  }
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  return range.cloneRange();
}

function resolverNodoDesdeTextNode(nodo: Node, startOffset: number): Node | null {
  if (nodo.nodeType !== Node.TEXT_NODE) return nodo;
  const prev = nodo.previousSibling as HTMLElement | null;
  return startOffset === 0 && prev?.classList?.contains('editor-rich-span') ? prev : nodo.parentElement;
}

export function obtenerSpanActivoDesdeRangoEditor(
  editorArea: HTMLElement,
  range: Range | null
): HTMLElement | null {
  if (!range) return editorArea.querySelector('.editor-rich-span');
  const nodo = resolverNodoDesdeTextNode(range.startContainer, range.startOffset);
  const sp = (nodo as HTMLElement | null)?.closest?.('.editor-rich-span') as HTMLElement | null;
  if (sp && editorArea.contains(sp)) return sp;
  if (nodo === editorArea && editorArea.childNodes.length > 0) {
    const idx = Math.min(Math.max(0, range.startOffset - 1), editorArea.childNodes.length - 1);
    const cand = editorArea.childNodes[idx] as HTMLElement | null;
    if (cand?.classList?.contains('editor-rich-span')) return cand;
  }
  return editorArea.querySelector('.editor-rich-span');
}
