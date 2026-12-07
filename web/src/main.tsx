import { render } from 'preact';
import {
  detenerLecturaConFlagLegacy,
  esModoSoloLecturaLegacy,
  hablarTextoLegacy,
  notificarBloqueoSoloLecturaLegacy,
  obtenerPartituraActualLegacy,
  obtenerTextoMensajeLegacy,
  mostrarAlertaAudioIALegacy,
} from './compat/liraAILegacyHelpers';
import { AppModals } from './AppModals';
import { aplicarResaltadoBuscador, buscarMasResultadosPDF, cerrarBuscadorPDF, ejecutarBusquedaPDF, limpiarResaltadoBusqueda, navegarBusquedaPDF } from './components/buscadorPdf';
import {
  registrarPuenteBuscadorPdf,
  registrarPuenteCreditos,
  registrarPuenteDiccionario,
  registrarPuenteExportadorMP3,
  registrarPuenteLiraAIChat,
  registrarPuenteLiraAIFuentesAudio,
  registrarPuenteLiraAIProveedores,
  registrarPuenteModalNotas,
  registrarPuenteNotaRapida,
  registrarPuenteNotasDictadoIA,
  registrarPuenteOcr,
  registrarPuenteTeatroMotor,
  registrarPuenteTeatroUi,
  registrarPuenteTiendaOllama,
  registrarPuenteTiendaVoces,
  sincronizarEstadoAudioIALegacy,
} from './compat/tutorialBridge';
import {
  abrirModalOCRDecision, abrirModalRangoOCR, abrir_desde_extension, actualizarPreviewRangoOCR,
  actualizarResumenRangoOCR, actualizar_progreso_ocr_batch, cambiarIdiomaOCR, cambiarPasoRangoOCR,
  cancelarBatchOCRYLeer, cerrarMenuOCR, cerrarModalOCRDecision, cerrarModalOCRProgreso, cerrarModalRangoOCR,
  ejecutarOpcionOCRMenu, finalizar_batch_ocr, forzarOCRPaginaActual, ignorarYEntrarAlPDF,
  inicializarOcrListeners, iniciarBatchOCR, iniciarRangoOCRConfirmado, mostrarHUDScannerOCR,
  notificar_fin_ocr_pagina, notificar_inicio_ocr_pagina, ocultarHUDScannerOCR, poblarSelectoresIdiomaOCR,
  registrarBridgeEelOcr, seleccionarOpcionOCR, toggleAutoLayout, toggleAutoLayoutClic, toggleAutoOCR,
  toggleAutoOCRClic, toggleMenuOCR, toggleOcrAltaPrecision, toggleOcrAltaPrecisionClic, volverADecisionOCR,
} from './components/ocr';
import { inicializarConfigBase } from './components/config';
import { abrirModalCreditos, cerrarModalCreditos } from './components/creditos';
import {
  abrirComboMp3, abrirModalDescarga, actModalVel, actualizarUIControlesCorteMp3,
  actualizarUIControlesCortePdfExport, actualizarUIControlesTraduccionMp3, aplicarTodoRangoPdfExport,
  cambiarTabModalDescarga, cargarVocesSistemaMp3, cerrarModalDescarga,
  filtrarComboMp3, filtrarVocesPorIdiomaMp3, inicializarOpcionesTraduccionMp3, iniciarDescargaFinal,
  iniciarExportacionPdfConfigurado, previsualizarPagina, previsualizarPaginaPdfExport, seleccionarComboMp3,
} from './components/exportadorMP3';
import {
  abrirDiccionario,
  abrirDiccionarioConPalabra,
  abrirRenombrarSeccionActual,
  agregarTerminoDiccionario,
  borrarTerminoDiccionario,
  cambiarPestanaDiccionario,
  cerrarDiccionario,
  crearSeccionDiccionario,
  eliminarSeccionDesdeMenu,
  eliminarSeccionDiccionario,
  filtrarTerminosDesdeDOM,
  guardarOrdenTerminosDesdeDOM,
  hidratarDiccionarioDesdeBackend,
  moverTerminoABloqueDiccionario,
  obtenerDiccionarioConsolidado,
  prepararEdicionTermino,
  refrescarDiccionarioDesdeGlobal,
  renombrarSeccionDiccionario,
  toggleSeccionDiccionario,
  toggleTerminoIndividualDiccionario,
} from './components/diccionario';
import {
  abrirCarpetaNotasExplorador,
  abrirModalNotas,
  abrirPanelNotaRapida,
  actualizarBusquedaNotasDebounced,
  aplicarFormatoNota,
  cambiarCarpetaNotasDialogo,
  cargarNotasDesdeBackend,
  cerrarModalNotas,
  cerrarPanelNotaRapida,
  crearNuevaNota,
  ejecutarAccionIANota,
  eliminarNotaActual,
  enviarNotaRapidaAIA,
  establecerFiltroNotasClasificacion,
  establecerFiltroNotasModo,
  guardarNotaActual,
  guardarNotaRapida,
  inicializarSelectorIdiomaDictado,
  seleccionarNota,
  sincronizarListaDesdeTutorial,
  toggleDictadoVoz,
  toggleMenuIANota,
  toggleModalNotas,
  togglePanelNotaRapida,
  type NotaRegistro,
} from './components/notas';
import {
  abrirTiendaOllama,
  cerrarTiendaOllama,
  registrarBridgeEelOllama,
} from './components/tiendaOllama';
import {
  abrirTeatro,
  agregarActorTeatro,
  borrarActorTeatro,
  cargarIdiomasTeatroDesdeDOM,
  cerrarTeatro,
  compilarLibroTeatroPagina,
  crearObraTeatro,
  eliminarObraTeatro,
  filtrarVocesTeatroDesdeDOM,
  guardarOrdenActoresDesdeDOM,
  hidratarTeatroDesdeBackend,
  inicializarListenersTeatroZen,
  mostrarAvisoModoTeatro,
  obtenerIntervencionesLibroTeatro,
  prepararEdicionActorTeatro,
  refrescarTeatroDesdeGlobal,
  reiniciarLibroTeatro,
  reordenarActoresTeatro,
  reproducirDesdeLibroTeatro,
  seleccionarObraTeatro,
  sincronizarIndicadorTeatroZen,
  sincronizarVocesLibroTeatro,
  toggleActorIndividualTeatro,
  type OracionTeatroInput,
} from './components/teatro';
import {
  abrirTiendaVoces,
  cerrarTiendaVoces,
  registrarBridgeEelTiendaVoces,
} from './components/tiendaVoces';
import {
  abrirConsolaProveedorActual,
  abrirModalIA,
  actualizarApiKeyProveedorActual,
  actualizarBadgeEstadoIA,
  actualizarEstadoFuentesUI,
  actualizarGaugeTokensUI,
  actualizarModeloCloudActual,
  agregarMensajeAIChat,
  agregarMensajeLoadingChat,
  agregarMensajeUsuarioChat,
  autoAjustarTextarea,
  cambiarModoSalidaIA,
  cambiarProveedorIA,
  cambiarTabIA,
  cargarHistorialChatDocumento,
  cargarPromptsPersonalizados,
  cerrarModalIA,
  clasificarColorHex,
  conectarOIniciarOllama,
  construirContextoFuentesParaIA,
  construirHtmlCargandoIA,
  editarPromptGuardado,
  ejecutarPromptGuardado,
  ejecutarSolicitudIA,
  ejecutarSolicitudPersonalizada,
  eliminarPromptGuardado,
  enviarMensajeChatIA,
  enviarSugerenciaChipIA,
  formatearMarkdown,
  guardarPromptPersonalizado,
  importarResultadoIAANotas,
  indexarDocumentoActualIA,
  iniciarOllamaDesdeUI,
  liraImportarMensajeANotas,
  liraNavegarYResaltarFuente,
  manejarKeydownChat,
  mostrarSaludoInicialChat,
  mostrarToastLira,
  obtenerConfigFuentesIA,
  obtenerIdiomaUIActivoIA,
  parsearRangoPaginas,
  probarConexionCloudIA,
  recibirStreamIA,
  refrescarModelosProveedorActual,
  registrarBridgeEelLiraAIChat,
  registrarSnippetCitaIA,
  reiniciarChatIA,
  removerMensajeChat,
  seleccionarTodosColoresSubrayados,
  sincronizarAjustesInicialesIA,
  sincronizarEstadoConLegacyIA,
  toggleFuentesIA,
  toggleOpcionesNotasUI,
  toggleOpcionesSubrayadosUI,
  toggleVisibilidadApiKey,
  validarProveedorIA,
  verificarEstadoIA,
} from './components/liraAI';
import {
  actualizarKaraokeIA,
  liraDetenerLectura,
  liraIniciarLecturaSecuencial,
  liraToggleLectura,
  registrarHooksAudioIA,
} from './engines/liraAIAudioEngine';
import {
  copiarResultadoIA,
  escucharResultadoIA,
  inicializarEventosLecturaAudioIA,
  liraCopiarTextoMensaje,
  liraToggleLecturaMensaje,
} from './engines/liraAIAudioEventos';
import { inicializarMotorAudioKaraoke } from './engines/audio';
import { inicializarMotorEditorTexto } from './engines/editor';
import { inicializarHerramientasBase } from './engines/herramientas';
import { inicializarMotorPdf } from './engines/pdf';
import { inicializarMotorSubrayador } from './engines/subrayador';
import { inicializarMotorVisor } from './engines/visor';
import {
  cargarComponentesHTML,
  inicializarEstadoCore,
  inicializarWebviewBridge,
} from './core';
import { inicializarBootstrap } from './core/bootstrap';
import { inicializarDialogos } from './core/dialogos';
import { applyTranslations, inicializarI18n } from './i18n';

