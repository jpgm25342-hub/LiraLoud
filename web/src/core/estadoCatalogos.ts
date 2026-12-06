import type { IdiomaVozEntry, OpcionesPoblarSelectIdiomas } from './types';

export const nombresAcciones: Record<string, string> = {
  play_pause: 'Reproducir / Pausar',
  add_limit: ' Añadir Límite',
  add_abbr: ' Crear Abreviatura',
  speed_up: ' Subir Velocidad',
  speed_down: ' Bajar Velocidad',
  prev_page: 'Página Anterior',
  next_page: 'Página Siguiente',
  open_pdf: ' Abrir PDF',
  prev_sentence: 'Oración Anterior',
  next_sentence: 'Oración Siguiente',
  cycle_voice: 'Cambiar Voz (Ciclo)',
  toggle_dicc: ' Mostrar/Ocultar Dicc.',
  toggle_highlighter: 'Marcatextos',
  toggle_eraser: 'Borrador',
  crear_nota: 'Crear Nota Rápida',
  toggle_notas: 'Cuaderno de Notas',
  capturar_recorte: 'Capturar Recorte (Gestor Extracción)',
};

export const MAPA_IDIOMAS: Record<string, string> = {
  es: 'Español',
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  ru: 'Русский',
  ar: 'العربية',
  hi: 'हिन्दी',
  bn: 'বাংলা',
};

export function obtenerNombreIdioma(codigoIso: string): string {
  if (!codigoIso) return '';
  const prefijo = codigoIso.split('-')[0].toLowerCase();
  return MAPA_IDIOMAS[prefijo] || codigoIso.toUpperCase();
}

