/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

import type { AtajosMapa } from '../types/bridge';
import type { PdfEngineBridgeCallbacks, PdfEstadoLegacyParcial } from './pdfLegacyTypes';
import type { VisorEngineBridgeCallbacks, VisorEstadoLegacyParcial, VisorLegacyWindowView } from './visorLegacyTypes';
import type {
  LegacyConfigProveedoresSync, LegacyEstadoIASync, LegacyWindowExtensions, PuenteConfigBaseCallbacks,
  PuenteConfigEstiloDuckingTradCallbacks, PuenteConfigTabsCallbacks, PuenteConfigVoiceLabCallbacks,
  PuenteDiccionarioCallbacks, PuenteLiraAIChatCallbacks, PuenteLiraAIFuentesAudioCallbacks,
  PuenteLiraAIProveedoresCallbacks, PuenteModalNotasCallbacks, PuenteNotaRapidaCallbacks,
  PuenteNotasDictadoIACallbacks, PuenteTeatroMotorCallbacks, PuenteTeatroUiCallbacks, PuenteTiendaOllamaCallbacks,
} from './bridgeTypes';

export {
  abrirCuadernoDesdeNotaRapidaLegacy, abrirModalIAConPromptLegacy, actualizarFiltrosSnapshotLegacy, cargarPaginaSiDifiereLegacy,
  cerrarOtrasFuncionesPrincipalesLegacy, confirmarAccionLegacy, detenerLecturaLegacy, dibujarCanvasLegacy, esTutorialActivoLegacy,
  guardarAjustesTeatroLegacy, guardarTodosAjustesLegacy, hayDatosPaginaLegacy, leerContextoDocumentoNotasLegacy,
  leerContextoLecturaTeatroLegacy, leerDbDiccionarioLegacy, leerDbTeatroLegacy, leerIdiomaDictadoLegacy,
  leerObraActualTeatroLegacy, leerPreferenciasNotasLegacy, leerPrivacidadLegacyDOM, leerProveedorIAActivoLegacy,
  leerRutaNotasPersonalizadaLegacy, leerSeccionActualDiccionarioLegacy, mostrarAlertaLegacy, mostrarToastLegacy,
  poblarSelectIdiomasLegacy, poblarSelectVocesSimplesLegacy, recargarPaginaActualLegacy, recolectarVocesDisponiblesLegacy,
  refrescarUiTeatroLegacy, reproducirSecuenciaLegacy, solicitarTextoLegacy, traducirTextoLegacy,
} from './legacyWindowHelpers';

export type {
  PuenteConfigBaseCallbacks, PuenteConfigEstiloDuckingTradCallbacks, PuenteConfigTabsCallbacks, PuenteConfigVoiceLabCallbacks,
  PuenteDiccionarioCallbacks, PuenteLiraAIChatCallbacks, PuenteLiraAIFuentesAudioCallbacks, PuenteLiraAIProveedoresCallbacks,
  PuenteModalNotasCallbacks, PuenteNotaRapidaCallbacks, PuenteNotasDictadoIACallbacks, PuenteTeatroMotorCallbacks,
  PuenteTeatroUiCallbacks, PuenteTiendaOllamaCallbacks,
} from './bridgeTypes';

function getLegacyWindow(): LegacyWindowExtensions | null {
  return typeof window === 'undefined' ? null : (window as unknown as LegacyWindowExtensions);
}
function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
export function registrarPuenteTiendaOllama(cb: PuenteTiendaOllamaCallbacks): void {
  const win = getLegacyWindow();
  if (win) { win.abrirTiendaOllama = cb.abrir; win.cerrarTiendaOllama = cb.cerrar; }
}
export function registrarPuenteTiendaVoces(cb: PuenteTiendaOllamaCallbacks): void {
  const win = getLegacyWindow();
  if (win) { win.abrirTiendaVoces = cb.abrir; win.cerrarTiendaVoces = cb.cerrar; }
}

export function registrarPuenteNotaRapida(cb: PuenteNotaRapidaCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    abrirPanelNotaRapida: cb.abrir,
    cerrarPanelNotaRapida: cb.cerrar,
    togglePanelNotaRapida: cb.toggle,
    guardarNotaRapida: cb.guardar,
  });
}

export function registrarPuenteNotasDictadoIA(cb: PuenteNotasDictadoIACallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    toggleDictadoVoz: cb.toggleDictado,
    inicializarSelectorIdiomaDictado: cb.inicializarIdiomaDictado,
    toggleMenuIANota: cb.toggleMenuIA,
    ejecutarAccionIANota: cb.ejecutarAccionIA,
    enviarNotaRapidaAIA: cb.enviarNotaRapidaAIA,
  });
}