inicializarWebviewBridge();
cargarComponentesHTML();
inicializarEstadoCore();
inicializarI18n();
inicializarDialogos();

registrarBridgeEelOllama();
registrarPuenteTiendaOllama({
  abrir: abrirTiendaOllama,
  cerrar: cerrarTiendaOllama,
});

registrarBridgeEelTiendaVoces();
registrarPuenteTiendaVoces({
  abrir: abrirTiendaVoces,
  cerrar: cerrarTiendaVoces,
});

registrarPuenteNotaRapida({
  abrir: abrirPanelNotaRapida,
  cerrar: cerrarPanelNotaRapida,
  toggle: togglePanelNotaRapida,
  guardar: () => {
    const editor = document.getElementById('nota-rapida-editor-content');
    return guardarNotaRapida(editor?.innerHTML ?? '');
  },
});

registrarPuenteModalNotas({
  abrir: abrirModalNotas,
  cerrar: cerrarModalNotas,
  toggle: toggleModalNotas,
  cargar: cargarNotasDesdeBackend,
  crearNueva: crearNuevaNota,
  guardar: () => {
    const editor = document.getElementById('nota-editor-content');
    return guardarNotaActual(editor?.innerHTML ?? '');
  },
  eliminar: eliminarNotaActual,
  filtrarModo: (modo) =>
    establecerFiltroNotasModo(
      modo === 'todo_libro' || modo === 'global' ? modo : 'pagina_actual'
    ),
  filtrarClasif: establecerFiltroNotasClasificacion,
  buscar: actualizarBusquedaNotasDebounced,
  abrirCarpeta: abrirCarpetaNotasExplorador,
  cambiarCarpeta: cambiarCarpetaNotasDialogo,
  aplicarFormato: aplicarFormatoNota,
  seleccionar: (nota) => {
    if (typeof nota === 'object' && nota !== null) {
      seleccionarNota(nota as NotaRegistro);
    }
  },
  sincronizarLista: sincronizarListaDesdeTutorial,
});

