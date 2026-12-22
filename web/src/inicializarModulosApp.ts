/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { registrarServiciosApp } from './core/appServices';
import {
  detenerLecturaConFlagLegacy, esModoSoloLecturaLegacy, hablarTextoLegacy,
  mostrarAlertaAudioIALegacy, notificarBloqueoSoloLecturaLegacy,
  obtenerPartituraActualLegacy, obtenerTextoMensajeLegacy,
} from './core/runtime/liraAIRuntime';
import {
  sincronizarEstadoAudioIALegacy,
  sincronizarEstadoMoverFigurasLegacy,
} from './core/runtime/uiRuntimeOps';
import {
  aplicarResaltadoBuscador, buscarMasResultadosPDF, cerrarBuscadorPDF,
  ejecutarBusquedaPDF, limpiarResaltadoBusqueda, navegarBusquedaPDF,
} from './components/buscadorPdf';
import {
  abrirModalGuardarCaptura, abrirModalVerCaptura, actualizarContadoresExtraccion,
  cambiarTabExtraccion, cargarExtraccionesCompletas, cerrarModalGuardarCaptura,
  cerrarModalVerCaptura, confirmarGuardarCaptura, copiarImagenPortapapeles,
  eliminarCaptura, filtrarPorPestanaExtraccion, iniciarCapaSeleccionRecorte,
  procesarRecorteVisual, removerCapaSeleccionRecorte, renderizarTarjetaCaptura,
  toggleModoRecorteExtraccion,
} from './components/capturaExtraccion';
import { inicializarConfigBase } from './components/config';
import { abrirModalOrganizarPdf, cerrarModalOrganizarPdf } from './components/organizarPdf/organizarPdfState';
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
  abrirMenuContextualElemento,
  cerrarMenuContextualElementos,
  obtenerElementoContextualActual,
} from './components/editorHerramientas';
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
import * as traduccionDoc from './components/traduccion/traduccionDocStore';
import {
  registrarBridgeGuardadoSeguro,
  solicitar_confirmacion_cierre_pdf,
} from './components/editor/guardadoSeguroStore';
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
import { abrirTiendaOllama, cerrarTiendaOllama, registrarBridgeEelOllama } from './components/tiendaOllama/tiendaOllamaStore';
import { abrirTiendaVoces, cerrarTiendaVoces, registrarBridgeEelTiendaVoces } from './components/tiendaVoces/tiendaVocesStore';
import {
  activarModoCuadroTexto, actualizar_progreso_descarga_biblioteca, actualizarAjustesCuadroTexto, cambiarCapaElementoMover,
  cargarYRenderizarElementosMover, cerrarOtrasFuncionesPrincipales, construirApiEditorCursores,
  construirApiPdfEditorUtils, crearCajaTextoFlotante, ejecutarDeshacerMoverElementos,
  eliminarCuadroTextoActual, eliminarElementoMover, guardarCuadroTextoActual,
  inicializarCuadroTextoListeners, inicializarFigurasPdfListeners, iniciarCreacionCuadroTexto,
  iniciarRotacionLibreElemento, limpiarCapaMoverElementos, limpiarEstadoMoverElementos,
  limpiarSeleccionFiguraRecienCreada, posicionarToolbar, posicionarToolbarFiguras,
  reemplazarImagenElementoMover, registrarBridgeEelBiblioteca, registrarSyncMoverLegacy, registrarUiCallbacksFiguras,
  reposicionarMarcoFiguraRecienCreada, reproyectarElementosMover, restablecerRotacionImagenMover,
  rotarImagenElementoMover, seleccionarCuadroTexto, seleccionarElementoPendienteMover,
  sincronizarSelectTraduccion, sincronizarTraduccionDesdeZen, toggleEtiquetasZen,
  toggleFmtBold, toggleFmtItalic, toggleFmtUnderline, toggleModoFiguras,
  toggleModoMoverElementos, toggleModoZen, toggleUnirSoloLecturaZen, toggleZenMenu, toggleZenVoz,
} from './engines/herramientas';
import {
  actualizarKaraokeIA, liraDetenerLectura, liraIniciarLecturaSecuencial,
  liraToggleLectura, registrarHooksAudioIA,
} from './engines/liraAIAudioEngine';
import {
  copiarResultadoIA, escucharResultadoIA, inicializarEventosLecturaAudioIA,
  liraCopiarTextoMensaje, liraToggleLecturaMensaje,
} from './engines/liraAIAudioEventos';
import { getRuntimeField, initRuntimeDefaults } from './store/runtimeState';

