import {
  detenerLecturaConFlagLegacy, esModoSoloLecturaLegacy, hablarTextoLegacy,
  mostrarAlertaAudioIALegacy, notificarBloqueoSoloLecturaLegacy,
  obtenerPartituraActualLegacy, obtenerTextoMensajeLegacy,
} from './compat/liraAILegacyHelpers';
import {
  registrarPuenteBuscadorPdf, registrarPuenteCapturaExtraccion, registrarPuenteCreditos,
  registrarPuenteDiccionario, registrarPuenteEditorHerramientas, registrarPuenteExportadorMP3,
  registrarPuenteLiraAIChat, registrarPuenteLiraAIFuentesAudio, registrarPuenteLiraAIProveedores,
  registrarPuenteModalNotas, registrarPuenteMoverFiguras, registrarPuenteNotaRapida,
  registrarPuenteNotasDictadoIA, registrarPuenteOcr, registrarPuenteTeatroMotor,
  registrarPuenteTeatroUi, registrarPuenteTiendaOllama, registrarPuenteTiendaVoces,
  registrarPuenteZenMode, sincronizarEstadoAudioIALegacy, sincronizarEstadoMoverFigurasLegacy,
} from './compat/tutorialBridge';
import { aplicarResaltadoBuscador, buscarMasResultadosPDF, cerrarBuscadorPDF, ejecutarBusquedaPDF, limpiarResaltadoBusqueda, navegarBusquedaPDF } from './components/buscadorPdf';
import {
  abrirModalGuardarCaptura, abrirModalVerCaptura, actualizarContadoresExtraccion,
  cambiarTabExtraccion, cargarExtraccionesCompletas, cerrarModalGuardarCaptura,
  cerrarModalVerCaptura, confirmarGuardarCaptura, copiarImagenPortapapeles,
  eliminarCaptura, filtrarPorPestanaExtraccion, iniciarCapaSeleccionRecorte,
  procesarRecorteVisual, removerCapaSeleccionRecorte, renderizarTarjetaCaptura,
  toggleModoRecorteExtraccion,
} from './components/capturaExtraccion';
import { inicializarConfigBase } from './components/config';
import { abrirModalCreditos, cerrarModalCreditos } from './components/creditos';
import {
  abrirDiccionario, abrirDiccionarioConPalabra, abrirRenombrarSeccionActual,
  agregarTerminoDiccionario, borrarTerminoDiccionario, cambiarPestanaDiccionario,
  cerrarDiccionario, crearSeccionDiccionario, eliminarSeccionDesdeMenu,
  eliminarSeccionDiccionario, filtrarTerminosDesdeDOM, guardarOrdenTerminosDesdeDOM,
  hidratarDiccionarioDesdeBackend, moverTerminoABloqueDiccionario, obtenerDiccionarioConsolidado,
  prepararEdicionTermino, refrescarDiccionarioDesdeGlobal, renombrarSeccionDiccionario,
  toggleSeccionDiccionario, toggleTerminoIndividualDiccionario,
} from './components/diccionario';
import {
  abrirComboMp3, abrirModalDescarga, actModalVel, actualizarUIControlesCorteMp3,
  actualizarUIControlesCortePdfExport, actualizarUIControlesTraduccionMp3,
  aplicarTodoRangoPdfExport, cambiarTabModalDescarga, cargarVocesSistemaMp3,
  cerrarModalDescarga, filtrarComboMp3, filtrarVocesPorIdiomaMp3,
  inicializarOpcionesTraduccionMp3, iniciarDescargaFinal, iniciarExportacionPdfConfigurado,
  previsualizarPagina, previsualizarPaginaPdfExport, seleccionarComboMp3,
} from './components/exportadorMP3';
import {
  abrirPopoverEstiloFigura, actualizarTopToolbarFigurasUi, cerrarPopoverEstiloFigura,
  mostrarToolbarFigurasUi, setManipulandoPopoverFiguraUi, sincronizarToolbarFigurasDesdeEngineUi,
} from './components/figurasPdf';
import * as liraAI from './components/liraAI';
import {
  abrirCarpetaNotasExplorador, abrirModalNotas, abrirPanelNotaRapida,
  actualizarBusquedaNotasDebounced, aplicarFormatoNota, cambiarCarpetaNotasDialogo,
  cargarNotasDesdeBackend, cerrarModalNotas, cerrarPanelNotaRapida, crearNuevaNota,
  ejecutarAccionIANota, eliminarNotaActual, enviarNotaRapidaAIA,
  establecerFiltroNotasClasificacion, establecerFiltroNotasModo, guardarNotaActual,
  guardarNotaRapida, inicializarSelectorIdiomaDictado, seleccionarNota,
  sincronizarListaDesdeTutorial, toggleDictadoVoz, toggleMenuIANota,
  toggleModalNotas, togglePanelNotaRapida, type NotaRegistro,
} from './components/notas';
import * as ocr from './components/ocr';
import {
  abrirTeatro, agregarActorTeatro, borrarActorTeatro, cargarIdiomasTeatroDesdeDOM,
  cerrarTeatro, compilarLibroTeatroPagina, crearObraTeatro, eliminarObraTeatro,
  filtrarVocesTeatroDesdeDOM, guardarOrdenActoresDesdeDOM, hidratarTeatroDesdeBackend,
  inicializarListenersTeatroZen, mostrarAvisoModoTeatro, obtenerIntervencionesLibroTeatro,
  prepararEdicionActorTeatro, refrescarTeatroDesdeGlobal, reiniciarLibroTeatro,
  reordenarActoresTeatro, reproducirDesdeLibroTeatro, seleccionarObraTeatro,
  sincronizarIndicadorTeatroZen, sincronizarVocesLibroTeatro, toggleActorIndividualTeatro,
  type OracionTeatroInput,
} from './components/teatro';
import { abrirTiendaOllama, cerrarTiendaOllama, registrarBridgeEelOllama } from './components/tiendaOllama';
import { abrirTiendaVoces, cerrarTiendaVoces, registrarBridgeEelTiendaVoces } from './components/tiendaVoces';
import {
  abrirMenuContextualElemento,
  cerrarMenuContextualElementos,
  obtenerElementoContextualActual,
} from './components/editorHerramientas';
import {
  activarModoCuadroTexto, actualizarAjustesCuadroTexto, cambiarCapaElementoMover,
  cargarYRenderizarElementosMover, construirApiEditorCursores, construirApiPdfEditorUtils,
  cerrarOtrasFuncionesPrincipales, crearCajaTextoFlotante, ejecutarDeshacerMoverElementos, eliminarCuadroTextoActual,
  eliminarElementoMover, guardarCuadroTextoActual, inicializarCuadroTextoListeners,
  inicializarFigurasPdfListeners, iniciarCreacionCuadroTexto, iniciarRotacionLibreElemento,
  limpiarCapaMoverElementos, limpiarEstadoMoverElementos, limpiarSeleccionFiguraRecienCreada,
  posicionarToolbar, posicionarToolbarFiguras, reemplazarImagenElementoMover,
  registrarSyncMoverLegacy, registrarUiCallbacksFiguras, reposicionarMarcoFiguraRecienCreada,
  reproyectarElementosMover, restablecerRotacionImagenMover, rotarImagenElementoMover,
  seleccionarCuadroTexto, seleccionarElementoPendienteMover, sincronizarSelectTraduccion,
  sincronizarTraduccionDesdeZen, toggleEtiquetasZen, toggleFmtBold, toggleFmtItalic,
  toggleFmtUnderline, toggleModoFiguras, toggleModoMoverElementos, toggleModoZen,
  toggleUnirSoloLecturaZen, toggleZenMenu, toggleZenVoz,
} from './engines/herramientas';
import {
  actualizarKaraokeIA, liraDetenerLectura, liraIniciarLecturaSecuencial,
  liraToggleLectura, registrarHooksAudioIA,
} from './engines/liraAIAudioEngine';
import {
  copiarResultadoIA, escucharResultadoIA, inicializarEventosLecturaAudioIA,
  liraCopiarTextoMensaje, liraToggleLecturaMensaje,
} from './engines/liraAIAudioEventos';

