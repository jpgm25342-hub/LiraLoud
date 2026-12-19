import {
  esSubtituloAudioDirectoLegacy, leerPaginaActualLegacy, leerPartituraActualLegacy,
  leerSubtituloPalabrasActualesLegacy, leerUltimoIdxSubtituloKaraokeLegacy, liraAlertLegacy,
} from '../../core/runtime/configRuntime';
import {
  sincronizarSubtituloPalabrasLegacy, sincronizarUltimoIdxSubtituloLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { guardarAjustesParciales } from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { notificarBloqueoPrivacidad, validarCambioMotorTraduccion } from './configPrivacidadStore';
import { abrirConfiguracionEnTab } from './configRendimientoStore';
import {
  $estadoRendimiento, $estadoTraduccion, asegurarAjustesHidratadosConfig,
  estaPrivacidadActivaConfig, normalizarTraduccionModo, normalizarTraduccionMotor,
} from './configState';
import type { EstadoTraduccionConfig, SubtituloPalabraAudio } from './types';

function clampearRango(raw: string | number | undefined, min: number, max: number, def: number): number {
  const num = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : def;
}
function setInputOrSelectVal(id: string, val: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.value = val;
}
function setCheckboxVal(id: string, checked: boolean): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) el.checked = checked;
}
function leerValorSelect(id: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id);
  if (el instanceof HTMLSelectElement && !el.closest('[data-v3-tab]') && el.value) {
    return el.value;
  }
  return fallback;
}
function leerValorInputDOM(id: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement && !el.closest('[data-v3-tab]') ? el.value : undefined;
}
function leerCheckDOM(id: string, defecto: boolean): boolean {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement && !el.closest('[data-v3-tab]') ? el.checked : defecto;
}

export function toggleMenuTraduccion(activo: boolean): boolean {
  const flag = Boolean(activo);
  if (typeof document !== 'undefined') {
    const panel = document.getElementById('panel-ajustes-traduccion');
    if (panel instanceof HTMLElement && !panel.closest('[data-v3-tab]')) {
      panel.style.display = flag ? 'block' : 'none';
    }
    setCheckboxVal('zen-chk-traduccion-activa', flag);
    setCheckboxVal('main-chk-traduccion-activa', flag);
  }
  $estadoTraduccion.set({ ...$estadoTraduccion.get(), activa: flag });
  actualizarVisibilidadBtnTraduccion();
  return flag;
}

export function abrirConfiguracionTraduccion(): void {
  abrirConfiguracionEnTab('tab-karaoke');
  if (typeof document === 'undefined') return;
  setTimeout(() => {
    const panel = document.getElementById('panel-ajustes-traduccion');
    if (!(panel instanceof HTMLElement)) return;
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const originalShadow = panel.style.boxShadow;
    panel.style.boxShadow = '0 0 15px var(--ui-accent-warm)';
    setTimeout(() => { panel.style.boxShadow = originalShadow; }, 1500);
  }, 300);
}

export function actualizarVisibilidadBtnTraduccion(): void {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-traduccion');
  if (!(btn instanceof HTMLElement)) return;
  const activa = leerCheckDOM('chk-traduccion-activa', $estadoTraduccion.get().activa);
  btn.style.background = activa ? 'var(--ui-active-bg)' : '';
  btn.style.color = activa ? 'var(--ui-active-ink)' : '';
}

function aplicarEstilosSubtituloDOM(lineHeight: string, wordGap: string): void {
  if (typeof document === 'undefined') return;
  const lblLH = document.getElementById('val-sub-lineheight');
  if (lblLH && !lblLH.closest('[data-v3-tab]')) lblLH.textContent = lineHeight;
  const lblWG = document.getElementById('val-sub-wordgap');
  if (lblWG && !lblWG.closest('[data-v3-tab]')) lblWG.textContent = wordGap;
  const cuerpo = document.getElementById('subtitulo-texto-traducido');
  if (cuerpo instanceof HTMLElement) {
    cuerpo.style.lineHeight = lineHeight;
    cuerpo.style.gap = `0px ${wordGap}`;
  }
}

