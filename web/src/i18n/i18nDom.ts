import { resolverValorI18n } from './i18nPure';
import type { CodigoIdioma, MapaDiccionariosI18n } from './types';

const ETIQUETAS_SEGURAS = new Set([
  'b', 'strong', 'i', 'em', 'u', 'br', 'span', 'div', 'code', 'small', 'sub', 'sup', 'kbd',
  'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs',
]);

const ETIQUETAS_SVG = new Set([
  'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs',
]);

const ATRIBUTOS_SEGUROS = new Set([
  'class', 'style', 'aria-hidden',
  'viewbox', 'width', 'height', 'fill', 'stroke', 'stroke-width',
  'stroke-linecap', 'stroke-linejoin', 'd', 'cx', 'cy', 'r',
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'rx', 'ry', 'points', 'transform', 'opacity',
]);

const PATRON_STYLE_INSEGURO = /url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding/i;
const PATRON_VALOR_INSEGURO = /javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i;

const IDS_TEXTO_FIJOS: ReadonlyArray<readonly [string, string]> = [
  ['opcion-leer', 'menu-leer'],
  ['opcion-copiar', 'menu-copiar'],
  ['opcion-buscar', 'menu-buscar'],
];

function serializarNodoHijo(node: ChildNode, serializer: XMLSerializer | null): string {
  if (node.nodeType === Node.TEXT_NODE) return node.nodeValue ?? '';
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  if (!serializer) return node.textContent ?? '';
  return serializer
    .serializeToString(node)
    .replace(/\s+xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, '');
}

function serializarContenidoElemento(el: Element): string {
  if (el.children.length === 0) return (el.textContent ?? '').trim();
  const serializer = typeof XMLSerializer !== 'undefined' ? new XMLSerializer() : null;
  let salida = '';
  for (const node of Array.from(el.childNodes)) salida += serializarNodoHijo(node, serializer);
  return salida.trim();
}

function guardarRespaldoEs(dictEs: Record<string, string>, key: string | null, val: string | null): void {
  if (!key || !val) return;
  if (!dictEs[key]) dictEs[key] = val;
}

export function respaldarTextosEspanolDesdeDOM(dicts: MapaDiccionariosI18n, root: ParentNode): void {
  const dictEs = dicts.es;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key && !dictEs[key] && el.querySelector(':scope > svg') === null) {
      dictEs[key] = serializarContenidoElemento(el);
    }
  });
  root.querySelectorAll('[data-i18n-placeholder], [data-i18n-ph]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder') || el.getAttribute('data-i18n-ph');
    guardarRespaldoEs(dictEs, key, el.getAttribute('placeholder'));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    guardarRespaldoEs(dictEs, el.getAttribute('data-i18n-title'), el.getAttribute('title'));
  });
  root.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    guardarRespaldoEs(dictEs, el.getAttribute('data-i18n-aria-label'), el.getAttribute('aria-label'));
  });
}

function actualizarTextoPlanoElemento(el: Element, val: string): void {
  if (el.childNodes.length === 1 && el.firstChild?.nodeType === Node.TEXT_NODE) {
    el.firstChild.nodeValue = val;
    return;
  }
  el.textContent = val;
}

function esAtributoSeguro(nombre: string, valor: string): boolean {
  const lower = nombre.toLowerCase();
  if (lower.startsWith('on') || !ATRIBUTOS_SEGUROS.has(lower)) return false;
  if (PATRON_VALOR_INSEGURO.test(valor)) return false;
  if (lower === 'style' && PATRON_STYLE_INSEGURO.test(valor)) return false;
  return true;
}

function crearElementoSeguro(doc: Document, tag: string): Element {
  return ETIQUETAS_SVG.has(tag)
    ? doc.createElementNS('http://www.w3.org/2000/svg', tag)
    : doc.createElement(tag);
}

function copiarAtributosSeguros(srcEl: Element, clon: Element): void {
  for (const attr of Array.from(srcEl.attributes)) {
    if (esAtributoSeguro(attr.name, attr.value)) clon.setAttribute(attr.name, attr.value);
  }
}

