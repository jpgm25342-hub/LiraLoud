export interface KaraokeSpanIA {
  el: HTMLSpanElement;
  texto: string;
  globalIdx?: number;
}

export interface BloqueLegibleIA {
  el: HTMLElement;
  textoLimpio: string;
  oraciones: string[];
  spans: KaraokeSpanIA[];
}

export interface LiraAIAudioState {
  activo: boolean;
  sesionLocal: number;
  contenedorPrincipal: HTMLElement | null;
  btnId: string | null;
  bloques: BloqueLegibleIA[];
  idxBloque: number;
  idxOracion: number;
  cursorPalabraEnBloque: number;
  spansFraseActual: KaraokeSpanIA[];
  ultimoIdxPalabraFrase: number;
  esSoloSeleccion: boolean;
}

export interface PartituraPalabraIA {
  vIdx?: number;
  e?: number;
}

export interface LiraAudioEngineHooks {
  mostrarToast: (mensaje: string, tipo?: string) => void;
  mostrarAlerta: (mensaje: string, tipo?: string) => void;
  hablarTexto: (texto: string, onEnd: () => void) => boolean;
  detenerLectura: (resetUI: boolean) => void;
  esSoloLectura: () => boolean;
  notificarSoloLectura: () => void;
  obtenerPartituraActual: () => PartituraPalabraIA[];
  obtenerTextoMensaje: (msgId: string) => string | null;
  onEstadoChange: (estado: LiraAIAudioState) => void;
}

export function crearEstadoAudioIAInicial(): LiraAIAudioState {
  return {
    activo: false,
    sesionLocal: 0,
    contenedorPrincipal: null,
    btnId: null,
    bloques: [],
    idxBloque: 0,
    idxOracion: 0,
    cursorPalabraEnBloque: 0,
    spansFraseActual: [],
    ultimoIdxPalabraFrase: -1,
    esSoloSeleccion: false,
  };
}

export function limpiarPalabraKaraoke(token: string): string {
  return token.toLowerCase().replace(/[^\wáéíóúñü]/gi, '');
}

export function extraerTextoLimpioParaLectura(textoMarkdown: string): string {
  if (!textoMarkdown) return '';
  return String(textoMarkdown)
    .replace(
      /\[(?:P&aacute;g\.|P&aacute;gina|P&aacute;gs\.|P&Aacute;G\.|P&Aacute;GINA|P&Aacute;GS\.|Pag\.|Pagina|Pags\.|Pág\.|Página|Págs\.|Fragmento|Sección|Secci&oacute;n|Ref\.)\s*[\d\-,\s]+\]/gi,
      ''
    )
    .replace(/```[\s\S]*?```/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\r\n|\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function segmentarTextoEnOracionesIA(textoLimpio: string): string[] {
  if (!textoLimpio) return [];
  const fragmentos: string[] = [];
  const lineas = textoLimpio.split(/\n+/);

  for (const linea of lineas) {
    const l = linea.trim();
    if (!l) continue;
    const matches = l.match(/[^.!?:]+[.!?:]+(?=\s|$)|[^.!?:]+$/g);
    if (!matches) {
      fragmentos.push(l);
      continue;
    }
    for (const m of matches) {
      const mTrim = m.trim();
      if (mTrim.length > 0) fragmentos.push(mTrim);
    }
  }
  return fragmentos.filter((s) => s.length > 1);
}

function crearFragmentoTextoKaraoke(
  texto: string,
  estado: { idx: number; spans: KaraokeSpanIA[] }
): DocumentFragment {
  const tokens = texto.split(/(\s+)/);
  const fragmento = document.createDocumentFragment();
  for (const token of tokens) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      fragmento.appendChild(document.createTextNode(token));
      continue;
    }
    const span = document.createElement('span');
    span.className = 'ia-k-palabra';
    span.textContent = token;
    span.setAttribute('data-k-idx', String(estado.idx));
    estado.spans.push({
      el: span,
      texto: limpiarPalabraKaraoke(token),
      globalIdx: estado.idx,
    });
    estado.idx += 1;
    fragmento.appendChild(span);
  }
  return fragmento;
}

function esNodoIgnoradoKaraoke(nodo: Element): boolean {
  return (
    nodo.classList.contains('ia-msg-acciones') ||
    nodo.classList.contains('ia-fuentes-box') ||
    nodo.tagName === 'BUTTON' ||
    nodo.tagName === 'SVG'
  );
}