export function aplicarSubtituloEspaciado(): { lineHeight: string; wordGap: string } {
  const actual = $estadoTraduccion.get();
  const rawLH = leerValorInputDOM('rng-sub-lineheight') ?? actual.subLineHeight;
  const rawWG = leerValorInputDOM('rng-sub-wordgap') ?? actual.subWordGap;
  const lineHeightNum = clampearRango(rawLH, 10, 20, 12);
  const wordGapNum = clampearRango(rawWG, 0, 12, 2);
  const lineHeight = (lineHeightNum / 10).toFixed(1);
  const wordGap = `${wordGapNum}px`;

  aplicarEstilosSubtituloDOM(lineHeight, wordGap);
  $estadoTraduccion.set({ ...actual, subLineHeight: lineHeightNum, subWordGap: wordGapNum });
  return { lineHeight, wordGap };
}

export function actualizarSubtituloEspaciado(
  parcial: Partial<Pick<EstadoTraduccionConfig, 'subLineHeight' | 'subWordGap'>>,
  persistir = false
): void {
  const actual = $estadoTraduccion.get();
  const subLineHeight = clampearRango(parcial.subLineHeight ?? actual.subLineHeight, 10, 20, 12);
  const subWordGap = clampearRango(parcial.subWordGap ?? actual.subWordGap, 0, 12, 2);
  $estadoTraduccion.set({ ...actual, subLineHeight, subWordGap });
  aplicarEstilosSubtituloDOM((subLineHeight / 10).toFixed(1), `${subWordGap}px`);
  if (!persistir) return;
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ sub_lineheight: subLineHeight, sub_wordgap: subWordGap });
  })();
}

function crearSpanSubtituloPalabra(palabra: string, idx: number): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = 'sub-palabra';
  span.id = `sub-palabra-${idx}`;
  span.dataset.idx = String(idx);
  span.textContent = palabra;
  return span;
}

export function mostrarSubtituloTraduccion(texto: string, origen = 'AUTO', destino = 'ES'): void {
  if (typeof document === 'undefined') return;
  const flotante = document.getElementById('subtitulo-traduccion-flotante');
  const txtCuerpo = document.getElementById('subtitulo-texto-traducido');
  if (!(flotante instanceof HTMLElement) || !(txtCuerpo instanceof HTMLElement)) return;

  sincronizarSubtituloPalabrasLegacy([], -1);
  const textoStr = String(texto || '').trim();
  if (!textoStr) {
    txtCuerpo.textContent = '...';
    return;
  }
  const spans = textoStr.split(/\s+/).filter((w) => w.length > 0).map(crearSpanSubtituloPalabra);
  txtCuerpo.replaceChildren(...spans);
  sincronizarSubtituloPalabrasLegacy(spans, -1);

  const tagIdiomas = document.getElementById('subtitulo-idiomas-tag');
  if (tagIdiomas) tagIdiomas.textContent = `${(origen || 'AUTO').toUpperCase()} ➔ ${(destino || 'ES').toUpperCase()}`;
  flotante.style.display = 'block';
  aplicarSubtituloEspaciado();
}

function calcularIndiceDesdePartitura(
  tiempoAudioActual: number, pAudio: SubtituloPalabraAudio | null | undefined, totalSubPalabras: number
): number {
  const partitura = leerPartituraActualLegacy();
  if (esSubtituloAudioDirectoLegacy() && pAudio && pAudio.vIdx !== undefined) {
    return Math.min(totalSubPalabras - 1, Math.max(0, pAudio.vIdx));
  }
  const ultima = partitura[partitura.length - 1];
  const durTotal = ultima && typeof ultima.e === 'number' && ultima.e > 0 ? ultima.e : 1.0;
  const progresoRel = Math.max(0, Math.min(1, tiempoAudioActual / durTotal));
  return Math.min(totalSubPalabras - 1, Math.floor(progresoRel * totalSubPalabras));
}

