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
  actualizarLibroEnCatalogo, coincideCategoriaLibro, construirFallbackOfflineLocal,
  esLibroDescargableOLocal, extraerIdiomaUiActual, extraerMangaIdDesdeLibro,
  filtrarCarrilesBiblioteca, filtrarCarrilesPorTabYFiltro, filtrarLibrosBiblioteca,
  filtrarLibrosPorTabYFiltro, obtenerInicialesPortada, separarCarrilesBiblioteca,
  separarLibrosDescargables, type AlternarFavoritoRespuesta, type BusquedaBibliotecaRespuesta,
  type CapituloMangaBiblioteca, type CapitulosMangaRespuesta, type CarrilBiblioteca,
  type CatalogoBibliotecaRespuesta, type CategoriaLibroBiblioteca,
  type DescargarCapituloRespuesta, type DescargarLibroRespuesta, type EnlaceExternoRespuesta,
  type FiltroBiblioteca, type FormatoDescargaBiblioteca, type FuenteBiblioteca,
  type LibroCatalogo, type MarcarLeidoRespuesta, type PerfilBiblioteca,
  type RazonPersonalizacion, type TabFormatoBiblioteca, type TipoRazonPersonalizacion,
} from './bibliotecaPure';
export {
  $bibliotecaAbierta, $buscandoLibros, $capitulosManga, $cargandoCapitulos,
  $cargandoCatalogo, $catalogoBiblioteca, $consultaBusqueda, $descargandoCapituloId,
  $descargandoLibroId, $errorAccionBiblioteca, $filtroBiblioteca, $libroSeleccionado,
  $resultadosBusqueda, $tabFormatoBiblioteca, abrirEnlaceExternoLibro, abrirModalBiblioteca,
  abrirODescargarLibro, alternarFavoritoLibro, buscarEnBiblioteca, cargarCapitulosManga,
  cargarCatalogoBiblioteca, cerrarModalBiblioteca, descargarYAbrirCapituloManga,
  establecerFiltroBiblioteca, establecerTabFormatoBiblioteca, limpiarBusquedaBiblioteca,
  marcarLibroComoLeido, seleccionarLibroBiblioteca,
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
