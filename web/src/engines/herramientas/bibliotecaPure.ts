export type FuenteBiblioteca =
  | 'gutendex'
  | 'openlibrary'
  | 'local'
  | 'archive'
  | 'mangadex'
  | 'wikisource'
  | 'standardebooks'
  | 'arxiv'
  | 'europepmc'
  | 'openalex'
  | 'scielo'
  | 'nature_oa'
  | 'jstage';
export type FormatoDescargaBiblioteca = 'epub' | 'pdf' | 'txt' | 'local' | 'mangadex_capitulos' | '';
export type FiltroBiblioteca = 'todos' | 'leibles' | 'favoritos';
export type TipoRazonPersonalizacion = 'actividad' | 'idioma' | 'cache';
export type CategoriaLibroBiblioteca = 'libro' | 'comic' | 'manga' | 'manhwa';
export type TabFormatoBiblioteca = 'todos' | 'libro' | 'comic' | 'manga' | 'mis_libros';

export interface LibroCatalogo {
  id: string;
  fuente: FuenteBiblioteca;
  categoria?: CategoriaLibroBiblioteca;
  titulo: string;
  autores: string[];
  idiomas: string[];
  idiomas_disponibles?: string[];
  temas: string[];
  portada_url: string;
  sinopsis: string;
  anio: number | null;
  descargas: number;
  leible_en_app: boolean;
  formato_descarga: FormatoDescargaBiblioteca;
  url_descarga: string;
  url_externa: string;
  ruta_local: string;
  ultima_pagina: number;
  es_favorito: boolean;
  en_leidos: boolean;
  clasificacion_contenido?: string;
  etiquetas_usuario?: string[];
  archivo_disponible?: boolean;
}

export interface RazonPersonalizacion {
  tipo: TipoRazonPersonalizacion;
  temas: string[];
  autores: string[];
  idiomas: string[];
}

export interface CarrilBiblioteca {
  id: string;
  titulo_key: string;
  titulo_texto?: string;
  categoria?: TabFormatoBiblioteca;
  libros: LibroCatalogo[];
  solo_referencia?: boolean;
  razon_personalizacion?: RazonPersonalizacion;
}

export interface PerfilBiblioteca {
  temas: string[];
  autores: string[];
  idiomas: string[];
}

export interface CatalogoBibliotecaRespuesta {
  ok: boolean;
  modo_offline: boolean;
  errores_api: string[];
  destacado: LibroCatalogo | null;
  carriles: CarrilBiblioteca[];
  perfil: PerfilBiblioteca;
  actualizado_en: string;
  filtro_explicito?: boolean;
  etiquetas_personalizadas?: string[];
  mis_libros?: LibroCatalogo[];
  seguir_leyendo_mis_libros?: LibroCatalogo[];
}

export interface BusquedaBibliotecaRespuesta {
  ok: boolean;
  consulta: string;
  modo_offline: boolean;
  errores_api: string[];
  libros: LibroCatalogo[];
  total: number;
  filtro_explicito?: boolean;
}

export interface FiltroExplicitoRespuesta {
  ok: boolean;
  filtro_explicito: boolean;
  codigo_error?: string;
  edad?: number;
  error?: string;
}

export interface ResultadoVerificacionEdad {
  valido: boolean;
  mayorDeEdad: boolean;
  edad: number;
  codigoError: '' | 'fecha_invalida' | 'menor_de_edad';
}

export interface CrearEtiquetaRespuesta {
  ok: boolean;
  nombre: string;
  etiquetas_personalizadas: string[];
  error?: string;
}

export interface EliminarEtiquetaRespuesta {
  ok: boolean;
  etiquetas_personalizadas: string[];
  mis_libros: LibroCatalogo[];
}

export interface AlternarEtiquetaLibroRespuesta {
  ok: boolean;
  id?: string;
  etiqueta?: string;
  asignada?: boolean;
  etiquetas_usuario?: string[];
  etiquetas_personalizadas?: string[];
  mis_libros?: LibroCatalogo[];
  error?: string;
}

export interface AlternarFavoritoRespuesta {
  ok: boolean;
  es_favorito: boolean;
  id: string;
  perfil: PerfilBiblioteca;
}

export interface MarcarLeidoRespuesta {
  ok: boolean;
  en_leidos: boolean;
  id: string;
  perfil: PerfilBiblioteca;
}

export interface DescargarLibroRespuesta {
  ok: boolean;
  ruta_local: string;
  formato: FormatoDescargaBiblioteca;
  id: string;
  error?: string;
}