function registrarTiendasYNotas(): void {
  registrarBridgeEelOllama();
  registrarPuenteTiendaOllama({ abrir: abrirTiendaOllama, cerrar: cerrarTiendaOllama });
  registrarBridgeEelTiendaVoces();
  registrarPuenteTiendaVoces({ abrir: abrirTiendaVoces, cerrar: cerrarTiendaVoces });
  registrarPuenteNotaRapida({
    abrir: abrirPanelNotaRapida, cerrar: cerrarPanelNotaRapida, toggle: togglePanelNotaRapida,
    guardar: () => guardarNotaRapida(document.getElementById('nota-rapida-editor-content')?.innerHTML ?? ''),
  });
  registrarPuenteModalNotas({
    abrir: abrirModalNotas, cerrar: cerrarModalNotas, toggle: toggleModalNotas,
    cargar: cargarNotasDesdeBackend, crearNueva: crearNuevaNota,
    guardar: () => guardarNotaActual(document.getElementById('nota-editor-content')?.innerHTML ?? ''),
    eliminar: eliminarNotaActual,
    filtrarModo: (m) => establecerFiltroNotasModo(m === 'todo_libro' || m === 'global' ? m : 'pagina_actual'),
    filtrarClasif: establecerFiltroNotasClasificacion, buscar: actualizarBusquedaNotasDebounced,
    abrirCarpeta: abrirCarpetaNotasExplorador, cambiarCarpeta: cambiarCarpetaNotasDialogo,
    aplicarFormato: aplicarFormatoNota,
    seleccionar: (n) => { if (typeof n === 'object' && n !== null) seleccionarNota(n as NotaRegistro); },
    sincronizarLista: sincronizarListaDesdeTutorial,
  });
  registrarPuenteNotasDictadoIA({
    toggleDictado: toggleDictadoVoz, inicializarIdiomaDictado: inicializarSelectorIdiomaDictado,
    toggleMenuIA: toggleMenuIANota, ejecutarAccionIA: ejecutarAccionIANota, enviarNotaRapidaAIA,
  });
  inicializarSelectorIdiomaDictado();
}

