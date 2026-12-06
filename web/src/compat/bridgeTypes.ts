/**
 * Contratos TypeScript puros para el puente temporal con `window.*` y `tutorial.js`.
 * Sin código de ejecución ni asignaciones globales.
 */

import type {
  LimitesVisiblesRecorte,
  SubtituloPalabraAudio,
} from '../components/config/types';
import type { FuenteCitaIA } from '../components/liraAI/types';
import type { AjustesLectura, AtajosMapa } from '../types/bridge';
import type {
  CodigoIdioma,
  I18nEngineBridgeCallbacks,
  MapaDiccionariosI18n,
  ParametrosI18n,
} from '../i18n/types';
import type {
  DialogosBridgeCallbacks,
  ResultadoEmojiLimpio,
} from '../core/dialogos/types';
import type { LegacyWindowReadView } from './legacyWindowHelpers';

export type { DialogosBridgeCallbacks, I18nEngineBridgeCallbacks };

export interface LegacyWindowExtensions
  extends LegacyWindowReadView,
    Partial<PuenteConfigEstiloDuckingTradCallbacks>,
    Partial<PuenteConfigVoiceLabCallbacks> {
  abrirTiendaOllama?: () => void | Promise<void>;
  cerrarTiendaOllama?: () => void;
  abrirTiendaVoces?: () => void | Promise<void>;
  cerrarTiendaVoces?: () => void;
  abrirPanelNotaRapida?: () => void;
  cerrarPanelNotaRapida?: () => void;
  togglePanelNotaRapida?: () => void;
  guardarNotaRapida?: () => Promise<boolean> | void;
  abrirModalNotas?: () => void;
  cerrarModalNotas?: () => void;
  toggleModalNotas?: () => void;
  seleccionarNota?: (nota: unknown) => void;
  renderizarListaNotas?: () => void;
  crearNuevaNota?: () => void;
  guardarNotaActual?: () => Promise<boolean> | void;
  eliminarNotaActual?: () => Promise<boolean> | void;
  filtrarNotasPorModo?: (modo: string) => void;
  filtrarNotasPorClasificacion?: (clasif: string) => void;
  onBuscarNotasInput?: (valor: string) => void;
  abrirCarpetaNotasExplorador?: () => Promise<void> | void;
  cambiarCarpetaNotasDialogo?: () => Promise<boolean> | void;
  cargarNotasDesdeBackend?: () => Promise<void> | void;
  aplicarFormatoNota?: (cmd: string, val?: string | null, editorId?: string) => void;
  toggleDictadoVoz?: (editorId?: string, btnId?: string) => Promise<void> | void;
  inicializarSelectorIdiomaDictado?: (valorInicial?: string | null) => void;
  toggleMenuIANota?: (tipo?: 'rapida' | 'general') => void;
  ejecutarAccionIANota?: (
    accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom',
    editorId: string,
    tituloId?: string
  ) => Promise<boolean> | void;
  enviarNotaRapidaAIA?: () => Promise<boolean> | void;
  abrirDiccionario?: () => void | Promise<void>;
  cerrarDiccionario?: () => void;
  obtenerDiccionarioConsolidado?: () => Record<string, string>;
  abrirRenombrarSeccionActual?: () => Promise<void> | void;
  eliminarSeccionDesdeMenu?: () => Promise<void> | void;
  renombrarSeccion?: (viejo: string, nuevo: string) => Promise<void> | void;
  ['cambiarPestañaDiccionario']?: (nombreSec: string) => void;
  toggleSeccion?: (nombre: string, estado: boolean) => Promise<void> | void;
  crearSeccion?: () => Promise<void> | void;
  toggleTerminoIndividual?: (sigla: string, estado: boolean) => Promise<void> | void;
  agregarTermino?: () => Promise<void> | void;
  eliminarSeccion?: (nombre: string) => Promise<void> | void;
  moverTerminoABloque?: (sigla: string, destino: string) => Promise<void> | void;
  borrarTermino?: (sigla: string) => Promise<void> | void;
  filtrarTerminosUI?: () => void;
  abrirDiccionarioConPalabra?: (palabra: string) => void | Promise<void>;
  prepararEdicion?: (sigla: string) => void;
  renderizarSidebar?: () => void;
  renderizarTerminos?: () => void;
  guardarOrdenTrasDeslizamiento?: () => Promise<void> | void;
  modoEdicionDiccionario?: boolean;
  libroTeatro?: unknown;
  leyendo?: boolean;
  reiniciarLibroTeatro?: (rutaDoc?: string) => void;
  sincronizarVocesLibroTeatro?: () => void;
  compilarLibroTeatroPagina?: (numPagina: number, oracionesPag?: unknown) => unknown;
  obtenerIntervencionesLibroTeatro?: (
    pagIni?: number | null,
    pagFin?: number | null
  ) => unknown[];
  reproducirDesdeLibroTeatro?: (numPagina: number, indiceOrac?: number) => Promise<void>;
  seleccionarObraTeatro?: (nombre: string) => void;
  crearObraTeatro?: () => Promise<void>;
  eliminarObraTeatro?: (nombre: string) => Promise<void>;
  agregarActor?: () => Promise<void>;
  toggleActorIndividual?: (personaje: string, estado: boolean) => Promise<void>;
  borrarActor?: (personaje: string) => Promise<void>;
  reordenarActoresTeatro?: (origen: string, destino: string, antes: boolean) => void;
  guardarOrdenActoresTeatro?: () => Promise<void>;
  filtrarVocesTeatroClon?: () => void;
  abrirTeatro?: () => void | Promise<void>;
  cerrarTeatro?: () => void;
  prepararEdicionActor?: (personaje: string) => void;
  cargarIdiomasTeatro?: () => void;
  sincronizarIndicadorTeatroZen?: () => void;
  mostrarAvisoModoTeatro?: () => void;
  vocesPython?: unknown[];
  llenarTodosLosSelectores?: () => void;
  actualizarListaVocesUI?: () => void;
  modoSalidaIA?: string;
  cambiarProveedorIA?: (proveedor?: string) => boolean | void;
  validarProveedorIA?: (selectEl: HTMLSelectElement) => boolean;
  cambiarModoSalidaIA?: (nuevoModo: string) => void;
  actualizarApiKeyProveedorActual?: (val: string) => void;
  actualizarModeloCloudActual?: (val: string) => Promise<void> | void;
  refrescarModelosProveedorActual?: (notificarUsuario?: boolean) => Promise<void>;
  abrirConsolaProveedorActual?: () => void;
  toggleVisibilidadApiKey?: () => void;
  probarConexionCloudIA?: () => Promise<void>;
  actualizarGaugeTokensUI?: (forzarSyncAPI?: boolean) => Promise<void>;
  verificarEstadoIA?: () => Promise<void>;
  indexarDocumentoActualIA?: () => Promise<void>;
  indexarDocumentoActual?: () => Promise<void>;
  conectarOIniciarOllama?: () => Promise<void>;
  iniciarOllamaDesdeUI?: () => Promise<void>;
  cerrarModalIA?: () => void;
  cambiarTabIA?: (tabId: string) => void;
  actualizarBadgeEstadoIA?: (proveedor: string) => void;
  _liraSnippetsMap?: Record<string, string>;
  _liraSnippetSeq?: number;
  _iaToastTimer?: ReturnType<typeof setTimeout>;
  resaltadoBusqueda?: unknown;
  resaltadoBBox?: unknown;
  resaltadoPagina?: unknown;
  liraAIAudioState?: unknown;
  _liraTextosMap?: Record<string, string>;
  misAtajos?: AtajosMapa;
  modoPrivacidadEstricta?: boolean;
  precargaHojas?: number;
  vozIntencionUsuario?: string;
  vozPredeterminada?: string;
  _cancelarCapturaAtajo?: (() => void) | null;
  abrirConfiguracion?: () => void;
  cerrarConfiguracion?: () => void;
  cambiarTabConfig?: (event: Event | null, tabId: string) => void;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  toggleModoPrivacidad?: (activo: boolean) => boolean;
  notificarBloqueoPrivacidad?: (accion: string) => void;
  validarCambioMotorTraduccion?: (selectEl: HTMLSelectElement) => boolean;
  actualizarVisibilidadPrecargaHojas?: () => void;
  validarPretraduccionRed?: (checkboxEl: HTMLInputElement) => boolean;
  renderizarAtajos?: () => void;
  activarEscucha?: (boton: HTMLButtonElement, accion: string) => void;
  formatearTecla?: (combo: string) => string;
  restablecerAtajosBase?: () => Promise<boolean>;
  cambiarIdiomaUI?: (codigo: string) => void;
  establecerPrecargaHojas?: (valor: number | string) => number;
  abrirLegalExterno?: (nombreArchivo: string, forzarExterno?: boolean) => void;
  abrirTutorial?: (
    pasoInicial?: number,
    opciones?: { auto?: boolean; desdeSelectorIdioma?: boolean }
  ) => void;
  nivelZoomPDF?: number;
  perfilEqPiperActivo?: string;
  restablecerAudioBase?: () => Promise<boolean>;
  sincronizarConfigTabsDesdeAjustes?: (ajustes: AjustesLectura) => void;
  actualizarVisibilidadEqPiperPersonalizado?: () => void;
  subtituloPalabrasActuales?: HTMLSpanElement[];
  ultimoIdxSubtituloKaraoke?: number;
  masterGain?: AudioNode | null;
  webkitAudioContext?: typeof AudioContext;
  _alphaLayoutIA?: number;
  LIRA_I18N?: MapaDiccionariosI18n;
  currentLanguage?: CodigoIdioma;
  t?: (key: string, fallbackOrParams?: string | ParametrosI18n, params?: ParametrosI18n) => string;
  liraI18n?: (key: string, fallbackOrParams?: string | ParametrosI18n, params?: ParametrosI18n) => string;
  translateDynamicText?: (key: string, fallbackOrParams?: string | ParametrosI18n, params?: ParametrosI18n) => string;
  toggleIdioma?: () => void;
  toggleIdiomaDrop?: (nuevoIdioma: string) => void;
  applyTranslations?: (root?: ParentNode) => void;
  getCurrentLanguage?: () => CodigoIdioma;
  liraAlert?: (msg: string, icono?: string, iconoTercerArg?: string) => Promise<unknown> | void;
  liraConfirm?: (msg: string, icono?: string) => Promise<boolean> | boolean;
  liraPrompt?: (msg: string, valorPorDefecto?: string, icono?: string) => Promise<string | null> | string | null;
  mostrarToast?: (mensaje: string, icono?: string, duracionMs?: number) => void;
  mostrarToastLira?: (mensaje: string, icono?: string, duracionMs?: number) => void;
  ICONOS_DIALOGO_SVG?: Record<string, string>;
  obtenerIconoDialogoSVG?: (iconoOClave?: string, extraClass?: string) => string;
  limpiarTextoEmoji?: (texto: string) => ResultadoEmojiLimpio;
  escapeHtml?: (str: unknown) => string;
}

export interface PuenteTiendaOllamaCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
}

export interface PuenteNotaRapidaCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  guardar: () => Promise<boolean> | void;
}

export interface PuenteNotasDictadoIACallbacks {
  toggleDictado: (editorId?: string, btnId?: string) => Promise<void>;
  inicializarIdiomaDictado: (valorInicial?: string | null) => void;
  toggleMenuIA: (tipo?: 'rapida' | 'general') => void;
  ejecutarAccionIA: (
    accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom',
    editorId: string,
    tituloId?: string
  ) => Promise<boolean>;
  enviarNotaRapidaAIA: () => Promise<boolean>;
}

export interface PuenteModalNotasCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  cargar: () => Promise<void>;
  crearNueva: () => void;
  guardar: () => Promise<boolean>;
  eliminar: () => Promise<boolean>;
  filtrarModo: (modo: string) => void;
  filtrarClasif: (clasif: string) => void;
  buscar: (valor: string) => void;
  abrirCarpeta: () => Promise<void>;
  cambiarCarpeta: () => Promise<boolean>;
  aplicarFormato: (cmd: string, val?: string | null, editorId?: string) => void;
  seleccionar: (nota: unknown) => void;
  sincronizarLista: (lista: unknown[]) => void;
}

export interface PuenteDiccionarioCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
  obtenerConsolidado: () => Record<string, string>;
  abrirRenombrarActual: () => Promise<void>;
  eliminarDesdeMenu: () => Promise<void>;
  renombrarSeccion: (viejo: string, nuevo: string) => Promise<void>;
  cambiarPestana: (nombreSec: string) => void;
  toggleSeccion: (nombre: string, estado: boolean) => Promise<void>;
  crearSeccion: () => Promise<void>;
  toggleTermino: (sigla: string, estado: boolean) => Promise<void>;
  agregarTermino: () => Promise<void>;
  eliminarSeccion: (nombre: string) => Promise<void>;
  moverTermino: (sigla: string, destino: string) => Promise<void>;
  borrarTermino: (sigla: string) => Promise<void>;
  filtrarTerminos: () => void;
  abrirConPalabra: (palabra: string) => void | Promise<void>;
  prepararEdicion: (sigla: string) => void;
  refrescarDesdeGlobal: () => void;
  guardarOrdenTerminos: () => Promise<void>;
}