export interface EnlaceExternoRespuesta {
  ok: boolean;
  error?: string;
}

export interface CapituloMangaBiblioteca {
  id: string;
  capitulo: string;
  volumen: string;
  titulo: string;
  idioma: string;
  paginas: number;
  es_externo: boolean;
  url_externa: string;
  descargado?: boolean;
  ruta_local?: string;
}

export interface CapitulosMangaRespuesta {
  ok: boolean;
  manga_id: string;
  capitulos: CapituloMangaBiblioteca[];
  idiomas_disponibles?: string[];
  idioma_filtro?: string;
  todos_descargados?: boolean;
  ruta_todos_local?: string;
  error?: string;
}

export interface DescargarCapituloRespuesta {
  ok: boolean;
  ruta_local: string;
  formato: FormatoDescargaBiblioteca;
  id: string;
  paginas?: number;
  error?: string;
}

export interface DescargarTodosCapitulosRespuesta extends DescargarCapituloRespuesta {
  capitulos_unidos?: number;
  capitulos_fallidos?: number;
}

export interface CargarMasCarrilRespuesta {
  ok: boolean;
  carril_id: string;
  pagina: number;
  libros: LibroCatalogo[];
  hay_mas: boolean;
  error?: string;
}

export interface MetaPortadaRevista {
  clase: string;
  cabecera: string;
  revista: string;
  pie: string;
}

export interface ProgresoDescargaBiblioteca {
  activo: boolean;
  modo: 'capitulo' | 'lote' | 'libro';
  fase: 'descargando' | 'uniendo' | 'completado' | 'error';
  porcentaje: number;
  bytes_descargados: number;
  bytes_totales?: number;
  capitulo_actual: number;
  total_capitulos: number;
  pagina_actual: number;
  total_paginas: number;
  capitulo_label: string;
}

export function coincideCategoriaLibro(libro: LibroCatalogo, tab: TabFormatoBiblioteca): boolean {
  if (tab === 'todos') return true;
  if (tab === 'mis_libros') return libroPerteneceAMisLibros(libro);
  const cat = libro.categoria || 'libro';
  if (tab === 'manga') return cat === 'manga' || cat === 'manhwa';
  if (tab === 'comic') return cat === 'comic';
  return cat === 'libro';
}

