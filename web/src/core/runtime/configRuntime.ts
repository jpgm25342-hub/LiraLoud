import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers tipados de solo lectura e invocación para Config/Privacidad/Atajos.
 * Prohibido asignar propiedades en `window.*` aquí.
 */

import type { AjustesLectura, AtajosMapa } from '../../types/bridge';

interface ConfigLegacyWindowView {
  liraConfirm?: (msg: string, tipo?: string) => Promise<boolean> | boolean;
  liraAlert?: (msg: string, tipo?: string) => Promise<unknown> | void;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  guardarTodosAjustes?: (forceRamReload?: boolean) => void;
  actualizarListaVocesUI?: () => void;
  cambiarVozLive?: () => void;
  dispararPretraduccionEntorno?: () => void;
  aplicarAtajosAlNavegador?: () => void;
  cargarYRenderizarMezclasKokoroUI?: () => void;
  cargarYRenderizarClonesPocketUI?: () => void;
  toggleIdiomaDrop?: (codigo: string) => void;
  applyTranslations?: (root?: ParentNode) => void;
  sincronizarVolumen?: (val: number | string) => void;
  sincronizarInput?: (tipo: 'velocidad' | 'tono' | 'pausa') => void;
  toggleOpcionesSegmentacion?: () => void;
  actualizarFiltrosSnapshot?: (resegmentar?: boolean) => Promise<unknown> | void;
  toggleModoZen?: (activo: boolean) => void;
  toggleEtiquetasZen?: (mostrar: boolean) => void;
  toggleUnirSoloLecturaZen?: (unir: boolean) => void;
  abrirLegalExterno?: (nombreArchivo: string, forzarExterno?: boolean) => void;
  abrirTutorial?: (
    pasoInicial?: number,
    opciones?: { auto?: boolean; desdeSelectorIdioma?: boolean; abrirHub?: boolean }
  ) => void;
  masterGain?: AudioNode | null;
  webkitAudioContext?: typeof AudioContext;
  getCurrentLanguage?: () => string;
  currentLanguage?: unknown;
  misAtajos?: unknown;
  dibujar?: () => void;
  cargarPagina?: (pagina: number) => Promise<unknown> | void;
  rutaPDFActual?: unknown;
  paginaActual?: unknown;
  bloqueoCambioPagina?: unknown;
  datosPagina?: unknown;
  subtituloPalabrasActuales?: unknown;
  ultimoIdxSubtituloKaraoke?: unknown;
  partituraActual?: unknown;
  subtituloEsAudioDirecto?: unknown;
}

const _rt_getWin = crearVistaRuntime<ConfigLegacyWindowView>();
function getWin(): ConfigLegacyWindowView | null {
  return _rt_getWin;
}

export async function liraConfirmLegacy(msg: string, tipo?: string): Promise<boolean> {
  const fn = getWin()?.liraConfirm;
  return typeof fn === 'function' ? Boolean(await fn(msg, tipo)) : false;
}

export async function liraAlertLegacy(msg: string, tipo?: string): Promise<void> {
  const fn = getWin()?.liraAlert;
  if (typeof fn === 'function') await fn(msg, tipo);
}

export function mostrarToastLiraLegacy(msg: string, tipo?: string): boolean {
  const fn = getWin()?.mostrarToastLira;
  if (typeof fn !== 'function') return false;
  fn(msg, tipo);
  return true;
}

export function guardarTodosAjustesLegacy(forceRamReload = false): void {
  const fn = getWin()?.guardarTodosAjustes;
  if (typeof fn === 'function') fn(forceRamReload);
}

export function actualizarListaVocesUILegacy(): void {
  const fn = getWin()?.actualizarListaVocesUI;
  if (typeof fn === 'function') fn();
}

export function cambiarVozLiveLegacy(): void {
  const fn = getWin()?.cambiarVozLive;
  if (typeof fn === 'function') fn();
}

export function dispararPretraduccionEntornoLegacy(): void {
  const fn = getWin()?.dispararPretraduccionEntorno;
  if (typeof fn === 'function') fn();
}