function registrarDiccionarioYTeatro(): void {
  registrarPuenteDiccionario({
    abrir: abrirDiccionario, cerrar: cerrarDiccionario, obtenerConsolidado: obtenerDiccionarioConsolidado,
    abrirRenombrarActual: abrirRenombrarSeccionActual, eliminarDesdeMenu: eliminarSeccionDesdeMenu,
    renombrarSeccion: renombrarSeccionDiccionario, cambiarPestana: cambiarPestanaDiccionario,
    toggleSeccion: toggleSeccionDiccionario, crearSeccion: crearSeccionDiccionario,
    toggleTermino: toggleTerminoIndividualDiccionario, agregarTermino: agregarTerminoDiccionario,
    eliminarSeccion: eliminarSeccionDiccionario, moverTermino: moverTerminoABloqueDiccionario,
    borrarTermino: borrarTerminoDiccionario, filtrarTerminos: filtrarTerminosDesdeDOM,
    abrirConPalabra: abrirDiccionarioConPalabra, prepararEdicion: prepararEdicionTermino,
    refrescarDesdeGlobal: refrescarDiccionarioDesdeGlobal, guardarOrdenTerminos: guardarOrdenTerminosDesdeDOM,
  });
  void hidratarDiccionarioDesdeBackend();
  registrarPuenteTeatroMotor({
    reiniciarLibro: reiniciarLibroTeatro, sincronizarVocesLibro: sincronizarVocesLibroTeatro,
    compilarLibroPagina: (num, orac) => compilarLibroTeatroPagina(num, Array.isArray(orac) ? (orac as OracionTeatroInput[]) : null),
    obtenerIntervenciones: obtenerIntervencionesLibroTeatro, reproducirDesdeLibro: reproducirDesdeLibroTeatro,
    seleccionarObra: seleccionarObraTeatro, crearObra: () => crearObraTeatro(), eliminarObra: eliminarObraTeatro,
    agregarActor: () => agregarActorTeatro(), toggleActor: toggleActorIndividualTeatro,
    borrarActor: borrarActorTeatro, reordenarActores: reordenarActoresTeatro,
    guardarOrdenActores: guardarOrdenActoresDesdeDOM, filtrarVocesClon: filtrarVocesTeatroDesdeDOM,
  });
  registrarPuenteTeatroUi({
    abrir: abrirTeatro, cerrar: cerrarTeatro, prepararEdicionActor: prepararEdicionActorTeatro,
    cargarIdiomas: cargarIdiomasTeatroDesdeDOM, sincronizarIndicadorZen: sincronizarIndicadorTeatroZen,
    mostrarAvisoModoTeatro, renderizarSidebar: refrescarTeatroDesdeGlobal, renderizarActores: refrescarTeatroDesdeGlobal,
  });
  inicializarListenersTeatroZen();
  void hidratarTeatroDesdeBackend();
}