export interface PuenteTeatroMotorCallbacks {
  reiniciarLibro: (rutaDoc?: string) => void;
  sincronizarVocesLibro: () => void;
  compilarLibroPagina: (numPagina: number, oracionesPag?: unknown) => unknown;
  obtenerIntervenciones: (pagIni?: number | null, pagFin?: number | null) => unknown[];
  reproducirDesdeLibro: (numPagina: number, indiceOrac?: number) => Promise<void>;
  seleccionarObra: (nombre: string) => void;
  crearObra: () => Promise<void>;
  eliminarObra: (nombre: string) => Promise<void>;
  agregarActor: () => Promise<void>;
  toggleActor: (personaje: string, estado: boolean) => Promise<void>;
  borrarActor: (personaje: string) => Promise<void>;
  reordenarActores: (origen: string, destino: string, antes: boolean) => void;
  guardarOrdenActores: () => Promise<void>;
  filtrarVocesClon: () => void;
}

export interface PuenteTeatroUiCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
  prepararEdicionActor: (personaje: string) => void;
  cargarIdiomas: () => void;
  sincronizarIndicadorZen: () => void;
  mostrarAvisoModoTeatro: () => void;
  renderizarSidebar: () => void;
  renderizarActores: () => void;
}

export interface PuenteLiraAIProveedoresCallbacks {
  cambiarProveedor: (proveedor?: string) => boolean | void;
  validarProveedor: (selectEl: HTMLSelectElement) => boolean;
  cambiarModoSalida: (nuevoModo: string) => void;
  actualizarApiKey: (val: string) => void;
  actualizarModeloCloud: (val: string) => Promise<void>;
  refrescarModelos: (notificarUsuario?: boolean) => Promise<void>;
  abrirConsolaProveedor: () => void;
  toggleVisibilidadApiKey: () => void;
  probarConexionCloud: () => Promise<void>;
  actualizarGaugeTokens: (forzarSyncAPI?: boolean) => Promise<void>;
  verificarEstado: () => Promise<void>;
  indexarDocumento: () => Promise<void>;
  conectarOIniciarOllama: () => Promise<void>;
  iniciarOllamaDesdeUI: () => Promise<void>;
  abrirModal: () => void;
  cerrarModal: () => void;
  cambiarTab: (tabId: string) => void;
  actualizarBadgeEstado: (proveedor: string) => void;
}

