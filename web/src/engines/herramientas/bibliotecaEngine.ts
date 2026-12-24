import { atom } from 'nanostores';
import {
  abrirDocumentoDesdeRutaHerramientasLegacy,
  obtenerEelHerramientasLegacy,
} from '../../core/runtime/herramientasRuntime';
import { _destruirBienvenida, cerrarLanzador } from './webReaderEngine';
import {
  actualizarLibroEnCatalogo,
  agregarLibrosACarril,
  combinarIdiomasCapitulos,
  construirFallbackOfflineLocal,
  esCarrilPaginable,
  extraerIdiomaUiActual,
  extraerMangaIdDesdeLibro,
  extraerMisLibrosDeCatalogo,
  extraerSeguirLeyendoMisLibros,
  normalizarNombreEtiqueta,
  normalizarProgresoDescargaBiblioteca,
  obtenerCapitulosDescargables,
  validarMayoriaEdadFecha,
  type BusquedaBibliotecaRespuesta,
  type CapituloMangaBiblioteca,
  type CatalogoBibliotecaRespuesta,
  type FiltroBiblioteca,
  type LibroCatalogo,
  type ProgresoDescargaBiblioteca,
  type TabFormatoBiblioteca,
} from './bibliotecaPure';

export const $bibliotecaAbierta = atom<boolean>(false);
export const $catalogoBiblioteca = atom<CatalogoBibliotecaRespuesta | null>(null);
export const $resultadosBusqueda = atom<BusquedaBibliotecaRespuesta | null>(null);
export const $consultaBusqueda = atom<string>('');
export const $filtroBiblioteca = atom<FiltroBiblioteca>('todos');
export const $tabFormatoBiblioteca = atom<TabFormatoBiblioteca>('todos');
export const $libroSeleccionado = atom<LibroCatalogo | null>(null);
export const $capitulosManga = atom<CapituloMangaBiblioteca[]>([]);
export const $idiomasCapitulosManga = atom<string[]>([]);
export const $idiomaCapituloSeleccionado = atom<string>('');
export const $cargandoCapitulos = atom<boolean>(false);

let solicitudCapitulosSeq = 0;
export const $descargandoCapituloId = atom<string | null>(null);
export const $descargandoTodosCapitulos = atom<boolean>(false);
export const $rutaTodosCapitulosLocal = atom<string>('');
export const $progresoDescargaBiblioteca = atom<ProgresoDescargaBiblioteca | null>(null);
export const $paginacionCarriles = atom<
  Record<string, { pagina: number; cargando: boolean; agotado: boolean }>
>({});

let bridgeBibliotecaRegistrado = false;

export function registrarBridgeEelBiblioteca(): void {
  if (bridgeBibliotecaRegistrado) return;
  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).actualizar_progreso_descarga_biblioteca =
      actualizar_progreso_descarga_biblioteca;
  }
  const eelObj = obtenerEelHerramientasLegacy();
  if (typeof eelObj?.expose === 'function') {
    bridgeBibliotecaRegistrado = true;
    eelObj.expose(actualizar_progreso_descarga_biblioteca, 'actualizar_progreso_descarga_biblioteca');
    return;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('lira:bridge-listo', registrarBridgeEelBiblioteca, { once: true });
  }
}