function inicializarTiendasYNotas(): void {
  registrarBridgeEelOllama();
  registrarBridgeEelTiendaVoces();
  registrarServiciosApp({
    abrirModalOrganizarPdf,
    cerrarModalOrganizarPdf,
  });
  registrarServiciosApp({
    abrirTiendaOllama, cerrarTiendaOllama, abrirTiendaVoces, cerrarTiendaVoces,
    abrirPanelNotaRapida, cerrarPanelNotaRapida, togglePanelNotaRapida,
    guardarNotaRapida: () => guardarNotaRapida(document.getElementById('nota-rapida-editor-content')?.innerHTML ?? ''),
    abrirModalNotas, cerrarModalNotas, toggleModalNotas,
    cargarNotasDesdeBackend, crearNuevaNota,
    guardarNotaActual: () => guardarNotaActual(document.getElementById('nota-editor-content')?.innerHTML ?? ''),
    eliminarNotaActual,
    filtrarNotasPorModo: (m: string) => establecerFiltroNotasModo(m === 'todo_libro' || m === 'global' ? m : 'pagina_actual'),
    filtrarNotasPorClasificacion: establecerFiltroNotasClasificacion,
    onBuscarNotasInput: actualizarBusquedaNotasDebounced,
    abrirCarpetaNotasExplorador, cambiarCarpetaNotasDialogo, aplicarFormatoNota,
    seleccionarNota: (n: unknown) => { if (typeof n === 'object' && n !== null) seleccionarNota(n as NotaRegistro); },
    renderizarListaNotas: () => {
      const lista = getRuntimeField('notasLista');
      if (Array.isArray(lista)) sincronizarListaDesdeTutorial(lista);
    },
    toggleDictadoVoz, inicializarSelectorIdiomaDictado,
    toggleMenuIANota, ejecutarAccionIANota, enviarNotaRapidaAIA,
  });
  inicializarSelectorIdiomaDictado();
}

function inicializarDiccionarioYTeatro(): void {
  registrarServiciosApp({
    abrirDiccionario, cerrarDiccionario, obtenerDiccionarioConsolidado,
    abrirRenombrarSeccionActual, eliminarSeccionDesdeMenu, renombrarSeccion: renombrarSeccionDiccionario,
    'cambiarPestañaDiccionario': cambiarPestanaDiccionario,
    toggleSeccion: toggleSeccionDiccionario, crearSeccion: crearSeccionDiccionario,
    toggleTerminoIndividual: toggleTerminoIndividualDiccionario, agregarTermino: agregarTerminoDiccionario,
    eliminarSeccion: eliminarSeccionDiccionario, moverTerminoABloque: moverTerminoABloqueDiccionario,
    borrarTermino: borrarTerminoDiccionario, filtrarTerminosUI: filtrarTerminosDesdeDOM,
    abrirDiccionarioConPalabra, prepararEdicion: prepararEdicionTermino,
    renderizarSidebar: refrescarDiccionarioDesdeGlobal, renderizarTerminos: refrescarDiccionarioDesdeGlobal,
    guardarOrdenTrasDeslizamiento: guardarOrdenTerminosDesdeDOM,
    reiniciarLibroTeatro, sincronizarVocesLibroTeatro,
    compilarLibroTeatroPagina: (num: number, orac: unknown) =>
      compilarLibroTeatroPagina(num, Array.isArray(orac) ? (orac as OracionTeatroInput[]) : null),
    obtenerIntervencionesLibroTeatro, reproducirDesdeLibroTeatro, seleccionarObraTeatro,
    crearObraTeatro: () => crearObraTeatro(), eliminarObraTeatro,
    agregarActor: () => agregarActorTeatro(), toggleActorIndividual: toggleActorIndividualTeatro,
    borrarActor: borrarActorTeatro, reordenarActoresTeatro, guardarOrdenActoresTeatro: guardarOrdenActoresDesdeDOM,
    filtrarVocesTeatroClon: filtrarVocesTeatroDesdeDOM,
    abrirTeatro, cerrarTeatro, prepararEdicionActor: prepararEdicionActorTeatro,
    cargarIdiomasTeatro: cargarIdiomasTeatroDesdeDOM, sincronizarIndicadorTeatroZen,
    mostrarAvisoModoTeatro, renderizarSidebarTeatro: refrescarTeatroDesdeGlobal,
    renderizarActores: refrescarTeatroDesdeGlobal,
  });
  void hidratarDiccionarioDesdeBackend();
  inicializarListenersTeatroZen();
  void hidratarTeatroDesdeBackend();
}

