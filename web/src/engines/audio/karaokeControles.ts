import {
  cargarPaginaAudioLegacy,
  dibujarCortesEnCanvasAudioLegacy,
  esPrivacidadActivaAudio,
  esVozOnlineRestringidaLegacy,
  leerEstadoPausaYContextoLegacy,
  leerIdsVocesPythonLocalesLegacy,
  leerVozInicialLecturaLegacy,
  limpiarCapaTextoSoloLecturaAudioLegacy,
  mostrarOverlayCargaAudioLegacy,
  notificarToastOEstadoAudioLegacy,
  toggleCapturaCorteAudioLegacy,
  traducirI18nAudioLegacy,
  } from '../../core/runtime/audioRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { $modoLectura } from '../../store';
import { esVozLocalSegura } from './karaokePure';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PATH_PAUSA =
  'M15 6C15 6 15.5 9 15.5 12C15.5 15 15 18 15 18M9 6C9 6 8.5 9 8.5 12C8.5 15 9 18 9 18';
const PATH_PLAY =
  'M21.4086 9.35258C23.5305 10.5065 23.5305 13.4935 21.4086 14.6474L8.59662 21.6145C6.53435 22.736 4 21.2763 4 18.9671L4 5.0329C4 2.72368 6.53435 1.26402 8.59661 2.38548L21.4086 9.35258Z';

export function notificarBloqueoSoloLectura(): void {
  const msg = traducirI18nAudioLegacy(
    'msg-solo-lectura-activo',
    'Modo Solo Lectura activo (sin voz).'
  );
  notificarToastOEstadoAudioLegacy(msg);
}

export type ModoLectura = 'libro' | 'sin_lectura' | 'comic';

interface OpcionesModoLectura {
  silencioso?: boolean;
  persistirPreferencia?: boolean;
  direccionComic?: 'ltr' | 'rtl';
  detenerLecturaFn?: (resetUI?: boolean) => void;
}

let modoLecturaActual: ModoLectura = 'libro';
let modoLecturaPreferido: 'libro' | 'sin_lectura' = 'libro';
let direccionComicActual: 'ltr' | 'rtl' = 'ltr';

export function obtenerModoLectura(): ModoLectura {
  return modoLecturaActual;
}

export function obtenerModoLecturaPreferido(): 'libro' | 'sin_lectura' {
  return modoLecturaPreferido;
}

export function obtenerDireccionComic(): 'ltr' | 'rtl' {
  return direccionComicActual;
}

export function alternarDireccionComicUI(detenerLecturaFn?: (resetUI?: boolean) => void): void {
  const nueva: 'ltr' | 'rtl' = direccionComicActual === 'ltr' ? 'rtl' : 'ltr';
  establecerModoLecturaUI('comic', {
    silencioso: false,
    persistirPreferencia: false,
    direccionComic: nueva,
    detenerLecturaFn,
  });
}

export function siguienteModoLectura(): ModoLectura {
  if (modoLecturaActual === 'libro') return 'sin_lectura';
  if (modoLecturaActual === 'sin_lectura') return 'comic';
  return 'libro';
}

import { esTutorialActivoLegacy } from '../../core/runtime/uiRuntimeHelpers';

function sincronizarModoLecturaBackend(modo: ModoLectura, direccion?: 'ltr' | 'rtl'): void {
  if (esTutorialActivoLegacy()) return;
  const fn = typeof window !== 'undefined' ? window.eel?.establecer_modo_lectura : undefined;
  if (typeof fn === 'function') {
    void Promise.resolve(fn(modo, modo === 'comic' ? (direccion || direccionComicActual) : null)()).catch(() => undefined);
  }
}

const MODO_LECTURA_LABEL: Record<ModoLectura, { clave: string; fallback: string }> = {
  sin_lectura: { clave: 'btn-sin-lectura', fallback: 'Sin lectura' },
  comic: { clave: 'btn-modo-comic', fallback: 'Cómic' },
  libro: { clave: 'btn-modo-libro', fallback: 'Libro' },
};