function calcularIndiceSubtituloObjetivo(
  tiempoAudioActual: number, pAudio: SubtituloPalabraAudio | null | undefined, pIdx: number, totalSubPalabras: number
): number {
  if (leerPartituraActualLegacy().length > 0) return calcularIndiceDesdePartitura(tiempoAudioActual, pAudio, totalSubPalabras);
  return pIdx !== -1 ? Math.min(totalSubPalabras - 1, pIdx) : -1;
}

function pintarClasesSubtituloKaraoke(palabras: HTMLSpanElement[], targetIdx: number): void {
  for (let i = 0; i < palabras.length; i++) {
    const el = palabras[i];
    let clase = 'sub-palabra';
    if (i < targetIdx) clase = 'sub-palabra sub-leida';
    else if (i === targetIdx) clase = 'sub-palabra sub-activa';
    if (el.className !== clase) el.className = clase;
  }
}

export function actualizarKaraokeSubtitulos(
  tiempoAudioActual: number, pAudio?: SubtituloPalabraAudio | null, pIdx = -1
): void {
  if (typeof document === 'undefined') return;
  const flotante = document.getElementById('subtitulo-traduccion-flotante');
  const palabras = leerSubtituloPalabrasActualesLegacy();
  if (!flotante || flotante.style.display === 'none' || palabras.length === 0) return;
  const targetIdx = calcularIndiceSubtituloObjetivo(tiempoAudioActual, pAudio, pIdx, palabras.length);
  if (targetIdx === leerUltimoIdxSubtituloKaraokeLegacy()) return;
  sincronizarUltimoIdxSubtituloLegacy(targetIdx);
  pintarClasesSubtituloKaraoke(palabras, targetIdx);
}

export function cerrarSubtituloTraduccion(): void {
  if (typeof document !== 'undefined') {
    const flotante = document.getElementById('subtitulo-traduccion-flotante');
    if (flotante instanceof HTMLElement) flotante.style.display = 'none';
  }
  sincronizarSubtituloPalabrasLegacy([], -1);
}

export function limpiarSubtitulosTraduccion(): void { cerrarSubtituloTraduccion(); }

export function dispararPretraduccionEntorno(): boolean {
  if (estaPrivacidadActivaConfig() || typeof document === 'undefined' || typeof window === 'undefined') return false;
  const trad = $estadoTraduccion.get();
  const activo =
    leerCheckDOM('chk-pretraducir-paginas', $estadoRendimiento.get().pretraducirPaginas) &&
    leerCheckDOM('chk-traduccion-activa', trad.activa);
  const pag = leerPaginaActualLegacy();
  const rpc = window.eel?.pretraducir_bloque_paginas;
  if (!activo || pag < 0 || typeof rpc !== 'function') return false;
  const origen = leerValorSelect('sel-traduccion-origen', trad.origen);
  const destino = leerValorSelect('sel-traduccion-destino', trad.destino);
  const motor = leerValorSelect('sel-traduccion-motor', trad.motor);
  void rpc(pag, origen, destino, motor, true)();
  return true;
}

export async function limpiarCacheTraduccionFrontend(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.eel?.limpiar_cache_traducciones !== 'function') {
    await liraAlertLegacy('Conexión con el backend no disponible.', 'advertencia');
    return false;
  }
  try {
    const ok = Boolean(await window.eel.limpiar_cache_traducciones()());
    await liraAlertLegacy(
      ok ? 'Caché de traducción eliminada con éxito (Memoria RAM y Disco).' : 'No se pudo vaciar la caché.',
      ok ? 'borrar' : 'advertencia'
    );
    return ok;
  } catch {
    await liraAlertLegacy('Solicitud de limpieza completada.', 'borrar');
    return false;
  }
}

export const limpiarCacheTraduccion = limpiarCacheTraduccionFrontend;

type CampoTraduccionSimple = 'activa' | 'origen' | 'destino' | 'motor' | 'modo';

