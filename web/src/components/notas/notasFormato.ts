const BLOQUES_EDITOR = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'PRE',
  'LI',
]);

const BLOQUES_SEPARADORES_INLINE = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'UL',
  'OL',
  'BLOCKQUOTE',
]);

const HEADINGS_VALIDOS = new Set(['H1', 'H2', 'H3']);

const ultimaSeleccionPorEditor = new Map<string, Range>();

function obtenerBloqueEnEditor(editor: HTMLElement, node: Node | null): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== editor) {
    if (cur instanceof HTMLElement && BLOQUES_EDITOR.has(cur.tagName)) {
      return cur;
    }
    cur = cur.parentNode;
  }
  return null;
}

function colocarCursorEnElemento(el: HTMLElement, alFinal = true): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(!alFinal);
  sel.removeAllRanges();
  sel.addRange(range);
}

function esCorteLineaInline(node: Node | null): boolean {
  if (!node || node.nodeName === 'BR') return true;
  return node instanceof HTMLElement && BLOQUES_SEPARADORES_INLINE.has(node.tagName);
}

function restaurarSeleccionGuardada(editor: HTMLElement): Selection | null {
  const sel = window.getSelection();
  const fuera = !sel || sel.rangeCount === 0 || !editor.contains(sel.anchorNode);
  const guardada = ultimaSeleccionPorEditor.get(editor.id);
  if (fuera && sel && guardada) {
    sel.removeAllRanges();
    sel.addRange(guardada.cloneRange());
  }
  return sel;
}

function crearElementoConBr(tag: string): HTMLElement {
  const el = document.createElement(tag);
  el.appendChild(document.createElement('br'));
  return el;
}

function obtenerNodoBaseEditor(editor: HTMLElement, anchor: Node | null): Node | null {
  let nodoBase: Node | null = anchor;
  while (nodoBase && nodoBase.parentNode !== editor) {
    nodoBase = nodoBase.parentNode;
  }
  return nodoBase;
}

function recolectarHermanosInline(nodoBase: Node): {
  inlineNodes: Node[];
  trailingNode: Node | null;
} {
  const inlineNodes: Node[] = [nodoBase];
  let prev = nodoBase.previousSibling;
  while (!esCorteLineaInline(prev) && prev) {
    inlineNodes.unshift(prev);
    prev = prev.previousSibling;
  }
  let next = nodoBase.nextSibling;
  while (!esCorteLineaInline(next) && next) {
    inlineNodes.push(next);
    next = next.nextSibling;
  }
  return { inlineNodes, trailingNode: next };
}

function envolverLineaInlineEnTag(
  editor: HTMLElement,
  anchor: Node | null,
  targetTag: string
): HTMLElement {
  const nodoBase = obtenerNodoBaseEditor(editor, anchor);
  if (!nodoBase || nodoBase.parentNode !== editor) {
    const nuevo = crearElementoConBr(targetTag);
    editor.appendChild(nuevo);
    return nuevo;
  }

  const nuevo = document.createElement(targetTag);
  const { inlineNodes, trailingNode } = recolectarHermanosInline(nodoBase);
  editor.insertBefore(nuevo, inlineNodes[0]);
  for (const n of inlineNodes) {
    nuevo.appendChild(n);
  }
  if (trailingNode && trailingNode.nodeName === 'BR') {
    trailingNode.parentNode?.removeChild(trailingNode);
  }
  return nuevo;
}

function editorEstaVacio(editor: HTMLElement): boolean {
  if (!editor.childNodes.length || editor.innerHTML === '<br>') return true;
  const textoVacio = (editor.textContent ?? '').trim() === '';
  return textoVacio && !editor.querySelector('h1,h2,h3,p,div');
}

function reemplazarBloquePorTag(bloque: HTMLElement, targetTag: string): void {
  const nuevoTag = bloque.tagName === targetTag ? 'P' : targetTag;
  const nuevo = document.createElement(nuevoTag);
  while (bloque.firstChild) {
    nuevo.appendChild(bloque.firstChild);
  }
  if (!nuevo.hasChildNodes()) {
    nuevo.appendChild(document.createElement('br'));
  }
  bloque.parentNode?.replaceChild(nuevo, bloque);
  colocarCursorEnElemento(nuevo, true);
}

