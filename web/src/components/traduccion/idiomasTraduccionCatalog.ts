export interface IdiomaTraduccionItem {
  readonly value: string;
  readonly label: string;
}

export const IDIOMAS_BASE_TRADUCCION: ReadonlyArray<IdiomaTraduccionItem> = [
  { value: 'es', label: 'Español (Spanish)' },
  { value: 'en', label: 'Inglés (English)' },
  { value: 'fr', label: 'Francés (Français)' },
  { value: 'de', label: 'Alemán (Deutsch)' },
  { value: 'it', label: 'Italiano (Italiano)' },
  { value: 'pt', label: 'Portugués (Português)' },
  { value: 'ru', label: 'Ruso (Русский)' },
  { value: 'zh-CN', label: 'Chino (中文)' },
  { value: 'ja', label: 'Japonés (日本語)' },
  { value: 'ko', label: 'Coreano (한국어)' },
  { value: 'ar', label: 'Árabe (العربية)' },
  { value: 'hi', label: 'Hindi (हिन्दी)' },
  { value: 'bn', label: 'Bengalí (বাংলা)' },
];

export const IDIOMAS_EXTENDIDOS_TRADUCCION: ReadonlyArray<IdiomaTraduccionItem> = [
  { value: 'af', label: 'Afrikáans (Afrikaans)' },
  { value: 'ak', label: 'Akan (Akan)' },
  { value: 'sq', label: 'Albanés (Shqip)' },
  { value: 'am', label: 'Amárico (አማርኛ)' },
  { value: 'hy', label: 'Armenio (Հայերեն)' },
  { value: 'as', label: 'Asamés (অসমীয়া)' },
  { value: 'ay', label: 'Aimara (Aymar aru)' },
  { value: 'az', label: 'Azerbaiyano (Azərbaycan)' },
  { value: 'bm', label: 'Bambara (Bamanankan)' },
  { value: 'eu', label: 'Euskera (Euskara)' },
  { value: 'be', label: 'Bielorruso (Беларуская)' },
  { value: 'bho', label: 'Bhojpuri (भोजपुरी)' },
  { value: 'bs', label: 'Bosnio (Bosanski)' },
  { value: 'bg', label: 'Búlgaro (Български)' },
  { value: 'my', label: 'Birmano (မြန်မာ)' },
  { value: 'ca', label: 'Catalán (Català)' },
  { value: 'ceb', label: 'Cebuano (Cebuano)' },
  { value: 'ny', label: 'Chichewa (Chichewa)' },
  { value: 'zh-TW', label: 'Chino Tradicional (繁體中文)' },
  { value: 'co', label: 'Corso (Corsu)' },
  { value: 'hr', label: 'Croata (Hrvatski)' },
  { value: 'cs', label: 'Checo (Čeština)' },
  { value: 'da', label: 'Danés (Dansk)' },
  { value: 'dv', label: 'Dhivehi (ދިވެހި)' },
  { value: 'doi', label: 'Dogri (डोगरी)' },
  { value: 'nl', label: 'Neerlandés (Nederlands)' },
  { value: 'eo', label: 'Esperanto (Esperanto)' },
  { value: 'et', label: 'Estonio (Eesti)' },
  { value: 'ee', label: 'Ewe (Eʋegbe)' },
  { value: 'tl', label: 'Tagalo (Filipino)' },
  { value: 'fi', label: 'Finés (Suomi)' },
  { value: 'fy', label: 'Frisón (Frysk)' },
  { value: 'gl', label: 'Gallego (Galego)' },
  { value: 'ka', label: 'Georgiano (ქართული)' },
  { value: 'el', label: 'Griego (Ελληνικά)' },
  { value: 'gn', label: 'Guaraní (Avañe\'ẽ)' },
  { value: 'gu', label: 'Guyaratí (ગુજરાતી)' },
  { value: 'ht', label: 'Criollo Haitiano (Kreyòl ayisyen)' },
  { value: 'ha', label: 'Hausa (Hausa)' },
  { value: 'haw', label: 'Hawaiano (ʻŌlelo Hawaiʻi)' },
  { value: 'he', label: 'Hebreo (עברית)' },
  { value: 'hmn', label: 'Hmong (Hmoob)' },
  { value: 'hu', label: 'Húngaro (Magyar)' },
  { value: 'is', label: 'Islandés (Íslenska)' },
  { value: 'ig', label: 'Igbo (Igbo)' },
  { value: 'ilo', label: 'Ilocano (Ilokano)' },
  { value: 'id', label: 'Indonesio (Bahasa Indonesia)' },
  { value: 'ga', label: 'Irlandés (Gaeilge)' },
  { value: 'jw', label: 'Javanés (Basa Jawa)' },
  { value: 'kn', label: 'Canarés (ಕನ್ನಡ)' },
  { value: 'kk', label: 'Kazajo (Қазақ тілі)' },
  { value: 'km', label: 'Jemer (ខ្មែរ)' },
  { value: 'rw', label: 'Kiñaruanda (Kinyarwanda)' },
  { value: 'gom', label: 'Konkani (कोंकणी)' },
  { value: 'kri', label: 'Krio (Krio)' },
  { value: 'ku', label: 'Kurdo Kurmanji (Kurdî)' },
  { value: 'ckb', label: 'Kurdo Sorani (کوردی)' },
  { value: 'ky', label: 'Kirguís (Кыргызча)' },
  { value: 'lo', label: 'Lao (ລາວ)' },
  { value: 'la', label: 'Latín (Latina)' },
  { value: 'lv', label: 'Letón (Latviešu)' },
  { value: 'ln', label: 'Lingala (Lingála)' },
  { value: 'lt', label: 'Lituano (Lietuvių)' },
  { value: 'lg', label: 'Luganda (Luganda)' },
  { value: 'lb', label: 'Luxemburgués (Lëtzebuergesch)' },
  { value: 'mk', label: 'Macedonio (Македонски)' },
  { value: 'mai', label: 'Maithili (मैथिली)' },
  { value: 'mg', label: 'Malgache (Malagasy)' },
  { value: 'ms', label: 'Malayo (Bahasa Melayu)' },
  { value: 'ml', label: 'Malayalam (മലയാളം)' },
  { value: 'mt', label: 'Maltés (Malti)' },
  { value: 'mi', label: 'Maorí (Māori)' },
  { value: 'mr', label: 'Maratí (मराठी)' },
  { value: 'mni-Mtei', label: 'Meiteilon (ꯃꯩꯇꯩꯂꯣꯟ)' },
  { value: 'lus', label: 'Mizo (Mizo ṭawng)' },
  { value: 'mn', label: 'Mongol (Монгол)' },
  { value: 'ne', label: 'Nepalí (नेपाली)' },
  { value: 'no', label: 'Noruego (Norsk)' },
  { value: 'or', label: 'Odia (ଓଡ଼ିଆ)' },
  { value: 'om', label: 'Oromo (Afaan Oromoo)' },
  { value: 'ps', label: 'Pastún (پښتو)' },
  { value: 'fa', label: 'Persa (فارسی)' },
  { value: 'pl', label: 'Polaco (Polski)' },
  { value: 'pa', label: 'Panyabí (ਪੰਜਾਬੀ)' },
  { value: 'qu', label: 'Quechua (Runasimi)' },
  { value: 'ro', label: 'Rumano (Română)' },
  { value: 'sm', label: 'Samoano (Gagana Samoa)' },
  { value: 'sa', label: 'Sánscrito (संस्कृतम्)' },
  { value: 'gd', label: 'Gaélico Escocés (Gàidhlig)' },
  { value: 'nso', label: 'Sepedi (Sepedi)' },
  { value: 'sr', label: 'Serbio (Српски)' },
  { value: 'st', label: 'Sesoto (Sesotho)' },
  { value: 'sn', label: 'Shona (ChiShona)' },
  { value: 'sd', label: 'Sindhi (سنڌي)' },
  { value: 'si', label: 'Cingalés (සිංහල)' },
  { value: 'sk', label: 'Eslovaco (Slovenčina)' },
  { value: 'sl', label: 'Esloveno (Slovenščina)' },
  { value: 'so', label: 'Somalí (Soomaali)' },
  { value: 'su', label: 'Sundanés (Basa Sunda)' },
  { value: 'sw', label: 'Suajili (Kiswahili)' },
  { value: 'sv', label: 'Sueco (Svenska)' },
  { value: 'tg', label: 'Tayiko (Тоҷикӣ)' },
  { value: 'ta', label: 'Tamil (தமிழ்)' },
  { value: 'tt', label: 'Tártaro (Татарча)' },
  { value: 'te', label: 'Telugu (తెలుగు)' },
  { value: 'th', label: 'Tailandés (ไทย)' },
  { value: 'ti', label: 'Tigriña (ትግርኛ)' },
  { value: 'ts', label: 'Tsonga (Xitsonga)' },
  { value: 'tr', label: 'Turco (Türkçe)' },
  { value: 'tk', label: 'Turcomano (Türkmençe)' },
  { value: 'uk', label: 'Ucraniano (Українська)' },
  { value: 'ur', label: 'Urdu (اردو)' },
  { value: 'ug', label: 'Uigur (ئۇيغۇرچە)' },
  { value: 'uz', label: 'Uzbeko (Oʻzbekcha)' },
  { value: 'vi', label: 'Vietnamita (Tiếng Việt)' },
  { value: 'cy', label: 'Galés (Cymraeg)' },
  { value: 'xh', label: 'Xhosa (isiXhosa)' },
  { value: 'yi', label: 'Yidis (ייִדיש)' },
  { value: 'yo', label: 'Yoruba (Yorùbá)' },
  { value: 'zu', label: 'Zulú (isiZulu)' },
];