export function sincronizarIdiomaDictadoLegacy(val: string): void { const win = getLegacyWindow(); if (win) win.idiomaDictadoActual = val; }

export function registrarPuenteModalNotas(cb: PuenteModalNotasCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    abrirModalNotas: cb.abrir,
    cerrarModalNotas: cb.cerrar,
    toggleModalNotas: cb.toggle,
    cargarNotasDesdeBackend: cb.cargar,
    crearNuevaNota: cb.crearNueva,
    guardarNotaActual: cb.guardar,
    eliminarNotaActual: cb.eliminar,
    filtrarNotasPorModo: cb.filtrarModo,
    filtrarNotasPorClasificacion: cb.filtrarClasif,
    onBuscarNotasInput: cb.buscar,
    abrirCarpetaNotasExplorador: cb.abrirCarpeta,
    cambiarCarpetaNotasDialogo: cb.cambiarCarpeta,
    aplicarFormatoNota: cb.aplicarFormato,
    seleccionarNota: cb.seleccionar,
    renderizarListaNotas: () => {
      if (Array.isArray(win.notasLista)) cb.sincronizarLista(win.notasLista);
    },
  });
}

export function registrarPuenteDiccionario(cb: PuenteDiccionarioCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    abrirDiccionario: cb.abrir,
    cerrarDiccionario: cb.cerrar,
    obtenerDiccionarioConsolidado: cb.obtenerConsolidado,
    abrirRenombrarSeccionActual: cb.abrirRenombrarActual,
    eliminarSeccionDesdeMenu: cb.eliminarDesdeMenu,
    renombrarSeccion: cb.renombrarSeccion,
    'cambiarPestañaDiccionario': cb.cambiarPestana,
    toggleSeccion: cb.toggleSeccion,
    crearSeccion: cb.crearSeccion,
    toggleTerminoIndividual: cb.toggleTermino,
    agregarTermino: cb.agregarTermino,
    eliminarSeccion: cb.eliminarSeccion,
    moverTerminoABloque: cb.moverTermino,
    borrarTermino: cb.borrarTermino,
    filtrarTerminosUI: cb.filtrarTerminos,
    abrirDiccionarioConPalabra: cb.abrirConPalabra,
    prepararEdicion: cb.prepararEdicion,
    renderizarSidebar: cb.refrescarDesdeGlobal,
    renderizarTerminos: cb.refrescarDesdeGlobal,
    guardarOrdenTrasDeslizamiento: cb.guardarOrdenTerminos,
  });
}

export function sincronizarDbDiccionarioLegacy(db: unknown, seccionActiva?: string | null): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.dbDiccionario = db;
  if (seccionActiva !== undefined) win.seccionActual = seccionActiva;
}

export function desactivarModoEdicionDiccionarioLegacy(): void { const win = getLegacyWindow(); if (win) win.modoEdicionDiccionario = false; }

export function sincronizarPreferenciasNotasLegacy(prefs: { ruta: string; modo: string; clasif: string }): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.rutaNotasPersonalizada = prefs.ruta;
  win.filtroNotasModo = prefs.modo;
  win.filtroNotasClasificacion = prefs.clasif;
}

export function sincronizarNotaSeleccionadaLegacy(nota: unknown): void { const win = getLegacyWindow(); if (win) win.notaSeleccionadaActual = nota; }

export async function recargarCatalogoVocesLegacy(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.eel?.obtener_voces_disponibles !== 'function') return;
  try {
    const nuevasVoces = await window.eel.obtener_voces_disponibles()();
    const win = Array.isArray(nuevasVoces) ? getLegacyWindow() : null;
    if (!win) return;
    win.vocesPython = nuevasVoces;
    if (typeof win.llenarTodosLosSelectores === 'function') win.llenarTodosLosSelectores();
    if (typeof win.actualizarListaVocesUI === 'function') win.actualizarListaVocesUI();
  } catch { /* Ignorar error al refrescar selectores legados */ }
}

function sincronizarSelectChatIA(nombre: string): void {
  if (typeof document === 'undefined') return;
  const selectEl = document.getElementById('ia-select-modelo-chat');
  if (selectEl instanceof HTMLSelectElement && Array.from(selectEl.options).some((opt) => opt.value === nombre)) {
    selectEl.value = nombre;
  }
}