registrarPuenteNotasDictadoIA({
  toggleDictado: toggleDictadoVoz,
  inicializarIdiomaDictado: inicializarSelectorIdiomaDictado,
  toggleMenuIA: toggleMenuIANota,
  ejecutarAccionIA: ejecutarAccionIANota,
  enviarNotaRapidaAIA,
});

inicializarSelectorIdiomaDictado();

registrarPuenteDiccionario({
  abrir: abrirDiccionario,
  cerrar: cerrarDiccionario,
  obtenerConsolidado: obtenerDiccionarioConsolidado,
  abrirRenombrarActual: abrirRenombrarSeccionActual,
  eliminarDesdeMenu: eliminarSeccionDesdeMenu,
  renombrarSeccion: renombrarSeccionDiccionario,
  cambiarPestana: cambiarPestanaDiccionario,
  toggleSeccion: toggleSeccionDiccionario,
  crearSeccion: crearSeccionDiccionario,
  toggleTermino: toggleTerminoIndividualDiccionario,
  agregarTermino: agregarTerminoDiccionario,
  eliminarSeccion: eliminarSeccionDiccionario,
  moverTermino: moverTerminoABloqueDiccionario,
  borrarTermino: borrarTerminoDiccionario,
  filtrarTerminos: filtrarTerminosDesdeDOM,
  abrirConPalabra: abrirDiccionarioConPalabra,
  prepararEdicion: prepararEdicionTermino,
  refrescarDesdeGlobal: refrescarDiccionarioDesdeGlobal,
  guardarOrdenTerminos: guardarOrdenTerminosDesdeDOM,
});
void hidratarDiccionarioDesdeBackend();