export interface IdiomaTraduccionOpcion extends IdiomaTraduccionItem {
  readonly necesitaDescarga?: boolean;
}

export const IDIOMAS_ARGOS_CODES: ReadonlySet<string> = new Set([
  'es', 'en', 'fr', 'de', 'it', 'pt', 'ru', 'zh-CN', 'ja', 'ko', 'ar', 'hi', 'bn',
  'sq', 'az', 'eu', 'bg', 'ca', 'zh-TW', 'cs', 'da', 'nl', 'eo', 'et', 'fi', 'el',
  'he', 'hu', 'id', 'ga', 'lv', 'lt', 'ms', 'no', 'fa', 'pl', 'ro', 'sk', 'sl',
  'sv', 'tl', 'th', 'tr', 'uk', 'ur', 'vi',
]);

export interface OpcionesFiltroIdiomasTraduccion {
  busqueda?: string;
  mostrarMas?: boolean;
  valorActual?: string;
  modoPrivacidad?: boolean;
  motor?: string;
  idiomasOffline?: ReadonlyArray<string> | null;
}

export interface ResultadoFiltroIdiomasTraduccion {
  opciones: IdiomaTraduccionOpcion[];
  hayMasDisponibles: boolean;
  totalExtendidos: number;
  soloOffline: boolean;
}