export function sincronizarEstadoIALegacy(nombre: string, tipo: 'chat' | 'embed'): void {
  const win = getLegacyWindow();
  if (win) {
    if (isObjectRecord(win.estadoIA)) win.estadoIA[tipo === 'embed' ? 'modeloEmbedSeleccionado' : 'modeloChatSeleccionado'] = nombre;
    if (isObjectRecord(win.configProveedores)) win.configProveedores.proveedorActivo = 'ollama';
  }
  if (tipo === 'chat') sincronizarSelectChatIA(nombre);
}

export function registrarPuenteTeatroMotor(cb: PuenteTeatroMotorCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    reiniciarLibroTeatro: cb.reiniciarLibro,
    sincronizarVocesLibroTeatro: cb.sincronizarVocesLibro,
    compilarLibroTeatroPagina: cb.compilarLibroPagina,
    obtenerIntervencionesLibroTeatro: cb.obtenerIntervenciones,
    reproducirDesdeLibroTeatro: cb.reproducirDesdeLibro,
    seleccionarObraTeatro: cb.seleccionarObra,
    crearObraTeatro: cb.crearObra,
    eliminarObraTeatro: cb.eliminarObra,
    agregarActor: cb.agregarActor,
    toggleActorIndividual: cb.toggleActor,
    borrarActor: cb.borrarActor,
    reordenarActoresTeatro: cb.reordenarActores,
    guardarOrdenActoresTeatro: cb.guardarOrdenActores,
    filtrarVocesTeatroClon: cb.filtrarVocesClon,
  });
}

export function registrarPuenteTeatroUi(cb: PuenteTeatroUiCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    abrirTeatro: cb.abrir,
    cerrarTeatro: cb.cerrar,
    prepararEdicionActor: cb.prepararEdicionActor,
    cargarIdiomasTeatro: cb.cargarIdiomas,
    sincronizarIndicadorTeatroZen: cb.sincronizarIndicadorZen,
    mostrarAvisoModoTeatro: cb.mostrarAvisoModoTeatro,
    renderizarSidebarTeatro: cb.renderizarSidebar,
    renderizarActores: cb.renderizarActores,
  });
}

export function sincronizarEstadoTeatroLegacy(db: unknown, obra: string | null, libro: unknown): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.dbTeatro = db; win.obraActualTeatro = obra; win.libroTeatro = libro;
}

export function establecerLeyendoLegacy(activo: boolean): void { const win = getLegacyWindow(); if (win) win.leyendo = activo; }

export function registrarPuenteLiraAIProveedores(cb: PuenteLiraAIProveedoresCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    cambiarProveedorIA: cb.cambiarProveedor,
    validarProveedorIA: cb.validarProveedor,
    cambiarModoSalidaIA: cb.cambiarModoSalida,
    actualizarApiKeyProveedorActual: cb.actualizarApiKey,
    actualizarModeloCloudActual: cb.actualizarModeloCloud,
    refrescarModelosProveedorActual: cb.refrescarModelos,
    abrirConsolaProveedorActual: cb.abrirConsolaProveedor,
    toggleVisibilidadApiKey: cb.toggleVisibilidadApiKey,
    probarConexionCloudIA: cb.probarConexionCloud,
    actualizarGaugeTokensUI: cb.actualizarGaugeTokens,
    verificarEstadoIA: cb.verificarEstado,
    indexarDocumentoActualIA: cb.indexarDocumento,
    indexarDocumentoActual: cb.indexarDocumento,
    conectarOIniciarOllama: cb.conectarOIniciarOllama,
    iniciarOllamaDesdeUI: cb.iniciarOllamaDesdeUI,
    abrirModalIA: cb.abrirModal,
    cerrarModalIA: cb.cerrarModal,
    cambiarTabIA: cb.cambiarTab,
    actualizarBadgeEstadoIA: cb.actualizarBadgeEstado,
  });
}

function asegurarSubObjeto(padre: Record<string, unknown>, campo: string, valores: Record<string, string>): void {
  const actual = padre[campo];
  if (isObjectRecord(actual)) Object.assign(actual, valores);
  else padre[campo] = { ...valores };
}