export function actualizar_progreso_descarga_biblioteca(raw: unknown): void {
  const norm = normalizarProgresoDescargaBiblioteca(raw);
  $progresoDescargaBiblioteca.set(norm && norm.activo ? norm : null);
}
export const $cargandoCatalogo = atom<boolean>(false);
export const $buscandoLibros = atom<boolean>(false);
export const $descargandoLibroId = atom<string | null>(null);
export const $errorAccionBiblioteca = atom<string | null>(null);
export const $filtroExplicitoActivo = atom<boolean>(true);
export const $modalEdadExplicitoAbierto = atom<boolean>(false);
export const $errorVerificacionEdad = atom<string | null>(null);
export const $verificandoEdadExplicito = atom<boolean>(false);
export const $etiquetasPersonalizadas = atom<string[]>([]);
export const $misLibrosBiblioteca = atom<LibroCatalogo[]>([]);
export const $seguirLeyendoMisLibros = atom<LibroCatalogo[]>([]);
export const $menuContextualLibro = atom<{
  libro: LibroCatalogo;
  x: number;
  y: number;
} | null>(null);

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
  $modalEdadExplicitoAbierto.set(false);
  $menuContextualLibro.set(null);
  $errorVerificacionEdad.set(null);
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
  $paginacionCarriles.set({});
  try {
    const idiomaUi = extraerIdiomaUiActual();
    const res = await eel.obtener_catalogo_biblioteca(idiomaUi, forzarRefresco)();
    $catalogoBiblioteca.set(res);
    if (typeof res.filtro_explicito === 'boolean') {
      $filtroExplicitoActivo.set(res.filtro_explicito);
    }
    if (Array.isArray(res.etiquetas_personalizadas)) {
      $etiquetasPersonalizadas.set(res.etiquetas_personalizadas);
    }
    $misLibrosBiblioteca.set(extraerMisLibrosDeCatalogo(res));
    $seguirLeyendoMisLibros.set(extraerSeguirLeyendoMisLibros(res));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    $catalogoBiblioteca.set(construirFallbackOfflineLocal($catalogoBiblioteca.get(), msg));
  } finally {
    $cargandoCatalogo.set(false);
  }
}

function actualizarEstadoPaginacionCarril(
  carrilId: string,
  estado: { pagina: number; cargando: boolean; agotado: boolean }
): void {
  $paginacionCarriles.set({ ...$paginacionCarriles.get(), [carrilId]: estado });
}

function aplicarRespuestaMasCarril(
  carrilId: string,
  prevPagina: number,
  siguientePagina: number,
  res: { ok: boolean; libros?: LibroCatalogo[]; hay_mas?: boolean }
): void {
  const cat = $catalogoBiblioteca.get();
  if (!res.ok || !cat) {
    actualizarEstadoPaginacionCarril(carrilId, {
      pagina: prevPagina,
      cargando: false,
      agotado: !res.hay_mas,
    });
    return;
  }
  const { catalogo: actualizado, agregados } = agregarLibrosACarril(cat, carrilId, res.libros || []);
  $catalogoBiblioteca.set(actualizado);
  actualizarEstadoPaginacionCarril(carrilId, {
    pagina: siguientePagina,
    cargando: false,
    agotado: !res.hay_mas || agregados === 0,
  });
}