function aplicarToggleEncabezado(editor: HTMLElement, tagRaw: string | null): void {
  const targetTag = String(tagRaw ?? 'H1').replace(/[<>]/g, '').toUpperCase();
  if (!HEADINGS_VALIDOS.has(targetTag)) return;

  const sel = restaurarSeleccionGuardada(editor);
  if (editorEstaVacio(editor)) {
    editor.replaceChildren();
    const nuevo = crearElementoConBr(targetTag);
    editor.appendChild(nuevo);
    colocarCursorEnElemento(nuevo, false);
    return;
  }

  const hasAnchor = sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode);
  const anchor = hasAnchor ? sel.anchorNode : editor.firstChild;
  const bloque = obtenerBloqueEnEditor(editor, anchor);
  if (bloque) {
    reemplazarBloquePorTag(bloque, targetTag);
    return;
  }

  colocarCursorEnElemento(envolverLineaInlineEnTag(editor, anchor, targetTag), true);
}

function aplicarResaltadoNota(valor: string | null): void {
  const sel = window.getSelection();
  const parent = sel && sel.rangeCount > 0 ? sel.anchorNode?.parentElement : null;
  const tieneFondo = Boolean(
    parent && (parent.style.backgroundColor || parent.tagName === 'MARK')
  );
  const color = tieneFondo ? 'transparent' : valor || '#fff3cd';
  document.execCommand('hiliteColor', false, color);
}

function toggleClaseActivoSiExiste(id: string, activo: boolean): void {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('activo', activo);
}

export function actualizarEstadosFormato(targetEditorId = 'nota-editor-content'): void {
  const editor = document.getElementById(targetEditorId);
  const sufijo = targetEditorId === 'nota-rapida-editor-content' ? '-rapida' : '-general';

  toggleClaseActivoSiExiste(`btn-fmt-bold${sufijo}`, document.queryCommandState('bold'));
  toggleClaseActivoSiExiste(`btn-fmt-italic${sufijo}`, document.queryCommandState('italic'));
  toggleClaseActivoSiExiste(`btn-fmt-underline${sufijo}`, document.queryCommandState('underline'));
  toggleClaseActivoSiExiste(`btn-fmt-strike${sufijo}`, document.queryCommandState('strikeThrough'));

  const sel = window.getSelection();
  const enEditor = editor && sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode);
  const bloque = enEditor ? obtenerBloqueEnEditor(editor, sel.anchorNode) : null;
  const tagActual = bloque ? bloque.tagName : '';

  for (const h of ['H1', 'H2', 'H3']) {
    toggleClaseActivoSiExiste(`btn-fmt-${h.toLowerCase()}${sufijo}`, tagActual === h);
  }
}

export function aplicarFormatoNota(
  comando: string,
  valor: string | null = null,
  targetEditorId = 'nota-editor-content'
): void {
  const editor = document.getElementById(targetEditorId);
  if (!editor) return;
  editor.focus();

  if (comando === 'heading') {
    aplicarToggleEncabezado(editor, valor);
  } else if (comando === 'highlight') {
    aplicarResaltadoNota(valor);
  } else {
    document.execCommand(comando, false, valor ?? undefined);
  }

  setTimeout(() => {
    actualizarEstadosFormato(targetEditorId);
  }, 15);
}

export function vincularListenerSeleccionNotas(): () => void {
  const onSelectionChange = () => {
    const activeEl = document.activeElement;
    const esEditorNotas =
      activeEl?.id === 'nota-editor-content' ||
      activeEl?.id === 'nota-rapida-editor-content';
    if (!esEditorNotas || !activeEl) return;

    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && activeEl.contains(sel.anchorNode)) {
      ultimaSeleccionPorEditor.set(activeEl.id, sel.getRangeAt(0).cloneRange());
    }
    actualizarEstadosFormato(activeEl.id);
  };

  document.addEventListener('selectionchange', onSelectionChange);
  return () => document.removeEventListener('selectionchange', onSelectionChange);
}
