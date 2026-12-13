import {
  leerEstadoVisorPdfLegacy,
  leerSnippetMapaLegacy,
  limpiarResaltadoBusquedaLegacy,
  limpiarTextoEmojiLegacy,
  mostrarToastExternoLegacy,
  navegarPaginaVisorLegacy,
} from '../../core/runtime/liraAIRuntime';
import {
  aplicarResaltadoBusquedaLegacy,
  sincronizarSnippetMapLegacy,
} from '../../core/runtime/uiRuntimeOps';

let toastLocalTimer: ReturnType<typeof setTimeout> | null = null;

export function registrarSnippetCitaIA(texto: string): string {
  return sincronizarSnippetMapLegacy(String(texto || ''));
}

function esElementoCitaOButton(nodo: Element): boolean {
  return nodo.matches('.ia-cite-badge, button');
}

function textoDeNodoWalker(
  nodo: Node,
  walker: TreeWalker
): { texto: string; saltarSubarbol: boolean } {
  if (nodo.nodeType === Node.ELEMENT_NODE && nodo instanceof Element) {
    if (esElementoCitaOButton(nodo)) return { texto: '', saltarSubarbol: true };
    return {
      texto: nodo.tagName === 'BR' ? '\n' : '',
      saltarSubarbol: false,
    };
  }
  const enBoton = nodo.parentElement?.closest('.ia-cite-badge, button');
  if (nodo.nodeType === Node.TEXT_NODE && !enBoton) {
    return { texto: nodo.nodeValue || '', saltarSubarbol: false };
  }
  void walker;
  return { texto: '', saltarSubarbol: false };
}