function registrarLiraAI(): void {
  registrarPuenteLiraAIProveedores({
    cambiarProveedor: liraAI.cambiarProveedorIA, validarProveedor: liraAI.validarProveedorIA,
    cambiarModoSalida: liraAI.cambiarModoSalidaIA, actualizarApiKey: liraAI.actualizarApiKeyProveedorActual,
    actualizarModeloCloud: liraAI.actualizarModeloCloudActual, refrescarModelos: liraAI.refrescarModelosProveedorActual,
    abrirConsolaProveedor: liraAI.abrirConsolaProveedorActual, toggleVisibilidadApiKey: liraAI.toggleVisibilidadApiKey,
    probarConexionCloud: liraAI.probarConexionCloudIA, actualizarGaugeTokens: liraAI.actualizarGaugeTokensUI,
    verificarEstado: liraAI.verificarEstadoIA, indexarDocumento: liraAI.indexarDocumentoActualIA,
    conectarOIniciarOllama: liraAI.conectarOIniciarOllama, iniciarOllamaDesdeUI: liraAI.iniciarOllamaDesdeUI,
    abrirModal: liraAI.abrirModalIA, cerrarModal: liraAI.cerrarModalIA,
    cambiarTab: liraAI.cambiarTabIA, actualizarBadgeEstado: liraAI.actualizarBadgeEstadoIA,
  });
  liraAI.sincronizarEstadoConLegacyIA();
  registrarHooksAudioIA({
    mostrarToast: liraAI.mostrarToastLira, mostrarAlerta: mostrarAlertaAudioIALegacy,
    hablarTexto: hablarTextoLegacy, detenerLectura: detenerLecturaConFlagLegacy,
    esSoloLectura: esModoSoloLecturaLegacy, notificarSoloLectura: notificarBloqueoSoloLecturaLegacy,
    obtenerPartituraActual: obtenerPartituraActualLegacy, obtenerTextoMensaje: obtenerTextoMensajeLegacy,
    onEstadoChange: sincronizarEstadoAudioIALegacy,
  });
  registrarPuenteLiraAIFuentesAudio({
    toggleOpcionesSubrayadosUI: liraAI.toggleOpcionesSubrayadosUI, toggleOpcionesNotasUI: liraAI.toggleOpcionesNotasUI,
    seleccionarTodosColoresSubrayados: liraAI.seleccionarTodosColoresSubrayados,
    parsearRangoPaginas: liraAI.parsearRangoPaginas, clasificarColorHex: liraAI.clasificarColorHex,
    obtenerConfigFuentesIA: liraAI.obtenerConfigFuentesIA, actualizarEstadoFuentesUI: liraAI.actualizarEstadoFuentesUI,
    construirContextoFuentesParaIA: liraAI.construirContextoFuentesParaIA,
    registrarSnippetCitaIA: liraAI.registrarSnippetCitaIA, liraNavegarYResaltarFuente: liraAI.liraNavegarYResaltarFuente,
    mostrarToastLira: liraAI.mostrarToastLira, ejecutarSolicitudIA: liraAI.ejecutarSolicitudIA,
    ejecutarSolicitudPersonalizada: liraAI.ejecutarSolicitudPersonalizada,
    liraIniciarLecturaSecuencial, liraToggleLectura, actualizarKaraokeIA, liraDetenerLectura,
    liraToggleLecturaMensaje, liraCopiarTextoMensaje, copiarResultadoIA, escucharResultadoIA,
  });
  liraAI.registrarBridgeEelLiraAIChat();
  registrarPuenteLiraAIChat({
    cargarHistorialChatDocumento: liraAI.cargarHistorialChatDocumento,
    mostrarSaludoInicialChat: liraAI.mostrarSaludoInicialChat, reiniciarChatIA: liraAI.reiniciarChatIA,
    enviarMensajeChatIA: liraAI.enviarMensajeChatIA, enviarSugerenciaChipIA: liraAI.enviarSugerenciaChipIA,
    agregarMensajeUsuarioChat: liraAI.agregarMensajeUsuarioChat, agregarMensajeAIChat: liraAI.agregarMensajeAIChat,
    agregarMensajeLoadingChat: liraAI.agregarMensajeLoadingChat, removerMensajeChat: liraAI.removerMensajeChat,
    toggleFuentesIA: liraAI.toggleFuentesIA, autoAjustarTextarea: liraAI.autoAjustarTextarea,
    manejarKeydownChat: liraAI.manejarKeydownChat, formatearMarkdown: liraAI.formatearMarkdown,
    construirHtmlCargandoIA: liraAI.construirHtmlCargandoIA, obtenerIdiomaUIActivoIA: liraAI.obtenerIdiomaUIActivoIA,
    recibirStreamIA: liraAI.recibirStreamIA, cargarPromptsPersonalizados: liraAI.cargarPromptsPersonalizados,
    guardarPromptPersonalizado: liraAI.guardarPromptPersonalizado, ejecutarPromptGuardado: liraAI.ejecutarPromptGuardado,
    editarPromptGuardado: liraAI.editarPromptGuardado, eliminarPromptGuardado: liraAI.eliminarPromptGuardado,
    importarResultadoIAANotas: liraAI.importarResultadoIAANotas, liraImportarMensajeANotas: liraAI.liraImportarMensajeANotas,
  });
  inicializarEventosLecturaAudioIA();
  void liraAI.cargarPromptsPersonalizados();
  void liraAI.sincronizarAjustesInicialesIA();
}