export interface PuenteLiraAIFuentesAudioCallbacks {
  toggleOpcionesSubrayadosUI: (mostrar: boolean) => void;
  toggleOpcionesNotasUI: (mostrar: boolean) => void;
  seleccionarTodosColoresSubrayados: (seleccionar?: boolean) => void;
  parsearRangoPaginas: (strRango: string) => Set<number> | null;
  clasificarColorHex: (hex: string) => string;
  obtenerConfigFuentesIA: () => unknown;
  actualizarEstadoFuentesUI: () => void;
  construirContextoFuentesParaIA: () => Promise<{
    contextoExtra: string;
    ignorarPdf: boolean;
  }>;
  registrarSnippetCitaIA: (texto: string) => string;
  liraNavegarYResaltarFuente: (
    pagina: number,
    textoSnippet: string,
    btnEl?: HTMLElement | null,
    paginaFin?: number | null
  ) => Promise<void>;
  mostrarToastLira: (mensaje: string, icono?: string) => void;
  ejecutarSolicitudIA: (tipo: string, promptCustom?: string | null) => Promise<void>;
  ejecutarSolicitudPersonalizada: () => void;
  liraIniciarLecturaSecuencial: (
    contenedorPrincipal: HTMLElement | null,
    bloqueInicialEl?: HTMLElement | null,
    btnId?: string | null,
    soloTextoSeleccion?: string | null
  ) => void;
  liraToggleLectura: (
    textoBruto: string,
    btnId: string,
    esSeleccion?: boolean,
    contenedorTarget?: HTMLElement | null
  ) => void;
  actualizarKaraokeIA: (
    tiempoAudioActual: number,
    pAudio?: Record<string, unknown> | null,
    pIdx?: number
  ) => void;
  liraDetenerLectura: () => void;
  liraToggleLecturaMensaje: (msgId: string) => void;
  liraCopiarTextoMensaje: (msgId: string) => void;
  copiarResultadoIA: () => void;
  escucharResultadoIA: () => void;
}

