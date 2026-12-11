/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

import type { AtajosMapa } from '../types/bridge';
import type { CodigoIdioma, I18nEngineBridgeCallbacks } from '../i18n/types';
import type { AudioEngineBridgeCallbacks, AudioEstadoLegacyParcial, AudioLegacyWindowView, FiltrosLecturaBridgeCallbacks, GestorVocesCombosBridgeCallbacks, SoloLecturaEstadoLegacyParcial, SoloLecturaRapidaBridgeCallbacks, VocesEstadoLegacyParcial } from './audioLegacyTypes';
import type { BootstrapBridgeCallbacks, BootstrapEstadoLegacyParcial } from './bootstrapLegacyTypes';
import type { EditorTextoEngineBridgeCallbacks, EditorTextoEstadoLegacyParcial } from './editorLegacyTypes';
import type { PuenteExportadorMP3Callbacks } from './exportadorLegacyTypes';
import type { PdfEngineBridgeCallbacks, PdfEstadoLegacyParcial } from './pdfLegacyTypes';
import { CONTROLES_LECTURA_SYNC_KEYS, AUDIO_LEGACY_SYNC_KEYS, BOOTSTRAP_LEGACY_SYNC_KEYS, EDITOR_LEGACY_SYNC_KEYS, PDF_LEGACY_SYNC_KEYS, SOLO_LECTURA_LEGACY_SYNC_KEYS, SUBRAYADOR_LEGACY_SYNC_KEYS, VISOR_LEGACY_SYNC_KEYS, VOCES_LEGACY_SYNC_KEYS } from './legacySyncKeys';
import type { SubrayadorEngineBridgeCallbacks, SubrayadorEstadoLegacyParcial } from './subrayadorLegacyTypes';
import type { ControlesLecturaUiBridgeCallbacks, UiControlesEstadoLegacyParcial } from './uiControlesLegacyTypes';
import type { VisorEngineBridgeCallbacks, VisorEstadoLegacyParcial, VisorLegacyWindowView } from './visorLegacyTypes';
import type { AtajosWebReaderBridgeCallbacks, HerramientasLegacyWindowView, PuenteCreditosCallbacks } from './herramientasLegacyTypes';
import type { BuscadorEstadoLegacyParcial, BuscadorOcrLegacyWindowView, BuscadorPdfBridgeCallbacks, OcrBridgeCallbacks, OcrEstadoLegacyParcial } from './buscadorOcrLegacyTypes';
import type { CapturaEstadoLegacyParcial, CapturaExtraccionBridgeCallbacks, CapturaLegacyWindowView } from './capturaLegacyTypes';
import type { CuadroTextoEstadoLegacyParcial, EditorHerramientasBridgeCallbacks, EditorHerramientasLegacyWindowView } from './editorHerramientasLegacyTypes';
import type { MoverFigurasBridgeCallbacks, MoverFigurasEstadoLegacyParcial, MoverFigurasLegacyWindowView } from './moverFigurasLegacyTypes';
import type { ZenLegacyWindowView, ZenModeBridgeCallbacks } from './zenLegacyTypes';
import type { TutorialBridgeCallbacks, TutorialEstadoLegacyParcial, TutorialHostWindowView } from '../engines/tutorial/types';
import type {
  DialogosBridgeCallbacks, LegacyConfigProveedoresSync, LegacyEstadoIASync, LegacyWindowExtensions,
  PuenteConfigBaseCallbacks, PuenteConfigEstiloDuckingTradCallbacks, PuenteConfigTabsCallbacks,
  PuenteConfigVoiceLabCallbacks, PuenteDiccionarioCallbacks, PuenteLiraAIChatCallbacks,
  PuenteLiraAIFuentesAudioCallbacks, PuenteLiraAIProveedoresCallbacks, PuenteModalNotasCallbacks,
  PuenteNotaRapidaCallbacks, PuenteNotasDictadoIACallbacks, PuenteTeatroMotorCallbacks,
  PuenteTeatroUiCallbacks, PuenteTiendaOllamaCallbacks,
} from './bridgeTypes';

export * from './legacyWindowHelpers';
export type * from './bridgeTypes';

