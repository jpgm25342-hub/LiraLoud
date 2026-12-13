export interface VozPythonItem {
  id?: string;
  nombre?: string;
  tipo?: string;
  local?: boolean;
  idiomas?: readonly string[];
}
export interface VozSistemaItem { name?: string; lang?: string; }
export interface VozDisponible { id: string; nombre: string; origen: 'nube' | 'piper' | 'navegador'; }
export interface OpcionesPoblarVocesSimples { piperColor?: string; piperWeight?: string; inputBusquedaId?: string | null; }
export interface OpcionesFiltrarCombo { incluirAliases?: boolean; autoseleccionarUnico?: boolean; }
export interface SeleccionComboDetalle {
  sel: HTMLSelectElement; inp: HTMLInputElement; opt: HTMLOptionElement; valorNuevo: string; yaTeniaMismoTexto: boolean;
}

export const MAPA_IDIOMAS_LIVE_ALIAS: Readonly<Record<string, string>> = {
  'español': 'es', espanol: 'es', spanish: 'es', mexico: 'es-mx',
  'inglés': 'en', ingles: 'en', english: 'en',
  'francés': 'fr', frances: 'fr', 'français': 'fr', french: 'fr',
  'alemán': 'de', aleman: 'de', deutsch: 'de', german: 'de',
  italiano: 'it', italian: 'it',
  'portugués': 'pt', portugues: 'pt', 'português': 'pt', portuguese: 'pt',
  'japonés': 'ja', japones: 'ja', '日本語': 'ja', japanese: 'ja',
  chino: 'zh', '中文': 'zh', chinese: 'zh',
  coreano: 'ko', '한국어': 'ko', korean: 'ko',
  ruso: 'ru', 'русский': 'ru', russian: 'ru',
  'árabe': 'ar', arabe: 'ar', 'العربية': 'ar', arabic: 'ar',
  hindi: 'hi', 'हिन्दी': 'hi',
  'bengalí': 'bn', bengali: 'bn', 'বাংলা': 'bn',
};

export const IDIOMAS_KITTEN_PICO: ReadonlySet<string> = new Set([
  'de', 'en', 'es', 'fr', 'hi', 'it', 'pt', 'ru'
]);

export const IDIOMAS_KITTEN_MINI: ReadonlySet<string> = new Set([
  'da', 'de', 'en', 'es', 'fi', 'fr', 'hi', 'it', 'ja', 'ko', 'nl', 'pt', 'ru', 'sv', 'sw', 'tr'
]);

export const IDIOMAS_SUPERTONIC: ReadonlySet<string> = new Set([
  'ar', 'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'hi', 'hr', 'hu',
  'id', 'it', 'ja', 'ko', 'lt', 'lv', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv',
  'tr', 'uk', 'vi'
]);

export const IDIOMAS_POCKET: ReadonlySet<string> = new Set([
  'de', 'en', 'es', 'fr', 'it', 'pt'
]);

export const PREFIJOS_VOZ_LOCAL: readonly string[] = [
  'local-', 'kokoro:', 'pocket:', 'kitten-pico:', 'kitten-mini:', 'supertonic:', 'coqui:', 'mms:', 'onecore:'
];

export function esVozLocalExtendida(vozId: string): boolean {
  const vLower = String(vozId || '').toLowerCase();
  return (
    vLower.startsWith('kokoro:') ||
    vLower.startsWith('pocket:') ||
    vLower.startsWith('kitten-pico:') ||
    vLower.startsWith('kitten-mini:') ||
    vLower.startsWith('supertonic:') ||
    vLower.startsWith('coqui:') ||
    vLower.startsWith('mms:') ||
    vLower.startsWith('onecore:')
  );
}

export function esVozOnlineRestringida(vozId: string): boolean {
  const vLower = String(vozId || '').toLowerCase();
  if (vLower.includes('online') || vLower.includes('natural')) {
    return true;
  }
  if (vLower.startsWith('local-') || vLower.endsWith('.onnx') || vLower.includes('kokoro')) {
    return false;
  }
  if (esVozLocalExtendida(vLower)) {
    return false;
  }
  return true;
}

function clasificarVozNube(
  id: string,
  nombre: string,
  langFilter: string,
  langLower: string
): VozDisponible | null {
  const idLower = id.toLowerCase();
  const coincide = !langFilter || idLower.includes(`-${langLower}-`) || idLower.startsWith(langLower);
  return coincide ? { id, nombre, origen: 'nube' } : null;
}

function clasificarVozPiper(id: string, nombre: string, langFilter: string): VozDisponible | null {
  const idFinal = id.startsWith('Local-') ? id : `Local-${id}`;
  const nombreArchivo = idFinal.replace('Local-', '');
  return !langFilter || nombreArchivo.startsWith(langFilter)
    ? { id: idFinal, nombre, origen: 'piper' }
    : null;
}

function clasificarVozLocalExtendida(
  v: VozPythonItem,
  id: string,
  nombre: string,
  langFilter: string,
  langLower: string
): VozDisponible | null {
  if (!langFilter) return { id, nombre, origen: 'piper' };
  const arr = v.idiomas;
  if (Array.isArray(arr) && arr.length > 0) {
    const coincide = arr.some((i) => {
      const code = String(i).toLowerCase().split(/[-_]/)[0];
      return code === langLower;
    });
    return coincide ? { id, nombre, origen: 'piper' } : null;
  }
  return vozCoincideConIdioma(id, langLower) ? { id, nombre, origen: 'piper' } : null;
}