function clonarNodoSeguro(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.nodeValue ?? '');
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const srcEl = node as Element;
  const tag = srcEl.tagName.toLowerCase();
  if (!ETIQUETAS_SEGURAS.has(tag)) return null;

  const clon = crearElementoSeguro(doc, tag);
  copiarAtributosSeguros(srcEl, clon);
  for (const child of Array.from(srcEl.childNodes)) {
    const childClon = clonarNodoSeguro(child, doc);
    if (childClon) clon.appendChild(childClon);
  }
  return clon;
}

function parsearNodosSeguros(val: string, doc: Document): Node[] {
  if (typeof DOMParser === 'undefined') return [doc.createTextNode(val)];
  const parsed = new DOMParser().parseFromString(val, 'text/html');
  const nodos: Node[] = [];
  for (const child of Array.from(parsed.body.childNodes)) {
    const clon = clonarNodoSeguro(child, doc);
    if (clon) nodos.push(clon);
  }
  return nodos;
}

export function aplicarContenidoI18nSeguro(el: Element, val: string): void {
  if (!val.includes('<')) {
    actualizarTextoPlanoElemento(el, val);
    return;
  }
  const doc = el.ownerDocument ?? document;
  const nodos = parsearNodosSeguros(val, doc);
  el.replaceChildren(...nodos);
}

function extraerTextoPlanoSeguro(val: string, doc: Document): string {
  if (!val.includes('<')) return val.trim();
  const nodos = parsearNodosSeguros(val, doc);
  return nodos.map((n) => n.textContent ?? '').join('').trim();
}

export function aplicarTraduccionConSvg(el: Element, val: string): void {
  const doc = el.ownerDocument ?? document;
  for (let i = el.childNodes.length - 1; i >= 0; i -= 1) {
    const node = el.childNodes[i];
    if (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim().length > 0) {
      node.textContent = ` ${extraerTextoPlanoSeguro(val, doc)}`;
      return;
    }
  }
  const span = doc.createElement('span');
  aplicarContenidoI18nSeguro(span, val);
  el.appendChild(span);
}

function aplicarTextosFijosDOM(dicts: MapaDiccionariosI18n, lang: CodigoIdioma): void {
  if (typeof document === 'undefined') return;
  for (const [id, key] of IDS_TEXTO_FIJOS) {
    const el = document.getElementById(id);
    const val = resolverValorI18n(dicts, lang, key);
    if (el && val) actualizarTextoPlanoElemento(el, val);
  }
  const carga = document.querySelector('#pantalla-carga h2');
  const cargaVal = resolverValorI18n(dicts, lang, 'carga-titulo');
  if (carga && cargaVal) actualizarTextoPlanoElemento(carga, cargaVal);
}

function aplicarAtributoI18n(
  dicts: MapaDiccionariosI18n,
  lang: CodigoIdioma,
  root: ParentNode,
  selector: string,
  attr: string,
  fallbackAttr?: string
): void {
  const targetAttr = attr.replace('data-i18n-', '');
  root.querySelectorAll(selector).forEach((el) => {
    const key = el.getAttribute(attr) || (fallbackAttr ? el.getAttribute(fallbackAttr) : null);
    const val = resolverValorI18n(dicts, lang, key);
    if (val) el.setAttribute(targetAttr, val);
  });
}

export function aplicarTraduccionesDOM(dicts: MapaDiccionariosI18n, lang: CodigoIdioma, root: ParentNode): void {
  respaldarTextosEspanolDesdeDOM(dicts, root);
  if (typeof document !== 'undefined' && root === document && document.documentElement) {
    document.documentElement.lang = lang;
  }
  aplicarTextosFijosDOM(dicts, lang);

  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const val = resolverValorI18n(dicts, lang, el.getAttribute('data-i18n'));
    if (!val) return;
    if (el.querySelector(':scope > svg') !== null && !val.includes('<svg')) {
      aplicarTraduccionConSvg(el, val);
    } else {
      aplicarContenidoI18nSeguro(el, val);
    }
  });

  aplicarAtributoI18n(dicts, lang, root, '[data-i18n-placeholder], [data-i18n-ph]', 'data-i18n-placeholder', 'data-i18n-ph');
  aplicarAtributoI18n(dicts, lang, root, '[data-i18n-title]', 'data-i18n-title');
  aplicarAtributoI18n(dicts, lang, root, '[data-i18n-aria-label]', 'data-i18n-aria-label');
}