function registrarExportadorBuscadorOcrCaptura(): void {
  inicializarConfigBase();
  registrarPuenteExportadorMP3({
    abrirModalDescarga, cerrarModalDescarga, cambiarTabModalDescarga, cargarVocesSistemaMp3,
    filtrarVocesPorIdiomaMp3, abrirComboMp3, filtrarComboMp3, seleccionarComboMp3,
    actualizarUIControlesCorteMp3, actualizarUIControlesTraduccionMp3, inicializarOpcionesTraduccionMp3,
    actualizarUIControlesCortePdfExport, aplicarTodoRangoPdfExport, previsualizarPagina,
    previsualizarPaginaPdfExport, iniciarExportacionPdfConfigurado, iniciarDescargaFinal, actModalVel,
  });
  registrarPuenteCreditos({ abrirModalCreditos, cerrarModalCreditos });
  registrarPuenteBuscadorPdf({
    cerrarBuscadorPDF, ejecutarBusquedaPDF, buscarMasResultadosPDF,
    navegarBusquedaPDF, limpiarResaltadoBusqueda, aplicarResaltadoBuscador,
  });
  ocr.registrarBridgeEelOcr();
  registrarPuenteOcr({
    mostrarHUDScannerOCR: ocr.mostrarHUDScannerOCR, ocultarHUDScannerOCR: ocr.ocultarHUDScannerOCR,
    abrirModalOCRDecision: ocr.abrirModalOCRDecision, cerrarModalOCRDecision: ocr.cerrarModalOCRDecision,
    poblarSelectoresIdiomaOCR: ocr.poblarSelectoresIdiomaOCR, cambiarIdiomaOCR: ocr.cambiarIdiomaOCR,
    toggleOcrAltaPrecision: ocr.toggleOcrAltaPrecision, toggleOcrAltaPrecisionClic: ocr.toggleOcrAltaPrecisionClic,
    toggleAutoLayout: ocr.toggleAutoLayout, toggleAutoLayoutClic: ocr.toggleAutoLayoutClic,
    toggleAutoOCR: ocr.toggleAutoOCR, toggleAutoOCRClic: ocr.toggleAutoOCRClic,
    ignorarYEntrarAlPDF: ocr.ignorarYEntrarAlPDF, abrirModalRangoOCR: ocr.abrirModalRangoOCR,
    volverADecisionOCR: ocr.volverADecisionOCR, cerrarModalRangoOCR: ocr.cerrarModalRangoOCR,
    cambiarPasoRangoOCR: ocr.cambiarPasoRangoOCR, actualizarPreviewRangoOCR: ocr.actualizarPreviewRangoOCR,
    actualizarResumenRangoOCR: ocr.actualizarResumenRangoOCR, iniciarRangoOCRConfirmado: ocr.iniciarRangoOCRConfirmado,
    seleccionarOpcionOCR: ocr.seleccionarOpcionOCR, iniciarBatchOCR: ocr.iniciarBatchOCR,
    cancelarBatchOCRYLeer: ocr.cancelarBatchOCRYLeer, cerrarModalOCRProgreso: ocr.cerrarModalOCRProgreso,
    notificar_inicio_ocr_pagina: ocr.notificar_inicio_ocr_pagina, notificar_fin_ocr_pagina: ocr.notificar_fin_ocr_pagina,
    actualizar_progreso_ocr_batch: ocr.actualizar_progreso_ocr_batch, finalizar_batch_ocr: ocr.finalizar_batch_ocr,
    abrir_desde_extension: ocr.abrir_desde_extension, toggleMenuOCR: ocr.toggleMenuOCR,
    cerrarMenuOCR: ocr.cerrarMenuOCR, ejecutarOpcionOCRMenu: ocr.ejecutarOpcionOCRMenu,
    forzarOCRPaginaActual: ocr.forzarOCRPaginaActual,
  });
  ocr.inicializarOcrListeners();
  registrarPuenteCapturaExtraccion({
    toggleModoRecorteExtraccion, iniciarCapaSeleccionRecorte, removerCapaSeleccionRecorte,
    procesarRecorteVisual, abrirModalGuardarCaptura, cerrarModalGuardarCaptura,
    confirmarGuardarCaptura, cargarExtraccionesCompletas,
    renderizarTarjetaCaptura: (item, contenedor) => renderizarTarjetaCaptura(item, contenedor, {
      onVer: abrirModalVerCaptura, onCopiar: copiarImagenPortapapeles, onEliminar: eliminarCaptura,
    }),
    eliminarCaptura, abrirModalVerCaptura, cerrarModalVerCaptura,
    copiarImagenPortapapeles, cambiarTabExtraccion, filtrarPorPestanaExtraccion,
    actualizarContadoresExtraccion,
  });
  registrarPuenteEditorHerramientas({
    LiraEditorCursores: construirApiEditorCursores(),
    activarModoCuadroTexto, iniciarCreacionCuadroTexto, crearCajaTextoFlotante,
    seleccionarCuadroTexto, posicionarToolbar, toggleFmtBold, toggleFmtItalic,
    toggleFmtUnderline, actualizarAjustesCuadroTexto, eliminarCuadroTextoActual,
    guardarCuadroTextoActual, abrirMenuContextualElemento, cerrarMenuContextualElementos,
    obtenerElementoContextualActual,
  });
  inicializarCuadroTextoListeners();
}