registrarPuenteTeatroMotor({
  reiniciarLibro: reiniciarLibroTeatro,
  sincronizarVocesLibro: sincronizarVocesLibroTeatro,
  compilarLibroPagina: (numPagina, oracionesPag) =>
    compilarLibroTeatroPagina(
      numPagina,
      Array.isArray(oracionesPag) ? (oracionesPag as OracionTeatroInput[]) : null
    ),
  obtenerIntervenciones: obtenerIntervencionesLibroTeatro,
  reproducirDesdeLibro: reproducirDesdeLibroTeatro,
  seleccionarObra: seleccionarObraTeatro,
  crearObra: () => crearObraTeatro(),
  eliminarObra: eliminarObraTeatro,
  agregarActor: () => agregarActorTeatro(),
  toggleActor: toggleActorIndividualTeatro,
  borrarActor: borrarActorTeatro,
  reordenarActores: reordenarActoresTeatro,
  guardarOrdenActores: guardarOrdenActoresDesdeDOM,
  filtrarVocesClon: filtrarVocesTeatroDesdeDOM,
});
registrarPuenteTeatroUi({
  abrir: abrirTeatro,
  cerrar: cerrarTeatro,
  prepararEdicionActor: prepararEdicionActorTeatro,
  cargarIdiomas: cargarIdiomasTeatroDesdeDOM,
  sincronizarIndicadorZen: sincronizarIndicadorTeatroZen,
  mostrarAvisoModoTeatro,
  renderizarSidebar: refrescarTeatroDesdeGlobal,
  renderizarActores: refrescarTeatroDesdeGlobal,
});
inicializarListenersTeatroZen();
void hidratarTeatroDesdeBackend();