function actualizarIconosSoloLectura(btn: HTMLElement, modo: ModoLectura): void {
  const esSinLectura = modo === 'sin_lectura';
  const esComic = modo === 'comic';
  btn.classList.toggle('activo', esSinLectura);
  btn.classList.toggle('modo-comic', esComic);
  btn.dataset.modoLectura = modo;
  btn.setAttribute('aria-pressed', String(esSinLectura || esComic));

  const iconOn = btn.querySelector('.icon-voz-on');
  const iconOff = btn.querySelector('.icon-voz-off');
  if (iconOn instanceof Element) {
    (iconOn as HTMLElement | SVGElement).style.display = (esSinLectura || esComic) ? 'none' : 'inline-block';
  }
  if (iconOff instanceof Element) {
    (iconOff as HTMLElement | SVGElement).style.display = esSinLectura ? 'inline-block' : 'none';
  }

  const { clave, fallback } = MODO_LECTURA_LABEL[modo];
  const span = btn.querySelector('span[data-i18n]');
  if (span instanceof HTMLElement) {
    span.setAttribute('data-i18n', clave);
    span.textContent = traducirI18nAudioLegacy(clave, fallback);
  }
}

function sincronizarBotonesComic(modo: ModoLectura): void {
  const esComic = modo === 'comic';
  document.body.classList.toggle('modo-comic-activo', esComic);
  const subdock = document.getElementById('zen-comic-subdock');
  if (subdock) {
    subdock.classList.toggle('activo', esComic);
  }
  const btnDir = document.getElementById('btn-direccion-comic');
  if (btnDir) {
    btnDir.style.display = esComic ? 'inline-flex' : 'none';
    btnDir.textContent = direccionComicActual === 'rtl' ? '← Manga' : 'Cómic →';
    btnDir.dataset.direccion = direccionComicActual;
  }
  const btnSecuencia = document.getElementById('btn-reproducir-secuencia');
  if (btnSecuencia) {
    btnSecuencia.classList.toggle('oculto-modo', !esComic);
    btnSecuencia.style.display = esComic ? 'inline-flex' : 'none';
  }
  const btnEditar = document.getElementById('btn-editar-vinietas');
  if (btnEditar) {
    btnEditar.classList.toggle('oculto-modo', !esComic);
    btnEditar.style.display = esComic ? 'inline-flex' : 'none';
  }
}

function sincronizarUIBotonSoloLectura(modo: ModoLectura): void {
  if (typeof document === 'undefined') return;
  const ocultarLimites = modo !== 'libro';
  const btn = document.getElementById('btn-solo-lectura');
  if (btn) actualizarIconosSoloLectura(btn, modo);
  sincronizarBotonesComic(modo);
  const boxLimites = document.getElementById('box-limites-toolbar');
  if (boxLimites) {
    boxLimites.style.opacity = ocultarLimites ? '0.4' : '';
    boxLimites.style.pointerEvents = ocultarLimites ? 'none' : '';
  }
  document
    .querySelectorAll('.linea-corte-v, .linea-limite-h, #capa-cortes-v, #capa-limites-h')
    .forEach((el) => {
      if (el instanceof HTMLElement) el.style.display = ocultarLimites ? 'none' : '';
    });
}

function puedeRecargarPaginaSoloLectura(silencioso: boolean): boolean {
  if (silencioso) return false;
  const { rutaPDFActual, paginaActual } = leerEstadoPausaYContextoLegacy();
  return Boolean(rutaPDFActual) && Number.isFinite(paginaActual);
}

function actualizarVisibilidadCapaKaraoke(esSinLectura: boolean): void {
  if (typeof document === 'undefined') return;
  const capaKaraoke = document.getElementById('capa-karaoke');
  if (capaKaraoke) capaKaraoke.style.display = esSinLectura ? 'none' : '';
}

function aplicarTransicionSoloLectura(
  modo: ModoLectura,
  silencioso: boolean,
  detenerLecturaFn?: (resetUI?: boolean) => void
): void {
  const esSinLectura = modo === 'sin_lectura';
  actualizarVisibilidadCapaKaraoke(esSinLectura);
  const { capturandoCorte, paginaActual } = leerEstadoPausaYContextoLegacy();
  if (esSinLectura) {
    if (capturandoCorte) toggleCapturaCorteAudioLegacy(false);
    detenerLecturaFn?.(true);
    if (puedeRecargarPaginaSoloLectura(silencioso)) void cargarPaginaAudioLegacy(paginaActual);
    return;
  }
  limpiarCapaTextoSoloLecturaAudioLegacy();
  if (!silencioso && modo === 'libro') dibujarCortesEnCanvasAudioLegacy();
  if (puedeRecargarPaginaSoloLectura(silencioso)) {
    mostrarOverlayCargaAudioLegacy(true);
    Promise.resolve(cargarPaginaAudioLegacy(paginaActual)).finally(() => {
      mostrarOverlayCargaAudioLegacy(false);
    });
  }
}

