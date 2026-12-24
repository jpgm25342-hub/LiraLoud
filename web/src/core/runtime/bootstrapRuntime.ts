/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { getRuntimeField, patchRuntimeState } from '../../store/runtimeState';
import type {
  AjustesLectura,
  ApiKeysConfig,
  AtajosMapa,
  DiccionarioData,
  DiccionarioTeatroData,
  EstadoTutorial,
  VozDisponible,
} from '../../types/bridge';
import { getServicioApp, invocarServicioApp, registrarServiciosApp } from '../appServices';
import { getEelBridge } from '../webviewBridge';
import {
  normalizarResultadoPrecargaRam,
  type ResultadoPrecargaRam,
} from '../bootstrap/bootstrapRamNotice';
import type { BootstrapEstadoParcial, BootstrapRuntimeView } from './bootstrapRuntimeTypes';

export type { BootstrapEstadoParcial, BootstrapRuntimeView } from './bootstrapRuntimeTypes';

const bootstrapRuntimeProxy = new Proxy({} as BootstrapRuntimeView, {
  get(_target, prop) {
    if (typeof prop !== 'string') return undefined;
    const val = getRuntimeField(prop);
    return val !== undefined ? val : getServicioApp(prop);
  },
});

export function esNodoControladoV3(el: Element | null): boolean {
  return Boolean(el && typeof el.closest === 'function' && el.closest('[data-v3-tab]'));
}

export function asignarTextoNoV3(id: string, texto: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el && !esNodoControladoV3(el)) el.textContent = texto;
}

export function leerDomCheck(id: string, defecto: boolean): boolean {
  if (typeof document === 'undefined') return defecto;
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.checked : defecto;
}

export function leerDomValor(id: string, defecto: string): string {
  if (typeof document === 'undefined') return defecto;
  const el = document.getElementById(id);
  if (
    el instanceof HTMLInputElement
    || el instanceof HTMLSelectElement
    || el instanceof HTMLTextAreaElement
  ) {
    return el.value || defecto;
  }
  return defecto;
}

export function leerDomInt(id: string, defecto: number): number {
  const raw = leerDomValor(id, '');
  if (!raw) return defecto;
  const val = Number.parseInt(raw, 10);
  return Number.isNaN(val) ? defecto : val;
}

export function leerDomFloat(id: string, defecto: number): number {
  const raw = leerDomValor(id, '');
  if (!raw) return defecto;
  const val = Number.parseFloat(raw);
  return Number.isNaN(val) ? defecto : val;
}

export function leerDomCheckAlterno(idPrimario: string, idSecundario: string, defecto: boolean): boolean {
  if (typeof document === 'undefined') return defecto;
  const el1 = document.getElementById(idPrimario);
  if (el1 instanceof HTMLInputElement) return el1.checked;
  const el2 = document.getElementById(idSecundario);
  return el2 instanceof HTMLInputElement ? el2.checked : defecto;
}

export function leerDomValorAlterno(idPrimario: string, idSecundario: string, defecto: string): string {
  const v1 = leerDomValor(idPrimario, '');
  return v1 || leerDomValor(idSecundario, defecto);
}

export function safeUI(id: string, val: string | number): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (
    el instanceof HTMLInputElement
    || el instanceof HTMLSelectElement
    || el instanceof HTMLTextAreaElement
  ) {
    el.value = String(val);
  }
}

export function safeCheck(id: string, val: boolean): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) el.checked = Boolean(val);
}

export function safeUINoV3(id: string, val: string | number): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (esNodoControladoV3(el)) return;
  safeUI(id, val);
}

export function safeCheckNoV3(id: string, val: boolean): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (esNodoControladoV3(el)) return;
  safeCheck(id, val);
}

export function leerEstadoBootstrapRuntime(): BootstrapRuntimeView {
  return bootstrapRuntimeProxy;
}

export function sincronizarEstadoBootstrapRuntime(parcial: BootstrapEstadoParcial): void {
  patchRuntimeState(parcial as Record<string, unknown>);
}

export function registrarServiciosBootstrap(servicios: Record<string, unknown>): void {
  registrarServiciosApp(servicios);
}

export function invocarServicioBootstrap(
  clave: keyof BootstrapRuntimeView,
  ...args: unknown[]
): unknown {
  return invocarServicioApp(String(clave), ...args);
}

export function registrarVoicesChangedRuntime(signal: AbortSignal): void {
  const synth = getRuntimeField<SpeechSynthesis>('synth')
    ?? (typeof globalThis !== 'undefined' && 'speechSynthesis' in globalThis ? globalThis.speechSynthesis : undefined);
  const handler = (): void => {
    invocarServicioApp('cargarVocesSistema');
  };
  if (synth && typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', handler, { signal });
  }
}

