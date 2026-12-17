export type FuenteBiblioteca = 'gutendex' | 'openlibrary' | 'local' | 'archive' | 'mangadex';
export type FormatoDescargaBiblioteca = 'epub' | 'pdf' | 'txt' | 'local' | 'mangadex_capitulos' | '';
export type FiltroBiblioteca = 'todos' | 'leibles' | 'favoritos';
export type TipoRazonPersonalizacion = 'actividad' | 'idioma' | 'cache';
export type CategoriaLibroBiblioteca = 'libro' | 'comic' | 'manga' | 'manhwa';
export type TabFormatoBiblioteca = 'todos' | 'libro' | 'comic' | 'manga';

export interface LibroCatalogo {
  id: string;
  fuente: FuenteBiblioteca;
  categoria?: CategoriaLibroBiblioteca;
  titulo: string;
  autores: string[];
  idiomas: string[];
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
}

export interface BusquedaBibliotecaRespuesta {
  ok: boolean;
  consulta: string;
  modo_offline: boolean;
  errores_api: string[];
  libros: LibroCatalogo[];
  total: number;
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
}

export interface CapitulosMangaRespuesta {
  ok: boolean;
  manga_id: string;
  capitulos: CapituloMangaBiblioteca[];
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

export function coincideCategoriaLibro(libro: LibroCatalogo, tab: TabFormatoBiblioteca): boolean {
  if (tab === 'todos') return true;
  const cat = libro.categoria || 'libro';
  if (tab === 'manga') return cat === 'manga' || cat === 'manhwa';
  if (tab === 'comic') return cat === 'comic';
  return cat === 'libro';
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

export function obtenerInicialesPortada(titulo: string): string {
  const palabras = titulo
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
