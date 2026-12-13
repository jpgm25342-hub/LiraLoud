/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { DEMO_ABREVIATURAS_POR_IDIOMA, DEMO_TEATRO_POR_IDIOMA } from './datos';
import { detectarIdiomaTutorialActivo } from './tutorialDatos';
import {
  esModoPrivacidadTutorial,
  getTutorialHostWindow,
  syncTutorialLegacy,
} from './tutorialState';
import type {
  DatosAbreviaturasIdioma,
  DatosTeatroIdioma,
  EntradaDiccionarioDemo,
  EntradaTeatroDemo,
  PalabraDemoTutorial,
} from './types';

const EDGE_FALLBACKS_TEATRO_TOUR: Record<string, string[]> = {
  es: ['es-MX-DaliaNeural', 'es-ES-AlvaroNeural', 'es-CL-LorenzoNeural'],
  en: ['en-US-JennyNeural', 'en-US-GuyNeural'],
  fr: ['fr-FR-DeniseNeural', 'fr-FR-HenriNeural'],
  pt: ['pt-BR-FranciscaNeural', 'pt-BR-AntonioNeural'],
  de: ['de-DE-KatjaNeural', 'de-DE-ConradNeural'],
  zh: ['zh-CN-XiaoxiaoNeural', 'zh-CN-YunxiNeural'],
  ru: ['ru-RU-SvetlanaNeural', 'ru-RU-DmitryNeural'],
  ar: ['ar-SA-ZariyahNeural', 'ar-SA-HamedNeural'],
  hi: ['hi-IN-SwaraNeural', 'hi-IN-MadhurNeural'],
  bn: ['bn-IN-TanishaaNeural', 'bn-IN-BashkarNeural'],
};

function esVozEdgeTutorial(v: string): boolean {
  const low = String(v || '').toLowerCase();
  return low.includes('neural') && !low.includes('kokoro') && !low.includes('pocket');
}

function esVozPiperTutorial(v: string): boolean {
  const low = String(v || '').toLowerCase();
  return low.endsWith('.onnx') && !low.includes('kokoro') && !low.includes('pocket');
}

function esVozRapidaTutorial(v: string): boolean {
  if (esModoPrivacidadTutorial()) return esVozPiperTutorial(v);
  return esVozEdgeTutorial(v) || esVozPiperTutorial(v);
}

function extraerVocesRapidasDeSelect(selEl: HTMLSelectElement | null): string[] {
  if (!selEl) return [];
  const vals = Array.from(selEl.options).map((o) => o.value).filter(Boolean);
  if (esModoPrivacidadTutorial()) return vals.filter(esVozPiperTutorial);
  const edges = vals.filter(esVozEdgeTutorial);
  return edges.length > 0 ? edges : vals.filter(esVozPiperTutorial);
}

function asegurarOpcionVozTeatroUI(
  selVoz: HTMLSelectElement | null,
  vozPersonaje: string,
  vozNarrador: string
): void {
  if (!selVoz || !vozPersonaje) return;
  if (!Array.from(selVoz.options).some((o) => o.value === vozPersonaje)) {
    const opt = document.createElement('option');
    opt.value = vozPersonaje;
    opt.textContent = esVozPiperTutorial(vozPersonaje) ? `💻 ${vozPersonaje}` : `🌐 ${vozPersonaje}`;
    selVoz.appendChild(opt);
  }
  if (!esVozRapidaTutorial(selVoz.value) || selVoz.value === vozNarrador) {
    selVoz.value = vozPersonaje;
  }
}

function seleccionarIdiomaSelectTeatro(langIso: string): void {
  const win = getTutorialHostWindow();
  const selIdioma = document.getElementById('select-idioma-teatro') as HTMLSelectElement | null;
  if (selIdioma) {
    if (selIdioma.options.length === 0) win?.cargarIdiomasTeatro?.();
    if (Array.from(selIdioma.options).some((o) => o.value === langIso)) selIdioma.value = langIso;
  }
  win?.filtrarVocesTeatroClon?.();
}

function elegirVozPersonajeDistinta(
  poolCombinado: string[],
  fallbackPar: string[],
  vozNarrador: string,
  langIso: string
): string {
  return poolCombinado.find((v) => v !== vozNarrador && v.toLowerCase().startsWith(langIso))
    || poolCombinado.find((v) => v !== vozNarrador)
    || fallbackPar.find((v) => v !== vozNarrador)
    || vozNarrador;
}

function obtenerFallbackParTeatro(langIso: string): string[] {
  if (esModoPrivacidadTutorial()) return [];
  return EDGE_FALLBACKS_TEATRO_TOUR[langIso] || EDGE_FALLBACKS_TEATRO_TOUR.es;
}

