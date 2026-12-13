/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  CALIBRACION_POR_IDIOMA,
  DEMO_ABREVIATURAS_POR_IDIOMA,
  DEMO_TEATRO_POR_IDIOMA,
} from './datos';
import { getTutorialHostWindow } from './tutorialState';

const NOMBRES_MODIFICADORES: Record<string, string> = {
  control: 'Ctrl',
  alt: 'Alt',
  shift: 'Shift',
};

const MODIFICADORES_ORDEN = ['control', 'alt', 'shift'] as const;

export function obtenerAtajoAgregarLimite(): string {
  try {
    const addLimit = getTutorialHostWindow()?.misAtajos?.add_limit;
    if (typeof addLimit === 'string' && addLimit.length > 0) return addLimit;
  } catch {
    // fallback por defecto
  }
  return 'control+ ';
}

function extraerModificadores(combo: string): { teclas: string[]; resto: string } {
  const teclas: string[] = [];
  let resto = combo;
  let hubo = true;
  while (hubo) {
    hubo = false;
    for (const mod of MODIFICADORES_ORDEN) {
      if (resto.startsWith(`${mod}+`)) {
        teclas.push(NOMBRES_MODIFICADORES[mod]);
        resto = resto.slice(mod.length + 1);
        hubo = true;
      }
    }
  }
  return { teclas, resto };
}

function formatearTeclaFinal(resto: string, etiquetaEspacio: string): string {
  const especiales: Record<string, string> = {
    ' ': etiquetaEspacio,
    arrowup: '↑',
    arrowdown: '↓',
    arrowleft: '←',
    arrowright: '→',
    enter: 'Enter',
    escape: 'Esc',
    tab: 'Tab',
    backspace: '⌫',
    delete: 'Supr',
  };
  const clave = resto.toLowerCase();
  if (especiales[clave] !== undefined) return especiales[clave];
  return resto.length === 1 ? resto.toUpperCase() : resto;
}

export function teclasDelAtajoPure(combo: string, etiquetaEspacio = 'Espacio'): string[] {
  const { teclas, resto } = extraerModificadores(combo);
  if (resto !== '') {
    teclas.push(formatearTeclaFinal(resto, etiquetaEspacio));
  }
  return teclas;
}

export function teclasDelAtajo(combo?: string): string[] {
  const efectivo = combo || obtenerAtajoAgregarLimite();
  return teclasDelAtajoPure(efectivo, getTourText('key-space', 'Espacio'));
}

export function atajoLegibleAgregarLimite(): string {
  return teclasDelAtajo().join(' + ');
}

export function aplicarAtajoEnTextoPure(txt: string, atajoLegible: string): string {
  const paso1 = txt.replace(
    /<b>[^<]*(?:Ctrl|Control)[^<]*<\/b>\s*\([^<]*<b>[^<]*<\/b>\)/i,
    `<b>${atajoLegible}</b>`
  );
  return paso1.replace(/\((?:Ctrl|Control)[^)]*\)/i, `(${atajoLegible})`);
}

export function aplicarAtajoEnTexto(txt: string): string {
  return aplicarAtajoEnTextoPure(txt, atajoLegibleAgregarLimite());
}

export interface EventoComboTeclado {
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  key: string;
  code?: string;
}

function esTeclaModificadora(key: string): boolean {
  return key === 'Control' || key === 'Alt' || key === 'Shift';
}

function normalizarTeclaEvento(e: EventoComboTeclado): string {
  const esEspacio = e.code === 'Space' || e.key === ' ' || e.key === '\u00a0';
  return esEspacio ? ' ' : e.key.toLowerCase();
}

export function comboDesdeEvento(e: EventoComboTeclado): string {
  const combo: string[] = [];
  if (e.ctrlKey) combo.push('control');
  if (e.altKey) combo.push('alt');
  if (e.shiftKey) combo.push('shift');
  if (!esTeclaModificadora(e.key)) combo.push(normalizarTeclaEvento(e));
  return combo.join('+');
}