export function sincronizarObjetosLiraAILegacy(config: LegacyConfigProveedoresSync, estado: LegacyEstadoIASync, modoSalida: string): void {
  const win = getLegacyWindow();
  if (!win) return;
  if (!isObjectRecord(win.configProveedores)) {
    win.configProveedores = { proveedorActivo: config.proveedorActivo, keys: { ...config.keys }, modelos: { ...config.modelos } };
  } else {
    const cfgLegacy = win.configProveedores as Record<string, unknown>;
    cfgLegacy.proveedorActivo = config.proveedorActivo;
    asegurarSubObjeto(cfgLegacy, 'keys', config.keys);
    asegurarSubObjeto(cfgLegacy, 'modelos', config.modelos);
  }
  const copiaEstado = { ...estado, modelosChat: [...estado.modelosChat], modelosEmbed: [...estado.modelosEmbed] };
  if (isObjectRecord(win.estadoIA)) Object.assign(win.estadoIA, copiaEstado);
  else win.estadoIA = copiaEstado;
  win.modoSalidaIA = modoSalida;
}

export function registrarPuenteLiraAIChat(cb: PuenteLiraAIChatCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    cargarHistorialChatDocumento: cb.cargarHistorialChatDocumento,
    mostrarSaludoInicialChat: cb.mostrarSaludoInicialChat,
    reiniciarChatIA: cb.reiniciarChatIA,
    enviarMensajeChatIA: cb.enviarMensajeChatIA,
    enviarSugerenciaChipIA: cb.enviarSugerenciaChipIA,
    agregarMensajeUsuarioChat: cb.agregarMensajeUsuarioChat,
    agregarMensajeAIChat: cb.agregarMensajeAIChat,
    agregarMensajeLoadingChat: cb.agregarMensajeLoadingChat,
    removerMensajeChat: cb.removerMensajeChat,
    toggleFuentesIA: cb.toggleFuentesIA,
    autoAjustarTextarea: cb.autoAjustarTextarea,
    manejarKeydownChat: cb.manejarKeydownChat,
    formatearMarkdown: cb.formatearMarkdown,
    _construirHtmlCargandoIA: cb.construirHtmlCargandoIA,
    _obtenerIdiomaUIActivoIA: cb.obtenerIdiomaUIActivoIA,
    recibirStreamIA: cb.recibirStreamIA,
    cargarPromptsPersonalizados: cb.cargarPromptsPersonalizados,
    guardarPromptPersonalizado: cb.guardarPromptPersonalizado,
    ejecutarPromptGuardado: cb.ejecutarPromptGuardado,
    editarPromptGuardado: cb.editarPromptGuardado,
    eliminarPromptGuardado: cb.eliminarPromptGuardado,
    importarResultadoIAANotas: cb.importarResultadoIAANotas,
    liraImportarMensajeANotas: cb.liraImportarMensajeANotas,
  });
}

export function sincronizarTextoMensajeMapLegacy(msgId: string, texto: string): void {
  const win = getLegacyWindow();
  if (!win) return;
  if (!isObjectRecord(win._liraTextosMap)) win._liraTextosMap = {};
  win._liraTextosMap[msgId] = texto;
}

export function registrarPuenteLiraAIFuentesAudio(cb: PuenteLiraAIFuentesAudioCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    toggleOpcionesSubrayadosUI: cb.toggleOpcionesSubrayadosUI,
    toggleOpcionesNotasUI: cb.toggleOpcionesNotasUI,
    seleccionarTodosColoresSubrayados: cb.seleccionarTodosColoresSubrayados,
    parsearRangoPaginas: cb.parsearRangoPaginas,
    clasificarColorHex: cb.clasificarColorHex,
    obtenerConfigFuentesIA: cb.obtenerConfigFuentesIA,
    actualizarEstadoFuentesUI: cb.actualizarEstadoFuentesUI,
    construirContextoFuentesParaIA: cb.construirContextoFuentesParaIA,
    _registrarSnippetCitaIA: cb.registrarSnippetCitaIA,
    liraNavegarYResaltarFuente: cb.liraNavegarYResaltarFuente,
    mostrarToastLira: cb.mostrarToastLira,
    ejecutarSolicitudIA: cb.ejecutarSolicitudIA,
    ejecutarSolicitudPersonalizada: cb.ejecutarSolicitudPersonalizada,
    liraIniciarLecturaSecuencial: cb.liraIniciarLecturaSecuencial,
    liraToggleLectura: cb.liraToggleLectura,
    actualizarKaraokeIA: cb.actualizarKaraokeIA,
    liraDetenerLectura: cb.liraDetenerLectura,
    liraToggleLecturaMensaje: cb.liraToggleLecturaMensaje,
    liraCopiarTextoMensaje: cb.liraCopiarTextoMensaje,
    copiarResultadoIA: cb.copiarResultadoIA,
    escucharResultadoIA: cb.escucharResultadoIA,
  });
}

