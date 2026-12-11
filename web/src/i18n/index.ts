import { atom } from 'nanostores';
import { invocarServicioApp, registrarServiciosApp } from '../core/appServices';
import { patchRuntimeState } from '../store/runtimeState';
import { aplicarTraduccionesDOM } from './i18nDom';
import { esCodigoIdiomaValido, traducirTextoPure } from './i18nPure';
import { IDIOMAS_SOPORTADOS, LOCALES_I18N } from './locales';
import type {
  CodigoIdioma,
  MapaDiccionariosI18n,
  ParametrosI18n,
} from './types';

export type {
  CodigoIdioma,
  DiccionarioI18n,
  I18nEngineBridgeCallbacks,
  MapaDiccionariosI18n,
  ParametrosI18n,
} from './types';
export { IDIOMAS_SOPORTADOS, LOCALES_I18N };

export const $idiomaActual = atom<CodigoIdioma>('es');

function leerIdiomaGuardadoLocal(): CodigoIdioma {
  try {
    if (typeof localStorage === 'undefined') return 'es';
    const guardado = localStorage.getItem('liraloud_idioma_ui');
    return esCodigoIdiomaValido(guardado, LOCALES_I18N) ? guardado : 'es';
  } catch {
    return 'es';
  }
}

export function obtenerDiccionariosI18n(): MapaDiccionariosI18n {
  return LOCALES_I18N;
}

export function getCurrentLanguage(): CodigoIdioma {
  return $idiomaActual.get();
}

export function t(
  key: string,
  fallbackOrParams?: string | ParametrosI18n,
  params?: ParametrosI18n
): string {
  return traducirTextoPure(
    LOCALES_I18N,
    $idiomaActual.get(),
    key,
    fallbackOrParams,
    params
  );
}

export function translateDynamicText(
  key: string,
  fallbackOrParams?: string | ParametrosI18n,
  params?: ParametrosI18n
): string {
  return t(key, fallbackOrParams, params);
}

export function applyTranslations(root?: ParentNode): void {
  if (typeof document === 'undefined' && !root) return;
  const targetRoot: ParentNode = root ?? document;
  const lang = $idiomaActual.get();
  aplicarTraduccionesDOM(LOCALES_I18N, lang, targetRoot);

  if (typeof document !== 'undefined' && targetRoot === document) {
    invocarServicioApp('renderizarAtajos');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lira:idioma-cambiado', { detail: { idioma: lang } })
      );
    }
  }
}

export function toggleIdiomaDrop(nuevoIdioma: string): void {
  if (!esCodigoIdiomaValido(nuevoIdioma, LOCALES_I18N)) return;
  $idiomaActual.set(nuevoIdioma);
  patchRuntimeState({ currentLanguage: nuevoIdioma });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('liraloud_idioma_ui', nuevoIdioma);
    }
  } catch {
    // Ignorar errores de almacenamiento en contextos restringidos
  }
  applyTranslations();
  invocarServicioApp('guardarTodosAjustes');
}

export function toggleIdioma(): void {
  toggleIdiomaDrop($idiomaActual.get() === 'es' ? 'en' : 'es');
}

export function inicializarI18n(): void {
  const inicial = leerIdiomaGuardadoLocal();
  $idiomaActual.set(inicial);
  patchRuntimeState({ LIRA_I18N: LOCALES_I18N, currentLanguage: inicial });
  registrarServiciosApp({
    LIRA_I18N: LOCALES_I18N,
    currentLanguage: inicial,
    t,
    liraI18n: t,
    translateDynamicText,
    toggleIdioma,
    toggleIdiomaDrop,
    applyTranslations,
    getCurrentLanguage,
  });
}