export interface PuenteLiraAIChatCallbacks {
  cargarHistorialChatDocumento: (docIdParam?: string | null) => Promise<void>;
  mostrarSaludoInicialChat: (nombreDoc?: string) => void;
  reiniciarChatIA: () => Promise<void>;
  enviarMensajeChatIA: (preguntaDirecta?: string | null) => Promise<void>;
  enviarSugerenciaChipIA: (clave: string) => Promise<void>;
  agregarMensajeUsuarioChat: (texto: string) => void;
  agregarMensajeAIChat: (textoMarkdown: string, fuentes?: FuenteCitaIA[]) => void;
  agregarMensajeLoadingChat: (id: string) => void;
  removerMensajeChat: (id: string) => void;
  toggleFuentesIA: (id: string) => void;
  autoAjustarTextarea: (textarea: HTMLTextAreaElement) => void;
  manejarKeydownChat: (event: KeyboardEvent) => void;
  formatearMarkdown: (texto: string, fuentes?: FuenteCitaIA[]) => string;
  construirHtmlCargandoIA: (claveI18n: string, fallback: string) => string;
  obtenerIdiomaUIActivoIA: () => string;
  recibirStreamIA: (destino: string, textoParcial: string) => void;
  cargarPromptsPersonalizados: () => Promise<void>;
  guardarPromptPersonalizado: () => Promise<void>;
  ejecutarPromptGuardado: (idx: number) => void;
  editarPromptGuardado: (idx: number) => void;
  eliminarPromptGuardado: (idx: number) => Promise<void>;
  importarResultadoIAANotas: () => Promise<void>;
  liraImportarMensajeANotas: (msgId: string) => Promise<void>;
}

export interface PuenteConfigBaseCallbacks {
  abrirConfiguracion: () => void;
  cerrarConfiguracion: () => void;
  cambiarTabConfig: (event: Event | null, tabId: string) => void;
  abrirConfiguracionEnTab: (tabId: string) => void;
  toggleModoPrivacidad: (activo: boolean) => boolean;
  notificarBloqueoPrivacidad: (accion: string) => void;
  validarCambioMotorTraduccion: (selectEl: HTMLSelectElement) => boolean;
  actualizarVisibilidadPrecargaHojas: () => void;
  validarPretraduccionRed: (checkboxEl: HTMLInputElement) => boolean;
  renderizarAtajos: () => void;
  activarEscucha: (boton: HTMLButtonElement, accion: string) => void;
  formatearTecla: (combo: string) => string;
  restablecerAtajosBase: () => Promise<boolean>;
  cambiarIdiomaUI: (codigo: string) => void;
  establecerPrecargaHojas: (valor: number | string) => number;
}