export function obtenerParVocesTeatroTutorial(langIso = 'es'): { vozNarrador: string; vozPersonaje: string } {
  seleccionarIdiomaSelectTeatro(langIso);
  const selVoz = document.getElementById('select-voz-teatro') as HTMLSelectElement | null;
  const selLive = (document.getElementById('selector-voz-live')
    || document.getElementById('modal-voz')) as HTMLSelectElement | null;
  const fallbackPar = obtenerFallbackParTeatro(langIso);
  const poolCombinado = [
    ...new Set([
      ...extraerVocesRapidasDeSelect(selVoz),
      ...extraerVocesRapidasDeSelect(selLive),
      ...fallbackPar,
    ]),
  ];
  const vozBaseRaw = selLive?.value || '';
  const vozNarrador = esVozRapidaTutorial(vozBaseRaw)
    ? vozBaseRaw
    : (poolCombinado[0] || vozBaseRaw);
  const vozPersonaje = elegirVozPersonajeDistinta(poolCombinado, fallbackPar, vozNarrador, langIso);

  asegurarOpcionVozTeatroUI(selVoz, vozPersonaje, vozNarrador);
  return { vozNarrador: vozNarrador || vozPersonaje, vozPersonaje: vozPersonaje || vozNarrador };
}

function asegurarEstructuraObraTeatro(): {
  db: Record<string, EntradaTeatroDemo>;
  actors: Record<string, { voz: string; on: boolean }>;
} {
  const win = getTutorialHostWindow();
  const db: Record<string, EntradaTeatroDemo> = win?.dbTeatro ? win.dbTeatro : {};
  const obra = win?.obraActualTeatro || Object.keys(db)[0] || 'General';
  if (!db[obra]) db[obra] = { active: true, actors: {} };
  db[obra].active = true;
  db[obra].actors = db[obra].actors || {};
  syncTutorialLegacy({ dbTeatro: db, obraActualTeatro: obra });
  return { db, actors: db[obra].actors };
}

function limpiarDuplicadosActores(
  actorsObj: Record<string, { voz: string; on: boolean }>,
  cfg: DatosTeatroIdioma,
  eliminarActorEjemplo: boolean
): void {
  const norm = (s: string): string => s.replace(/[:.,;]/g, '').trim().toLowerCase();
  const preNorm = norm(cfg.actorPreRegistrado);
  const ejNorm = norm(cfg.actorEjemplo);
  for (const k of Object.keys(actorsObj)) {
    const kNorm = norm(k);
    if (kNorm === preNorm && k !== cfg.actorPreRegistrado) delete actorsObj[k];
    if (kNorm === ejNorm && (eliminarActorEjemplo || k !== cfg.actorEjemplo)) delete actorsObj[k];
  }
}

function esVozSelectValidaParaPersonaje(selVoz: HTMLSelectElement | null, vozNarrador: string): boolean {
  return Boolean(selVoz?.value && selVoz.value !== vozNarrador && esVozRapidaTutorial(selVoz.value));
}

function configurarActorEjemplo(
  actorsObj: Record<string, { voz: string; on: boolean }>,
  cfg: DatosTeatroIdioma,
  vozNarrador: string,
  vozPersonaje: string,
  incluirActorEjemplo: boolean,
  eliminarActorEjemplo: boolean
): void {
  if (eliminarActorEjemplo) {
    delete actorsObj[cfg.actorEjemplo];
    return;
  }
  if (!incluirActorEjemplo) return;
  const selVoz = document.getElementById('select-voz-teatro') as HTMLSelectElement | null;
  const vozElegida = esVozSelectValidaParaPersonaje(selVoz, vozNarrador)
    ? selVoz!.value
    : (vozPersonaje || vozNarrador);
  if (selVoz && vozElegida) selVoz.value = vozElegida;
  if (vozElegida) actorsObj[cfg.actorEjemplo] = { voz: vozElegida, on: true };
}

export function asegurarEstadoTeatroTutorial(incluirActorEjemplo = true, eliminarActorEjemplo = false): void {
  try {
    const win = getTutorialHostWindow();
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
    const { vozNarrador, vozPersonaje } = obtenerParVocesTeatroTutorial(langIso);

    const { db, actors } = asegurarEstructuraObraTeatro();
    limpiarDuplicadosActores(actors, cfg, eliminarActorEjemplo);
    if (vozNarrador) actors[cfg.actorPreRegistrado] = { voz: vozNarrador, on: true };
    configurarActorEjemplo(actors, cfg, vozNarrador, vozPersonaje, incluirActorEjemplo, eliminarActorEjemplo);

    const chkGlobal = document.getElementById('chk-teatro-global') as HTMLInputElement | null;
    if (chkGlobal) chkGlobal.checked = true;
    win?.renderizarSidebarTeatro?.();
    win?.renderizarActores?.();
    void win?.eel?.guardar_diccionario_teatro?.(db)();
    void win?.eel?.limpiar_pasteleria?.()();
  } catch (err) {
    console.warn('⚠️ Error sincronizando estado de Modo Teatro en tutorial:', err);
  }
}