function acumularTextoPrevioNodo(blk: Element, btnEl: HTMLElement): string {
  let textoPrevio = '';
  const walker = document.createTreeWalker(
    blk,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  let nodo = walker.nextNode();
  while (nodo && nodo !== btnEl) {
    const paso = textoDeNodoWalker(nodo, walker);
    textoPrevio += paso.texto;
    nodo = paso.saltarSubarbol
      ? walker.nextSibling() || walker.nextNode()
      : walker.nextNode();
  }
  return textoPrevio;
}

function extraerTextoPrevioBadgeCita(btnEl: HTMLElement | null): string {
  if (!btnEl || typeof btnEl.closest !== 'function') return '';
  const blk = btnEl.closest('li, p, blockquote, div');
  if (!blk) return '';

  let textoPrevio = '';
  try {
    textoPrevio = acumularTextoPrevioNodo(blk, btnEl);
  } catch {
    return '';
  }

  const limpioPrev = textoPrevio.replace(/[ \t]+/g, ' ').trim();
  const esPrefijoMeta =
    /^(?:📍|❓|Fuentes verificadas|Fragmentos consultados|Pregunta:)/i.test(
      limpioPrev
    );
  if (!limpioPrev || esPrefijoMeta) return '';

  const partes = limpioPrev.split(/(?:[.?!]\s+|\n+)/);
  const ultima = (partes[partes.length - 1] || limpioPrev).trim();
  return ultima.length >= 15 ? ultima : limpioPrev;
}

function extraerTargetYCoordenadas(res: Record<string, unknown>): number {
  if (Array.isArray(res.bbox) && typeof res.bbox[1] === 'number') {
    return res.bbox[1];
  }
  if (
    Array.isArray(res.rects) &&
    Array.isArray(res.rects[0]) &&
    typeof res.rects[0][1] === 'number'
  ) {
    return res.rects[0][1];
  }
  if (Array.isArray(res.coords) && typeof res.coords[1] === 'number') {
    return res.coords[1];
  }
  return 0;
}

function desplazarVisorHaciaFuente(
  res: Record<string, unknown>,
  pagObjetivoReal: number
): void {
  const { paginaActual, factorZoom, cssZoom } = leerEstadoVisorPdfLegacy();
  if (typeof paginaActual === 'number' && paginaActual !== pagObjetivoReal) {
    return;
  }

  const targetY = extraerTargetYCoordenadas(res);
  const visor =
    document.getElementById('visor-container') ||
    document.querySelector('.contenedor-visor') ||
    document.getElementById('contenedor-canvas');
  if (visor) {
    visor.scrollTo({
      top: Math.max(0, targetY * factorZoom * cssZoom - 120),
      behavior: 'smooth',
    });
  }
}

function iaFuenteAunVigente(docObjetivo: string): boolean {
  const modalIA = document.getElementById('modal-ia');
  const iaCerrado = modalIA && modalIA.style.display === 'none';
  const { rutaPDFActual } = leerEstadoVisorPdfLegacy();
  return !iaCerrado && (!rutaPDFActual || rutaPDFActual === docObjetivo);
}

function resolverPaginaObjetivo(res: Record<string, unknown>, fallback: number): number {
  const raw = res.pagina;
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
}

function obtenerRectsCoordenadas(res: unknown): unknown | null {
  if (typeof res !== 'object' || res === null) return null;
  const obj = res as Record<string, unknown>;
  if (!obj.exito) return null;
  if (obj.rects) return obj.rects;
  return obj.coords ? [obj.coords] : null;
}

async function buscarYResaltarCoordenadasFuente(
  numPag: number,
  numPagFin: number | null,
  snippetReal: string,
  textoAfirmacion: string,
  docObjetivo: string
): Promise<void> {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.rag_buscar_coordenadas_fuente;
  if (typeof rpc !== 'function') return;

  const res = await rpc(numPag, snippetReal, numPagFin, textoAfirmacion)();
  const rects = obtenerRectsCoordenadas(res);
  if (!rects || !iaFuenteAunVigente(docObjetivo)) return;

  const resObj = res as Record<string, unknown>;
  const pagReal = resolverPaginaObjetivo(resObj, numPag);
  const pagObjetivoReal = pagReal - 1;
  await navegarPaginaVisorLegacy(pagReal, pagObjetivoReal);
  const { paginaActual } = leerEstadoVisorPdfLegacy();
  if (typeof paginaActual === 'number' && paginaActual !== pagObjetivoReal) {
    return;
  }

  aplicarResaltadoBusquedaLegacy(rects, resObj.bbox ?? null, pagObjetivoReal);
  setTimeout(() => desplazarVisorHaciaFuente(resObj, pagObjetivoReal), 100);
}

function normalizarEnteroOpcional(valor: number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  const parsed = Number.parseInt(String(valor), 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export async function liraNavegarYResaltarFuente(
  pagina: number,
  textoSnippet: string,
  btnEl: HTMLElement | null = null,
  paginaFin: number | null = null
): Promise<void> {
  const numPag = normalizarEnteroOpcional(pagina);
  if (!numPag) return;

  const numPagFin = normalizarEnteroOpcional(paginaFin);
  const { rutaPDFActual } = leerEstadoVisorPdfLegacy();
  const snippetReal = leerSnippetMapaLegacy(textoSnippet) ?? (textoSnippet || '');
  const textoAfirmacion = snippetReal ? '' : extraerTextoPrevioBadgeCita(btnEl);

  mostrarToastLira(`Saltando a Página ${numPag} del PDF...`, 'objetivo');
  const cambioPag = await navegarPaginaVisorLegacy(numPag, numPag - 1);
  if (!cambioPag) limpiarResaltadoBusquedaLegacy(true);

  try {
    await buscarYResaltarCoordenadasFuente(
      numPag,
      numPagFin,
      snippetReal,
      textoAfirmacion,
      rutaPDFActual
    );
  } catch (err) {
    console.warn('⚠️ [LiraAI] No se pudieron obtener coordenadas del fragmento:', err);
  }
}

export function mostrarToastLira(mensaje: string, icono?: string): void {
  if (mostrarToastExternoLegacy(mensaje, icono)) return;
  let toast = document.getElementById('ia-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'ia-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = limpiarTextoEmojiLegacy(mensaje);
  toast.classList.add('visible');

  if (toastLocalTimer) clearTimeout(toastLocalTimer);
  toastLocalTimer = setTimeout(() => {
    toast?.classList.remove('visible');
    toastLocalTimer = null;
  }, 2800);
}