function normalizarBusqueda(texto: string): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function coincideIdiomaOffline(codigo: string, offlineSet: Set<string>): boolean {
  const c = codigo.toLowerCase();
  return offlineSet.has(c) || offlineSet.has(c.split('-')[0]);
}

function construirPoolIdiomasPorModo(
  modoPrivacidad: boolean,
  esMotorOffline: boolean,
  offSet: Set<string> | null
): { base: IdiomaTraduccionOpcion[]; extendidos: IdiomaTraduccionOpcion[] } {
  const baseRaw: IdiomaTraduccionOpcion[] = [...IDIOMAS_BASE_TRADUCCION];
  const extRaw: IdiomaTraduccionOpcion[] = [...IDIOMAS_EXTENDIDOS_TRADUCCION];

  if (modoPrivacidad) {
    if (!offSet) return { base: baseRaw, extendidos: [] };
    return {
      base: baseRaw.filter((i) => coincideIdiomaOffline(i.value, offSet)),
      extendidos: extRaw.filter((i) => coincideIdiomaOffline(i.value, offSet)),
    };
  }
  if (esMotorOffline) {
    const mapArgos = (item: IdiomaTraduccionItem): IdiomaTraduccionOpcion => ({
      ...item,
      necesitaDescarga: offSet ? !coincideIdiomaOffline(item.value, offSet) : true,
    });
    return {
      base: baseRaw.filter((i) => IDIOMAS_ARGOS_CODES.has(i.value)).map(mapArgos),
      extendidos: extRaw.filter((i) => IDIOMAS_ARGOS_CODES.has(i.value)).map(mapArgos),
    };
  }
  return { base: baseRaw, extendidos: extRaw };
}

function seleccionarOpcionesVisibles(
  base: IdiomaTraduccionOpcion[],
  todos: IdiomaTraduccionOpcion[],
  query: string,
  mostrarMas: boolean,
  valorActual: string
): IdiomaTraduccionOpcion[] {
  let visibles = query.length > 0
    ? todos.filter((item) => {
        const lbl = normalizarBusqueda(item.label);
        const val = normalizarBusqueda(item.value);
        return lbl.includes(query) || val.includes(query);
      })
    : mostrarMas
      ? todos
      : [...base];

  if (valorActual && valorActual !== 'auto' && !visibles.some((i) => i.value === valorActual)) {
    const actualItem = todos.find((i) => i.value === valorActual);
    if (actualItem) visibles = [actualItem, ...visibles];
  }
  return visibles;
}

export function filtrarIdiomasTraduccion(
  opts: OpcionesFiltroIdiomasTraduccion = {}
): ResultadoFiltroIdiomasTraduccion {
  const query = normalizarBusqueda(opts.busqueda ?? '');
  const mostrarMas = Boolean(opts.mostrarMas);
  const valorActual = String(opts.valorActual ?? '').trim();
  const modoPrivacidad = Boolean(opts.modoPrivacidad);
  const esMotorOffline = String(opts.motor ?? '').trim().toLowerCase() === 'offline';
  const soloOffline = modoPrivacidad || esMotorOffline;
  const offSet = Array.isArray(opts.idiomasOffline)
    ? new Set(opts.idiomasOffline.map((c) => String(c).toLowerCase()))
    : null;

  const { base, extendidos } = construirPoolIdiomasPorModo(modoPrivacidad, esMotorOffline, offSet);
  const todos = [...base, ...extendidos];
  const visibles = seleccionarOpcionesVisibles(base, todos, query, mostrarMas, valorActual);

  return {
    opciones: visibles,
    hayMasDisponibles: extendidos.length > 0 && query.length === 0,
    totalExtendidos: extendidos.length,
    soloOffline,
  };
}