export function establecerModoLecturaUI(
  modo: ModoLectura,
  opciones: OpcionesModoLectura = {}
): void {
  const silencioso = Boolean(opciones.silencioso);
  const persistirPref = opciones.persistirPreferencia !== false;
  modoLecturaActual = modo;
  $modoLectura.set(modo);
  if (persistirPref && (modo === 'libro' || modo === 'sin_lectura')) {
    modoLecturaPreferido = modo;
  }
  if (opciones.direccionComic) {
    direccionComicActual = opciones.direccionComic;
  }
  const esSinLectura = modo === 'sin_lectura';
  sincronizarEstadoEngine({ modoSoloLecturaActivo: esSinLectura });
  sincronizarUIBotonSoloLectura(modo);
  sincronizarModoLecturaBackend(modo, opciones.direccionComic);
  aplicarTransicionSoloLectura(modo, silencioso, opciones.detenerLecturaFn);
  if (!silencioso && esSinLectura) notificarBloqueoSoloLectura();
}

export function toggleModoSoloLectura(
  activo: boolean,
  silencioso = false,
  detenerLecturaFn?: (resetUI?: boolean) => void
): void {
  establecerModoLecturaUI(activo ? 'sin_lectura' : 'libro', {
    silencioso,
    persistirPreferencia: true,
    detenerLecturaFn,
  });
}

function buscarPrimeraVozLocalEnSelect(sel: HTMLSelectElement | null): string | null {
  if (!sel) return null;
  const opt = Array.from(sel.options).find((o) => {
    const vl = (o.value || '').toLowerCase();
    const tl = (o.text || '').toLowerCase();
    return !tl.includes('online') && !tl.includes('natural') && esVozLocalSegura(vl);
  });
  return opt?.value || null;
}

function esVozRestringidaParaPrivacidad(vozId: string): boolean {
  const flagLegacy = esVozOnlineRestringidaLegacy(vozId);
  return flagLegacy !== null ? flagLegacy : !esVozLocalSegura(vozId);
}

function aplicarVozSeguraEnSelect(sel: HTMLSelectElement | null, vozSegura: string): void {
  if (sel && Array.from(sel.options).some((o) => o.value === vozSegura)) {
    sel.value = vozSegura;
  }
  sincronizarEstadoEngine({
    vozIntencionUsuario: vozSegura,
    vozPredeterminada: vozSegura,
  });
}

export function resolverVozSeguraParaLectura(vozForzada?: string | null): string {
  const vozFinal = leerVozInicialLecturaLegacy(vozForzada);
  if (!esPrivacidadActivaAudio() || !esVozRestringidaParaPrivacidad(vozFinal)) {
    return vozFinal;
  }
  const sel = typeof document !== 'undefined'
    ? (document.getElementById('selector-voz-live') as HTMLSelectElement | null)
    : null;
  const vozSegura =
    buscarPrimeraVozLocalEnSelect(sel) ??
    leerIdsVocesPythonLocalesLegacy().find(esVozLocalSegura) ??
    null;
  if (!vozSegura) return vozFinal;
  aplicarVozSeguraEnSelect(sel, vozSegura);
  return vozSegura;
}

export function copiarTexto(): void {
  const { palabraContextual, palabraHover } = leerEstadoPausaYContextoLegacy();
  const palabra = palabraContextual || palabraHover;
  if (palabra?.texto && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(palabra.texto);
  }
  if (typeof document !== 'undefined') {
    const menu = document.getElementById('menu-contextual');
    if (menu) menu.style.display = 'none';
  }
}

export function limpiarTexto(texto: string): string {
  return String(texto ?? '').trim();
}

function crearIconoBotonPlay(isLeyendo: boolean): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('class', 'svg-icon');

  const g = document.createElementNS(SVG_NS, 'g');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', isLeyendo ? PATH_PAUSA : PATH_PLAY);
  if (isLeyendo) {
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
  } else {
    path.setAttribute('fill', 'currentColor');
  }
  g.appendChild(path);
  svg.appendChild(g);
  return svg;
}

export function actualizarBotonPlayPause(isLeyendo: boolean): void {
  if (typeof document === 'undefined') return;
  const btnPlay = document.getElementById('btn-play');
  if (!btnPlay) return;
  if (typeof document.createElementNS === 'function' && typeof btnPlay.replaceChildren === 'function') {
    btnPlay.replaceChildren(crearIconoBotonPlay(isLeyendo));
  }
  btnPlay.title = isLeyendo ? 'Pausa' : 'Leer';
}