export function exponerFuncionEelRuntime<TArgs extends readonly unknown[], TReturn>(
  fn: (...args: TArgs) => TReturn,
  name: string
): void {
  const eelObj = getEelBridge();
  if (eelObj && typeof eelObj.expose === 'function') {
    eelObj.expose(fn, name);
  }
}

export async function cargarEstadoTutorialEel(): Promise<EstadoTutorial | null> {
  const fn = getEelBridge()?.cargar_estado_tutorial;
  if (typeof fn !== 'function') return null;
  try { return await fn()(); } catch { return null; }
}

export async function cargarDiccionarioEel(): Promise<DiccionarioData | null> {
  const fn = getEelBridge()?.cargar_diccionario;
  if (typeof fn !== 'function') return null;
  try { return await fn()(); } catch { return null; }
}

export async function guardarDiccionarioEel(data: DiccionarioData): Promise<void> {
  const fn = getEelBridge()?.guardar_diccionario;
  if (typeof fn === 'function') {
    try { await fn(data)(); } catch { /* silencioso */ }
  }
}

export async function cargarDiccionarioTeatroEel(): Promise<DiccionarioTeatroData | null> {
  const fn = getEelBridge()?.cargar_diccionario_teatro;
  if (typeof fn !== 'function') return null;
  try { return await fn()(); } catch { return null; }
}

export async function cargarAtajosEel(): Promise<AtajosMapa> {
  const fn = getEelBridge()?.cargar_atajos_desde_python;
  if (typeof fn !== 'function') return {};
  try {
    const res = await fn()();
    return res && typeof res === 'object' ? res : {};
  } catch { return {}; }
}

export async function cargarVozDefaultEel(): Promise<string> {
  const fn = getEelBridge()?.cargar_voz_default;
  if (typeof fn !== 'function') return '';
  try {
    const res = await fn()();
    return typeof res === 'string' ? res : '';
  } catch { return ''; }
}

export async function cargarListaFavoritosEel(): Promise<string[]> {
  const fn = getEelBridge()?.cargar_lista_favoritos;
  if (typeof fn !== 'function') return [];
  try {
    const res = await fn()();
    return Array.isArray(res) ? res : [];
  } catch { return []; }
}

export async function cargarAjustesLecturaEel(): Promise<AjustesLectura> {
  const fn = getEelBridge()?.cargar_ajustes_lectura;
  if (typeof fn !== 'function') return {};
  try {
    const res = await fn()();
    return res && typeof res === 'object' ? res : {};
  } catch { return {}; }
}

export async function guardarAjustesLecturaEel(data: AjustesLectura): Promise<void> {
  const fn = getEelBridge()?.guardar_ajustes_lectura;
  if (typeof fn === 'function') await fn(data)();
}

export async function cargarApiKeysJsonEel(): Promise<ApiKeysConfig | null> {
  const fn = getEelBridge()?.cargar_api_keys_json;
  if (typeof fn !== 'function') return null;
  try { return await fn()(); } catch { return null; }
}

export async function guardarApiKeysJsonEel(datos: ApiKeysConfig): Promise<void> {
  const fn = getEelBridge()?.guardar_api_keys_json;
  if (typeof fn === 'function') {
    try { await fn(datos)(); } catch { /* silencioso */ }
  }
}

export async function gestionarRamFavoritosEel(favoritos: string[]): Promise<ResultadoPrecargaRam | null> {
  const fn = getEelBridge()?.gestionar_ram_favoritos;
  if (typeof fn !== 'function') return null;
  try {
    return normalizarResultadoPrecargaRam(await fn(favoritos)());
  } catch {
    return null;
  }
}

export function iniciarOllamaLocalEel(): void {
  const fn = getEelBridge()?.iniciar_ollama_local;
  if (typeof fn === 'function') {
    try { void fn()().catch(() => { /* silencioso */ }); } catch { /* silencioso */ }
  }
}

export async function obtenerArchivoInicialEel(): Promise<string | null> {
  const fn = getEelBridge()?.obtener_archivo_inicial;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn()();
    return typeof res === 'string' && res.length > 0 ? res : null;
  } catch { return null; }
}

export async function obtenerVocesDisponiblesEel(): Promise<VozDisponible[] | null> {
  const fn = getEelBridge()?.obtener_voces_disponibles;
  if (typeof fn !== 'function') return null;
  try {
    const res = await fn()();
    return Array.isArray(res) ? res : null;
  } catch { return null; }
}