function registrarMoverYFiguras(): void {
  registrarSyncMoverLegacy(sincronizarEstadoMoverFigurasLegacy);
  registrarUiCallbacksFiguras({
    mostrarToolbar: mostrarToolbarFigurasUi,
    posicionarToolbar: actualizarTopToolbarFigurasUi,
    sincronizarEstiloToolbar: sincronizarToolbarFigurasDesdeEngineUi,
    abrirPopoverEstilo: abrirPopoverEstiloFigura,
    cerrarPopoverEstilo: cerrarPopoverEstiloFigura,
    setManipulandoPopover: setManipulandoPopoverFiguraUi,
    toggleModoFiguras,
  });
  registrarPuenteMoverFiguras({
    LiraPdfEditorUtils: construirApiPdfEditorUtils(),
    toggleModoMoverElementos, cargarYRenderizarElementosMover, reproyectarElementosMover,
    limpiarCapaMoverElementos, limpiarEstadoMoverElementos, seleccionarElementoPendienteMover,
    reemplazarImagenElementoMover, rotarImagenElementoMover, restablecerRotacionImagenMover,
    eliminarElementoMover, cambiarCapaElementoMover, iniciarRotacionLibreElemento,
    ejecutarDeshacerMoverElementos, toggleModoFiguras, limpiarSeleccionFiguraRecienCreada,
    reposicionarMarcoFiguraRecienCreada, posicionarToolbarFiguras,
    abrirPopoverEstiloFigura, cerrarPopoverEstiloFigura,
  });
  inicializarFigurasPdfListeners();
}

export function registrarPuentesUiMigrados(): void {
  registrarTiendasYNotas();
  registrarDiccionarioYTeatro();
  registrarLiraAI();
  registrarExportadorBuscadorOcrCaptura();
  registrarMoverYFiguras();
  registrarPuenteZenMode({
    toggleModoZen,
    toggleZenVoz,
    toggleZenMenu,
    sincronizarTraduccionDesdeZen,
    sincronizarSelectTraduccion,
    cerrarOtrasFuncionesPrincipales,
    toggleEtiquetasZen,
    toggleUnirSoloLecturaZen,
  });
}