export async function cargarMasCarrilBiblioteca(carrilId: string): Promise<void> {
  if (!esCarrilPaginable(carrilId)) return;
  const prev = $paginacionCarriles.get()[carrilId] || { pagina: 1, cargando: false, agotado: false };
  if (prev.cargando || prev.agotado) return;

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.cargar_mas_carril_biblioteca) return;

  const siguientePagina = prev.pagina + 1;
  actualizarEstadoPaginacionCarril(carrilId, { ...prev, cargando: true });
  try {
    const res = await eel.cargar_mas_carril_biblioteca(
      carrilId,
      extraerIdiomaUiActual(),
      siguientePagina
    )();
    aplicarRespuestaMasCarril(carrilId, prev.pagina, siguientePagina, res);
  } catch {
    actualizarEstadoPaginacionCarril(carrilId, { pagina: prev.pagina, cargando: false, agotado: false });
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
    const filtroExplicito = $filtroExplicitoActivo.get();
    const res = await eel.buscar_libros_biblioteca(
      limpia,
      idioma,
      fuente,
      pagina,
      filtroExplicito
    )();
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

export function abrirMenuContextualLibro(libro: LibroCatalogo, x: number, y: number): void {
  $menuContextualLibro.set({ libro, x, y });
}

export function cerrarMenuContextualLibro(): void {
  $menuContextualLibro.set(null);
}

function sincronizarEtiquetasEnMisLibros(
  bookId: string,
  libroBase: LibroCatalogo,
  etiquetasUsuario: string[]
): void {
  const actuales = $misLibrosBiblioteca.get();
  const existe = actuales.some((l) => l.id === bookId);
  if (existe) {
    $misLibrosBiblioteca.set(
      actuales.map((l) => (l.id === bookId ? { ...l, etiquetas_usuario: etiquetasUsuario } : l))
    );
    return;
  }
  if (etiquetasUsuario.length > 0) {
    $misLibrosBiblioteca.set([{ ...libroBase, etiquetas_usuario: etiquetasUsuario }, ...actuales]);
  }
}

export async function crearEtiquetaPersonalizada(nombreRaw: string): Promise<boolean> {
  const limpia = normalizarNombreEtiqueta(nombreRaw);
  if (!limpia) return false;

  const eel = obtenerEelHerramientasLegacy();
  try {
    if (eel?.crear_etiqueta_biblioteca) {
      const res = await eel.crear_etiqueta_biblioteca(limpia)();
      if (!res.ok) {
        if (res.error) $errorAccionBiblioteca.set(res.error);
        return false;
      }
      $etiquetasPersonalizadas.set(res.etiquetas_personalizadas);
      return true;
    }
    const prev = $etiquetasPersonalizadas.get();
    if (!prev.some((e) => e.toLowerCase() === limpia.toLowerCase())) {
      $etiquetasPersonalizadas.set([...prev, limpia]);
    }
    return true;
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
    return false;
  }
}

export async function eliminarEtiquetaPersonalizada(nombre: string): Promise<void> {
  const limpia = normalizarNombreEtiqueta(nombre);
  if (!limpia) return;
  const objetivo = limpia.toLowerCase();

  const eel = obtenerEelHerramientasLegacy();
  try {
    if (eel?.eliminar_etiqueta_biblioteca) {
      const res = await eel.eliminar_etiqueta_biblioteca(limpia)();
      if (res.ok) {
        $etiquetasPersonalizadas.set(res.etiquetas_personalizadas);
        $misLibrosBiblioteca.set(res.mis_libros);
      }
    } else {
      $etiquetasPersonalizadas.set(
        $etiquetasPersonalizadas.get().filter((e) => e.toLowerCase() !== objetivo)
      );
      $misLibrosBiblioteca.set(
        $misLibrosBiblioteca.get().map((l) => ({
          ...l,
          etiquetas_usuario: (l.etiquetas_usuario || []).filter((e) => e.toLowerCase() !== objetivo),
        }))
      );
    }
    const ctx = $menuContextualLibro.get();
    if (ctx) {
      $menuContextualLibro.set({
        ...ctx,
        libro: {
          ...ctx.libro,
          etiquetas_usuario: (ctx.libro.etiquetas_usuario || []).filter(
            (e) => e.toLowerCase() !== objetivo
          ),
        },
      });
    }
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  }
}

function aplicarEtiquetasActualizadasLibro(
  libro: LibroCatalogo,
  etiquetasUsuario: string[],
  etiquetasCatalogo?: string[],
  misLibros?: LibroCatalogo[]
): void {
  if (Array.isArray(etiquetasCatalogo)) {
    $etiquetasPersonalizadas.set(etiquetasCatalogo);
  }
  sincronizarPatchLibro(libro.id, { etiquetas_usuario: etiquetasUsuario });
  if (Array.isArray(misLibros)) {
    $misLibrosBiblioteca.set(misLibros);
  } else {
    sincronizarEtiquetasEnMisLibros(libro.id, libro, etiquetasUsuario);
  }
  const ctx = $menuContextualLibro.get();
  if (ctx && ctx.libro.id === libro.id) {
    $menuContextualLibro.set({
      ...ctx,
      libro: { ...ctx.libro, etiquetas_usuario: etiquetasUsuario },
    });
  }
}

function alternarEtiquetaLocalFallback(libro: LibroCatalogo, limpia: string): void {
  const objetivo = limpia.toLowerCase();
  const prevTags = libro.etiquetas_usuario || [];
  const yaTiene = prevTags.some((e) => e.toLowerCase() === objetivo);
  const nuevas = yaTiene
    ? prevTags.filter((e) => e.toLowerCase() !== objetivo)
    : [...prevTags, limpia];
  const cat = $etiquetasPersonalizadas.get();
  const nuevoCat = cat.some((e) => e.toLowerCase() === objetivo) ? cat : [...cat, limpia];
  aplicarEtiquetasActualizadasLibro(libro, nuevas, nuevoCat);
}

export async function alternarEtiquetaEnLibro(
  libro: LibroCatalogo,
  etiquetaRaw: string
): Promise<boolean> {
  const limpia = normalizarNombreEtiqueta(etiquetaRaw);
  if (!limpia) return false;

  const eel = obtenerEelHerramientasLegacy();
  try {
    if (!eel?.alternar_etiqueta_libro_biblioteca) {
      alternarEtiquetaLocalFallback(libro, limpia);
      return true;
    }
    const res = await eel.alternar_etiqueta_libro_biblioteca(libro, limpia)();
    if (!res.ok) {
      if (res.error) $errorAccionBiblioteca.set(res.error);
      return false;
    }
    aplicarEtiquetasActualizadasLibro(
      libro,
      res.etiquetas_usuario || [],
      res.etiquetas_personalizadas,
      res.mis_libros
    );
    return true;
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
    return false;
  }
}

export function establecerFiltroBiblioteca(filtro: FiltroBiblioteca): void {
  $filtroBiblioteca.set(filtro);
}

export function establecerTabFormatoBiblioteca(tab: TabFormatoBiblioteca): void {
  $tabFormatoBiblioteca.set(tab);
}

export function cerrarModalVerificacionEdad(): void {
  $modalEdadExplicitoAbierto.set(false);
  $errorVerificacionEdad.set(null);
}

async function refrescarBusquedaActivaSiExiste(): Promise<void> {
  const consulta = $consultaBusqueda.get().trim();
  if (consulta) {
    await buscarEnBiblioteca(consulta);
  }
}

export async function activarFiltroExplicito(): Promise<void> {
  $filtroExplicitoActivo.set(true);
  $modalEdadExplicitoAbierto.set(false);
  $errorVerificacionEdad.set(null);
  const eel = obtenerEelHerramientasLegacy();
  try {
    if (eel?.establecer_filtro_explicito_biblioteca) {
      await eel.establecer_filtro_explicito_biblioteca(true, '')();
    }
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  }
  await refrescarBusquedaActivaSiExiste();
}

export function solicitarToggleFiltroExplicito(): void {
  if ($filtroExplicitoActivo.get()) {
    $errorVerificacionEdad.set(null);
    $modalEdadExplicitoAbierto.set(true);
    return;
  }
  void activarFiltroExplicito();
}

export async function confirmarEdadYDesactivarFiltroExplicito(
  fechaNacimiento: string
): Promise<boolean> {
  const validacion = validarMayoriaEdadFecha(fechaNacimiento);
  if (!validacion.valido) {
    $errorVerificacionEdad.set('bib-edad-error-invalida');
    return false;
  }
  if (!validacion.mayorDeEdad) {
    $errorVerificacionEdad.set('bib-edad-error-menor');
    return false;
  }

  $verificandoEdadExplicito.set(true);
  $errorVerificacionEdad.set(null);
  try {
    const eel = obtenerEelHerramientasLegacy();
    if (eel?.establecer_filtro_explicito_biblioteca) {
      const res = await eel.establecer_filtro_explicito_biblioteca(false, fechaNacimiento)();
      if (!res.ok) {
        const key = res.codigo_error === 'menor_de_edad'
          ? 'bib-edad-error-menor'
          : 'bib-edad-error-invalida';
        $errorVerificacionEdad.set(key);
        return false;
      }
    }
    $filtroExplicitoActivo.set(false);
    $modalEdadExplicitoAbierto.set(false);
    await refrescarBusquedaActivaSiExiste();
    return true;
  } catch (err) {
    $errorVerificacionEdad.set(err instanceof Error ? err.message : String(err));
    return false;
  } finally {
    $verificandoEdadExplicito.set(false);
  }
}

export function seleccionarLibroBiblioteca(libro: LibroCatalogo | null): void {
  solicitudCapitulosSeq += 1;
  $libroSeleccionado.set(libro);
  $capitulosManga.set([]);
  $idiomaCapituloSeleccionado.set('');
  $descargandoTodosCapitulos.set(false);
  $rutaTodosCapitulosLocal.set('');
  $progresoDescargaBiblioteca.set(null);
  $errorAccionBiblioteca.set(null);
  const esMangadex = Boolean(libro && libro.fuente === 'mangadex');
  $idiomasCapitulosManga.set(
    libro && !esMangadex ? combinarIdiomasCapitulos([], libro.idiomas_disponibles) : []
  );
  if (libro && esMangadex) {
    void cargarCapitulosManga(libro, '');
  }
}

export function cambiarIdiomaCapitulosManga(libro: LibroCatalogo, idioma: string): void {
  const norm = String(idioma || '').trim().toLowerCase();
  $idiomaCapituloSeleccionado.set(norm);
  $rutaTodosCapitulosLocal.set('');
  void cargarCapitulosManga(libro, norm);
}

function resolverRutaTodosLocal(res: { todos_descargados?: boolean; ruta_todos_local?: string }): string {
  return res.todos_descargados && res.ruta_todos_local ? String(res.ruta_todos_local) : '';
}

function aplicarRespuestaCapitulosManga(
  res: {
    ok: boolean;
    error?: string;
    capitulos?: CapituloMangaBiblioteca[];
    idiomas_disponibles?: string[];
    idioma_filtro?: string;
    todos_descargados?: boolean;
    ruta_todos_local?: string;
  },
  idiomaFiltro: string
): void {
  if (!res.ok) {
    $errorAccionBiblioteca.set(res.error || 'Error al cargar capítulos');
    return;
  }
  const caps = res.capitulos || [];
  const baseIdiomas = idiomaFiltro ? $idiomasCapitulosManga.get() : [];
  const idiomasCombinados = combinarIdiomasCapitulos(baseIdiomas, res.idiomas_disponibles, caps);
  $capitulosManga.set(caps);
  $idiomasCapitulosManga.set(idiomasCombinados);
  $rutaTodosCapitulosLocal.set(resolverRutaTodosLocal(res));
  if (!idiomaFiltro) {
    const activo = String(res.idioma_filtro || idiomasCombinados[0] || '').trim().toLowerCase();
    $idiomaCapituloSeleccionado.set(activo);
  }
}

export async function cargarCapitulosManga(
  libro: LibroCatalogo,
  idiomaFiltro = ''
): Promise<void> {
  const seq = ++solicitudCapitulosSeq;
  $capitulosManga.set([]);
  const mangaId = extraerMangaIdDesdeLibro(libro);
  if (!mangaId) return;

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.obtener_capitulos_mangadex_biblioteca) {
    $errorAccionBiblioteca.set('Bridge no disponible');
    return;
  }

  $cargandoCapitulos.set(true);
  $errorAccionBiblioteca.set(null);
  try {
    const res = await eel.obtener_capitulos_mangadex_biblioteca(
      mangaId,
      extraerIdiomaUiActual(),
      idiomaFiltro
    )();
    if (seq !== solicitudCapitulosSeq) return;
    aplicarRespuestaCapitulosManga(res, idiomaFiltro);
  } catch (err) {
    if (seq === solicitudCapitulosSeq) {
      $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
    }
  } finally {
    if (seq === solicitudCapitulosSeq) {
      $cargandoCapitulos.set(false);
    }
  }
}