function inicializarLiraAI(): void {
  registrarServiciosApp({
    cambiarProveedorIA: liraAI.cambiarProveedorIA, validarProveedorIA: liraAI.validarProveedorIA,
    cambiarModoSalidaIA: liraAI.cambiarModoSalidaIA, actualizarApiKeyProveedorActual: liraAI.actualizarApiKeyProveedorActual,
    actualizarModeloCloudActual: liraAI.actualizarModeloCloudActual, refrescarModelosProveedorActual: liraAI.refrescarModelosProveedorActual,
    abrirConsolaProveedorActual: liraAI.abrirConsolaProveedorActual, toggleVisibilidadApiKey: liraAI.toggleVisibilidadApiKey,
    probarConexionCloudIA: liraAI.probarConexionCloudIA, actualizarGaugeTokensUI: liraAI.actualizarGaugeTokensUI,
    verificarEstadoIA: liraAI.verificarEstadoIA, indexarDocumentoActualIA: liraAI.indexarDocumentoActualIA,
    indexarDocumentoActual: liraAI.indexarDocumentoActualIA, conectarOIniciarOllama: liraAI.conectarOIniciarOllama,
    iniciarOllamaDesdeUI: liraAI.iniciarOllamaDesdeUI, abrirModalIA: liraAI.abrirModalIA,
    cerrarModalIA: liraAI.cerrarModalIA, cambiarTabIA: liraAI.cambiarTabIA, actualizarBadgeEstadoIA: liraAI.actualizarBadgeEstadoIA,
    toggleOpcionesSubrayadosUI: liraAI.toggleOpcionesSubrayadosUI, toggleOpcionesNotasUI: liraAI.toggleOpcionesNotasUI,
    seleccionarTodosColoresSubrayados: liraAI.seleccionarTodosColoresSubrayados,
    parsearRangoPaginas: liraAI.parsearRangoPaginas, clasificarColorHex: liraAI.clasificarColorHex,
    obtenerConfigFuentesIA: liraAI.obtenerConfigFuentesIA, actualizarEstadoFuentesUI: liraAI.actualizarEstadoFuentesUI,
    construirContextoFuentesParaIA: liraAI.construirContextoFuentesParaIA,
    _registrarSnippetCitaIA: liraAI.registrarSnippetCitaIA, liraNavegarYResaltarFuente: liraAI.liraNavegarYResaltarFuente,
    mostrarToastLira: liraAI.mostrarToastLira, ejecutarSolicitudIA: liraAI.ejecutarSolicitudIA,
    ejecutarSolicitudPersonalizada: liraAI.ejecutarSolicitudPersonalizada,
    liraIniciarLecturaSecuencial, liraToggleLectura, actualizarKaraokeIA, liraDetenerLectura,
    liraToggleLecturaMensaje, liraCopiarTextoMensaje, copiarResultadoIA, escucharResultadoIA,
    cargarHistorialChatDocumento: liraAI.cargarHistorialChatDocumento,
    mostrarSaludoInicialChat: liraAI.mostrarSaludoInicialChat, reiniciarChatIA: liraAI.reiniciarChatIA,
    enviarMensajeChatIA: liraAI.enviarMensajeChatIA, enviarSugerenciaChipIA: liraAI.enviarSugerenciaChipIA,
    agregarMensajeUsuarioChat: liraAI.agregarMensajeUsuarioChat, agregarMensajeAIChat: liraAI.agregarMensajeAIChat,
    agregarMensajeLoadingChat: liraAI.agregarMensajeLoadingChat, removerMensajeChat: liraAI.removerMensajeChat,
    toggleFuentesIA: liraAI.toggleFuentesIA, autoAjustarTextarea: liraAI.autoAjustarTextarea,
    manejarKeydownChat: liraAI.manejarKeydownChat, formatearMarkdown: liraAI.formatearMarkdown,
    _construirHtmlCargandoIA: liraAI.construirHtmlCargandoIA, _obtenerIdiomaUIActivoIA: liraAI.obtenerIdiomaUIActivoIA,
    recibirStreamIA: liraAI.recibirStreamIA, cargarPromptsPersonalizados: liraAI.cargarPromptsPersonalizados,
    guardarPromptPersonalizado: liraAI.guardarPromptPersonalizado, ejecutarPromptGuardado: liraAI.ejecutarPromptGuardado,
    editarPromptGuardado: liraAI.editarPromptGuardado, eliminarPromptGuardado: liraAI.eliminarPromptGuardado,
    importarResultadoIAANotas: liraAI.importarResultadoIAANotas, liraImportarMensajeANotas: liraAI.liraImportarMensajeANotas,
  });
  liraAI.sincronizarEstadoConLegacyIA();
  registrarHooksAudioIA({
    mostrarToast: liraAI.mostrarToastLira, mostrarAlerta: mostrarAlertaAudioIALegacy,
    hablarTexto: hablarTextoLegacy, detenerLectura: detenerLecturaConFlagLegacy,
    esSoloLectura: esModoSoloLecturaLegacy, notificarSoloLectura: notificarBloqueoSoloLecturaLegacy,
    obtenerPartituraActual: obtenerPartituraActualLegacy, obtenerTextoMensaje: obtenerTextoMensajeLegacy,
    onEstadoChange: sincronizarEstadoAudioIALegacy,
  });
  liraAI.registrarBridgeEelLiraAIChat();
  liraAI.asegurarDelegacionClicksChatIA(liraAI.toggleFuentesIA);
  inicializarEventosLecturaAudioIA();
  void liraAI.cargarPromptsPersonalizados();
  void liraAI.sincronizarAjustesInicialesIA();
}