export function normalizarNombreEtiqueta(raw: string): string {
  return String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

export function libroPerteneceAMisLibros(libro: LibroCatalogo): boolean {
  return Boolean(
    libro.ruta_local ||
      libro.en_leidos ||
      libro.es_favorito ||
      (libro.etiquetas_usuario && libro.etiquetas_usuario.length > 0)
  );
}

export function extraerMisLibrosDeCatalogo(
  catalogo: CatalogoBibliotecaRespuesta | null
): LibroCatalogo[] {
  if (!catalogo) return [];
  if (Array.isArray(catalogo.mis_libros)) {
    return catalogo.mis_libros;
  }
  const vistos = new Set<string>();
  const salida: LibroCatalogo[] = [];
  for (const carril of catalogo.carriles || []) {
    for (const libro of carril.libros || []) {
      if (vistos.has(libro.id) || !libroPerteneceAMisLibros(libro)) continue;
      vistos.add(libro.id);
      salida.push(libro);
    }
  }
  return salida;
}

export function extraerSeguirLeyendoMisLibros(
  catalogo: CatalogoBibliotecaRespuesta | null
): LibroCatalogo[] {
  if (!catalogo) return [];
  if (Array.isArray(catalogo.seguir_leyendo_mis_libros)) {
    return catalogo.seguir_leyendo_mis_libros;
  }
  const carril = (catalogo.carriles || []).find((c) => c.id === 'seguir_leyendo');
  return carril ? [...carril.libros] : [];
}

export function construirCarrilesMisLibros(
  misLibros: readonly LibroCatalogo[],
  etiquetasPersonalizadas: readonly string[],
  filtro: FiltroBiblioteca,
  seguirLeyendoMisLibros: readonly LibroCatalogo[] = []
): CarrilBiblioteca[] {
  const seguirFiltrados = filtrarLibrosBiblioteca(seguirLeyendoMisLibros, filtro);
  const filtrados = filtrarLibrosBiblioteca(misLibros, filtro);
  const carriles: CarrilBiblioteca[] = [];
  if (seguirFiltrados.length > 0) {
    carriles.push({
      id: 'mis_libros_seguir_leyendo',
      titulo_key: 'bib-carril-seguir-leyendo',
      categoria: 'mis_libros',
      libros: seguirFiltrados,
    });
  }
  if (filtrados.length > 0) {
    carriles.push({
      id: 'mis_libros_todos',
      titulo_key: 'bib-carril-mis-libros',
      categoria: 'mis_libros',
      libros: filtrados,
    });
  }

  for (const etiqueta of etiquetasPersonalizadas) {
    const objetivo = etiqueta.toLowerCase();
    const conEtiqueta = filtrados.filter((libro) =>
      (libro.etiquetas_usuario || []).some((e) => e.toLowerCase() === objetivo)
    );
    if (conEtiqueta.length > 0) {
      carriles.push({
        id: `etiqueta_${objetivo.replace(/[^a-z0-9]+/g, '_')}`,
        titulo_key: 'bib-carril-mis-libros',
        titulo_texto: etiqueta,
        categoria: 'mis_libros',
        libros: conEtiqueta,
      });
    }
  }
  return carriles;
}

export function filtrarLibrosPorTabYFiltro(
  libros: readonly LibroCatalogo[],
  tab: TabFormatoBiblioteca,
  filtro: FiltroBiblioteca
): LibroCatalogo[] {
  const porTab = tab === 'todos' ? libros : libros.filter((l) => coincideCategoriaLibro(l, tab));
  return filtrarLibrosBiblioteca(porTab, filtro);
}

export function filtrarCarrilesPorTabYFiltro(
  carriles: readonly CarrilBiblioteca[],
  tab: TabFormatoBiblioteca,
  filtro: FiltroBiblioteca
): CarrilBiblioteca[] {
  return carriles
    .map((carril) => ({
      ...carril,
      libros: filtrarLibrosPorTabYFiltro(carril.libros, tab, filtro),
    }))
    .filter((carril) => carril.libros.length > 0);
}

export function extraerMangaIdDesdeLibro(libro: LibroCatalogo): string | null {
  if (libro.fuente !== 'mangadex') return null;
  if (!libro.id.startsWith('mangadex:')) return null;
  const id = libro.id.slice('mangadex:'.length).trim();
  return id.length > 0 ? id : null;
}

export function esLibroDescargableOLocal(libro: LibroCatalogo): boolean {
  return Boolean(libro.leible_en_app || libro.ruta_local);
}

export function separarLibrosDescargables(libros: readonly LibroCatalogo[]): {
  descargables: LibroCatalogo[];
  soloReferencia: LibroCatalogo[];
} {
  const descargables: LibroCatalogo[] = [];
  const soloReferencia: LibroCatalogo[] = [];
  for (const libro of libros) {
    if (esLibroDescargableOLocal(libro)) descargables.push(libro);
    else soloReferencia.push(libro);
  }
  return { descargables, soloReferencia };
}

export function filtrarLibrosBiblioteca(
  libros: readonly LibroCatalogo[],
  filtro: FiltroBiblioteca
): LibroCatalogo[] {
  if (filtro === 'leibles') {
    return libros.filter(esLibroDescargableOLocal);
  }
  if (filtro === 'favoritos') {
    return libros.filter((l) => l.es_favorito);
  }
  return [...libros];
}

export function filtrarCarrilesBiblioteca(
  carriles: readonly CarrilBiblioteca[],
  filtro: FiltroBiblioteca
): CarrilBiblioteca[] {
  return carriles
    .map((carril) => ({
      ...carril,
      libros: filtrarLibrosBiblioteca(carril.libros, filtro),
    }))
    .filter((carril) => carril.libros.length > 0);
}

function agregarReferenciaAExternos(
  externos: CarrilBiblioteca[],
  extraReferencia: readonly LibroCatalogo[]
): CarrilBiblioteca[] {
  if (extraReferencia.length === 0) return externos;
  const idsExistentes = new Set(externos.flatMap((c) => c.libros.map((l) => l.id)));
  const nuevos = extraReferencia.filter((l) => !idsExistentes.has(l.id));
  if (nuevos.length === 0) return externos;
  if (externos.length > 0) {
    return [{ ...externos[0], libros: [...externos[0].libros, ...nuevos] }, ...externos.slice(1)];
  }
  return [
    {
      id: 'catalogo_externo',
      titulo_key: 'bib-carril-catalogo-externo',
      solo_referencia: true,
      libros: nuevos,
    },
  ];
}

function esCarrilUsuario(id: string): boolean {
  return id === 'seguir_leyendo' || id === 'favoritos';
}

export function separarCarrilesBiblioteca(carriles: readonly CarrilBiblioteca[]): {
  principales: CarrilBiblioteca[];
  externos: CarrilBiblioteca[];
} {
  const principales: CarrilBiblioteca[] = [];
  const externos: CarrilBiblioteca[] = [];
  const extraReferencia: LibroCatalogo[] = [];

  for (const carril of carriles) {
    if (carril.solo_referencia || carril.id === 'catalogo_externo') {
      if (carril.libros.length > 0) externos.push(carril);
      continue;
    }
    const { descargables, soloReferencia } = separarLibrosDescargables(carril.libros);
    if (esCarrilUsuario(carril.id)) {
      principales.push({ ...carril, libros: [...descargables, ...soloReferencia] });
      continue;
    }
    if (descargables.length > 0) principales.push({ ...carril, libros: descargables });
    extraReferencia.push(...soloReferencia);
  }

  return { principales, externos: agregarReferenciaAExternos(externos, extraReferencia) };
}

function aplicarPatchLista(
  libros: readonly LibroCatalogo[],
  bookId: string,
  patch: Partial<LibroCatalogo>
): LibroCatalogo[] {
  return libros.map((libro) => (libro.id === bookId ? { ...libro, ...patch } : libro));
}

function sincronizarCarrilFavoritos(
  carril: CarrilBiblioteca,
  libroActualizado: LibroCatalogo | null,
  bookId: string,
  esFavorito: boolean
): CarrilBiblioteca {
  const sinLibro = carril.libros.filter((l) => l.id !== bookId);
  if (!esFavorito || !libroActualizado) {
    return { ...carril, libros: sinLibro };
  }
  return { ...carril, libros: [libroActualizado, ...sinLibro] };
}

export function actualizarLibroEnCatalogo(
  catalogo: CatalogoBibliotecaRespuesta,
  bookId: string,
  patch: Partial<LibroCatalogo>
): CatalogoBibliotecaRespuesta {
  const destacado =
    catalogo.destacado && catalogo.destacado.id === bookId
      ? { ...catalogo.destacado, ...patch }
      : catalogo.destacado;

  let libroActualizado: LibroCatalogo | null = destacado && destacado.id === bookId ? destacado : null;

  const carrilesBase = catalogo.carriles.map((carril) => {
    const libros = aplicarPatchLista(carril.libros, bookId, patch);
    if (!libroActualizado) {
      const encontrado = libros.find((l) => l.id === bookId);
      if (encontrado) libroActualizado = encontrado;
    }
    return { ...carril, libros };
  });

  const carriles =
    typeof patch.es_favorito === 'boolean'
      ? carrilesBase.map((c) =>
          c.id === 'favoritos'
            ? sincronizarCarrilFavoritos(c, libroActualizado, bookId, patch.es_favorito as boolean)
            : c
        )
      : carrilesBase;

  return { ...catalogo, destacado, carriles };
}

export function normalizarListaTexto(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  return lista
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

export function obtenerInicialesPortada(titulo: string): string {
  const palabras = String(titulo || '')
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (palabras.length === 0) return 'LB';
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}

export function construirFallbackOfflineLocal(
  catalogoActual: CatalogoBibliotecaRespuesta | null,
  mensajeError: string
): CatalogoBibliotecaRespuesta {
  const errores = mensajeError.trim() ? [mensajeError.trim()] : [];
  if (catalogoActual) {
    return {
      ...catalogoActual,
      ok: true,
      modo_offline: true,
      errores_api: errores,
    };
  }
  return {
    ok: true,
    modo_offline: true,
    errores_api: errores,
    destacado: null,
    carriles: [],
    perfil: { temas: [], autores: [], idiomas: [extraerIdiomaUiActual()] },
    actualizado_en: new Date().toISOString(),
  };
}

export function combinarIdiomasCapitulos(
  existentes: readonly string[],
  nuevos: readonly string[] | undefined,
  capitulos: readonly CapituloMangaBiblioteca[] = []
): string[] {
  const vistos = new Set<string>();
  const resultado: string[] = [];
  const agregar = (raw: string | undefined) => {
    const code = String(raw || '').trim().toLowerCase();
    if (!code || vistos.has(code)) return;
    vistos.add(code);
    resultado.push(code);
  };
  for (const lang of existentes) agregar(lang);
  for (const lang of nuevos || []) agregar(lang);
  for (const cap of capitulos) agregar(cap.idioma);
  return resultado;
}

const CLAVES_IDIOMA_CAPITULO: Record<string, string> = {
  es: 'bib-idioma-es',
  'es-la': 'bib-idioma-es-la',
  en: 'bib-idioma-en',
  pt: 'bib-idioma-pt',
  'pt-br': 'bib-idioma-pt-br',
  ja: 'bib-idioma-ja',
  ko: 'bib-idioma-ko',
  zh: 'bib-idioma-zh',
  'zh-hk': 'bib-idioma-zh-hk',
  fr: 'bib-idioma-fr',
  de: 'bib-idioma-de',
  it: 'bib-idioma-it',
  ru: 'bib-idioma-ru',
  ar: 'bib-idioma-ar',
  hi: 'bib-idioma-hi',
  bn: 'bib-idioma-bn',
  id: 'bib-idioma-id',
  vi: 'bib-idioma-vi',
  th: 'bib-idioma-th',
  tr: 'bib-idioma-tr',
  pl: 'bib-idioma-pl',
  uk: 'bib-idioma-uk',
};

function resolverNombreIdiomaIntl(code: string, idiomaUi: string): string {
  try {
    if (typeof Intl === 'undefined' || typeof Intl.DisplayNames !== 'function') return '';
    const display = new Intl.DisplayNames([idiomaUi || 'es'], { type: 'language' });
    const nombre = display.of(code);
    if (!nombre || nombre.toLowerCase() === code.toLowerCase()) return '';
    return nombre.charAt(0).toUpperCase() + nombre.slice(1);
  } catch {
    return '';
  }
}

export function etiquetaIdiomaCapitulo(
  code: string,
  traducir?: (key: string) => string,
  idiomaUi = 'es'
): string {
  const norm = String(code || '').trim().toLowerCase();
  if (!norm) return '';
  const key = CLAVES_IDIOMA_CAPITULO[norm];
  if (key && traducir) {
    const trad = traducir(key);
    if (trad && trad !== key) return trad;
  }
  const intlNombre = resolverNombreIdiomaIntl(norm, idiomaUi);
  return intlNombre || norm.toUpperCase();
}

export function obtenerCapitulosDescargables(
  capitulos: readonly CapituloMangaBiblioteca[]
): CapituloMangaBiblioteca[] {
  return capitulos.filter((cap) => !cap.es_externo && Boolean(cap.id));
}

export function formatearMegasDescarga(bytes: number): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0.0 MB';
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function enteroNoNegativo(val: unknown): number {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

const FASES_PROGRESO = new Set<ProgresoDescargaBiblioteca['fase']>([
  'descargando',
  'uniendo',
  'completado',
  'error',
]);

function normalizarFaseProgreso(raw: unknown): ProgresoDescargaBiblioteca['fase'] {
  const fase = String(raw || 'descargando') as ProgresoDescargaBiblioteca['fase'];
  return FASES_PROGRESO.has(fase) ? fase : 'descargando';
}

function normalizarModoProgreso(raw: unknown): ProgresoDescargaBiblioteca['modo'] {
  if (raw === 'lote') return 'lote';
  if (raw === 'libro') return 'libro';
  return 'capitulo';
}

export function normalizarProgresoDescargaBiblioteca(
  raw: unknown
): ProgresoDescargaBiblioteca | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const pctRaw = Math.round(Number(obj.porcentaje));
  const porcentaje = Number.isFinite(pctRaw) ? Math.max(0, Math.min(100, pctRaw)) : 0;
  return {
    activo: Boolean(obj.activo),
    modo: normalizarModoProgreso(obj.modo),
    fase: normalizarFaseProgreso(obj.fase),
    porcentaje,
    bytes_descargados: enteroNoNegativo(obj.bytes_descargados),
    bytes_totales: enteroNoNegativo(obj.bytes_totales),
    capitulo_actual: enteroNoNegativo(obj.capitulo_actual),
    total_capitulos: enteroNoNegativo(obj.total_capitulos),
    pagina_actual: enteroNoNegativo(obj.pagina_actual),
    total_paginas: enteroNoNegativo(obj.total_paginas),
    capitulo_label: String(obj.capitulo_label || '').trim(),
  };
}

const CARRILES_NO_PAGINABLES = new Set([
  'seguir_leyendo',
  'favoritos',
  'catalogo_externo',
  'mis_libros_seguir_leyendo',
  'mis_libros_todos',
]);

export function esCarrilRecientesDerecha(carrilId: string): boolean {
  return carrilId === 'seguir_leyendo' || carrilId === 'mis_libros_seguir_leyendo';
}

export function esCarrilPaginable(carrilId: string): boolean {
  if (!carrilId || CARRILES_NO_PAGINABLES.has(carrilId)) return false;
  return !carrilId.startsWith('etiqueta_') && !carrilId.startsWith('mis_libros_');
}

export function agregarLibrosACarril(
  catalogo: CatalogoBibliotecaRespuesta,
  carrilId: string,
  nuevosLibros: readonly LibroCatalogo[]
): { catalogo: CatalogoBibliotecaRespuesta; agregados: number } {
  let agregados = 0;
  const carriles = (catalogo.carriles || []).map((carril) => {
    if (carril.id !== carrilId) return carril;
    const existentes = new Set(carril.libros.map((b) => b.id));
    const frescos = nuevosLibros.filter((b) => b && b.id && !existentes.has(b.id));
    agregados = frescos.length;
    return frescos.length > 0 ? { ...carril, libros: [...carril.libros, ...frescos] } : carril;
  });
  return { catalogo: { ...catalogo, carriles }, agregados };
}

const CABECERAS_REVISTA_ACADEMICA: Record<string, { clase: string; cabecera: string }> = {
  nature_oa: { clase: 'nature', cabecera: 'NATURE OA' },
  scielo: { clase: 'scielo', cabecera: 'SciELO' },
  europepmc: { clase: 'pubmed', cabecera: 'PUBMED · PMC' },
  jstage: { clase: 'jstage', cabecera: 'J-STAGE · JP' },
  arxiv: { clase: 'arxiv', cabecera: 'arXiv' },
  openalex: { clase: 'openalex', cabecera: 'OPEN ACCESS' },
};

export function esArticuloAcademico(libro: LibroCatalogo): boolean {
  return Boolean(CABECERAS_REVISTA_ACADEMICA[libro.fuente]);
}

export function obtenerMetaPortadaRevista(libro: LibroCatalogo): MetaPortadaRevista | null {
  const cfg = CABECERAS_REVISTA_ACADEMICA[libro.fuente];
  if (!cfg) return null;
  const temas = normalizarListaTexto(libro.temas);
  const revista =
    temas.find((t) => t.toLowerCase() !== 'science' && t.toLowerCase() !== 'medicine') ||
    cfg.cabecera;
  const idioma = normalizarListaTexto(libro.idiomas)[0]?.toUpperCase() || '';
  const pie = [libro.anio ? String(libro.anio) : '', idioma].filter(Boolean).join(' · ');
  return {
    clase: cfg.clase,
    cabecera: cfg.cabecera,
    revista,
    pie,
  };
}

export function obtenerFechaMaximaHoyIso(hoy = new Date()): string {
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function parsearFechaNacimientoIso(
  fechaIso: string
): { anio: number; mes: number; dia: number; fecha: Date } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaIso || '').trim());
  if (!match) return null;

  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const fecha = new Date(anio, mes - 1, dia);
  const coincide =
    fecha.getFullYear() === anio &&
    fecha.getMonth() === mes - 1 &&
    fecha.getDate() === dia;
  return coincide ? { anio, mes, dia, fecha } : null;
}

