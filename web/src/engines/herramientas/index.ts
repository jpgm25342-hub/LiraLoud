import {
  registrarServiciosEngine,
} from '../../core/runtime/engineRuntimeOps';
import {
  agregarTerminoRapido, aplicarAtajosAlNavegador, ciclarVoz,
  destruirAtajos, navegarOracion, toggleDiccionarioModal,
} from './atajosEngine';
import {
  _destruirBienvenida, _mostrarBienvenida, abrirLanzador, cerrarLanzador, destruirWebReader,
  ejecutarImportarTexto, ejecutarImportarURL, inicializarWebReader, lanzarAbrirPDF,
  lanzarAbrirTexto, lanzarAbrirURL, lanzarCaptura, mostrarVistaGrid,
} from './webReaderEngine';

export {
  construirComboTeclado, esAtajoBloqueadoEnCambioPagina,
  esElementoEditableTeclado, type EventoTecladoCombo,
} from './atajosPure';
export {
  agregarTerminoRapido, aplicarAtajosAlNavegador, ciclarVoz,
  destruirAtajos, navegarOracion, toggleDiccionarioModal,
} from './atajosEngine';
export {
  _destruirBienvenida, _mostrarBienvenida, abrirLanzador, cerrarLanzador, destruirWebReader,
  ejecutarImportarTexto, ejecutarImportarURL, inicializarWebReader, lanzarAbrirPDF,
  lanzarAbrirTexto, lanzarAbrirURL, lanzarCaptura, mostrarVistaGrid,
} from './webReaderEngine';
export {
  CLASES_RESIZE, MAPA_CLASES_MODO_EDITOR, MAPA_CURSORES_EDITOR, MAPA_CURSORES_HANDLE,
  estaEnBordeElemento, resolverCursorEditor, resolverCursorElementoEditable, resolverCursorHandle,
  type RectBordeSimple,
} from './editorCursoresPure';
export {
  aplicarCursorHoverBorde, aplicarModoCursorEditor, construirApiEditorCursores,
  resolverModoCursorActivo, setEstadoArrastreCursorEditor, sincronizarCursorVisor,
} from './editorCursoresEngine';
export {
  calcularPosicionToolbarFormato, construirConfigFuenteFreeText,
  esFuenteNegrita, extraerNombreFuentePrimaria, rgbToHexCuadroTexto,
  type ConfigFuenteFreeText, type EstiloInlineCuadroTexto,
} from './cuadroTextoPure';
export {
  activarModoCuadroTexto, actualizarAjustesCuadroTexto, aplicarColorCuadroTextoActivo,
  aplicarFuenteCuadroTextoActivo, aplicarTamanoCuadroTextoActivo, crearCajaTextoFlotante,
  destruirCuadroTextoListeners, eliminarCuadroTextoActual, guardarCuadroTextoActual,
  inicializarCuadroTextoListeners, iniciarCreacionCuadroTexto, posicionarToolbar,
  seleccionarCuadroTexto, toggleFmtBold, toggleFmtItalic, toggleFmtUnderline,
} from './cuadroTextoEngine';
export {
  aplicarImanRotacion, calcularRectRedimensionado, clampEditor, normalizarDeltaAngulo,
} from './pdfEditorUtilsPure';
export {
  construirApiPdfEditorUtils, obtenerLimitesPaginaCanvasEditor, obtenerPaginaIdxEditor,
  obtenerRutaPdfEditor, proyectarCanvasAPdfEditor, proyectarPdfACanvasEditor,
  proyectarPuntoCanvasAPdfEditor,
} from './pdfEditorUtilsEngine';
export {
  calcularDeltaMaximoRect, calcularPosicionBadgeAngulo, esAtajoDeshacerMover,
  esTipoElementoMoverValido, resolverMejorCandidatoSeleccion,
} from './moverElementosPure';
export {
  emitirSyncMoverFigurasLegacy, getElementoSeleccionadoId, getElementosPaginaActual,
  getModoMoverElementosActivo, getMutacionEnCursoMover, getPendienteSeleccionMover,
  getRotacionLibreActiva, registrarSyncMoverLegacy,
} from './moverElementosState';
export {
  cambiarCapaElementoMover, ejecutarDeshacerMoverElementos, ejecutarMoverElemento,
  ejecutarRedimensionarElemento, eliminarElementoMover, finalizarRotacionLibre,
  iniciarRotacionLibreElemento, reemplazarImagenElementoMover, restablecerRotacionImagenMover,
  rotarImagenElementoMover,
} from './moverElementosAcciones';
export {
  cargarYRenderizarElementosMover, destruirMoverElementosListeners, limpiarCapaMoverElementos,
  limpiarEstadoMoverElementos, renderizarElementosDesdeCache, reproyectarElementosMover,
  seleccionarElementoMover, seleccionarElementoPendienteMover, toggleModoMoverElementos,
} from './moverElementosEngine';
export {
  calcularPosicionPopoverEstilo, calcularPuntoSnapFlecha, calcularRectPreviewForma,
  obtenerNombreTipoFigura, resolverEstiloFiguraCambios,
  type CambiosEstiloFigura, type ContextoEstiloFiguraActual, type EstiloFiguraResuelto,
  type PosicionPopoverEstilo, type Punto2DFigura, type RectAnclaPopover, type RectFiguraPreview,
} from './figurasPdfPure';
export {
  actualizarPreviewFigura, asegurarPreviewFigura, removerPreviewFigura,
  type EstiloPreviewFigura, type ResultadoPreviewFigura,
} from './figurasPdfPreviewDom';
export {
  destruirMarcoFiguraListeners, getFiguraRecienCreada, inicializarMarcoFiguraListeners,
  limpiarSeleccionFiguraRecienCreada, mostrarMarcoFiguraRecienCreada, notificarImagenCreadaParaMover,
  registrarUiCallbacksFiguras, reposicionarMarcoFiguraRecienCreada, setFiguraRecienCreada,
  type UiCallbacksFiguras,
} from './figurasPdfMarco';
export {
  actualizarEstiloToolbarFiguras, aplicarCambioEstiloFiguraPdf, destruirFigurasPdfListeners,
  eliminarFiguraActivaPdf, getEstadoEstiloFiguras, getModoFigurasActivo,
  inicializarFigurasPdfListeners, insertarImagenDesdeToolbarFiguras, posicionarToolbarFiguras,
  registrarListenersDibujoFiguras, resetDibujoFiguras, seleccionarTipoFiguraPdf, toggleModoFiguras,
} from './figurasPdfEngine';
export {
  REGLAS_CIERRE_ZEN, calcularNuevoZoomZen, obtenerReglasCierreParaExcepto,
  resolverIdSelectTraduccionZen, type ReglaCierreZen,
} from './zenModePure';
export {
  actualizarLibroEnCatalogo, agregarLibrosACarril, coincideCategoriaLibro, combinarIdiomasCapitulos,
  construirCarrilesMisLibros, construirFallbackOfflineLocal, esArticuloAcademico, esCarrilPaginable, esCarrilRecientesDerecha,
  esLibroDescargableOLocal,
  etiquetaIdiomaCapitulo, extraerIdiomaUiActual, extraerMangaIdDesdeLibro,
  extraerMisLibrosDeCatalogo, extraerSeguirLeyendoMisLibros, filtrarCarrilesBiblioteca, filtrarCarrilesPorTabYFiltro,
  filtrarLibrosBiblioteca, filtrarLibrosPorTabYFiltro, formatearMegasDescarga, libroPerteneceAMisLibros,
  normalizarListaTexto, normalizarNombreEtiqueta, normalizarProgresoDescargaBiblioteca,
  obtenerCapitulosDescargables, obtenerFechaMaximaHoyIso,
  obtenerInicialesPortada, obtenerMetaPortadaRevista, separarCarrilesBiblioteca, separarLibrosDescargables,
  validarMayoriaEdadFecha, type AlternarEtiquetaLibroRespuesta, type AlternarFavoritoRespuesta,
  type BusquedaBibliotecaRespuesta, type CapituloMangaBiblioteca, type CapitulosMangaRespuesta,
  type CargarMasCarrilRespuesta, type CarrilBiblioteca, type CatalogoBibliotecaRespuesta, type CategoriaLibroBiblioteca,
  type CrearEtiquetaRespuesta, type DescargarCapituloRespuesta, type DescargarLibroRespuesta,
  type DescargarTodosCapitulosRespuesta,
  type EliminarEtiquetaRespuesta, type EnlaceExternoRespuesta, type FiltroBiblioteca,
  type FiltroExplicitoRespuesta, type FormatoDescargaBiblioteca, type FuenteBiblioteca,
  type LibroCatalogo, type MarcarLeidoRespuesta, type MetaPortadaRevista, type PerfilBiblioteca, type ProgresoDescargaBiblioteca,
  type RazonPersonalizacion, type ResultadoVerificacionEdad, type TabFormatoBiblioteca,
  type TipoRazonPersonalizacion,
} from './bibliotecaPure';
export {
  $bibliotecaAbierta, $buscandoLibros, $capitulosManga, $cargandoCapitulos,
  $cargandoCatalogo, $catalogoBiblioteca, $consultaBusqueda, $descargandoCapituloId,
  $descargandoLibroId, $descargandoTodosCapitulos, $errorAccionBiblioteca, $errorVerificacionEdad, $etiquetasPersonalizadas,
  $filtroBiblioteca, $filtroExplicitoActivo, $idiomaCapituloSeleccionado,
  $idiomasCapitulosManga, $libroSeleccionado, $menuContextualLibro, $misLibrosBiblioteca,
  $modalEdadExplicitoAbierto, $paginacionCarriles, $progresoDescargaBiblioteca, $resultadosBusqueda, $rutaTodosCapitulosLocal, $seguirLeyendoMisLibros, $tabFormatoBiblioteca,
  $verificandoEdadExplicito, abrirEnlaceExternoLibro, abrirMenuContextualLibro,
  abrirModalBiblioteca, abrirODescargarLibro, activarFiltroExplicito,
  actualizar_progreso_descarga_biblioteca,
  alternarEtiquetaEnLibro, alternarFavoritoLibro, buscarEnBiblioteca,
  cambiarIdiomaCapitulosManga, cargarCapitulosManga, cargarCatalogoBiblioteca, cargarMasCarrilBiblioteca,
  cerrarMenuContextualLibro, cerrarModalBiblioteca, cerrarModalVerificacionEdad,
  confirmarEdadYDesactivarFiltroExplicito, crearEtiquetaPersonalizada,
  descargarYAbrirCapituloManga, descargarYUnirTodosCapitulosManga, eliminarEtiquetaPersonalizada, establecerFiltroBiblioteca,
  establecerTabFormatoBiblioteca, limpiarBusquedaBiblioteca, marcarLibroComoLeido,
  registrarBridgeEelBiblioteca, seleccionarLibroBiblioteca, solicitarToggleFiltroExplicito,
} from './bibliotecaEngine';
export {
  cerrarOtrasFuncionesPrincipales, destruirZenModeListeners, inicializarZenModeListeners,
  sincronizarSelectTraduccion, sincronizarTraduccionDesdeZen, toggleEtiquetasZen,
  toggleModoZen, toggleUnirSoloLecturaZen, toggleZenMenu, toggleZenVoz,
} from './zenModeEngine';

export function inicializarHerramientasBase(): void {
  registrarServiciosEngine({
    abrirLanzador, cerrarLanzador, mostrarVistaGrid, lanzarAbrirPDF,
    lanzarAbrirURL, ejecutarImportarURL, lanzarAbrirTexto, ejecutarImportarTexto,
    lanzarCaptura, aplicarAtajosAlNavegador, navegarOracion, ciclarVoz,
    toggleDiccionarioModal, agregarTerminoRapido, _destruirBienvenida, _mostrarBienvenida,
  });
  inicializarWebReader();
  aplicarAtajosAlNavegador();
}

export function destruirHerramientasBase(): void {
  destruirAtajos();
  destruirWebReader();
}