export interface PuenteConfigEstiloDuckingTradCallbacks {
  toggleDarkMode: (forzarActivo?: boolean | null, guardar?: boolean) => boolean;
  toggleVisibilidadElemento: (selector: string, isHidden: boolean) => void;
  toggleBotonKofi: (mostrar?: boolean) => boolean;
  aplicarZoomDinamico: (valor: number | string) => number;
  aplicarMargenDinamico: (valor: number | string) => number;
  aplicarRecorteDinamico: (valor: number | string) => number;
  obtenerLimitesVisiblesRecorte: () => LimitesVisiblesRecorte;
  restablecerEstiloBase: () => Promise<boolean>;
  sincronizarDuckingNivel: (valor: number | string) => number;
  actualizarIconoDuckingDinamico: (val: number | string) => void;
  aplicarVisibilidadDucking: () => boolean;
  toggleMenuTraduccion: (activo: boolean) => boolean;
  abrirConfiguracionTraduccion: () => void;
  actualizarVisibilidadBtnTraduccion: () => void;
  mostrarSubtituloTraduccion: (texto: string, origen?: string, destino?: string) => void;
  actualizarKaraokeSubtitulos: (
    tiempoAudioActual: number,
    pAudio?: SubtituloPalabraAudio | null,
    pIdx?: number
  ) => void;
  cerrarSubtituloTraduccion: () => void;
  limpiarSubtitulosTraduccion: () => void;
  aplicarSubtituloEspaciado: () => { lineHeight: string; wordGap: string };
  dispararPretraduccionEntorno: () => boolean;
  limpiarCacheTraduccionFrontend: () => Promise<boolean>;
}

export interface PuenteConfigTabsCallbacks {
  restablecerAudioBase: () => Promise<boolean>;
  sincronizarConfigTabsDesdeAjustes: (ajustes: AjustesLectura) => void;
  actualizarVisibilidadEqPiperPersonalizado: () => void;
}

export interface PuenteConfigVoiceLabCallbacks {
  actualizarEtiquetasBlendKokoro: () => void;
  probarMezclaKokoroLive: () => Promise<boolean>;
  guardarMezclaKokoroLive: () => Promise<boolean>;
  procesarArchivoMuestraAudio: (inputElement: HTMLInputElement | null) => Promise<boolean>;
  toggleGrabacionMuestraAudio: () => Promise<void>;
  eliminarMezclaKokoroLive: (blendId: string) => Promise<boolean>;
  cargarYRenderizarMezclasKokoroUI: () => Promise<unknown>;
  reproducirMuestraRapidaBlend: (
    keyEncoded: string,
    acentoEncoded: string,
    nombreEncoded: string,
    eqEncoded?: string
  ) => Promise<boolean>;
  reproducirMuestraPCM: (pcmBase64: string, sampleRate?: number, perfilEq?: string) => void;
  procesarArchivoClonPocket: (inputElement: HTMLInputElement | null) => Promise<boolean>;
  toggleGrabacionClonPocket: () => Promise<void>;
  cargarYRenderizarClonesPocketUI: () => Promise<unknown>;
  probarMuestraClonPocket: (idEncoded: string, nombreEncoded: string) => Promise<boolean>;
  eliminarClonPocketLive: (voiceId: string) => Promise<boolean>;
}

export interface LegacyConfigProveedoresSync {
  proveedorActivo: string;
  keys: Record<string, string>;
  modelos: Record<string, string>;
}

export interface LegacyEstadoIASync {
  ollamaOnline: boolean;
  modelosChat: string[];
  modelosEmbed: string[];
  modeloChatSeleccionado: string;
  modeloEmbedSeleccionado: string;
  documentoIndexado: boolean;
  totalChunks: number;
  enProceso: boolean;
}