function debeEliminarClaveDiccionario(
  sec: string,
  seccionActiva: string,
  k: string,
  objetivo: string,
  forzar: boolean
): boolean {
  if (!objetivo || k.toLowerCase() !== objetivo.toLowerCase()) return false;
  return sec !== seccionActiva || k !== objetivo || forzar;
}

function limpiarDuplicadosDiccionario(
  db: Record<string, EntradaDiccionarioDemo>,
  seccionActiva: string,
  cfg: DatosAbreviaturasIdioma,
  eliminarEjemplo: boolean
): void {
  for (const sec of Object.keys(db)) {
    const termsObj = db[sec]?.terms;
    if (!termsObj) continue;
    for (const k of Object.keys(termsObj)) {
      const borrarEj = debeEliminarClaveDiccionario(sec, seccionActiva, k, cfg.siglaEjemplo, eliminarEjemplo);
      const borrarEx = debeEliminarClaveDiccionario(sec, seccionActiva, k, cfg.siglaExtra, false);
      if (borrarEj || borrarEx) delete termsObj[k];
    }
  }
}

function actualizarTerminosDemoDiccionario(
  terms: Record<string, { val: string; on: boolean }>,
  cfg: DatosAbreviaturasIdioma,
  activarEjemplo: boolean,
  eliminarEjemplo: boolean
): void {
  if (cfg.siglaExtra && cfg.significadoExtra) terms[cfg.siglaExtra] = { val: cfg.significadoExtra, on: true };
  if (!cfg.siglaEjemplo || !cfg.significadoEjemplo) return;
  if (eliminarEjemplo) delete terms[cfg.siglaEjemplo];
  else terms[cfg.siglaEjemplo] = { val: cfg.significadoEjemplo, on: Boolean(activarEjemplo) };
}

export function asegurarEstadoDiccionarioTutorial(activarEjemplo = true, eliminarEjemplo = false): void {
  try {
    const win = getTutorialHostWindow();
    const db = win?.dbDiccionario;
    if (!db) return;
    const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
    const sec = win.seccionActual || Object.keys(db)[0] || 'GENERAL';
    if (!db[sec]) db[sec] = { active: true, terms: {} };
    db[sec].active = true;
    db[sec].terms = db[sec].terms || {};
    syncTutorialLegacy({ seccionActual: sec });

    limpiarDuplicadosDiccionario(db, sec, cfg, eliminarEjemplo);
    actualizarTerminosDemoDiccionario(db[sec].terms, cfg, activarEjemplo, eliminarEjemplo);
    win.renderizarTerminos?.();
    void win.eel?.guardar_diccionario?.(db)();
    void win.eel?.limpiar_pasteleria?.()();
  } catch (err) {
    console.warn('⚠️ Error sincronizando estado de diccionario en tutorial:', err);
  }
}

function expandirPalabraAbreviatura(
  pObj: PalabraDemoTutorial,
  cfg: DatosAbreviaturasIdioma,
  expandirEjemplo: boolean
): PalabraDemoTutorial[] {
  const limpio = pObj.texto.replace(/[.,;:]/g, '').toLowerCase();
  if (cfg.siglaExtra && limpio === cfg.siglaExtra.toLowerCase()) {
    return Array.from({ length: cfg.significadoExtra.trim().split(/\s+/).length }, () => pObj);
  }
  if (expandirEjemplo && cfg.siglaEjemplo && limpio === cfg.siglaEjemplo.toLowerCase()) {
    return Array.from({ length: cfg.significadoEjemplo.trim().split(/\s+/).length }, () => pObj);
  }
  return [pObj];
}

export function configurarOracionDemoAbreviaturas(expandirEjemplo = true): void {
  try {
    const datos = getTutorialHostWindow()?.datosPagina;
    if (!datos?.oraciones?.[0] || !datos.palabras) return;
    const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
    const palsMapeadas: PalabraDemoTutorial[] = [];
    for (const pObj of datos.palabras) {
      palsMapeadas.push(...expandirPalabraAbreviatura(pObj, cfg, expandirEjemplo));
    }
    datos.oraciones[0].texto = cfg.texto;
    datos.oraciones[0].palabras = palsMapeadas;
  } catch (err) {
    console.warn('⚠️ Error mapeando oración demo de abreviaturas:', err);
  }
}