function aplicarMotorTraduccionSeguro(
  valor: string,
  selectEl?: HTMLSelectElement
): void {
  if (selectEl) {
    validarCambioMotorTraduccion(selectEl);
    return;
  }
  if (estaPrivacidadActivaConfig() && (valor === 'online' || valor === 'hibrido')) {
    $estadoTraduccion.set({ ...$estadoTraduccion.get(), motor: 'offline' });
    notificarBloqueoPrivacidad('traducción en línea');
    return;
  }
  const motor = normalizarTraduccionMotor(valor);
  $estadoTraduccion.set({ ...$estadoTraduccion.get(), motor });
  void persistirParcialTraduccion({ traduccion_motor: motor });
}

async function persistirParcialTraduccion(patch: Partial<AjustesLectura>): Promise<void> {
  await asegurarAjustesHidratadosConfig();
  await guardarAjustesParciales(patch);
}

const MIRROR_TRADUCCION: Readonly<
  Record<'origen' | 'destino' | 'modo', { ids: readonly string[]; ajuste: keyof AjustesLectura }>
> = {
  origen: {
    ids: ['main-sel-traduccion-origen', 'zen-sel-traduccion-origen', 'sel-traduccion-origen'],
    ajuste: 'traduccion_origen',
  },
  destino: {
    ids: ['main-sel-traduccion-destino', 'zen-sel-traduccion-destino', 'sel-traduccion-destino'],
    ajuste: 'traduccion_destino',
  },
  modo: {
    ids: ['main-sel-traduccion-modo', 'zen-sel-traduccion-modo', 'sel-traduccion-modo'],
    ajuste: 'traduccion_modo',
  },
};

export function actualizarCampoTraduccion(
  campo: CampoTraduccionSimple,
  valor: boolean | string,
  selectEl?: HTMLSelectElement
): void {
  if (campo === 'activa') {
    const flag = Boolean(valor);
    toggleMenuTraduccion(flag);
    void persistirParcialTraduccion({ traduccion_activa: flag });
    return;
  }
  if (campo === 'motor') {
    aplicarMotorTraduccionSeguro(String(valor), selectEl);
    return;
  }
  const { ids, ajuste } = MIRROR_TRADUCCION[campo];
  const valNorm = campo === 'modo' ? normalizarTraduccionModo(String(valor)) : String(valor);
  for (const id of ids) setInputOrSelectVal(id, valNorm);
  $estadoTraduccion.set({ ...$estadoTraduccion.get(), [campo]: valNorm });
  void persistirParcialTraduccion({ [ajuste]: valNorm } as Partial<AjustesLectura>);
}

function reflejarSelectsTraduccion(origen: string, destino: string, modo: string): void {
  const pares: ReadonlyArray<['origen' | 'destino' | 'modo', string]> = [
    ['origen', origen],
    ['destino', destino],
    ['modo', modo],
  ];
  for (const [campo, val] of pares) {
    for (const id of MIRROR_TRADUCCION[campo].ids) setInputOrSelectVal(id, val);
  }
}

export function sincronizarTraduccionDesdeAjustes(ajustes: AjustesLectura): void {
  const activa = Boolean(ajustes.traduccion_activa);
  const origen = typeof ajustes.traduccion_origen === 'string' && ajustes.traduccion_origen ? ajustes.traduccion_origen : 'auto';
  const destino = typeof ajustes.traduccion_destino === 'string' && ajustes.traduccion_destino ? ajustes.traduccion_destino : 'es';
  const motorRaw = normalizarTraduccionMotor(String(ajustes.traduccion_motor ?? 'online'));
  const motor = ajustes.modo_privacidad ? 'offline' : motorRaw;
  const modo = normalizarTraduccionModo(String(ajustes.traduccion_modo ?? 'solo_traduccion'));
  const subLineHeight = clampearRango(ajustes.sub_lineheight, 10, 20, 12);
  const subWordGap = clampearRango(ajustes.sub_wordgap, 0, 12, 2);

  setCheckboxVal('zen-chk-traduccion-activa', activa);
  setCheckboxVal('main-chk-traduccion-activa', activa);
  reflejarSelectsTraduccion(origen, destino, modo);

  $estadoTraduccion.set({ activa, origen, destino, motor, modo, subLineHeight, subWordGap });
  toggleMenuTraduccion(activa);
  aplicarSubtituloEspaciado();
}
