/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { detectarIdiomaTutorialActivo, getTourText } from './tutorialDatos';
import { tutorialHooks } from './tutorialHooks';
import {
  completarStoryboardPaso,
  pausarStoryboardPaso,
  reanudarStoryboardPaso,
  reiniciarStoryboardPaso,
  sincronizarProgresoStoryboardAudio,
} from './tutorialStoryboard';
import {
  esModoPrivacidadTutorial,
  esTutorialActivo,
  getTutorialHostWindow,
  setTutorialAudioMuteado,
  syncTutorialLegacy,
  tutorialState,
} from './tutorialState';
import type { PasoTour } from './types';

let tutorialSpeechToken = 0;
let tutorialSpeechTimeout: ReturnType<typeof setTimeout> | null = null;
let tutorialAutoAvanceTimeout: ReturnType<typeof setTimeout> | null = null;
let audioElLocal: HTMLAudioElement | null = null;
let idiomaCambiadoListener: ((ev: Event) => void) | null = null;

const LANG_TAG_MAP: Record<string, string> = {
  es: 'es-ES',
  en: 'en-US',
  pt: 'pt-BR',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT',
  zh: 'zh-CN',
  ru: 'ru-RU',
  ja: 'ja-JP',
  ko: 'ko-KR',
  ar: 'ar-SA',
  hi: 'hi-IN',
  bn: 'bn-IN',
};

const EDGE_VOICE_MAP: Record<string, string> = {
  zh: 'zh-CN-XiaoxiaoNeural',
  hi: 'hi-IN-SwaraNeural',
  ar: 'ar-SA-ZariyahNeural',
  bn: 'bn-IN-TanishaaNeural',
  ru: 'ru-RU-SvetlanaNeural',
  en: 'en-US-JennyNeural',
  fr: 'fr-FR-DeniseNeural',
  de: 'de-DE-KatjaNeural',
  pt: 'pt-BR-FranciscaNeural',
  it: 'it-IT-ElsaNeural',
  ja: 'ja-JP-NanamiNeural',
  ko: 'ko-KR-SunHiNeural',
  es: 'es-MX-DaliaNeural',
};

function obtenerAudioElTutorial(): HTMLAudioElement | null {
  const win = getTutorialHostWindow();
  if (win?._tutorialAudioEl) return win._tutorialAudioEl;
  if (!audioElLocal && typeof Audio !== 'undefined') {
    audioElLocal = new Audio();
    syncTutorialLegacy({ _tutorialAudioEl: audioElLocal });
  }
  return audioElLocal;
}