function getLegacyWindow(): LegacyWindowExtensions | null { return typeof window === 'undefined' ? null : (window as unknown as LegacyWindowExtensions); }
function isObjectRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null; }
export function registrarPuenteTiendaOllama(cb: PuenteTiendaOllamaCallbacks): void { const win = getLegacyWindow(); if (win) { win.abrirTiendaOllama = cb.abrir; win.cerrarTiendaOllama = cb.cerrar; } }
export function registrarPuenteTiendaVoces(cb: PuenteTiendaOllamaCallbacks): void { const win = getLegacyWindow(); if (win) { win.abrirTiendaVoces = cb.abrir; win.cerrarTiendaVoces = cb.cerrar; } }
export function registrarPuenteNotaRapida(cb: PuenteNotaRapidaCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, { togglePanelNotaRapida: cb.toggle }, { abrirPanelNotaRapida: cb.abrir, cerrarPanelNotaRapida: cb.cerrar, guardarNotaRapida: cb.guardar }); }
export function registrarPuenteNotasDictadoIA(cb: PuenteNotasDictadoIACallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, { toggleDictadoVoz: cb.toggleDictado, inicializarSelectorIdiomaDictado: cb.inicializarIdiomaDictado, toggleMenuIANota: cb.toggleMenuIA, ejecutarAccionIANota: cb.ejecutarAccionIA, enviarNotaRapidaAIA: cb.enviarNotaRapidaAIA }); }
export function sincronizarIdiomaDictadoLegacy(val: string): void { const win = getLegacyWindow(); if (win) win.idiomaDictadoActual = val; }
export function registrarPuenteModalNotas(cb: PuenteModalNotasCallbacks): void {
  const win = getLegacyWindow(); if (!win) return;
  Object.assign(win, { toggleModalNotas: cb.toggle }, { abrirModalNotas: cb.abrir, cerrarModalNotas: cb.cerrar, cargarNotasDesdeBackend: cb.cargar, crearNuevaNota: cb.crearNueva, guardarNotaActual: cb.guardar, eliminarNotaActual: cb.eliminar, filtrarNotasPorModo: cb.filtrarModo, filtrarNotasPorClasificacion: cb.filtrarClasif, onBuscarNotasInput: cb.buscar, abrirCarpetaNotasExplorador: cb.abrirCarpeta, cambiarCarpetaNotasDialogo: cb.cambiarCarpeta, aplicarFormatoNota: cb.aplicarFormato, seleccionarNota: cb.seleccionar, renderizarListaNotas: () => { if (Array.isArray(win.notasLista)) cb.sincronizarLista(win.notasLista); } });
}
export function registrarPuenteDiccionario(cb: PuenteDiccionarioCallbacks): void {
  const win = getLegacyWindow(); if (!win) return;
  Object.assign(win, { abrirDiccionario: cb.abrir }, { cerrarDiccionario: cb.cerrar, crearSeccion: cb.crearSeccion, agregarTermino: cb.agregarTermino, obtenerDiccionarioConsolidado: cb.obtenerConsolidado, abrirRenombrarSeccionActual: cb.abrirRenombrarActual, eliminarSeccionDesdeMenu: cb.eliminarDesdeMenu, renombrarSeccion: cb.renombrarSeccion, 'cambiarPestañaDiccionario': cb.cambiarPestana, toggleSeccion: cb.toggleSeccion, toggleTerminoIndividual: cb.toggleTermino, eliminarSeccion: cb.eliminarSeccion, moverTerminoABloque: cb.moverTermino, borrarTermino: cb.borrarTermino, filtrarTerminosUI: cb.filtrarTerminos, abrirDiccionarioConPalabra: cb.abrirConPalabra, prepararEdicion: cb.prepararEdicion, renderizarSidebar: cb.refrescarDesdeGlobal, renderizarTerminos: cb.refrescarDesdeGlobal, guardarOrdenTrasDeslizamiento: cb.guardarOrdenTerminos });
}
export function sincronizarDbDiccionarioLegacy(db: unknown, seccionActiva?: string | null): void { const win = getLegacyWindow(); if (!win) return; win.dbDiccionario = db; if (seccionActiva !== undefined) win.seccionActual = seccionActiva; }
export function desactivarModoEdicionDiccionarioLegacy(): void { const win = getLegacyWindow(); if (win) win.modoEdicionDiccionario = false; }
export function sincronizarPreferenciasNotasLegacy(prefs: { ruta: string; modo: string; clasif: string }): void { const win = getLegacyWindow(); if (!win) return; win.rutaNotasPersonalizada = prefs.ruta; win.filtroNotasModo = prefs.modo; win.filtroNotasClasificacion = prefs.clasif; }
export function sincronizarNotaSeleccionadaLegacy(nota: unknown): void { const win = getLegacyWindow(); if (win) win.notaSeleccionadaActual = nota; }
export async function recargarCatalogoVocesLegacy(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.eel?.obtener_voces_disponibles !== 'function') return;
  try {
    const nuevasVoces = await window.eel.obtener_voces_disponibles()();
    const win = Array.isArray(nuevasVoces) ? getLegacyWindow() : null; if (!win) return;
    win.vocesPython = nuevasVoces; win.llenarTodosLosSelectores?.(); win.actualizarListaVocesUI?.();
  } catch { /* Ignorar error al refrescar selectores legados */ }
}
function sincronizarSelectChatIA(nombre: string): void { const el = typeof document === 'undefined' ? null : document.getElementById('ia-select-modelo-chat'); if (el instanceof HTMLSelectElement && Array.from(el.options).some((opt) => opt.value === nombre)) el.value = nombre; }
export function sincronizarEstadoIALegacy(nombre: string, tipo: 'chat' | 'embed'): void {
  const win = getLegacyWindow();
  if (win) {
    if (isObjectRecord(win.estadoIA)) win.estadoIA[tipo === 'embed' ? 'modeloEmbedSeleccionado' : 'modeloChatSeleccionado'] = nombre;
    if (isObjectRecord(win.configProveedores)) win.configProveedores.proveedorActivo = 'ollama';
  }
  if (tipo === 'chat') sincronizarSelectChatIA(nombre);
}
export function registrarPuenteTeatroMotor(cb: PuenteTeatroMotorCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, { crearObraTeatro: cb.crearObra, agregarActor: cb.agregarActor, filtrarVocesTeatroClon: cb.filtrarVocesClon, reiniciarLibroTeatro: cb.reiniciarLibro, sincronizarVocesLibroTeatro: cb.sincronizarVocesLibro, compilarLibroTeatroPagina: cb.compilarLibroPagina, obtenerIntervencionesLibroTeatro: cb.obtenerIntervenciones, reproducirDesdeLibroTeatro: cb.reproducirDesdeLibro, seleccionarObraTeatro: cb.seleccionarObra, eliminarObraTeatro: cb.eliminarObra, toggleActorIndividual: cb.toggleActor, borrarActor: cb.borrarActor, reordenarActoresTeatro: cb.reordenarActores, guardarOrdenActoresTeatro: cb.guardarOrdenActores }); }
export function registrarPuenteTeatroUi(cb: PuenteTeatroUiCallbacks): void {
  const win = getLegacyWindow(); if (!win) return;
  Object.assign(win, { abrirTeatro: cb.abrir }, { mostrarAvisoModoTeatro: cb.mostrarAvisoModoTeatro }, { cerrarTeatro: cb.cerrar, prepararEdicionActor: cb.prepararEdicionActor, cargarIdiomasTeatro: cb.cargarIdiomas, sincronizarIndicadorTeatroZen: cb.sincronizarIndicadorZen, renderizarSidebarTeatro: cb.renderizarSidebar, renderizarActores: cb.renderizarActores });
}
export function sincronizarEstadoTeatroLegacy(db: unknown, obra: string | null, libro: unknown): void { const win = getLegacyWindow(); if (win) { win.dbTeatro = db; win.obraActualTeatro = obra; win.libroTeatro = libro; } }
export function establecerLeyendoLegacy(activo: boolean): void { const win = getLegacyWindow(); if (win) win.leyendo = activo; }

