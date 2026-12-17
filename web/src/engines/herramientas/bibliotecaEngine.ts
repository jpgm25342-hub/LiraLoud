import { atom } from 'nanostores';
import {
  abrirDocumentoDesdeRutaHerramientasLegacy,
  obtenerEelHerramientasLegacy,
} from '../../core/runtime/herramientasRuntime';
import { _destruirBienvenida, cerrarLanzador } from './webReaderEngine';
import {
  actualizarLibroEnCatalogo,
  construirFallbackOfflineLocal,
  extraerIdiomaUiActual,
  type BusquedaBibliotecaRespuesta,
  type CatalogoBibliotecaRespuesta,
  type FiltroBiblioteca,
  type LibroCatalogo,
} from './bibliotecaPure';

export const $bibliotecaAbierta = atom<boolean>(false);
export const $catalogoBiblioteca = atom<CatalogoBibliotecaRespuesta | null>(null);
export const $resultadosBusqueda = atom<BusquedaBibliotecaRespuesta | null>(null);
export const $consultaBusqueda = atom<string>('');
export const $filtroBiblioteca = atom<FiltroBiblioteca>('todos');
export const $libroSeleccionado = atom<LibroCatalogo | null>(null);
export const $cargandoCatalogo = atom<boolean>(false);
export const $buscandoLibros = atom<boolean>(false);
export const $descargandoLibroId = atom<string | null>(null);
export const $errorAccionBiblioteca = atom<string | null>(null);

export function abrirModalBiblioteca(): void {
  $bibliotecaAbierta.set(true);
  $errorAccionBiblioteca.set(null);
  if (!$catalogoBiblioteca.get() && !$cargandoCatalogo.get()) {
    void cargarCatalogoBiblioteca(false);
  }
}

export function cerrarModalBiblioteca(): void {
  $bibliotecaAbierta.set(false);
  $libroSeleccionado.set(null);
  $errorAccionBiblioteca.set(null);
}

export async function cargarCatalogoBiblioteca(forzarRefresco = false): Promise<void> {
  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.obtener_catalogo_biblioteca) {
    $catalogoBiblioteca.set(
      construirFallbackOfflineLocal($catalogoBiblioteca.get(), 'Bridge no disponible')
    );
    return;
  }

  $cargandoCatalogo.set(true);
  $errorAccionBiblioteca.set(null);
  try {
    const idiomaUi = extraerIdiomaUiActual();
    const res = await eel.obtener_catalogo_biblioteca(idiomaUi, forzarRefresco)();
    $catalogoBiblioteca.set(res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    $catalogoBiblioteca.set(construirFallbackOfflineLocal($catalogoBiblioteca.get(), msg));
  } finally {
    $cargandoCatalogo.set(false);
  }
}

export async function buscarEnBiblioteca(
  consulta: string,
  idioma = '',
  fuente = 'todas',
  pagina = 1
): Promise<void> {
  const limpia = consulta.trim();
  $consultaBusqueda.set(limpia);
  if (!limpia) {
    $resultadosBusqueda.set(null);
    return;
  }

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.buscar_libros_biblioteca) {
    $errorAccionBiblioteca.set('Bridge no disponible');
    return;
  }

  $buscandoLibros.set(true);
  $errorAccionBiblioteca.set(null);
  try {
    const res = await eel.buscar_libros_biblioteca(limpia, idioma, fuente, pagina)();
    $resultadosBusqueda.set(res);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    $errorAccionBiblioteca.set(msg);
  } finally {
    $buscandoLibros.set(false);
  }
}

export function limpiarBusquedaBiblioteca(): void {
  $consultaBusqueda.set('');
  $resultadosBusqueda.set(null);
  $errorAccionBiblioteca.set(null);
}

export function establecerFiltroBiblioteca(filtro: FiltroBiblioteca): void {
  $filtroBiblioteca.set(filtro);
}

export function seleccionarLibroBiblioteca(libro: LibroCatalogo | null): void {
  $libroSeleccionado.set(libro);
}

function sincronizarPatchLibro(bookId: string, patch: Partial<LibroCatalogo>): void {
  const cat = $catalogoBiblioteca.get();
  if (cat) {
    $catalogoBiblioteca.set(actualizarLibroEnCatalogo(cat, bookId, patch));
  }
  const busq = $resultadosBusqueda.get();
  if (busq) {
    $resultadosBusqueda.set({
      ...busq,
      libros: busq.libros.map((l) => (l.id === bookId ? { ...l, ...patch } : l)),
    });
  }
  const sel = $libroSeleccionado.get();
  if (sel && sel.id === bookId) {
    $libroSeleccionado.set({ ...sel, ...patch });
  }
}

export async function alternarFavoritoLibro(libro: LibroCatalogo): Promise<void> {
  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.alternar_favorito_biblioteca) return;

  try {
    const res = await eel.alternar_favorito_biblioteca(libro)();
    if (res.ok) {
      sincronizarPatchLibro(libro.id, { es_favorito: res.es_favorito });
    }
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  }
}

export async function marcarLibroComoLeido(libro: LibroCatalogo): Promise<void> {
  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.marcar_libro_leido_biblioteca) return;

  try {
    const res = await eel.marcar_libro_leido_biblioteca(libro)();
    if (res.ok) {
      sincronizarPatchLibro(libro.id, { en_leidos: res.en_leidos });
    }
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  }
}

export async function abrirODescargarLibro(libro: LibroCatalogo): Promise<void> {
  $errorAccionBiblioteca.set(null);
  if (libro.ruta_local) {
    await abrirDocumentoDesdeRutaHerramientasLegacy(libro.ruta_local, false, false);
    _destruirBienvenida();
    cerrarLanzador();
    cerrarModalBiblioteca();
    return;
  }

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.descargar_y_preparar_libro_biblioteca) {
    $errorAccionBiblioteca.set('Bridge no disponible');
    return;
  }

  $descargandoLibroId.set(libro.id);
  try {
    const res = await eel.descargar_y_preparar_libro_biblioteca(libro)();
    if (!res.ok || !res.ruta_local) {
      $errorAccionBiblioteca.set(res.error || 'Error al descargar el libro');
      return;
    }
    sincronizarPatchLibro(libro.id, { ruta_local: res.ruta_local });
    await abrirDocumentoDesdeRutaHerramientasLegacy(res.ruta_local, false, false);
    _destruirBienvenida();
    cerrarLanzador();
    cerrarModalBiblioteca();
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  } finally {
    $descargandoLibroId.set(null);
  }
}

export async function abrirEnlaceExternoLibro(url: string): Promise<void> {
  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.abrir_enlace_externo_biblioteca || !url) return;

  try {
    const res = await eel.abrir_enlace_externo_biblioteca(url)();
    if (!res.ok && res.error) {
      $errorAccionBiblioteca.set(res.error);
    }
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  }
}