registrarPuenteLiraAIProveedores({
  cambiarProveedor: cambiarProveedorIA,
  validarProveedor: validarProveedorIA,
  cambiarModoSalida: cambiarModoSalidaIA,
  actualizarApiKey: actualizarApiKeyProveedorActual,
  actualizarModeloCloud: actualizarModeloCloudActual,
  refrescarModelos: refrescarModelosProveedorActual,
  abrirConsolaProveedor: abrirConsolaProveedorActual,
  toggleVisibilidadApiKey,
  probarConexionCloud: probarConexionCloudIA,
  actualizarGaugeTokens: actualizarGaugeTokensUI,
  verificarEstado: verificarEstadoIA,
  indexarDocumento: indexarDocumentoActualIA,
  conectarOIniciarOllama,
  iniciarOllamaDesdeUI,
  abrirModal: abrirModalIA,
  cerrarModal: cerrarModalIA,
  cambiarTab: cambiarTabIA,
  actualizarBadgeEstado: actualizarBadgeEstadoIA,
});
sincronizarEstadoConLegacyIA();
inicializarMotorAudioKaraoke();
registrarHooksAudioIA({
  mostrarToast: mostrarToastLira,
  mostrarAlerta: mostrarAlertaAudioIALegacy,
  hablarTexto: hablarTextoLegacy,
  detenerLectura: detenerLecturaConFlagLegacy,
  esSoloLectura: esModoSoloLecturaLegacy,
  notificarSoloLectura: notificarBloqueoSoloLecturaLegacy,
  obtenerPartituraActual: obtenerPartituraActualLegacy,
  obtenerTextoMensaje: obtenerTextoMensajeLegacy,
  onEstadoChange: sincronizarEstadoAudioIALegacy,
});
registrarPuenteLiraAIFuentesAudio({
  toggleOpcionesSubrayadosUI,
  toggleOpcionesNotasUI,
  seleccionarTodosColoresSubrayados,
  parsearRangoPaginas,
  clasificarColorHex,
  obtenerConfigFuentesIA,
  actualizarEstadoFuentesUI,
  construirContextoFuentesParaIA,
  registrarSnippetCitaIA,
  liraNavegarYResaltarFuente,
  mostrarToastLira,
  ejecutarSolicitudIA,
  ejecutarSolicitudPersonalizada,
  liraIniciarLecturaSecuencial,
  liraToggleLectura,
  actualizarKaraokeIA,
  liraDetenerLectura,
  liraToggleLecturaMensaje,
  liraCopiarTextoMensaje,
  copiarResultadoIA,
  escucharResultadoIA,
});
registrarBridgeEelLiraAIChat();
registrarPuenteLiraAIChat({
  cargarHistorialChatDocumento,
  mostrarSaludoInicialChat,
  reiniciarChatIA,
  enviarMensajeChatIA,
  enviarSugerenciaChipIA,
  agregarMensajeUsuarioChat,
  agregarMensajeAIChat,
  agregarMensajeLoadingChat,
  removerMensajeChat,
  toggleFuentesIA,
  autoAjustarTextarea,
  manejarKeydownChat,
  formatearMarkdown,
  construirHtmlCargandoIA,
  obtenerIdiomaUIActivoIA,
  recibirStreamIA,
  cargarPromptsPersonalizados,
  guardarPromptPersonalizado,
  ejecutarPromptGuardado,
  editarPromptGuardado,
  eliminarPromptGuardado,
  importarResultadoIAANotas,
  liraImportarMensajeANotas,
});
inicializarEventosLecturaAudioIA();
void cargarPromptsPersonalizados();
void sincronizarAjustesInicialesIA();
inicializarConfigBase();
registrarPuenteExportadorMP3({
  abrirModalDescarga, cerrarModalDescarga, cambiarTabModalDescarga, cargarVocesSistemaMp3,
  filtrarVocesPorIdiomaMp3, abrirComboMp3, filtrarComboMp3, seleccionarComboMp3,
  actualizarUIControlesCorteMp3, actualizarUIControlesTraduccionMp3, inicializarOpcionesTraduccionMp3,
  actualizarUIControlesCortePdfExport, aplicarTodoRangoPdfExport, previsualizarPagina,
  previsualizarPaginaPdfExport, iniciarExportacionPdfConfigurado, iniciarDescargaFinal, actModalVel,
});
inicializarMotorPdf();
inicializarMotorVisor();
inicializarMotorSubrayador();
inicializarMotorEditorTexto();
inicializarHerramientasBase();
registrarPuenteCreditos({ abrirModalCreditos, cerrarModalCreditos });
registrarPuenteBuscadorPdf({ cerrarBuscadorPDF, ejecutarBusquedaPDF, buscarMasResultadosPDF, navegarBusquedaPDF, limpiarResaltadoBusqueda, aplicarResaltadoBuscador });
registrarBridgeEelOcr();
registrarPuenteOcr({
  mostrarHUDScannerOCR, ocultarHUDScannerOCR, abrirModalOCRDecision, cerrarModalOCRDecision,
  poblarSelectoresIdiomaOCR, cambiarIdiomaOCR, toggleOcrAltaPrecision, toggleOcrAltaPrecisionClic,
  toggleAutoLayout, toggleAutoLayoutClic, toggleAutoOCR, toggleAutoOCRClic, ignorarYEntrarAlPDF,
  abrirModalRangoOCR, volverADecisionOCR, cerrarModalRangoOCR, cambiarPasoRangoOCR,
  actualizarPreviewRangoOCR, actualizarResumenRangoOCR, iniciarRangoOCRConfirmado, seleccionarOpcionOCR,
  iniciarBatchOCR, cancelarBatchOCRYLeer, cerrarModalOCRProgreso, notificar_inicio_ocr_pagina,
  notificar_fin_ocr_pagina, actualizar_progreso_ocr_batch, finalizar_batch_ocr, abrir_desde_extension,
  toggleMenuOCR, cerrarMenuOCR, ejecutarOpcionOCRMenu, forzarOCRPaginaActual,
});
inicializarOcrListeners();

const mountPoint = document.getElementById('v3-spa-root');
if (mountPoint) {
  render(<AppModals />, mountPoint);
}
applyTranslations();
inicializarBootstrap();