function iniciarProgresoDescargaInicial(
  modo: 'capitulo' | 'lote' | 'libro',
  totalCapitulos: number,
  primerCap?: CapituloMangaBiblioteca
): void {
  registrarBridgeEelBiblioteca();
  $progresoDescargaBiblioteca.set({
    activo: true,
    modo,
    fase: 'descargando',
    porcentaje: 0,
    bytes_descargados: 0,
    bytes_totales: 0,
    capitulo_actual: modo === 'libro' ? 0 : 1,
    total_capitulos: totalCapitulos,
    pagina_actual: 0,
    total_paginas: primerCap?.paginas || 0,
    capitulo_label: primerCap?.capitulo || '',
  });
}

async function abrirPdfLocalBiblioteca(rutaLocal: string): Promise<void> {
  await abrirDocumentoDesdeRutaHerramientasLegacy(rutaLocal, false, false);
  _destruirBienvenida();
  cerrarLanzador();
  cerrarModalBiblioteca();
}

function marcarCapituloDescargadoLocal(capituloId: string, rutaLocal: string): void {
  $capitulosManga.set(
    $capitulosManga.get().map((c) =>
      c.id === capituloId ? { ...c, descargado: true, ruta_local: rutaLocal } : c
    )
  );
}

function textoErrorBiblioteca(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export async function descargarYAbrirCapituloManga(
  libro: LibroCatalogo,
  capitulo: CapituloMangaBiblioteca
): Promise<void> {
  if (capitulo.descargado && capitulo.ruta_local) {
    await abrirPdfLocalBiblioteca(capitulo.ruta_local);
    return;
  }
  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.descargar_capitulo_mangadex_biblioteca) {
    $errorAccionBiblioteca.set('Bridge no disponible');
    return;
  }

  $descargandoCapituloId.set(capitulo.id);
  iniciarProgresoDescargaInicial('capitulo', 1, capitulo);
  $errorAccionBiblioteca.set(null);
  try {
    const label = capitulo.capitulo || capitulo.id;
    const res = await eel.descargar_capitulo_mangadex_biblioteca(libro, capitulo.id, label)();
    if (!res.ok || !res.ruta_local) {
      $errorAccionBiblioteca.set(res.error || 'Error al descargar capítulo');
      return;
    }
    marcarCapituloDescargadoLocal(capitulo.id, res.ruta_local);
    await abrirPdfLocalBiblioteca(res.ruta_local);
  } catch (err) {
    $errorAccionBiblioteca.set(textoErrorBiblioteca(err));
  } finally {
    $descargandoCapituloId.set(null);
    $progresoDescargaBiblioteca.set(null);
  }
}