export function aplicarAtajosAlNavegadorLegacy(): void {
  const fn = getWin()?.aplicarAtajosAlNavegador;
  if (typeof fn === 'function') fn();
}

export function cargarYRenderizarMezclasKokoroUILegacy(): void {
  const fn = getWin()?.cargarYRenderizarMezclasKokoroUI;
  if (typeof fn === 'function') fn();
}

export function cargarYRenderizarClonesPocketUILegacy(): void {
  const fn = getWin()?.cargarYRenderizarClonesPocketUI;
  if (typeof fn === 'function') fn();
}

export function toggleIdiomaDropLegacy(codigo: string): void {
  const fn = getWin()?.toggleIdiomaDrop;
  if (typeof fn === 'function') fn(codigo);
}

export function obtenerIdiomaActualLegacy(): string {
  const win = getWin();
  if (typeof win?.getCurrentLanguage === 'function') {
    const lang = win.getCurrentLanguage();
    if (typeof lang === 'string' && lang) return lang;
  }
  return typeof win?.currentLanguage === 'string' && win.currentLanguage ? win.currentLanguage : 'es';
}

export function leerMisAtajosLegacy(): AtajosMapa {
  const raw = getWin()?.misAtajos;
  if (typeof raw !== 'object' || raw === null) return {};
  const out: AtajosMapa = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function esVozNubeOOnlinePrivacidad(valVoz: string): boolean {
  if (!valVoz || valVoz.includes('online') || valVoz.includes('natural')) return true;
  return !valVoz.startsWith('local-') && !valVoz.endsWith('.onnx') && !valVoz.includes('kokoro');
}

function esOpcionLocalSeguraPrivacidad(opt: HTMLOptionElement): boolean {
  const vLower = opt.value.toLowerCase();
  const nLower = opt.text.toLowerCase();
  if (vLower.includes('online') || nLower.includes('online')) return false;
  if (vLower.includes('natural') || nLower.includes('natural')) return false;
  return vLower.startsWith('local-') || vLower.includes('kokoro') || vLower.endsWith('.onnx');
}

export function leerVocesConmutacionPrivacidadLegacy(): {
  sel: HTMLSelectElement;
  optLocal: HTMLOptionElement;
} | null {
  if (typeof document === 'undefined') return null;
  const sel = document.getElementById('selector-voz-live');
  if (!(sel instanceof HTMLSelectElement) || sel.options.length === 0) return null;
  if (!esVozNubeOOnlinePrivacidad(sel.value.toLowerCase())) return null;
  const optLocal = Array.from(sel.options).find(esOpcionLocalSeguraPrivacidad) ?? sel.options[0];
  return optLocal?.value ? { sel, optLocal } : null;
}

export function dibujarLegacy(): void {
  const fn = getWin()?.dibujar;
  if (typeof fn === 'function') fn();
}

export function cargarPaginaLegacy(pagina: number): void {
  const fn = getWin()?.cargarPagina;
  if (typeof fn === 'function') void fn(pagina);
}

export function leerRutaPDFActualLegacy(): string {
  const ruta = getWin()?.rutaPDFActual;
  return typeof ruta === 'string' ? ruta : '';
}

export function leerPaginaActualLegacy(): number {
  const pag = getWin()?.paginaActual;
  return typeof pag === 'number' && Number.isFinite(pag) ? Math.trunc(pag) : -1;
}

export function estaBloqueadoCambioPaginaLegacy(): boolean {
  return Boolean(getWin()?.bloqueoCambioPagina);
}

export function leerDimensionesDatosPaginaLegacy(): {
  anchoImg: number;
  altoImg: number;
} | null {
  const datos = getWin()?.datosPagina;
  if (typeof datos !== 'object' || datos === null) return null;
  const rec = datos as { ancho_img?: unknown; alto_img?: unknown };
  const anchoImg =
    typeof rec.ancho_img === 'number' && Number.isFinite(rec.ancho_img) ? rec.ancho_img : 9999;
  const altoImg =
    typeof rec.alto_img === 'number' && Number.isFinite(rec.alto_img) ? rec.alto_img : 9999;
  return { anchoImg, altoImg };
}

export function leerSubtituloPalabrasActualesLegacy(): HTMLSpanElement[] {
  const raw = getWin()?.subtituloPalabrasActuales;
  if (!Array.isArray(raw)) return [];
  return raw.filter((el): el is HTMLSpanElement => el instanceof HTMLSpanElement);
}

export function leerUltimoIdxSubtituloKaraokeLegacy(): number {
  const idx = getWin()?.ultimoIdxSubtituloKaraoke;
  return typeof idx === 'number' && Number.isFinite(idx) ? Math.trunc(idx) : -1;
}

export function leerPartituraActualLegacy(): Array<{ w?: string; s?: number; e?: number }> {
  const raw = getWin()?.partituraActual;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is { w?: string; s?: number; e?: number } =>
      typeof item === 'object' && item !== null
  );
}