export function sincronizarSnippetMapLegacy(texto: string): string {
  const win = getLegacyWindow();
  if (!win) return 'lira_snip_0';
  if (!isObjectRecord(win._liraSnippetsMap)) win._liraSnippetsMap = {};
  const seq = (typeof win._liraSnippetSeq === 'number' ? win._liraSnippetSeq : 0) + 1;
  win._liraSnippetSeq = seq;
  const key = `lira_snip_${seq}`;
  win._liraSnippetsMap[key] = texto;
  return key;
}

export function aplicarResaltadoBusquedaLegacy(rects: unknown, bbox: unknown, pagObjetivoReal: number): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.resaltadoBusqueda = rects; win.resaltadoBBox = bbox; win.resaltadoPagina = pagObjetivoReal;
  if (typeof win.dibujar === 'function') win.dibujar();
}

export function sincronizarEstadoAudioIALegacy(estado: unknown): void { const win = getLegacyWindow(); if (win) win.liraAIAudioState = estado; }

export function registrarPuenteConfigBase(cb: PuenteConfigBaseCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, cb); }
export function registrarPuenteConfigEstiloDuckingTrad(cb: PuenteConfigEstiloDuckingTradCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, cb); }
export function registrarPuenteConfigVoiceLab(cb: PuenteConfigVoiceLabCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, cb); }
export function sincronizarPrivacidadLegacy(activo: boolean): void { const win = getLegacyWindow(); if (win) win.modoPrivacidadEstricta = activo; }
export function sincronizarMisAtajosLegacy(mapa: AtajosMapa): void { const win = getLegacyWindow(); if (win) win.misAtajos = { ...mapa }; }
export function sincronizarPrecargaHojasLegacy(valor: number): void { const win = getLegacyWindow(); if (win) win.precargaHojas = valor; }
export function registrarCancelarCapturaAtajoLegacy(fn: (() => void) | null): void { const win = getLegacyWindow(); if (win) win._cancelarCapturaAtajo = fn; }
export function sincronizarVozPrivacidadLegacy(vozId: string): void { const win = getLegacyWindow(); if (win) { win.vozIntencionUsuario = vozId; win.vozPredeterminada = vozId; } }
export function sincronizarNivelZoomPDFLegacy(zoom: number): void { const win = getLegacyWindow(); if (win) win.nivelZoomPDF = zoom; }
export function sincronizarSubtituloPalabrasLegacy(palabras: HTMLSpanElement[], ultimoIdx: number): void { const win = getLegacyWindow(); if (win) { win.subtituloPalabrasActuales = palabras; win.ultimoIdxSubtituloKaraoke = ultimoIdx; } }
export function sincronizarUltimoIdxSubtituloLegacy(idx: number): void { const win = getLegacyWindow(); if (win) win.ultimoIdxSubtituloKaraoke = idx; }
export function establecerPerfilEqPiperLegacy(perfil: string): void { const win = getLegacyWindow(); if (win) win.perfilEqPiperActivo = perfil; }
export const establecerIdiomaDictadoLegacy = sincronizarIdiomaDictadoLegacy;

export function registrarPuenteConfigTabs(cb: PuenteConfigTabsCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    restablecerAudioBase: cb.restablecerAudioBase,
    sincronizarConfigTabsDesdeAjustes: cb.sincronizarConfigTabsDesdeAjustes,
    actualizarVisibilidadEqPiperPersonalizado: cb.actualizarVisibilidadEqPiperPersonalizado,
  });
}

const PDF_LEGACY_SYNC_KEYS: ReadonlyArray<Exclude<keyof PdfEstadoLegacyParcial, '_alphaLayoutIA'>> = [
  'rutaPDFActual', 'paginaActual', 'totalPaginas', 'datosPagina', 'oracionActiva',
  'indiceOracion', 'memoriaLayout', 'cortesV', 'limitesH', 'zonasExcluidas',
  'bloqueoCambioPagina', 'tipoDocumento', 'corteVSeleccionado', 'autoContinuarLectura',
  '_preservarResaltadoEnSalto', 'resaltadoBusqueda', 'resaltadoBBox',
  'imagenCacheadaCanvas', 'imagenCacheadaSrc', '_liraSnippetsMap',
];