export const IDIOMAS_VOCES: ReadonlyArray<IdiomaVozEntry> = [
  ['af', 'Afrikaans'], ['sq', 'Shqip'], ['de', 'Deutsch'], ['am', 'አማርኛ'],
  ['ar', 'العربية'], ['az', 'Azərbaycan'], ['bn', 'বাংলা'], ['my', 'မြန်မာ'],
  ['bs', 'Bosanski'], ['bg', 'Български'], ['kn', 'ಕನ್ನಡ'], ['ca', 'Català'],
  ['cs', 'Čeština'], ['zh', '中文'], ['si', 'සිංහල'], ['ko', '한국어'],
  ['hr', 'Hrvatski'], ['da', 'Dansk'], ['sk', 'Slovenčina'], ['sl', 'Slovenščina'],
  ['es', 'Español'], ['et', 'Eesti'], ['fi', 'Suomi'], ['fr', 'Français'],
  ['cy', 'Cymraeg'], ['gl', 'Galego'], ['ka', 'ქართული'], ['el', 'Ελληνικά'],
  ['gu', 'ગુજરાતી'], ['he', 'עברית'], ['hi', 'हिन्दी'], ['nl', 'Nederlands'],
  ['hu', 'Magyar'], ['id', 'Bahasa Indonesia'], ['en', 'English'], ['iu', 'ᐃᓄᒃᑎᑐᑦ'],
  ['ga', 'Gaeilge'], ['is', 'Íslenska'], ['it', 'Italiano'], ['ja', '日本語'],
  ['jv', 'Basa Jawa'], ['km', 'ភាសាខ្មែរ'], ['kk', 'Қазақша'], ['lo', 'ລາວ'],
  ['lv', 'Latviešu'], ['lt', 'Lietuvių'], ['mk', 'Македонски'], ['ml', 'മലയാളം'],
  ['ms', 'Bahasa Melayu'], ['mt', 'Malti'], ['mr', 'मराठी'], ['mn', 'Монгол'],
  ['ne', 'नेपाली'], ['nb', 'Norsk'], ['ps', 'پښتو'], ['fa', 'فارسی'],
  ['pl', 'Polski'], ['pt', 'Português'], ['ro', 'Română'], ['ru', 'Русский'],
  ['sr', 'Српски'], ['so', 'Soomaali'], ['sw', 'Kiswahili'], ['sv', 'Svenska'],
  ['th', 'ไทย'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['tr', 'Türkçe'],
  ['uk', 'Українська'], ['ur', 'اردو'], ['uz', 'Oʻzbekcha'], ['vi', 'Tiếng Việt'],
  ['zu', 'isiZulu'],
];

export const ALIASES_IDIOMAS: Record<string, string> = {
  af: 'afrikaans afrikáans', sq: 'albanian albanés shqip', de: 'german alemán aleman deutsch',
  am: 'amharic amhárico', ar: 'arabic árabe arabe', az: 'azerbaijani azerbaiyano',
  bn: 'bengali bengalí bangla', my: 'burmese birmano', bs: 'bosnian bosnio',
  bg: 'bulgarian búlgaro', kn: 'kannada canarés', ca: 'catalan catalán',
  cs: 'czech checo', zh: 'chinese chino mandarin', si: 'sinhala cingalés',
  ko: 'korean coreano', hr: 'croatian croata', da: 'danish danés',
  sk: 'slovak eslovaco', sl: 'slovenian esloveno', es: 'spanish español espanol',
  et: 'estonian estonio', fi: 'finnish finlandés', fr: 'french francés frances',
  cy: 'welsh galés', gl: 'galician gallego', ka: 'georgian georgiano',
  el: 'greek griego', gu: 'gujarati guyaratí', he: 'hebrew hebreo',
  hi: 'hindi हिन्दी', nl: 'dutch holandés neerlandés', hu: 'hungarian húngaro',
  id: 'indonesian indonesio', en: 'english inglés ingles', iu: 'inuktitut',
  ga: 'irish irlandés', is: 'icelandic islandés', it: 'italian italiano',
  ja: 'japanese japonés japones', jv: 'javanese javanés', km: 'khmer jemer',
  kk: 'kazakh kazajo', lo: 'lao', lv: 'latvian letón', lt: 'lithuanian lituano',
  mk: 'macedonian macedonio', ml: 'malayalam', ms: 'malay malayo',
  mt: 'maltese maltés', mr: 'marathi maratí', mn: 'mongolian mongol',
  ne: 'nepali nepalí', nb: 'norwegian noruego', ps: 'pashto pastún',
  fa: 'persian persa farsi', pl: 'polish polaco', pt: 'portuguese portugués portugues',
  ro: 'romanian rumano', ru: 'russian ruso', sr: 'serbian serbio',
  so: 'somali somalí', sw: 'swahili suajili', sv: 'swedish sueco',
  th: 'thai tailandés', ta: 'tamil', te: 'telugu', tr: 'turkish turco',
  uk: 'ukrainian ucraniano', ur: 'urdu', uz: 'uzbek uzbeko',
  vi: 'vietnamese vietnamita', zu: 'zulu zulú',
};

function crearOpcionIdioma(
  codigo: string,
  nombre: string,
  aliases?: string
): HTMLOptionElement {
  const opt = document.createElement('option');
  opt.value = codigo;
  opt.textContent = nombre;
  if (aliases) opt.dataset.aliases = aliases;
  return opt;
}

export function poblarSelectIdiomas(
  selectEl: HTMLSelectElement | null,
  opciones?: OpcionesPoblarSelectIdiomas
): void {
  if (!selectEl || typeof document === 'undefined') return;
  if (opciones?.limpiar) {
    selectEl.textContent = '';
  }
  if (opciones?.incluirPlaceholder) {
    const ph = opciones.incluirPlaceholder;
    selectEl.appendChild(crearOpcionIdioma(ph.value, ph.text));
  }
  for (const [codigo, nombre] of IDIOMAS_VOCES) {
    selectEl.appendChild(crearOpcionIdioma(codigo, nombre, ALIASES_IDIOMAS[codigo]));
  }
}