function obtenerIdiomaUINormalizadoTour(): string {
  const lang = getTutorialHostWindow()?.currentLanguage;
  return typeof lang === 'string' && lang ? lang.toLowerCase().trim().slice(0, 2) : 'es';
}

function extraerIdiomaDesdeSelectVozTour(): string | null {
  if (typeof document === 'undefined') return null;
  const selVoz = (document.getElementById('selector-voz-live')
    || document.getElementById('modal-voz')) as HTMLSelectElement | null;
  if (!selVoz || !selVoz.value) return null;
  const vozLimpia = selVoz.value.toLowerCase().replace(/^(local-|edge-)/, '');
  const match = vozLimpia.match(/^([a-z]{2})[-_]/);
  return match && CALIBRACION_POR_IDIOMA[match[1]] ? match[1] : null;
}

function extraerIdiomaDesdeFiltroTour(): string | null {
  if (typeof document === 'undefined') return null;
  const elFiltro = (document.getElementById('filtro-idioma')
    || document.getElementById('modal-filtro-idioma')) as HTMLSelectElement | null;
  const isoFiltro = elFiltro?.value ? elFiltro.value.toLowerCase().trim().slice(0, 2) : '';
  if (isoFiltro && isoFiltro !== 'es' && CALIBRACION_POR_IDIOMA[isoFiltro]) return isoFiltro;
  return null;
}

export function detectarIdiomaTutorialActivo(): string {
  const langUI = obtenerIdiomaUINormalizadoTour();
  if (langUI !== 'es' && CALIBRACION_POR_IDIOMA[langUI]) return langUI;

  const langVoz = extraerIdiomaDesdeSelectVozTour();
  if (langVoz) return langVoz;

  const langFiltro = extraerIdiomaDesdeFiltroTour();
  if (langFiltro) return langFiltro;

  return CALIBRACION_POR_IDIOMA[langUI] ? langUI : 'es';
}

function traducirDinamicoSeguro(key: string): string | null {
  const fn = getTutorialHostWindow()?.translateDynamicText;
  if (typeof fn !== 'function') return null;
  try {
    const txt = fn(key);
    return txt && txt !== key ? txt : null;
  } catch {
    return null;
  }
}

function resolverTextoBaseTour(key: string, defaultEs: string, langIso: string): string {
  const win = getTutorialHostWindow();
  if (typeof win?.t === 'function') {
    const txt = win.t(key, defaultEs);
    if (langIso === 'es') return txt;
    return txt && txt !== key ? txt : defaultEs;
  }
  if (langIso !== 'es') {
    const din = traducirDinamicoSeguro(key);
    if (din) return din;
  }
  return defaultEs;
}

export function interpolarPlantillaTourPure(
  resolved: string,
  ctxVars: Record<string, unknown>
): string {
  const replacer = (m: string, k: string): string => {
    const val = ctxVars[k];
    return val !== undefined && val !== null ? String(val) : m;
  };
  return resolved
    .replace(/\$\{cfg\.([a-zA-Z0-9_]+)\}/g, replacer)
    .replace(/\{([a-zA-Z0-9_]+)\}/g, replacer);
}

function interpolarPlantillaTour(
  resolved: string,
  langIso: string,
  vars?: Record<string, unknown> | null
): string {
  const abrevCfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es || {};
  const teatroCfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es || {};
  const ctxVars: Record<string, unknown> = {
    ...abrevCfg,
    ...teatroCfg,
    ...(vars && typeof vars === 'object' ? vars : {}),
  };
  return interpolarPlantillaTourPure(resolved, ctxVars);
}

export function getTourText(
  key: string,
  defaultEs: string,
  vars: Record<string, unknown> | null = null
): string {
  const langUI = obtenerIdiomaUINormalizadoTour();
  const langIso = langUI !== 'es' ? langUI : detectarIdiomaTutorialActivo();
  const resolved = resolverTextoBaseTour(key, defaultEs, langIso);
  if (typeof resolved !== 'string') return defaultEs;
  return interpolarPlantillaTour(resolved, langIso, vars);
}