export function registrarPuenteLiraAIProveedores(cb: PuenteLiraAIProveedoresCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    validarProveedorIA: cb.validarProveedor,
    cambiarModoSalidaIA: cb.cambiarModoSalida,
    actualizarApiKeyProveedorActual: cb.actualizarApiKey,
    actualizarModeloCloudActual: cb.actualizarModeloCloud,
    refrescarModelosProveedorActual: cb.refrescarModelos,
    abrirConsolaProveedorActual: cb.abrirConsolaProveedor,
    toggleVisibilidadApiKey: cb.toggleVisibilidadApiKey,
    probarConexionCloudIA: cb.probarConexionCloud,
    actualizarGaugeTokensUI: cb.actualizarGaugeTokens,
    indexarDocumentoActualIA: cb.indexarDocumento,
    conectarOIniciarOllama: cb.conectarOIniciarOllama,
    abrirModalIA: cb.abrirModal,
    cerrarModalIA: cb.cerrarModal,
    cambiarTabIA: cb.cambiarTab,
    cambiarProveedorIA: cb.cambiarProveedor, verificarEstadoIA: cb.verificarEstado, indexarDocumentoActual: cb.indexarDocumento, iniciarOllamaDesdeUI: cb.iniciarOllamaDesdeUI, actualizarBadgeEstadoIA: cb.actualizarBadgeEstado,
  });
}
function asegurarSubObjeto(padre: Record<string, unknown>, campo: string, valores: Record<string, string>): void {
  const actual = padre[campo];
  if (isObjectRecord(actual)) Object.assign(actual, valores); else padre[campo] = { ...valores };
}
export function sincronizarObjetosLiraAILegacy(config: LegacyConfigProveedoresSync, estado: LegacyEstadoIASync, modoSalida: string): void {
  const win = getLegacyWindow(); if (!win) return;
  if (!isObjectRecord(win.configProveedores)) win.configProveedores = { proveedorActivo: config.proveedorActivo, keys: { ...config.keys }, modelos: { ...config.modelos } };
  else { const c = win.configProveedores as Record<string, unknown>; c.proveedorActivo = config.proveedorActivo; asegurarSubObjeto(c, 'keys', config.keys); asegurarSubObjeto(c, 'modelos', config.modelos); }
  const copiaEstado = { ...estado, modelosChat: [...estado.modelosChat], modelosEmbed: [...estado.modelosEmbed] };
  if (isObjectRecord(win.estadoIA)) Object.assign(win.estadoIA, copiaEstado); else win.estadoIA = copiaEstado;
  win.modoSalidaIA = modoSalida;
}
export function registrarPuenteLiraAIChat(cb: PuenteLiraAIChatCallbacks): void {
  const win = getLegacyWindow();
  if (win) Object.assign(win, {
    reiniciarChatIA: cb.reiniciarChatIA,
    enviarMensajeChatIA: cb.enviarMensajeChatIA,
    enviarSugerenciaChipIA: cb.enviarSugerenciaChipIA,
    autoAjustarTextarea: cb.autoAjustarTextarea,
    guardarPromptPersonalizado: cb.guardarPromptPersonalizado,
    importarResultadoIAANotas: cb.importarResultadoIAANotas,
    cargarHistorialChatDocumento: cb.cargarHistorialChatDocumento, mostrarSaludoInicialChat: cb.mostrarSaludoInicialChat, agregarMensajeUsuarioChat: cb.agregarMensajeUsuarioChat, agregarMensajeAIChat: cb.agregarMensajeAIChat, agregarMensajeLoadingChat: cb.agregarMensajeLoadingChat, removerMensajeChat: cb.removerMensajeChat, toggleFuentesIA: cb.toggleFuentesIA, manejarKeydownChat: cb.manejarKeydownChat, formatearMarkdown: cb.formatearMarkdown, _construirHtmlCargandoIA: cb.construirHtmlCargandoIA, _obtenerIdiomaUIActivoIA: cb.obtenerIdiomaUIActivoIA, recibirStreamIA: cb.recibirStreamIA, cargarPromptsPersonalizados: cb.cargarPromptsPersonalizados, ejecutarPromptGuardado: cb.ejecutarPromptGuardado, editarPromptGuardado: cb.editarPromptGuardado, eliminarPromptGuardado: cb.eliminarPromptGuardado, liraImportarMensajeANotas: cb.liraImportarMensajeANotas });
}
export function sincronizarTextoMensajeMapLegacy(msgId: string, texto: string): void { const win = getLegacyWindow(); if (!win) return; if (!isObjectRecord(win._liraTextosMap)) win._liraTextosMap = {}; win._liraTextosMap[msgId] = texto; }
export function registrarPuenteLiraAIFuentesAudio(cb: PuenteLiraAIFuentesAudioCallbacks): void {
  const win = getLegacyWindow();
  if (win) Object.assign(win, {
    toggleOpcionesSubrayadosUI: cb.toggleOpcionesSubrayadosUI,
    toggleOpcionesNotasUI: cb.toggleOpcionesNotasUI,
    seleccionarTodosColoresSubrayados: cb.seleccionarTodosColoresSubrayados,
    actualizarEstadoFuentesUI: cb.actualizarEstadoFuentesUI,
    ejecutarSolicitudIA: cb.ejecutarSolicitudIA,
    ejecutarSolicitudPersonalizada: cb.ejecutarSolicitudPersonalizada,
    copiarResultadoIA: cb.copiarResultadoIA,
    escucharResultadoIA: cb.escucharResultadoIA,
    parsearRangoPaginas: cb.parsearRangoPaginas, clasificarColorHex: cb.clasificarColorHex, obtenerConfigFuentesIA: cb.obtenerConfigFuentesIA, construirContextoFuentesParaIA: cb.construirContextoFuentesParaIA, _registrarSnippetCitaIA: cb.registrarSnippetCitaIA, liraNavegarYResaltarFuente: cb.liraNavegarYResaltarFuente, mostrarToastLira: cb.mostrarToastLira, liraIniciarLecturaSecuencial: cb.liraIniciarLecturaSecuencial, liraToggleLectura: cb.liraToggleLectura, actualizarKaraokeIA: cb.actualizarKaraokeIA, liraDetenerLectura: cb.liraDetenerLectura, liraToggleLecturaMensaje: cb.liraToggleLecturaMensaje, liraCopiarTextoMensaje: cb.liraCopiarTextoMensaje });
}
export function sincronizarSnippetMapLegacy(texto: string): string {
  const win = getLegacyWindow();
  if (!win) return 'lira_snip_0';
  if (!isObjectRecord(win._liraSnippetsMap)) win._liraSnippetsMap = {};
  const seq = (typeof win._liraSnippetSeq === 'number' ? win._liraSnippetSeq : 0) + 1;
  win._liraSnippetSeq = seq;
  const key = `lira_snip_${seq}`; win._liraSnippetsMap[key] = texto; return key;
}
export function aplicarResaltadoBusquedaLegacy(rects: unknown, bbox: unknown, pagObjetivoReal: number): void { const win = getLegacyWindow(); if (!win) return; win.resaltadoBusqueda = rects; win.resaltadoBBox = bbox; win.resaltadoPagina = pagObjetivoReal; if (typeof win.dibujar === 'function') win.dibujar(); }
export function sincronizarEstadoAudioIALegacy(estado: unknown): void { const win = getLegacyWindow(); if (win) win.liraAIAudioState = estado; }
export function registrarPuenteConfigBase(cb: PuenteConfigBaseCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, cb);
  Object.assign(win, {
    abrirConfiguracion: cb.abrirConfiguracion,
    validarCambioMotorTraduccion: cb.validarCambioMotorTraduccion,
    validarPretraduccionRed: cb.validarPretraduccionRed,
  });
}
export function registrarPuenteConfigEstiloDuckingTrad(cb: PuenteConfigEstiloDuckingTradCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, cb);
  Object.assign(win, {
    aplicarZoomDinamico: cb.aplicarZoomDinamico,
    sincronizarDuckingNivel: cb.sincronizarDuckingNivel,
    cerrarSubtituloTraduccion: cb.cerrarSubtituloTraduccion,
  });
}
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
export function registrarPuentePdfEngine(cb: PdfEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, cb);
  Object.assign(win, {
    cargarPagina: cb.cargarPagina,
    cambiarPagina: cb.cambiarPagina,
    irAPaginaDirecta: cb.irAPaginaDirecta,
    agregarCorteV: cb.agregarCorteV,
    quitarCorteV: cb.quitarCorteV,
    restablecerLimitesHorizontales: cb.restablecerLimitesHorizontales,
    autoDetectarLayoutActual: cb.autoDetectarLayoutActual,
  });
}
function aplicarClavesLegacy<T extends object>(keys: ReadonlyArray<keyof T>, parcial: Partial<T>): void {
  const win = getLegacyWindow(); if (!win) return;
  const target = win as unknown as Record<string, unknown>;
  for (const key of keys) { const val = parcial[key]; if (val !== undefined) target[String(key)] = val; }
}
export function sincronizarEstadoPdfLegacy(parcial: PdfEstadoLegacyParcial): void {
  aplicarClavesLegacy(PDF_LEGACY_SYNC_KEYS, parcial);
  const win = getLegacyWindow(); if (!win) return;
  if (parcial._alphaLayoutIA === null) delete win._alphaLayoutIA;
  else if (parcial._alphaLayoutIA !== undefined) win._alphaLayoutIA = parcial._alphaLayoutIA;
}
export function registrarPuenteVisorEngine(cb: VisorEngineBridgeCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, cb); }
export function sincronizarEstadoVisorLegacy(parcial: VisorEstadoLegacyParcial): void { aplicarClavesLegacy(VISOR_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteSubrayadorEngine(cb: SubrayadorEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, cb);
  Object.assign(win, {
    toggleModoSubrayador: cb.toggleModoSubrayador,
    toggleModoBorrador: cb.toggleModoBorrador,
    setSubrayadoColor: cb.setSubrayadoColor,
    mostrarPanelSubrayados: cb.mostrarPanelSubrayados,
    cerrarPanelSubrayados: cb.cerrarPanelSubrayados,
    aplicarFiltrosSubrayados: cb.aplicarFiltrosSubrayados,
    limpiarFiltrosSubrayados: cb.limpiarFiltrosSubrayados,
  });
}
export function sincronizarEstadoSubrayadorLegacy(parcial: SubrayadorEstadoLegacyParcial): void { aplicarClavesLegacy(SUBRAYADOR_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteEditorTextoEngine(cb: EditorTextoEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, cb);
  Object.assign(win, {
    toggleModoEditorTexto: cb.toggleModoEditorTexto,
  });
}
export function sincronizarEstadoEditorLegacy(parcial: EditorTextoEstadoLegacyParcial): void { aplicarClavesLegacy(EDITOR_LEGACY_SYNC_KEYS, parcial); }
function detenerFuentesAudioActivas(win: VisorLegacyWindowView): void {
  const fuentes = win.activeAudioSources;
  if (!Array.isArray(fuentes) || fuentes.length === 0) return;
  for (const src of fuentes) { try { src.stop(); } catch { /* ignorar */ } }
  win.activeAudioSources = [];
}
function detenerBackendYSintesis(win: VisorLegacyWindowView): void {
  try { const fn = win.eel?.detener_streaming_backend; if (typeof fn === 'function') void fn()(); } catch { /* ignorar */ }
  try { win.synth?.cancel(); } catch { /* ignorar */ }
}
export function detenerGuillotinaAudioLegacy(): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as VisorLegacyWindowView);
  if (!win) return;
  if (win.piperQueueTimer) { clearInterval(win.piperQueueTimer); win.piperQueueTimer = null; }
  detenerBackendYSintesis(win); detenerFuentesAudioActivas(win);
  win.currentReadingSession = (typeof win.currentReadingSession === 'number' ? win.currentReadingSession : 0) + 1;
  win._oracionRecortadaActivaIdx = -1; win.palabraPausada = null; win.leyendo = true;
}
export function registrarPuenteAudioEngine(cb: AudioEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    toggleModoSoloLectura: cb.toggleModoSoloLectura,
    togglePlayPause: cb.togglePlayPause,
    detenerLectura: cb.detenerLectura,
    copiarTexto: cb.copiarTexto,
  });
  Object.assign(win, cb);
}
export function sincronizarEstadoAudioLegacy(parcial: AudioEstadoLegacyParcial): void { aplicarClavesLegacy(AUDIO_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteFiltrosLectura(cb: FiltrosLecturaBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    sincronizarVolumen: cb.sincronizarVolumen,
    actualizarFiltrosSnapshot: cb.actualizarFiltrosSnapshot,
    aplicarMascaraParentesis: cb.aplicarMascaraParentesis, obtenerEstadosFiltros: cb.obtenerEstadosFiltros, cerrarModalesAbiertos: cb.cerrarModalesAbiertos,
  });
}
export function registrarPuenteSoloLecturaRapida(cb: SoloLecturaRapidaBridgeCallbacks): void { const win = getLegacyWindow(); if (win) Object.assign(win, cb); }
export function sincronizarVolumenPorcentajeLegacy(porcentaje: number): void { const win = typeof window === 'undefined' ? null : (window as unknown as AudioLegacyWindowView); if (win) win.volumenPorcentaje = porcentaje; }
export function invocarFuncionWindowPorNombre(nombre: string): void { const fn = (getLegacyWindow() as Record<string, unknown> | null)?.[nombre]; if (typeof fn === 'function') (fn as () => void)(); }
export function prepararGuillotinaFiltrosSnapshotLegacy(): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as AudioLegacyWindowView & VisorLegacyWindowView);
  if (!win) return;
  if (win.requestID_Karaoke) { cancelAnimationFrame(win.requestID_Karaoke); win.requestID_Karaoke = null; }
  win.leyendo = false; win.currentReadingSession = (typeof win.currentReadingSession === 'number' ? win.currentReadingSession : 0) + 10;
  detenerFuentesAudioActivas(win);
}
export function finalizarSnapshotFiltrosLegacy(oraciones?: unknown): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as AudioLegacyWindowView);
  if (!win) return;
  if (oraciones !== undefined && isObjectRecord(win.datosPagina)) { (win.datosPagina as Record<string, unknown>).oraciones = oraciones; win.vozActivaSnapshot = win.vozPredeterminada; }
  win.palabraKaraoke = null;
}
export function sincronizarSoloLecturaPaginaLegacy(parcial: SoloLecturaEstadoLegacyParcial): void { aplicarClavesLegacy(SOLO_LECTURA_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteI18n(cb: I18nEngineBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.LIRA_I18N = cb.LIRA_I18N;
  win.currentLanguage = cb.currentLanguage;
  Object.assign(win, {
    toggleIdioma: cb.toggleIdioma,
    toggleIdiomaDrop: cb.toggleIdiomaDrop,
    t: cb.t, liraI18n: cb.t, translateDynamicText: cb.translateDynamicText, applyTranslations: cb.applyTranslations, getCurrentLanguage: cb.getCurrentLanguage,
  });
}
export function sincronizarIdiomaI18nLegacy(lang: CodigoIdioma): void { const win = getLegacyWindow(); if (win) win.currentLanguage = lang; }
export function registrarPuenteDialogos(cb: DialogosBridgeCallbacks): void {
  const win = getLegacyWindow(); if (!win) return;
  Object.assign(win, { liraAlert: cb.liraAlert, liraConfirm: cb.liraConfirm, liraPrompt: cb.liraPrompt, mostrarToast: cb.mostrarToast, ICONOS_DIALOGO_SVG: cb.ICONOS_DIALOGO_SVG, obtenerIconoDialogoSVG: cb.obtenerIconoDialogoSVG, limpiarTextoEmoji: cb.limpiarTextoEmoji });
  if (typeof win.escapeHtml !== 'function') win.escapeHtml = cb.escapeHtml;
  if (typeof win.mostrarToastLira !== 'function') win.mostrarToastLira = cb.mostrarToast;
}
export function registrarPuenteBootstrap(cb: BootstrapBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    guardarTodosAjustes: cb.guardarTodosAjustes,
    safeUI: cb.safeUI,
    safeCheck: cb.safeCheck,
    forzarCargaPiper: cb.forzarCargaPiper, retirarPantallaCarga: cb.retirarPantallaCarga, invocarPantallaCarga: cb.invocarPantallaCarga, logCarga: cb.logCarga, actualizar_log_carga: cb.actualizar_log_carga, actualizar_progreso_modal: cb.actualizar_progreso_modal,
  });
  Object.assign(win, cb);
}
export function sincronizarEstadoBootstrapLegacy(parcial: BootstrapEstadoLegacyParcial): void { aplicarClavesLegacy(BOOTSTRAP_LEGACY_SYNC_KEYS, parcial); }
export function asignarEelLegacy(eelProxy: unknown): void { const win = typeof window === 'undefined' ? null : (window as unknown as { eel: unknown }); if (win) win.eel = eelProxy; }
export function exponerFuncionEnWindowLegacy(nombre: string, fn: (...args: unknown[]) => unknown): void { const win = typeof window === 'undefined' || !nombre ? null : (window as unknown as Record<string, unknown>); if (win) win[nombre] = fn; }
export function protegerReturnValuesPywebviewLegacy(envolverFn: (actual: Record<string, Record<string, unknown>>) => unknown): void {
  if (typeof window === 'undefined' || !isObjectRecord(window.pywebview)) return;
  const pv = window.pywebview as unknown as Record<string, unknown>;
  if (!isObjectRecord(pv._returnValuesCallbacks)) return;
  const envuelto = envolverFn(pv._returnValuesCallbacks as Record<string, Record<string, unknown>>);
  if (envuelto !== pv._returnValuesCallbacks) pv._returnValuesCallbacks = envuelto;
}
export function registrarEstadoCoreLegacy(inicial: Record<string, unknown>, forzar: ReadonlyArray<string> = []): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as Record<string, unknown>; const forzarSet = new Set(forzar);
  for (const [k, v] of Object.entries(inicial)) { if (win[k] === undefined || forzarSet.has(k)) win[k] = v; }
}
export function sincronizarEstadoVocesLegacy(parcial: VocesEstadoLegacyParcial): void { aplicarClavesLegacy(VOCES_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteGestorVocesCombos(cb: GestorVocesCombosBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    togglePinVoz: cb.togglePinVoz,
    abrirComboLive: cb.abrirComboLive,
    filtrarComboLive: cb.filtrarComboLive,
    seleccionarComboLive: cb.seleccionarComboLive,
    cargarVocesSistema: cb.cargarVocesSistema, filtrarVocesPorIdioma: cb.filtrarVocesPorIdioma, fijarVozPredeterminada: cb.fijarVozPredeterminada, esModoPrivacidadEstrictaActivo: cb.esModoPrivacidadEstrictaActivo, esVozOnlineRestringida: cb.esVozOnlineRestringida, recolectarVocesDisponibles: cb.recolectarVocesDisponibles, poblarSelectVocesSimples: cb.poblarSelectVocesSimples, actualizarListaVocesUI: cb.actualizarListaVocesUI, actualizarBotonEstrella: cb.actualizarBotonEstrella, sincronizarVozConIdiomaUI: cb.sincronizarVozConIdiomaUI, guardarPreferenciaIdioma: cb.guardarPreferenciaIdioma, filtrarVocesPorIdiomaLive: cb.filtrarVocesPorIdiomaLive, abrirComboSelect: cb.abrirComboSelect, filtrarComboSelect: cb.filtrarComboSelect, seleccionarComboSelect: cb.seleccionarComboSelect,
  });
}
export function registrarPuenteExportadorMP3(cb: PuenteExportadorMP3Callbacks): void {
  const win = getLegacyWindow(); if (!win) return;
  Object.assign(win, {
    abrirModalDescarga: cb.abrirModalDescarga,
  });
  Object.assign(win, cb);
}
export function registrarPuenteUiControles(cb: ControlesLecturaUiBridgeCallbacks): void {
  const win = getLegacyWindow();
  if (!win) return;
  Object.assign(win, {
    toggleMediaFondoPlayPause: cb.toggleMediaFondoPlayPause,
    buscarEnPDF: cb.buscarEnPDF,
    sincronizarSlider: cb.sincronizarSlider,
    sincronizarInput: cb.sincronizarInput,
    toggleSidebarIzquierda: cb.toggleSidebarIzquierda,
    abrirLegalExterno: cb.abrirLegalExterno,
    llenarTodosLosSelectores: cb.llenarTodosLosSelectores, cambiarVozLive: cb.cambiarVozLive, cambiarValorInput: cb.cambiarValorInput, aplicarCambiosLectura: cb.aplicarCambiosLectura, actConfig: cb.actConfig, buscarOracionPorGeometria: cb.buscarOracionPorGeometria, obtenerPalabrasDeOracion: cb.obtenerPalabrasDeOracion, restaurarOracionesRecortadas: cb.restaurarOracionesRecortadas, empezarDesdePalabra: cb.empezarDesdePalabra, actualizarIconoMediaFondo: cb.actualizarIconoMediaFondo, toggleOpcionesSegmentacion: cb.toggleOpcionesSegmentacion,
  });
}
export function sincronizarUiControlesLegacy(parcial: UiControlesEstadoLegacyParcial): void { aplicarClavesLegacy(CONTROLES_LECTURA_SYNC_KEYS, parcial); }
export function detenerFuentesAudioActivasUiLegacy(limpiarColaPiper = false): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as VisorLegacyWindowView & AudioLegacyWindowView);
  if (!win) return;
  if (limpiarColaPiper && win.piperQueueTimer) { clearInterval(win.piperQueueTimer); win.piperQueueTimer = null; }
  if (limpiarColaPiper) win.isPlayingPiper = false;
  detenerFuentesAudioActivas(win);
}
export function prepararLecturaDesdePalabraUiLegacy(idx: number, oracion: unknown): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as AudioLegacyWindowView);
  if (!win) return;
  if (win.requestID_Karaoke) { cancelAnimationFrame(win.requestID_Karaoke); win.requestID_Karaoke = null; }
  win.palabraPausada = null; win.leyendo = true; win.indiceOracion = idx; win.oracionActiva = oracion as AudioLegacyWindowView['oracionActiva'];
  win.currentReadingSession = (typeof win.currentReadingSession === 'number' ? win.currentReadingSession : 0) + 1;
  win.ultimoMomentoInicioPiper = 0; win.progresoFraccional = 0;
}
function getHerramientasWin(): HerramientasLegacyWindowView | null {
  return typeof window === 'undefined' ? null : (window as unknown as HerramientasLegacyWindowView);
}
export function resetearCorteVSeleccionadoLegacy(): void { const win = getHerramientasWin(); if (win) win.corteVSeleccionado = -1; }
export function resetearArrastreCorteLegacy(): void { const win = getHerramientasWin(); if (win) win.arrastre = { tipo: null, index: -1 }; }
export function registrarPuenteAtajosWebReader(cb: AtajosWebReaderBridgeCallbacks): void {
  const win = getHerramientasWin();
  if (!win) return;
  if (win.textoEditandoActivo === undefined) win.textoEditandoActivo = false;
  Object.assign(win, {
    abrirLanzador: cb.abrirLanzador,
    cerrarLanzador: cb.cerrarLanzador,
    mostrarVistaGrid: cb.mostrarVistaGrid,
    lanzarAbrirPDF: cb.lanzarAbrirPDF,
    lanzarAbrirURL: cb.lanzarAbrirURL,
    ejecutarImportarURL: cb.ejecutarImportarURL,
    lanzarAbrirTexto: cb.lanzarAbrirTexto,
    ejecutarImportarTexto: cb.ejecutarImportarTexto,
    lanzarCaptura: cb.lanzarCaptura,
    aplicarAtajosAlNavegador: cb.aplicarAtajosAlNavegador, navegarOracion: cb.navegarOracion, ciclarVoz: cb.ciclarVoz, toggleDiccionarioModal: cb.toggleDiccionarioModal, agregarTerminoRapido: cb.agregarTerminoRapido, _destruirBienvenida: cb._destruirBienvenida, _mostrarBienvenida: cb._mostrarBienvenida,
  });
}
export function registrarPuenteCreditos(cb: PuenteCreditosCallbacks): void { const win = getHerramientasWin(); if (win) Object.assign(win, { abrirModalCreditos: cb.abrirModalCreditos, cerrarModalCreditos: cb.cerrarModalCreditos }); }
const BUSCADOR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof BuscadorEstadoLegacyParcial> = ['busquedaResultadosPorPagina', 'resaltadoBusqueda', 'resaltadoBBox', 'resaltadoPagina', '_preservarResaltadoEnSalto'];
export function sincronizarEstadoBuscadorLegacy(parcial: BuscadorEstadoLegacyParcial): void { aplicarClavesLegacy(BUSCADOR_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteBuscadorPdf(cb: BuscadorPdfBridgeCallbacks): void { const win = typeof window === 'undefined' ? null : (window as unknown as BuscadorOcrLegacyWindowView); if (win) Object.assign(win, cb); }
const OCR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof OcrEstadoLegacyParcial> = ['autoOCRActivo', 'autoLayoutActivo', 'ocrAltaPrecisionActivo', 'ocrIdiomaActual', 'datosPagina', 'totalPaginas', 'indiceOracion'];
export function sincronizarEstadoOcrLegacy(parcial: OcrEstadoLegacyParcial): void { aplicarClavesLegacy(OCR_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteOcr(cb: OcrBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as BuscadorOcrLegacyWindowView);
  if (!win) return;
  if (win.autoOCRActivo === undefined) win.autoOCRActivo = true;
  if (win.autoLayoutActivo === undefined) win.autoLayoutActivo = true;
  if (win.ocrAltaPrecisionActivo === undefined) win.ocrAltaPrecisionActivo = false;
  if (win.ocrIdiomaActual === undefined) win.ocrIdiomaActual = 'latin';
  win.toggleAutoLayout = cb.toggleAutoLayout; win.toggleAutoLayoutClic = cb.toggleAutoLayoutClic; win.cambiarIdiomaOCR = cb.cambiarIdiomaOCR; win.toggleOcrAltaPrecision = cb.toggleOcrAltaPrecision; win.toggleOcrAltaPrecisionClic = cb.toggleOcrAltaPrecisionClic; win.toggleAutoOCR = cb.toggleAutoOCR; win.toggleAutoOCRClic = cb.toggleAutoOCRClic; win.toggleMenuOCR = cb.toggleMenuOCR; win.ejecutarOpcionOCRMenu = cb.ejecutarOpcionOCRMenu;
  Object.assign(win, cb);
}
export const CAPTURA_LEGACY_SYNC_KEYS: ReadonlyArray<keyof CapturaEstadoLegacyParcial> = ['modoRecorteActivo', 'recorteDataTemp', 'tabExtraccionActual'];
export function sincronizarEstadoCapturaLegacy(parcial: CapturaEstadoLegacyParcial): void { aplicarClavesLegacy(CAPTURA_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteCapturaExtraccion(cb: CapturaExtraccionBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as CapturaLegacyWindowView);
  if (!win) return;
  if (win.modoRecorteActivo === undefined) win.modoRecorteActivo = false;
  if (win.recorteDataTemp === undefined) win.recorteDataTemp = null;
  if (win.tabExtraccionActual === undefined) win.tabExtraccionActual = 'todas';
  win.toggleModoRecorteExtraccion = cb.toggleModoRecorteExtraccion; win.cambiarTabExtraccion = cb.cambiarTabExtraccion;
  Object.assign(win, cb);
}
export const CUADRO_TEXTO_LEGACY_SYNC_KEYS: ReadonlyArray<keyof CuadroTextoEstadoLegacyParcial> = ['modoCuadroTextoActivo', 'cuadroTextoActivoUI', 'textoEditandoActivo'];
export function sincronizarEstadoCuadroTextoLegacy(parcial: CuadroTextoEstadoLegacyParcial): void { aplicarClavesLegacy(CUADRO_TEXTO_LEGACY_SYNC_KEYS, parcial); }
export function registrarPuenteEditorHerramientas(cb: EditorHerramientasBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as EditorHerramientasLegacyWindowView);
  if (!win) return;
  if (win.modoCuadroTextoActivo === undefined) win.modoCuadroTextoActivo = false;
  if (win.cuadroTextoActivoUI === undefined) win.cuadroTextoActivoUI = null;
  win.LiraEditorCursores = cb.LiraEditorCursores; win.activarModoCuadroTexto = cb.activarModoCuadroTexto;
  Object.assign(win, cb);
}
export const MOVER_FIGURAS_LEGACY_SYNC_KEYS: ReadonlyArray<keyof MoverFigurasEstadoLegacyParcial> = [
  'modoMoverElementosActivo', 'rotacionLibreActiva', 'modoFigurasActivo', 'tipoFiguraSeleccionada',
  'colorBordeFigura', 'colorRellenoFigura', 'grosorBordeFigura', 'creandoZonaExcluida', 'arrastreZonaExcluida',
];
export function sincronizarEstadoMoverFigurasLegacy(parcial: MoverFigurasEstadoLegacyParcial): void { aplicarClavesLegacy(MOVER_FIGURAS_LEGACY_SYNC_KEYS, parcial); }
function inicializarDefaultsMoverFiguras(win: MoverFigurasLegacyWindowView): void {
  if (win.modoMoverElementosActivo === undefined) win.modoMoverElementosActivo = false;
  if (win.rotacionLibreActiva === undefined) win.rotacionLibreActiva = false;
  if (win.modoFigurasActivo === undefined) win.modoFigurasActivo = false;
  if (win.tipoFiguraSeleccionada === undefined) win.tipoFiguraSeleccionada = 'rect';
  if (win.colorBordeFigura === undefined) win.colorBordeFigura = '#e74c3c';
  if (win.colorRellenoFigura === undefined) win.colorRellenoFigura = 'none';
  if (win.grosorBordeFigura === undefined) win.grosorBordeFigura = 2;
}
export function registrarPuenteMoverFiguras(cb: MoverFigurasBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as MoverFigurasLegacyWindowView);
  if (!win) return;
  inicializarDefaultsMoverFiguras(win);
  win.LiraPdfEditorUtils = cb.LiraPdfEditorUtils;
  Object.assign(win, cb);
  Object.assign(win, {
    toggleModoMoverElementos: cb.toggleModoMoverElementos,
    toggleModoFiguras: cb.toggleModoFiguras,
  });
}
export function registrarPuenteZenMode(cb: ZenModeBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as ZenLegacyWindowView);
  if (!win) return;
  Object.assign(win, { toggleZenVoz: cb.toggleZenVoz, toggleZenMenu: cb.toggleZenMenu });
  Object.assign(win, cb);
}
export function registrarPuenteTutorial(cb: TutorialBridgeCallbacks): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as Record<string, unknown>);
  if (!win) return;
  Object.assign(win, cb);
}
export function sincronizarEstadoTutorialLegacy(parcial: TutorialEstadoLegacyParcial): void {
  const win = typeof window === 'undefined' ? null : (window as unknown as Record<string, unknown>);
  if (!win) return;
  for (const [k, v] of Object.entries(parcial)) { if (v !== undefined) win[k] = v; }
}
export function asegurarEelTutorialLegacy(): NonNullable<TutorialHostWindowView['eel']> | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as TutorialHostWindowView;
  if (!win.eel) win.eel = {};
  return win.eel;
}