function calcularEdadExacta(anio: number, mes: number, dia: number, hoyInicio: Date): number {
  const mesActual = hoyInicio.getMonth() + 1;
  const aunNoCumple = mesActual < mes || (mesActual === mes && hoyInicio.getDate() < dia);
  return hoyInicio.getFullYear() - anio - (aunNoCumple ? 1 : 0);
}

export function validarMayoriaEdadFecha(
  fechaIso: string,
  hoy = new Date()
): ResultadoVerificacionEdad {
  const parsed = parsearFechaNacimientoIso(fechaIso);
  const hoyInicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  if (!parsed || parsed.anio < 1900 || parsed.fecha > hoyInicio) {
    return { valido: false, mayorDeEdad: false, edad: -1, codigoError: 'fecha_invalida' };
  }

  const edad = calcularEdadExacta(parsed.anio, parsed.mes, parsed.dia, hoyInicio);
  if (edad < 18) {
    return { valido: true, mayorDeEdad: false, edad, codigoError: 'menor_de_edad' };
  }
  return { valido: true, mayorDeEdad: true, edad, codigoError: '' };
}

export function extraerIdiomaUiActual(): string {
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    const lang = document.documentElement.lang.trim().toLowerCase().slice(0, 2);
    if (lang.length === 2) return lang;
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    const lang = navigator.language.trim().toLowerCase().slice(0, 2);
    if (lang.length === 2) return lang;
  }
  return 'es';
}