export function esSubtituloAudioDirectoLegacy(): boolean {
  return Boolean(getWin()?.subtituloEsAudioDirecto);
}

export function leerMasterGainLegacy(): AudioNode | null {
  const mg = getWin()?.masterGain;
  return mg && typeof mg === 'object' ? mg : null;
}

export function obtenerAudioContextCtorLegacy(): (typeof AudioContext) | null {
  if (typeof globalThis === 'undefined') return null;
  return window.AudioContext || getWin()?.webkitAudioContext || null;
}

export function aplicarTraduccionesLegacy(root?: ParentNode): void {
  const fn = getWin()?.applyTranslations;
  if (typeof fn === 'function') fn(root);
}

export function sincronizarVolumenLegacy(val: number | string): void {
  const fn = getWin()?.sincronizarVolumen;
  if (typeof fn === 'function') fn(val);
}

export function toggleOpcionesSegmentacionLegacy(): void {
  const fn = getWin()?.toggleOpcionesSegmentacion;
  if (typeof fn === 'function') fn();
}

export async function actualizarFiltrosSnapshotLegacy(resegmentar = true): Promise<void> {
  const fn = getWin()?.actualizarFiltrosSnapshot;
  if (typeof fn === 'function') await fn(resegmentar);
}

export function toggleModoZenLegacy(activo: boolean): void {
  const fn = getWin()?.toggleModoZen;
  if (typeof fn === 'function') fn(activo);
}

export function toggleEtiquetasZenLegacy(mostrar: boolean): void {
  const fn = getWin()?.toggleEtiquetasZen;
  if (typeof fn === 'function') fn(mostrar);
}

export function toggleUnirSoloLecturaZenLegacy(unir: boolean): void {
  const fn = getWin()?.toggleUnirSoloLecturaZen;
  if (typeof fn === 'function') fn(unir);
}

export function abrirLegalExternoLegacy(archivo: string): void {
  const fn = getWin()?.abrirLegalExterno;
  if (typeof fn === 'function') fn(archivo);
}

export function abrirTutorialLegacy(
  paso: number,
  opciones?: { auto?: boolean; desdeSelectorIdioma?: boolean; abrirHub?: boolean }
): void {
  const fn = getWin()?.abrirTutorial;
  if (typeof fn === 'function') fn(paso, opciones);
}

export function guardarTodosAjustesRamLegacy(): void {
  guardarTodosAjustesLegacy(true);
}

export function sincronizarInputsAudioToolbarLegacy(
  velocidad: number,
  tono: number,
  pausa: number
): void {
  if (typeof document === 'undefined') return;
  const pares: Array<['velocidad' | 'tono' | 'pausa', string]> = [
    ['velocidad', String(velocidad)],
    ['tono', String(tono)],
    ['pausa', String(pausa)],
  ];
  const fnSync = getWin()?.sincronizarInput;
  for (const [tipo, valor] of pares) {
    const rng = document.getElementById(`rng-${tipo}`);
    const num = document.getElementById(`num-${tipo}`);
    if (rng instanceof HTMLInputElement) rng.value = valor;
    if (num instanceof HTMLInputElement) num.value = valor;
    if (rng instanceof HTMLInputElement && num instanceof HTMLInputElement && typeof fnSync === 'function') {
      fnSync(tipo);
    }
  }
}

export type { AjustesLectura };
