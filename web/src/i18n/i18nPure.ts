import type {
  CodigoIdioma,
  DiccionarioI18n,
  MapaDiccionariosI18n,
  ParametrosI18n,
} from './types';

function leerClaveDiccionario(
  dict: DiccionarioI18n | undefined,
  key: string
): string | undefined {
  if (!dict || !Object.prototype.hasOwnProperty.call(dict, key)) return undefined;
  const val = dict[key];
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

export function esCodigoIdiomaValido(
  val: unknown,
  dicts: MapaDiccionariosI18n
): val is CodigoIdioma {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(dicts, val);
}

export function resolverValorI18n(
  dicts: MapaDiccionariosI18n,
  lang: CodigoIdioma,
  key: string | null | undefined
): string | undefined {
  if (!key) return undefined;
  return leerClaveDiccionario(dicts[lang], key) ?? leerClaveDiccionario(dicts.es, key);
}

export function buscarTextoRawI18n(
  dicts: MapaDiccionariosI18n,
  lang: CodigoIdioma,
  key: string,
  fallback?: string
): string {
  const encontrado =
    leerClaveDiccionario(dicts[lang], key) ??
    leerClaveDiccionario(dicts.es, key) ??
    leerClaveDiccionario(dicts.en, key);
  if (encontrado !== undefined) return encontrado;
  return fallback !== undefined ? fallback : key;
}

export function interpolarTextoI18n(
  texto: string,
  params?: ParametrosI18n
): string {
  if (!params || typeof params !== 'object') return texto;
  return texto.replace(/\{(\w+)\}/g, (match, k: string) => {
    const val = params[k];
    return val !== undefined && val !== null ? String(val) : match;
  });
}

export function traducirTextoPure(
  dicts: MapaDiccionariosI18n,
  lang: CodigoIdioma,
  key: string,
  fallbackOrParams?: string | ParametrosI18n,
  params?: ParametrosI18n
): string {
  if (!key) return '';
  const esObjeto = fallbackOrParams !== null && typeof fallbackOrParams === 'object';
  const fallback = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined;
  const vars = esObjeto ? fallbackOrParams : params;
  const raw = buscarTextoRawI18n(dicts, lang, key, fallback);
  return interpolarTextoI18n(String(raw), vars);
}
