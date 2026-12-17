export type FuenteBiblioteca = 'gutendex' | 'openlibrary' | 'local';
export type FormatoDescargaBiblioteca = 'epub' | 'pdf' | 'txt' | 'local' | '';
export type FiltroBiblioteca = 'todos' | 'leibles' | 'favoritos';
export type TipoRazonPersonalizacion = 'actividad' | 'idioma' | 'cache';

export interface LibroCatalogo {
  id: string;
  fuente: FuenteBiblioteca;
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
  libros: LibroCatalogo[];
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

export function filtrarLibrosBiblioteca(
  libros: readonly LibroCatalogo[],
  filtro: FiltroBiblioteca
): LibroCatalogo[] {
  if (filtro === 'leibles') {
    return libros.filter((l) => l.leible_en_app || Boolean(l.ruta_local));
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