function recorrerNodosKaraoke(
  nodo: Node,
  estado: { idx: number; spans: KaraokeSpanIA[] }
): void {
  if (nodo.nodeType === Node.TEXT_NODE) {
    const texto = nodo.textContent || '';
    if (!texto.trim() || !nodo.parentNode) return;
    nodo.parentNode.replaceChild(crearFragmentoTextoKaraoke(texto, estado), nodo);
    return;
  }
  if (nodo.nodeType === Node.ELEMENT_NODE) {
    if (esNodoIgnoradoKaraoke(nodo as Element)) return;
    for (const hijo of Array.from(nodo.childNodes)) {
      recorrerNodosKaraoke(hijo, estado);
    }
  }
}

export function envolverPalabrasKaraokeIA(
  elementoContenedor: HTMLElement | null
): KaraokeSpanIA[] {
  if (!elementoContenedor) return [];
  if (!elementoContenedor.getAttribute('data-k-orig-html')) {
    elementoContenedor.setAttribute(
      'data-k-orig-html',
      elementoContenedor.innerHTML
    );
  }
  const estado = { idx: 0, spans: [] as KaraokeSpanIA[] };
  recorrerNodosKaraoke(elementoContenedor, estado);
  return estado.spans;
}

const SELECTOR_BLOQUE_LEGIBLE =
  '.ia-bloque-texto, p, li, h1, h2, h3, h4, blockquote';

function esElementoBloqueElegible(
  el: Element,
  contenedor: HTMLElement
): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.closest('.ia-msg-acciones, .ia-fuentes-box, button')) return false;
  const parent = el.parentElement?.closest(SELECTOR_BLOQUE_LEGIBLE);
  if (parent && contenedor.contains(parent)) return false;
  return el.innerText.trim().length > 0;
}

function convertirElementoABloque(el: HTMLElement): BloqueLegibleIA {
  const textoLimpio = extraerTextoLimpioParaLectura(el.innerText);
  const oraciones = segmentarTextoEnOracionesIA(textoLimpio);
  const spans = Array.from(el.querySelectorAll('.ia-k-palabra'))
    .filter((s): s is HTMLSpanElement => s instanceof HTMLSpanElement)
    .map((span) => ({
      el: span,
      texto: limpiarPalabraKaraoke(span.textContent || ''),
    }));
  return { el, textoLimpio, oraciones, spans };
}

export function extraerBloquesLegiblesIA(
  contenedor: HTMLElement
): BloqueLegibleIA[] {
  const candidatos = Array.from(
    contenedor.querySelectorAll(SELECTOR_BLOQUE_LEGIBLE)
  ).filter((el) => esElementoBloqueElegible(el, contenedor));

  const nodos: HTMLElement[] =
    candidatos.length > 0 ? candidatos : [contenedor];
  return nodos
    .map(convertirElementoABloque)
    .filter((b) => b.oraciones.length > 0);
}

function aplicarTextoBotonLectura(
  btn: HTMLElement,
  icono: string,
  etiqueta: string
): void {
  const icon = btn.querySelector('.ia-btn-icon');
  const txt = btn.querySelector('.ia-btn-texto');
  if (icon instanceof HTMLElement) icon.innerText = icono;
  if (txt instanceof HTMLElement) txt.innerText = etiqueta;
  if (!icon && !txt) btn.innerText = `${icono} ${etiqueta}`;
}

export function actualizarBotonLecturaIA(
  btnId: string | null,
  isPlaying: boolean
): void {
  if (!btnId) return;
  const btn = document.getElementById(btnId);
  if (!btn) return;
  if (isPlaying) {
    btn.classList.add('ia-btn-reading');
    aplicarTextoBotonLectura(btn, '⏹️', 'Detener');
  } else {
    btn.classList.remove('ia-btn-reading');
    aplicarTextoBotonLectura(btn, '🔊', 'Escuchar');
  }
}

export function restaurarBotonesLecturaIAClase(): void {
  document.querySelectorAll('.ia-btn-reading').forEach((b) => {
    b.classList.remove('ia-btn-reading');
    if (b instanceof HTMLElement) {
      aplicarTextoBotonLectura(b, '🔊', 'Escuchar');
    }
  });
}