function inicializarExportadorBuscadorOcrCaptura(): void {
  inicializarConfigBase();
  initRuntimeDefaults({
    autoOCRActivo: true, autoLayoutActivo: true, ocrAltaPrecisionActivo: false, ocrIdiomaActual: 'latin',
    modoRecorteActivo: false, recorteDataTemp: null, tabExtraccionActual: 'todas',
    modoCuadroTextoActivo: false, cuadroTextoActivoUI: null,
  });
  ocr.registrarBridgeEelOcr();
  registrarServiciosApp({
    abrirModalDescarga, cerrarModalDescarga, cambiarTabModalDescarga, cargarVocesSistemaMp3,
    filtrarVocesPorIdiomaMp3, abrirComboMp3, filtrarComboMp3, seleccionarComboMp3,
    actualizarUIControlesCorteMp3, actualizarUIControlesTraduccionMp3, inicializarOpcionesTraduccionMp3,
    actualizarUIControlesCortePdfExport, aplicarTodoRangoPdfExport, previsualizarPagina,
    previsualizarPaginaPdfExport, iniciarExportacionPdfConfigurado, iniciarDescargaFinal, actModalVel,
    abrirModalCreditos, cerrarModalCreditos,
    cerrarBuscadorPDF, ejecutarBusquedaPDF, buscarMasResultadosPDF,
    navegarBusquedaPDF, limpiarResaltadoBusqueda, aplicarResaltadoBuscador,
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
    actualizar_progreso_traduccion_doc: traduccionDoc.actualizar_progreso_traduccion_doc,
    finalizar_traduccion_documento: traduccionDoc.finalizar_traduccion_documento,
    actualizar_progreso_descarga_biblioteca,
    abrir_desde_extension: ocr.abrir_desde_extension, toggleMenuOCR: ocr.toggleMenuOCR,
    cerrarMenuOCR: ocr.cerrarMenuOCR, ejecutarOpcionOCRMenu: ocr.ejecutarOpcionOCRMenu,
    forzarOCRPaginaActual: ocr.forzarOCRPaginaActual,
    toggleModoRecorteExtraccion, iniciarCapaSeleccionRecorte, removerCapaSeleccionRecorte,
    procesarRecorteVisual, abrirModalGuardarCaptura, cerrarModalGuardarCaptura,
    confirmarGuardarCaptura, cargarExtraccionesCompletas,
    renderizarTarjetaCaptura: (item: Parameters<typeof renderizarTarjetaCaptura>[0], contenedor: HTMLElement) =>
      renderizarTarjetaCaptura(item, contenedor, {
        onVer: abrirModalVerCaptura, onCopiar: copiarImagenPortapapeles, onEliminar: eliminarCaptura,
      }),
    eliminarCaptura, abrirModalVerCaptura, cerrarModalVerCaptura,
    copiarImagenPortapapeles, cambiarTabExtraccion, filtrarPorPestanaExtraccion, actualizarContadoresExtraccion,
    LiraEditorCursores: construirApiEditorCursores(),
    activarModoCuadroTexto, iniciarCreacionCuadroTexto, crearCajaTextoFlotante,
    seleccionarCuadroTexto, posicionarToolbar, toggleFmtBold, toggleFmtItalic,
    toggleFmtUnderline, actualizarAjustesCuadroTexto, eliminarCuadroTextoActual,
    guardarCuadroTextoActual, abrirMenuContextualElemento, cerrarMenuContextualElementos,
    obtenerElementoContextualActual,
    solicitar_confirmacion_cierre_pdf,
  });
  ocr.inicializarOcrListeners();
  traduccionDoc.registrarCallbacksTraduccionDoc();
  registrarBridgeEelBiblioteca();
  registrarBridgeGuardadoSeguro();
  inicializarCuadroTextoListeners();
}