export function limpiarTextoParaLocucionTour(textoHTML: string): string {
  return (textoHTML || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/['"«“]?\s*✕\s*['"»”]?/g, ' tache ')
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .replace(/[👉✨💡📋📚🧠⚙️🎧🔊🎉🎙️✅🎯➔◀✕•]/g, ' ')
    .replace(/\(\s*[/,·—-]*\s*\)/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, ' y ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function cancelarAutoAvancePendiente(): void {
  if (tutorialAutoAvanceTimeout) {
    clearTimeout(tutorialAutoAvanceTimeout);
    tutorialAutoAvanceTimeout = null;
  }
}

export function estaNarrandoAudioTutorial(): boolean {
  const audio = obtenerAudioElTutorial();
  if (audio && audio.src && !audio.paused && !audio.ended) return true;
  if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) return true;
  return false;
}

export function detenerAudioTutorial(): void {
  tutorialSpeechToken += 1;
  tutorialState.pausado = false;
  actualizarBotonPausaTour(typeof document !== 'undefined' ? document.getElementById('btn-tour-pause') : null);
  if (tutorialSpeechTimeout) {
    clearTimeout(tutorialSpeechTimeout);
    tutorialSpeechTimeout = null;
  }
  cancelarAutoAvancePendiente();
  const audio = obtenerAudioElTutorial();
  if (audio) {
    try {
      audio.ontimeupdate = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.currentTime = 0;
      audio.src = '';
    } catch {
      // ignorar error de parada de audio
    }
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignorar error de cancelación WebSpeech
    }
  }
}

function renderizarBotonAudioFallback(btn: HTMLElement | null, muteado: boolean): void {
  if (!btn) return;
  tutorialHooks.actualizarBotonAudioTour(btn);
  if (btn.querySelector('#tour-btn-voz-texto')) return;
  const svg = muteado
    ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
    : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
  const txt = getTourText(muteado ? 'tour-btn-voz-mute' : 'tour-btn-voz-on', 'Voz');
  btn.innerHTML = `${svg}<span id="tour-btn-voz-texto" data-i18n="tour-btn-voz">${txt}</span>`;
  btn.title = getTourText(
    muteado ? 'tour-btn-voz-mute-title' : 'tour-btn-voz-on-title',
    muteado
      ? 'Voz del tutorial silenciada (haz clic para activar)'
      : 'Voz del tutorial activa (haz clic para silenciar)'
  );
}

function narrarPasoActual(paso: PasoTour | undefined): void {
  if (!paso) return;
  const instruccion = typeof paso.getInstruccion === 'function' ? paso.getInstruccion() : (paso.instruccion || '');
  const locucion = typeof paso.getLocucion === 'function' ? paso.getLocucion() : (paso.locucion || instruccion);
  const autoAvanzar = typeof paso.autoAvanzarTrasLectura === 'function'
    ? paso.autoAvanzarTrasLectura()
    : Boolean(paso.autoAvanzarTrasLectura);
  void narrarPasoTutorial(locucion, autoAvanzar);
}

export function toggleAudioTutorial(): void {
  const nuevoMute = !tutorialState.audioMuteado;
  setTutorialAudioMuteado(nuevoMute);
  const btn = document.getElementById('btn-tour-audio-toggle');
  if (nuevoMute) {
    detenerAudioTutorial();
    renderizarBotonAudioFallback(btn, true);
    return;
  }
  renderizarBotonAudioFallback(btn, false);
  if (esTutorialActivo()) {
    narrarPasoActual(tutorialHooks.getPasosTour()[tutorialState.pasoActual]);
  }
}

export function actualizarBotonPausaTour(btn: HTMLElement | null): void {
  if (!btn) return;
  const pausado = Boolean(tutorialState.pausado);
  const svg = pausado
    ? '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>'
    : '<svg class="lira-svg-icon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
  const key = pausado ? 'tour-btn-reanudar' : 'tour-btn-pausa';
  const txt = getTourText(key, pausado ? 'Reanudar' : 'Pausa');
  btn.innerHTML = `${svg}<span id="tour-btn-pausa-texto" data-i18n="${key}">${txt}</span>`;
  btn.title = getTourText(
    pausado ? 'tour-btn-reanudar-title' : 'tour-btn-pausa-title',
    pausado ? 'Reanudar el tutorial' : 'Pausar el tutorial'
  );
}

function pausarTutorialActual(btn: HTMLElement | null, audio: HTMLAudioElement | null): void {
  tutorialState.pausado = true;
  cancelarAutoAvancePendiente();
  if (tutorialSpeechTimeout) {
    clearTimeout(tutorialSpeechTimeout);
    tutorialSpeechTimeout = null;
  }
  try {
    if (audio && audio.src && !audio.paused && !audio.ended) audio.pause();
    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) {
      window.speechSynthesis.pause();
    }
  } catch {
    // ignorar error al pausar
  }
  pausarStoryboardPaso();
  actualizarBotonPausaTour(btn);
}