export function registrarPuentePdfEngine(cb: PdfEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    abrirBuscador: cb.abrirBuscador,
    abrirDocumentoDesdeRuta: cb.abrirDocumentoDesdeRuta,
    cargarPagina: cb.cargarPagina,
    cambiarPagina: cb.cambiarPagina,
    irAPaginaDirecta: cb.irAPaginaDirecta,
    guardarEstadoPaginaActual: cb.guardarEstadoPaginaActual,
    tieneLimitesHActivos: cb.tieneLimitesHActivos,
    bloquearControlesNavegacion: cb.bloquearControlesNavegacion,
    recalcularLayoutPaginaActual: cb.recalcularLayoutPaginaActual,
    agregarCorteV: cb.agregarCorteV,
    quitarCorteV: cb.quitarCorteV,
    limpiarCortesV: cb.limpiarCortesV,
    eliminarCorteVPorIndice: cb.eliminarCorteVPorIndice,
    inicializarLimitesH: cb.inicializarLimitesH,
    restablecerLimitesHorizontales: cb.restablecerLimitesHorizontales,
    limpiarZonasExcluidas: cb.limpiarZonasExcluidas,
    autoDetectarLayoutActual: cb.autoDetectarLayoutActual,
    esperarCargaPaginaActual: cb.esperarCargaPaginaActual,
  });
}

export function sincronizarEstadoPdfLegacy(parcial: PdfEstadoLegacyParcial): void {
  const win = getLegacyWindow();
  if (!win) return;
  const target = win as unknown as Record<string, unknown>;
  for (const key of PDF_LEGACY_SYNC_KEYS) {
    const val = parcial[key];
    if (val !== undefined) target[key] = val;
  }
  if (parcial._alphaLayoutIA === null) {
    delete win._alphaLayoutIA;
  } else if (parcial._alphaLayoutIA !== undefined) {
    win._alphaLayoutIA = parcial._alphaLayoutIA;
  }
}

const VISOR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof VisorEstadoLegacyParcial> = [
  'palabraHover', 'leyendo', 'arrastre', 'zonasExcluidas', 'zonaExcluidaHoverIndex',
  'hoverTacheZonaExcluida', 'arrastreZonaExcluida', 'isDraggingSubrayador', 'startIndexSubrayado',
  'currentIndexSubrayado', 'isRightClickErasing', 'handleJustClicked', 'creandoZonaExcluida',
  'zonaExcluidaTemp', 'puntoInicioZona', 'corteVSeleccionado', 'palabraContextual',
  'imagenCacheadaCanvas', 'imagenCacheadaSrc', 'memoriaLayout', 'cortesV', 'limitesH',
];

export function registrarPuenteVisorEngine(cb: VisorEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    dibujar: cb.dibujar,
    hexToRGBA: cb.hexToRGBA,
    dibujarRecuadroExclusion: cb.dibujarRecuadroExclusion,
    obtenerInteraccionZonaExcluida: cb.obtenerInteraccionZonaExcluida,
    dibujarLinea: cb.dibujarLinea,
  });
}

export function sincronizarEstadoVisorLegacy(parcial: VisorEstadoLegacyParcial): void {
  const win = getLegacyWindow();
  if (!win) return;
  const target = win as unknown as Record<string, unknown>;
  for (const key of VISOR_LEGACY_SYNC_KEYS) {
    const val = parcial[key];
    if (val !== undefined) target[key] = val;
  }
}

function detenerFuentesAudioActivas(win: VisorLegacyWindowView): void {
  const fuentes = win.activeAudioSources;
  if (!Array.isArray(fuentes) || fuentes.length === 0) return;
  for (const src of fuentes) {
    try { src.stop(); } catch { /* ignorar fuente ya detenida */ }
  }
  win.activeAudioSources = [];
}

function detenerBackendYSintesis(win: VisorLegacyWindowView): void {
  try {
    const fn = win.eel?.detener_streaming_backend;
    if (typeof fn === 'function') void fn()();
  } catch { /* ignorar error del puente */ }
  try { win.synth?.cancel(); } catch { /* ignorar error de sintesis */ }
}

export function detenerGuillotinaAudioLegacy(): void {
  const win = typeof window !== 'undefined' ? (window as unknown as VisorLegacyWindowView) : null;
  if (!win) return;
  if (win.piperQueueTimer) { clearInterval(win.piperQueueTimer); win.piperQueueTimer = null; }
  detenerBackendYSintesis(win);
  detenerFuentesAudioActivas(win);
  const sesion = typeof win.currentReadingSession === 'number' ? win.currentReadingSession : 0;
  win.currentReadingSession = sesion + 1;
  win._oracionRecortadaActivaIdx = -1;
  win.palabraPausada = null;
  win.leyendo = true;
}
