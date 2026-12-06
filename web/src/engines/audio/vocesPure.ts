export interface VozPythonItem { id?: string; nombre?: string; tipo?: string; local?: boolean; }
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

export function esVozOnlineRestringida(vozId: string): boolean {
  const vLower = String(vozId || '').toLowerCase();
  return (
    vLower.includes('online') ||
    vLower.includes('natural') ||
    (!vLower.startsWith('local-') && !vLower.endsWith('.onnx') && !vLower.includes('kokoro'))
  );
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

export function clasificarVozPython(
  v: VozPythonItem,
  langFilter: string,
  langLower: string,
  modoPrivacidadActivo: boolean
): VozDisponible | null {
  const id = v.id ?? '';
  const nombre = v.nombre ?? id;
  const esNube = v.tipo === 'nube' || (!id.startsWith('Local-') && !id.endsWith('.onnx'));
  if (esNube) {
    return modoPrivacidadActivo ? null : clasificarVozNube(id, nombre, langFilter, langLower);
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

export function vozCoincideConIdioma(vozId: string, langIso: string): boolean {
  if (!vozId || !langIso) return false;
  const norm = vozId.toLowerCase().replace(/^(edge-|local-)/, '');
  return norm.startsWith(`${langIso}-`) || norm.startsWith(`${langIso}_`);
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