function esIdentificadorVozLocal(v: VozPythonItem, idLower: string): boolean {
  return (
    v.tipo === 'local' ||
    v.local === true ||
    idLower.startsWith('local-') ||
    idLower.endsWith('.onnx') ||
    esVozLocalExtendida(idLower)
  );
}

export function clasificarVozPython(
  v: VozPythonItem,
  langFilter: string,
  langLower: string,
  modoPrivacidadActivo: boolean
): VozDisponible | null {
  const id = v.id ?? '';
  const nombre = v.nombre ?? id;
  const idLower = id.toLowerCase();
  const esLocal = esIdentificadorVozLocal(v, idLower);

  if (!esLocal || v.tipo === 'nube') {
    return modoPrivacidadActivo ? null : clasificarVozNube(id, nombre, langFilter, langLower);
  }
  if (esVozLocalExtendida(idLower)) {
    return clasificarVozLocalExtendida(v, id, nombre, langFilter, langLower);
  }
  return clasificarVozPiper(id, nombre, langFilter);
}

export function clasificarVozSistema(
  v: VozSistemaItem,
  langFilter: string,
  modoPrivacidadActivo: boolean
): VozDisponible | null {
  const nombre = v.name ?? '';
  if (modoPrivacidadActivo) {
    const nombreLower = nombre.toLowerCase();
    if (nombreLower.includes('online') || nombreLower.includes('natural')) return null;
  }
  const lang = v.lang ?? '';
  return !langFilter || lang.startsWith(langFilter)
    ? { id: nombre, nombre, origen: 'navegador' }
    : null;
}

export function recolectarVocesDisponiblesPure(
  vocesPython: readonly VozPythonItem[] | null | undefined,
  vocesSistema: readonly VozSistemaItem[] | null | undefined,
  langFilter = 'es',
  modoPrivacidadActivo = false
): VozDisponible[] {
  const safePython = Array.isArray(vocesPython) ? vocesPython : [];
  const safeSistema = Array.isArray(vocesSistema) ? vocesSistema : [];
  const langLower = String(langFilter || '').toLowerCase();
  const todasLasVoces: VozDisponible[] = [];

  for (const v of safePython) {
    const entrada = clasificarVozPython(v, langFilter, langLower, modoPrivacidadActivo);
    if (entrada) todasLasVoces.push(entrada);
  }
  for (const v of safeSistema) {
    const entrada = clasificarVozSistema(v, langFilter, modoPrivacidadActivo);
    if (entrada) todasLasVoces.push(entrada);
  }
  return todasLasVoces;
}

const MAPA_KOKORO_LANG: Readonly<Record<string, string>> = {
  ef: 'es', em: 'es', af: 'en', am: 'en', bf: 'en', bm: 'en',
  ff: 'fr', 'if': 'it', im: 'it', pf: 'pt', pm: 'pt',
  jf: 'ja', jm: 'ja', zf: 'zh', zm: 'zh', hf: 'hi', hm: 'hi',
};

const MAPA_MMS_LANG: Readonly<Record<string, string>> = {
  spa: 'es', eng: 'en', fra: 'fr', deu: 'de', por: 'pt', ita: 'it', rus: 'ru',
};

function coincideKokoroIdioma(sub: string, langIso: string): boolean {
  const pref = sub.slice(0, 2);
  return MAPA_KOKORO_LANG[pref] === langIso;
}

function coincideMotorMultilingue(vLower: string, iso: string): boolean {
  if (vLower.startsWith('supertonic:')) return IDIOMAS_SUPERTONIC.has(iso);
  if (vLower.startsWith('kitten-pico:')) return IDIOMAS_KITTEN_PICO.has(iso);
  if (vLower.startsWith('kitten-mini:')) return IDIOMAS_KITTEN_MINI.has(iso);
  if (vLower.startsWith('pocket:')) return IDIOMAS_POCKET.has(iso);
  return false;
}

function coincideMotorSingular(vLower: string, iso: string): boolean {
  if (vLower.startsWith('coqui:')) {
    const resto = vLower.slice(6);
    return resto.startsWith(`${iso}_`) || resto.startsWith(`${iso}-`);
  }
  if (vLower.startsWith('mms:')) {
    const iso3 = vLower.slice(4).split(/[_:-]/)[0];
    return MAPA_MMS_LANG[iso3] === iso || iso3 === iso;
  }
  if (vLower.startsWith('kokoro:')) {
    return coincideKokoroIdioma(vLower.slice(7), iso);
  }
  return false;
}

export function vozCoincideConIdioma(vozId: string, langIso: string): boolean {
  if (!vozId || !langIso) return false;
  const iso = langIso.toLowerCase().split(/[-_]/)[0];
  const vLower = vozId.toLowerCase();
  if (coincideMotorMultilingue(vLower, iso) || coincideMotorSingular(vLower, iso)) {
    return true;
  }
  const norm = vLower.replace(/^(edge-|local-)/, '');
  return norm.startsWith(`${iso}-`) || norm.startsWith(`${iso}_`);
}

export function resolverCodigoIdiomaLive(inputStr: string, selectFallback = ''): string {
  const norm = String(inputStr || '').toLowerCase().trim();
  return MAPA_IDIOMAS_LIVE_ALIAS[norm] || selectFallback || norm;
}

export function coincideOpcionCombo(
  texto: string,
  valor: string,
  aliases: string,
  query: string,
  incluirAliases = false
): boolean {
  const q = String(query || '').toLowerCase();
  if (texto.toLowerCase().includes(q)) return true;
  if (!incluirAliases) return false;
  return valor.toLowerCase() === q || aliases.toLowerCase().includes(q);
}