function inicializarMoverFigurasYZen(): void {
  initRuntimeDefaults({
    modoMoverElementosActivo: false, rotacionLibreActiva: false, modoFigurasActivo: false,
    tipoFiguraSeleccionada: 'rect', colorBordeFigura: '#e74c3c', colorRellenoFigura: 'none', grosorBordeFigura: 2,
  });
  registrarSyncMoverLegacy(sincronizarEstadoMoverFigurasLegacy);
  registrarUiCallbacksFiguras({
    mostrarToolbar: mostrarToolbarFigurasUi, posicionarToolbar: actualizarTopToolbarFigurasUi,
    sincronizarEstiloToolbar: sincronizarToolbarFigurasDesdeEngineUi,
    abrirPopoverEstilo: abrirPopoverEstiloFigura, cerrarPopoverEstilo: cerrarPopoverEstiloFigura,
    setManipulandoPopover: setManipulandoPopoverFiguraUi, toggleModoFiguras,
  });
  registrarServiciosApp({
    LiraPdfEditorUtils: construirApiPdfEditorUtils(),
    toggleModoMoverElementos, cargarYRenderizarElementosMover, reproyectarElementosMover,
    limpiarCapaMoverElementos, limpiarEstadoMoverElementos, seleccionarElementoPendienteMover,
    reemplazarImagenElementoMover, rotarImagenElementoMover, restablecerRotacionImagenMover,
    eliminarElementoMover, cambiarCapaElementoMover, iniciarRotacionLibreElemento,
    ejecutarDeshacerMoverElementos, toggleModoFiguras, limpiarSeleccionFiguraRecienCreada,
    reposicionarMarcoFiguraRecienCreada, posicionarToolbarFiguras,
    abrirPopoverEstiloFigura, cerrarPopoverEstiloFigura,
    toggleModoZen, toggleZenVoz, toggleZenMenu, sincronizarTraduccionDesdeZen,
    sincronizarSelectTraduccion, cerrarOtrasFuncionesPrincipales,
    toggleEtiquetasZen, toggleUnirSoloLecturaZen,
  });
  inicializarFigurasPdfListeners();
}

export function inicializarModulosApp(): void {
  inicializarTiendasYNotas();
  inicializarDiccionarioYTeatro();
  inicializarLiraAI();
  inicializarExportadorBuscadorOcrCaptura();
  inicializarMoverFigurasYZen();
}