export async function descargarYUnirTodosCapitulosManga(
  libro: LibroCatalogo,
  capitulos: readonly CapituloMangaBiblioteca[],
  idioma: string
): Promise<void> {
  const rutaCache = $rutaTodosCapitulosLocal.get();
  if (rutaCache) {
    await abrirPdfLocalBiblioteca(rutaCache);
    return;
  }
  const descargables = obtenerCapitulosDescargables(capitulos);
  if (descargables.length < 2) return;

  const eel = obtenerEelHerramientasLegacy();
  if (!eel?.descargar_y_unir_capitulos_mangadex_biblioteca) {
    $errorAccionBiblioteca.set('Bridge no disponible');
    return;
  }

  $descargandoTodosCapitulos.set(true);
  iniciarProgresoDescargaInicial('lote', descargables.length, descargables[0]);
  $errorAccionBiblioteca.set(null);
  try {
    const res = await eel.descargar_y_unir_capitulos_mangadex_biblioteca(
      libro,
      descargables,
      idioma
    )();
    if (!res.ok || !res.ruta_local) {
      $errorAccionBiblioteca.set(res.error || 'Error al descargar y unir capítulos');
      return;
    }
    $rutaTodosCapitulosLocal.set(res.ruta_local);
    await abrirPdfLocalBiblioteca(res.ruta_local);
  } catch (err) {
    $errorAccionBiblioteca.set(err instanceof Error ? err.message : String(err));
  } finally {
    $descargandoTodosCapitulos.set(false);
    $progresoDescargaBiblioteca.set(null);
  }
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
  const mis = $misLibrosBiblioteca.get();
  if (mis.some((l) => l.id === bookId)) {
    $misLibrosBiblioteca.set(mis.map((l) => (l.id === bookId ? { ...l, ...patch } : l)));
  }
  const seg = $seguirLeyendoMisLibros.get();
  if (seg.some((l) => l.id === bookId)) {
    $seguirLeyendoMisLibros.set(seg.map((l) => (l.id === bookId ? { ...l, ...patch } : l)));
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
  iniciarProgresoDescargaInicial('libro', 0);
  try {
    const res = await eel.descargar_y_preparar_libro_biblioteca(libro)();
    if (!res.ok || !res.ruta_local) {
      $errorAccionBiblioteca.set(res.error || 'Error al descargar el libro');
      return;
    }
    sincronizarPatchLibro(libro.id, { ruta_local: res.ruta_local });
    await abrirPdfLocalBiblioteca(res.ruta_local);
  } catch (err) {
    $errorAccionBiblioteca.set(textoErrorBiblioteca(err));
  } finally {
    $descargandoLibroId.set(null);
    $progresoDescargaBiblioteca.set(null);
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