function intentarReanudarAudioExistente(audio: HTMLAudioElement | null): boolean {
  if (audio && audio.src && audio.paused && !audio.ended && audio.currentTime > 0) {
    void audio.play().catch(() => {});
    return true;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis?.paused) {
    try {
      window.speechSynthesis.resume();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function togglePausaTutorial(): void {
  if (!esTutorialActivo()) return;
  const btn = document.getElementById('btn-tour-pause');
  const audio = obtenerAudioElTutorial();
  if (!tutorialState.pausado) {
    pausarTutorialActual(btn, audio);
    return;
  }
  tutorialState.pausado = false;
  actualizarBotonPausaTour(btn);
  reanudarStoryboardPaso();
  if (!intentarReanudarAudioExistente(audio) && !tutorialState.audioMuteado) {
    narrarPasoActual(tutorialHooks.getPasosTour()[tutorialState.pasoActual]);
  }
}

export function repetirAudioTutorial(): void {
  if (!esTutorialActivo()) return;
  const paso = tutorialHooks.getPasosTour()[tutorialState.pasoActual];
  if (!paso) return;
  if (tutorialState.audioMuteado) {
    setTutorialAudioMuteado(false);
    renderizarBotonAudioFallback(document.getElementById('btn-tour-audio-toggle'), false);
  }
  reiniciarStoryboardPaso();
  narrarPasoActual(paso);
}

function sigueVigenteAudio(tokenLocal: number): boolean {
  return tokenLocal === tutorialSpeechToken && esTutorialActivo() && !tutorialState.audioMuteado && !tutorialState.pausado;
}

function crearAvanzarSiAuto(tokenLocal: number, pasoActual: number, autoAvanzar: boolean): () => void {
  return () => {
    if (tokenLocal !== tutorialSpeechToken || !esTutorialActivo() || tutorialState.pausado) return;
    if (tutorialState.pasoActual !== pasoActual || !autoAvanzar) return;
    if (tutorialAutoAvanceTimeout) {
      clearTimeout(tutorialAutoAvanceTimeout);
      tutorialAutoAvanceTimeout = null;
    }
    tutorialAutoAvanceTimeout = setTimeout(() => {
      if (tokenLocal !== tutorialSpeechToken || !esTutorialActivo() || tutorialState.pausado) return;
      if (tutorialState.pasoActual !== pasoActual) return;
      tutorialHooks.avanzarPasoTutorial();
    }, 700);
  };
}

function buscarVozWebSpeechLocal(langIso: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null;
  const voces = window.speechSynthesis.getVoices();
  if (!voces || voces.length === 0) return null;
  return voces.find((v) => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith(langIso)) || null;
}

function reproducirAudioBase64(
  audio: HTMLAudioElement,
  audioB64: string,
  mime: string | undefined,
  tokenLocal: number,
  avanzarSiAuto: () => void
): Promise<void> {
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  audio.currentTime = 0;
  audio.src = `data:${mime || 'audio/mpeg'};base64,${audioB64}`;
  audio.ontimeupdate = () => {
    if (tokenLocal !== tutorialSpeechToken) return;
    if (audio.duration > 0) {
      sincronizarProgresoStoryboardAudio(audio.currentTime / audio.duration);
    }
  };
  audio.onended = () => {
    completarStoryboardPaso();
    avanzarSiAuto();
  };
  audio.onerror = () => { if (tokenLocal === tutorialSpeechToken) avanzarSiAuto(); };
  cancelarAutoAvancePendiente();
  return audio.play();
}

function obtenerSintetizadorEdge(): NonNullable<ReturnType<typeof getTutorialHostWindow>>['eel'] extends infer E
  ? E extends { sintetizar_audio_tutorial?: infer F } ? F : undefined
  : undefined {
  if (esModoPrivacidadTutorial()) return undefined;
  return getTutorialHostWindow()?.eel?.sintetizar_audio_tutorial;
}

function manejarErrorAudioEdge(err: unknown): boolean {
  if (err instanceof Error && err.name === 'AbortError') return true;
  console.warn('⚠️ [TUTORIAL] Fallback Edge-TTS falló, usando speechSynthesis:', err);
  return false;
}

async function intentarAudioEdgeTutorial(
  textoPlano: string,
  langIso: string,
  tokenLocal: number,
  avanzarSiAuto: () => void
): Promise<boolean> {
  const audio = obtenerAudioElTutorial();
  const sintetizar = obtenerSintetizadorEdge();
  if (!audio || typeof sintetizar !== 'function') return false;
  const vozEdge = EDGE_VOICE_MAP[langIso] || 'en-US-JennyNeural';
  try {
    if (!sigueVigenteAudio(tokenLocal)) return true;
    const res = await sintetizar(textoPlano, vozEdge, langIso)();
    if (!sigueVigenteAudio(tokenLocal)) return true;
    if (!res?.ok || !res.audio_b64) return false;
    await reproducirAudioBase64(audio, res.audio_b64, res.mime, tokenLocal, avanzarSiAuto);
    return true;
  } catch (err) {
    return manejarErrorAudioEdge(err);
  }
}

function hablarConWebSpeech(
  textoPlano: string,
  targetLang: string,
  vozLocal: SpeechSynthesisVoice | null,
  tokenLocal: number,
  avanzarSiAuto: () => void
): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const synth = window.speechSynthesis;
  try {
    if (synth.paused) synth.resume();
    if (synth.speaking || synth.pending) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(textoPlano);
    utterance.lang = targetLang;
    utterance.rate = 1.05;
    if (vozLocal) utterance.voice = vozLocal;
    utterance.onstart = () => {
      if (tokenLocal === tutorialSpeechToken) cancelarAutoAvancePendiente();
    };
    utterance.onboundary = (ev) => {
      if (tokenLocal !== tutorialSpeechToken) return;
      sincronizarProgresoStoryboardAudio(Math.min(0.98, ev.charIndex / Math.max(1, textoPlano.length)));
    };
    utterance.onend = () => {
      completarStoryboardPaso();
      avanzarSiAuto();
    };
    syncTutorialLegacy({ _tutorialActiveUtterance: utterance });
    synth.speak(utterance);
    programarReintentoWebSpeech(textoPlano, targetLang, utterance.voice, tokenLocal, avanzarSiAuto);
  } catch (err) {
    console.warn('⚠️ [TUTORIAL] Error al reproducir síntesis del paso:', err);
  }
}

function programarReintentoWebSpeech(
  textoPlano: string,
  targetLang: string,
  voice: SpeechSynthesisVoice | null,
  tokenLocal: number,
  avanzarSiAuto: () => void
): void {
  setTimeout(() => {
    if (!sigueVigenteAudio(tokenLocal) || typeof window === 'undefined' || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;
    try {
      if (synth.paused) synth.resume();
      if (synth.speaking || synth.pending) return;
      synth.cancel();
      const retry = new SpeechSynthesisUtterance(textoPlano);
      retry.lang = targetLang;
      retry.rate = 1.05;
      if (voice) retry.voice = voice;
      retry.onstart = () => {
        if (tokenLocal === tutorialSpeechToken) cancelarAutoAvancePendiente();
      };
      retry.onboundary = (ev) => {
        if (tokenLocal !== tutorialSpeechToken) return;
        sincronizarProgresoStoryboardAudio(Math.min(0.98, ev.charIndex / Math.max(1, textoPlano.length)));
      };
      retry.onend = () => {
        completarStoryboardPaso();
        avanzarSiAuto();
      };
      syncTutorialLegacy({ _tutorialActiveUtterance: retry });
      synth.speak(retry);
    } catch {
      // ignorar fallo de reintento WebSpeech
    }
  }, 380);
}

export async function narrarPasoTutorial(textoHTML: string, autoAvanzar = false): Promise<void> {
  detenerAudioTutorial();
  if (!esTutorialActivo() || tutorialState.audioMuteado) return;
  const tokenLocal = ++tutorialSpeechToken;
  const pasoActual = tutorialState.pasoActual;
  const textoPlano = limpiarTextoParaLocucionTour(textoHTML);
  if (!textoPlano) return;

  const langIso = detectarIdiomaTutorialActivo();
  const targetLang = LANG_TAG_MAP[langIso] || `${langIso}-${langIso.toUpperCase()}`;

  if (autoAvanzar) {
    const palabras = textoPlano.split(/\s+/).length;
    const duracionMs = Math.max(6000, Math.min(35000, Math.round((palabras / 2.2) * 1000) + 1800));
    const programarFallback = (esperaMs: number): void => {
      tutorialAutoAvanceTimeout = setTimeout(() => {
        if (tokenLocal !== tutorialSpeechToken || !esTutorialActivo() || tutorialState.pausado) return;
        if (tutorialState.pasoActual !== pasoActual) return;
        if (estaNarrandoAudioTutorial()) {
          programarFallback(1500);
          return;
        }
        tutorialHooks.avanzarPasoTutorial();
      }, esperaMs);
    };
    programarFallback(duracionMs);
  }

  tutorialSpeechTimeout = setTimeout(async () => {
    if (!sigueVigenteAudio(tokenLocal)) return;
    const avanzarSiAuto = crearAvanzarSiAuto(tokenLocal, pasoActual, autoAvanzar);
    const vozLocal = buscarVozWebSpeechLocal(langIso);
    if (!vozLocal) {
      const reproducido = await intentarAudioEdgeTutorial(textoPlano, langIso, tokenLocal, avanzarSiAuto);
      if (reproducido) return;
    }
    if (!sigueVigenteAudio(tokenLocal)) return;
    hablarConWebSpeech(textoPlano, targetLang, vozLocal, tokenLocal, avanzarSiAuto);
  }, 160);
}

export function inicializarAudioTutorialListeners(): void {
  if (typeof window === 'undefined' || idiomaCambiadoListener) return;
  obtenerAudioElTutorial();
  idiomaCambiadoListener = (ev: Event) => {
    const detail = (ev as CustomEvent<{ idioma?: string }>).detail;
    const lang = (detail?.idioma || 'es').toLowerCase().trim().slice(0, 2);
    const limpiar = getTutorialHostWindow()?.eel?.limpiar_cache_audio_tutorial;
    if (typeof limpiar === 'function') void limpiar(lang)();
  };
  window.addEventListener('lira:idioma-cambiado', idiomaCambiadoListener);
}

export function destruirAudioTutorialListeners(): void {
  detenerAudioTutorial();
  if (typeof window !== 'undefined' && idiomaCambiadoListener) {
    window.removeEventListener('lira:idioma-cambiado', idiomaCambiadoListener);
    idiomaCambiadoListener = null;
  }
}
