/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import type { AtajosMapa, EstadoTutorial, RpcStatusResponse } from '../../types/bridge';
import type {
  DatosAbreviaturasIdioma,
  DatosCalibracionIdioma,
  DatosExtraccionIdioma,
  DatosIaIdioma,
  DatosPaso4Idioma,
  DatosTeatroIdioma,
  DatosTraduccionIdioma,
} from './datosTypes';

export type {
  DatosAbreviaturasIdioma,
  DatosCalibracionIdioma,
  DatosExtraccionIdioma,
  DatosIaIdioma,
  DatosPaso4Idioma,
  DatosTeatroIdioma,
  DatosTraduccionIdioma,
} from './datosTypes';

export interface BotonDemoExtraTour {
  texto?: string;
  getTexto?: () => string;
  accion: () => void;
}

export type PosicionCardTour =
  | 'top-left'
  | 'top-right'
  | 'bottom-center'
  | 'center'
  | 'right-panel'
  | 'left-panel'
  | 'below-offset'
  | 'above-right'
  | 'below-left'
  | 'adaptable-paso-1'
  | 'adaptable-paso-2'
  | string;

export type AnimacionTourId =
  | 'anim-que-es-liraloud'
  | 'anim-filtros-escenarios'
  | 'anim-modos-escenarios'
  | 'anim-modelos-nube-local'
  | 'anim-modelos-voz'
  | 'anim-modos-lectura'
  | 'anim-tienda-recorrido'
  | 'anim-eq-ducking'
  | 'anim-tienda-clonacion'
  | 'anim-auto-layout-clic-derecho'
  | 'anim-margenes-auto'
  | 'anim-m4-abreviaturas-intro'
  | 'anim-m4-teatro-modos'
  | 'anim-m5-ia-motores'
  | 'anim-m5-trad-motores'
  | 'anim-m5-trad-documento'
  | 'anim-m6-extraccion-intro'
  | 'anim-m6-recorte-drag'
  | 'anim-m6-notas-flujo'
  | 'anim-m7-ocr-escaneo'
  | 'anim-m7-ocr-modos'
  | 'anim-m7-exportar-audio-pdf'
  | 'anim-m9-temas-colores'
  | 'anim-m9-resaltado-palabras'
  | 'anim-modo-zen'
  | 'anim-estilo-preferencias'
  | 'anim-ocr-audiolibro'
  | 'anim-m8-comic-porque'
  | 'anim-m8-comic-direccion'
  | 'anim-comic-vinietas'
  | 'anim-comic-teatro';

export interface OpcionesKeyboardHint {
  teclas?: string[];
  conMouse?: 'izquierdo' | 'derecho' | null;
}

export type FormatoSubmoduloTour = 'practica' | 'animacion' | 'mixto';

export type BootstrapSubmoduloTour =
  | 'ninguno'
  | 'lanzador'
  | 'demo_texto'
  | 'demo_limites'
  | 'demo_diccionario'
  | 'demo_teatro'
  | 'demo_teatro_brocha'
  | 'demo_ia'
  | 'demo_traduccion'
  | 'demo_extraccion'
  | 'demo_notas'
  | 'config_audio'
  | 'config_estilo'
  | 'demo_comic';

export type ModoEjecucionTutorial = 'lineal' | 'modulo' | 'submodulo' | 'completo';

export interface SubmoduloTutorialDef {
  id: string;
  moduloId: string;
  codigo: string;
  tituloKey: string;
  tituloFallback: string;
  descKey: string;
  descFallback: string;
  formato: FormatoSubmoduloTour;
  pasoIds: string[];
  bootstrap: BootstrapSubmoduloTour;
}

export interface ModuloTutorialDef {
  id: string;
  numero: number;
  icono: string;
  tituloKey: string;
  tituloFallback: string;
  descKey: string;
  descFallback: string;
  submodulos: SubmoduloTutorialDef[];
}

export interface ProgresoTutorialData {
  completado: boolean;
  modulos_completados: string[];
  submodulos_completados: string[];
}

export interface ResumenProgresoTutorial {
  modulosCompletados: number;
  totalModulos: number;
  submodulosCompletados: number;
  totalSubmodulos: number;
  porcentaje: number;
  siguienteModuloRecomendadoId: string;
}

export interface StoryboardCueDef {
  id: string;
  palabraClave: string;
  adelantoPct?: number;
  fallbackPct?: number;
}

export interface PasoTour {
  id: string;
  titulo?: string;
  getTitulo?: () => string;
  instruccion?: string;
  getInstruccion?: () => string;
  detalleExtra?: string;
  getDetalleExtra?: () => string;
  locucion?: string;
  getLocucion?: () => string;
  animacionId?: AnimacionTourId;
  storyboardCues?: StoryboardCueDef[];
  onCueChange?: (cueId: string) => void;
  targetSelector?: string;
  getTargets?: () => Array<HTMLElement | null | undefined>;
  posicion?: PosicionCardTour | (() => PosicionCardTour);
  sinSpotlightAnim?: boolean | (() => boolean);
  autoAvanzarTrasLectura?: boolean | (() => boolean);
  botonDemoExtra?: BotonDemoExtraTour;
  accionCondicional?: (siguiente: () => void) => void;
}

export interface GuiaCorteVTutorial {
  min: number;
  max: number;
  centro: number;
  texto?: string;
}

export interface GuiaLimiteHTutorial {
  min: number;
  max: number;
  xMin?: number;
  xMax?: number;
  texto?: string;
}

export interface GuiaZonaExcluidaTutorial {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  texto?: string;
}

export interface DemoSubrayadoTutorial {
  id: string;
  texto: string;
  color: string;
  pagina: number;
}

export interface DemoCapturaTutorial {
  id: string;
  titulo: string;
  data_url: string;
  img_src: string;
  pagina: number;
  fecha: string;
}

export interface OpcionesAbrirTutorial {
  auto?: boolean;
  desdeSelectorIdioma?: boolean;
  saltarHub?: boolean;
  abrirHub?: boolean;
  moduloId?: string;
  submoduloId?: string;
}

export interface PalabraDemoTutorial {
  texto: string;
  bbox: [number, number, number, number];
}

export interface OracionDemoTutorial {
  texto: string;
  rects: Array<[number, number, number, number]>;
  indice_global: number;
  palabras: PalabraDemoTutorial[];
}

export interface DatosPaginaDemoTutorial {
  ancho_img: number;
  alto_img: number;
  ancho_pagina_pdf: number;
  alto_pagina_pdf: number;
  factor_zoom: number;
  palabras: PalabraDemoTutorial[];
  lineas: Array<{ palabras: PalabraDemoTutorial[] }>;
  oraciones: OracionDemoTutorial[];
  imagen: string;
}

export interface NotaDemoTutorial {
  id: string;
  titulo: string;
  contenido: string;
  pagina?: number;
  clasificacion?: string;
  fecha?: string;
  fecha_modificacion?: string;
  ruta_absoluta?: string;
}

export interface EntradaTeatroDemo {
  active?: boolean;
  actors?: Record<string, { voz: string; on: boolean }>;
}

export interface EntradaDiccionarioDemo {
  active?: boolean;
  terms?: Record<string, { val: string; on: boolean }>;
}

export interface TutorialEstadoLegacyParcial {
  tutorialCompletado?: boolean;
  tutorialActivo?: boolean;
  tutorialPasoActual?: number;
  tutorialAudioMuteado?: boolean;
  tutorialBloquearEspacio?: boolean;
  tutorialRenderToken?: number;
  _soloLecturaPrevioTutorial?: boolean;
  _tourPrevIdiomaVal?: string;
  _tourPrevIdiomaTxt?: string;
  _tourPrevVozVal?: string;
  _tourPrevVozTxt?: string;
  tutorialGuiaCorteV?: GuiaCorteVTutorial | null;
  tutorialGuiaLimiteH?: GuiaLimiteHTutorial | null;
  tutorialGuiaZonaExcluida?: GuiaZonaExcluidaTutorial | null;
  demoSubrayadosTutorial?: DemoSubrayadoTutorial[];
  demoCapturasTutorial?: DemoCapturaTutorial[];
  onTrazoSubrayadoTutorial?: ((color: string) => void) | null;
  onColorSubrayadorCambiado?: ((color: string) => void) | null;
  onRecorteVisualTutorial?: ((dataUrl: string) => void) | null;
  datosPagina?: DatosPaginaDemoTutorial;
  cortesV?: number[];
  limitesH?: Record<string, [number, number]>;
  zonasExcluidas?: Array<number[] | Record<string, unknown>>;
  dbTeatro?: Record<string, EntradaTeatroDemo>;
  obraActualTeatro?: string;
  dbDiccionario?: Record<string, EntradaDiccionarioDemo>;
  seccionActual?: string;
  notasLista?: NotaDemoTutorial[];
  modoTeatroActivo?: boolean;
  modoSoloLecturaActivo?: boolean;
  leyendo?: boolean;
  isPlayingPiper?: boolean;
  palabraKaraoke?: unknown;
  currentReadingSession?: number;
  cargarDocumentoEjemploTutorial?: () => void;
  cacheTraduccionesJS?: Map<string, { texto_traducido: string; origen_detectado: string }>;
  _tutorialAudioEl?: HTMLAudioElement | null;
  _tutorialActiveUtterance?: SpeechSynthesisUtterance | null;
}

export interface TutorialBridgeCallbacks {
  CALIBRACION_POR_IDIOMA: Record<string, DatosCalibracionIdioma>;
  DEMO_PASO4_POR_IDIOMA: Record<string, DatosPaso4Idioma>;
  DEMO_ABREVIATURAS_POR_IDIOMA: Record<string, DatosAbreviaturasIdioma>;
  DEMO_TEATRO_POR_IDIOMA: Record<string, DatosTeatroIdioma>;
  DEMO_IA_POR_IDIOMA: Record<string, DatosIaIdioma>;
  DEMO_TRADUCCION_POR_IDIOMA: Record<string, DatosTraduccionIdioma>;
  DEMO_EXTRACCION_POR_IDIOMA: Record<string, DatosExtraccionIdioma>;
  PASOS_LECTURA: PasoTour[];
  PASOS_HERRAMIENTAS: PasoTour[];
  PASOS_HERR_OCR_CONFIG: PasoTour[];
  PASOS_TOUR_GUI: PasoTour[];
  obtenerAtajoAgregarLimite: () => string;
  teclasDelAtajo: (combo?: string) => string[];
  atajoLegibleAgregarLimite: () => string;
  aplicarAtajoEnTexto: (txt: string) => string;
  comboDesdeEvento: (e: KeyboardEvent) => string;
  detectarIdiomaTutorialActivo: () => string;
  getTourText: (key: string, defaultEs: string, vars?: Record<string, unknown> | null) => string;
  detenerAudioTutorial: () => void;
  toggleAudioTutorial: () => void;
  repetirAudioTutorial: () => void;
  narrarPasoTutorial: (textoHTML: string, autoAvanzar?: boolean) => Promise<void>;
  obtenerParVocesTeatroTutorial: (langIso?: string) => { vozNarrador: string; vozPersonaje: string };
  asegurarEstadoTeatroTutorial: (incluirActorEjemplo?: boolean, eliminarActorEjemplo?: boolean) => void;
  asegurarEstadoDiccionarioTutorial: (activarEjemplo?: boolean, eliminarEjemplo?: boolean) => void;
  configurarOracionDemoAbreviaturas: (expandirEjemplo?: boolean) => void;
  cargarTextoDemoEnVisor: (textoOpcional?: string | null, tituloOpcional?: string | null, subtituloOpcional?: string | null) => void;
  cargarDemoPaso4Limites: (fase?: 'columnas' | 'horizontales' | 'excluir') => void;
  cargarDemoAbreviaturas: () => void;
  cargarDemoTeatro: () => void;
  generarMiniaturaDiagramaDemo: () => string;
  generarImagenBase64Demo: (ancho: number, alto: number, lineasTexto: Array<{ texto: string; x: number; y: number; color?: string; font?: string }>) => string;
  activarMocksTutorialExtraccion: () => void;
  desactivarMocksTutorialExtraccion: () => void;
  cargarDemoExtraccion: (subAzul?: boolean, subRosa?: boolean) => void;
  simularSubrayadoDemo: (color: string, siguiente?: () => void) => void;
  simularCapturaDemo: (siguiente?: () => void, customDataUrl?: string) => void;
  configurarTraduccionTutorial: (activa?: boolean, origen?: string, destino?: string, modo?: string) => void;
  cargarDemoTraduccion: () => void;
  setTimeoutTutorial: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  limpiarTimeoutsTutorial: () => void;
  sincronizarSpotlightPaso1: () => void;
  asegurarModalConfigAbiertoEnTab: (tabId?: string) => void;
  quitarResaltadoTour: () => void;
  posicionarMouseHintEnElemento: (el: HTMLElement | null, textoBadge?: string | null, tipoClick?: 'izquierdo' | 'derecho') => void;
  posicionarMouseHintEnCoordenadas: (pdfX: number, pdfY: number, textoBadge?: string | null, tipoClick?: 'izquierdo' | 'derecho') => void;
  posicionarMouseHintPaso3: (palabraBuscar?: string, textoBadge?: string | null, tipoClick?: 'izquierdo' | 'derecho') => void;
  posicionarKeyboardHint: (
    pdfX?: number,
    pdfY?: number,
    textoBadge?: string | null,
    onClickCallback?: (() => void) | null,
    opciones?: OpcionesKeyboardHint
  ) => void;
  removerKeyboardHint: () => void;
  removerMouseHintPaso3: () => void;
  mostrarSelectorIdiomaInicial: () => void;
  abrirTutorial: (pasoInicial?: number, opciones?: OpcionesAbrirTutorial) => void;
  cerrarTutorial: (completado?: boolean) => Promise<void>;
  finalizarTutorial: (completado?: boolean) => Promise<void>;
  saltarTutorial: () => Promise<void>;
  renderizarPasoTour: () => void;
  _renderizarTituloTour: (titleEl: HTMLElement | null, tituloRaw: string, defaultClave?: string) => void;
  _actualizarBotonAudioTour: (btnAudio: HTMLElement | null) => void;
  avanzarPasoTutorial: () => void;
  retrocederPasoTutorial: () => void;
  limpiarListenersCondicionales: () => void;
  _posicionarCardTour: (card: HTMLElement | null, paso: PasoTour | null, targetEl: HTMLElement | null) => void;
  cargarDocumentoEjemploTutorial?: () => void;
}

export interface TutorialHostWindowView {
  currentLanguage?: string;
  misAtajos?: AtajosMapa;
  t?: (key: string, defaultEs?: string) => string;
  translateDynamicText?: (key: string) => string;
  limpiarTextoEmoji?: (txt: string) => { clave: string | null; texto: string };
  obtenerIconoDialogoSVG?: (clave: string, cls?: string) => string;
  escapeHtml?: (s: string) => string;
  liraConfirm?: (msg: string, icono?: string) => Promise<boolean>;
  toggleIdiomaDrop?: (code: string) => void;
  sincronizarVozConIdiomaUI?: (code: string) => void;
  esModoPrivacidadEstrictaActivo?: () => boolean;
  dibujar?: () => void;
  leyendo?: boolean;
  isPlayingPiper?: boolean;
  palabraKaraoke?: unknown;
  currentReadingSession?: number;
  modoSoloLecturaActivo?: boolean;
  modoTeatroActivo?: boolean;
  modoSubrayadorActivo?: boolean;
  modoRecorteActivo?: boolean;
  colorSubrayadorActual?: string;
  toggleModoSoloLectura?: (activar?: boolean, silencioso?: boolean) => void;
  toggleModoTeatroGlobal?: (activar?: boolean) => void;
  toggleModoSubrayador?: (activar?: boolean) => void;
  toggleModoRecorteExtraccion?: (activar?: boolean) => void;
  setSubrayadoColor?: (hex: string) => void;
  mostrarPanelSubrayados?: () => void;
  cerrarPanelSubrayados?: () => void;
  appendExtractedText?: (texto: string, color: string, id: string, pagina: number) => void;
  actualizarContadoresExtraccion?: (subCount: number, capCount: number) => void;
  renderizarTarjetaCaptura?: (cap: DemoCapturaTutorial, container: HTMLElement) => void;
  limpiarSubtitulosTraduccion?: () => void;
  cacheTraduccionesJS?: Map<string, { texto_traducido: string; origen_detectado: string }>;
  abrirDiccionario?: () => void;
  cerrarDiccionario?: () => void;
  renderizarTerminos?: () => void;
  renderizarSidebar?: () => void;
  abrirTeatro?: () => void;
  cerrarTeatro?: () => void;
  cargarIdiomasTeatro?: () => void;
  filtrarVocesTeatroClon?: () => void;
  renderizarSidebarTeatro?: () => void;
  renderizarActores?: () => void;
  abrirModalIA?: () => void;
  cerrarModalIA?: () => void;
  cambiarTabIA?: (tab: string) => void;
  abrirConfiguracion?: () => void;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  abrirPanelNotaRapida?: () => void;
  cerrarPanelNotaRapida?: () => void;
  togglePanelNotaRapida?: () => void;
  abrirModalNotas?: () => void;
  cerrarModalNotas?: () => void;
  toggleModalNotas?: () => void;
  renderizarListaNotas?: () => void;
  seleccionarNota?: (nota: NotaDemoTutorial) => void;
  abrirModalDescarga?: () => void;
  cerrarModalDescarga?: () => void;
  agregarCorteV?: (pos?: number) => void;
  inicializarLimitesH?: () => void;
  toggleZenMenu?: (cerrar?: boolean) => void;
  abrirComboLive?: (tipo: string) => void;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  rutaPDFActual?: string | null;
  indiceOracion?: number;
  empezarDesdePalabra?: (idxOracion: number, idxPalabra?: number) => void;
  detenerLectura?: (silencioso?: boolean) => void;
  leerOracion?: (idx?: number) => void;
  togglePlayPause?: () => void;
  cargarDocumentoEjemploTutorial?: () => void;
  safeCheck?: (id: string, val: boolean) => void;
  safeUI?: (id: string, val: string) => void;
  guardarTodosAjustes?: (silencioso?: boolean) => Promise<void>;
  datosPagina?: DatosPaginaDemoTutorial;
  cortesV?: number[];
  limitesH?: Record<string, [number, number]>;
  zonasExcluidas?: Array<number[] | Record<string, unknown>>;
  dbTeatro?: Record<string, EntradaTeatroDemo>;
  obraActualTeatro?: string;
  dbDiccionario?: Record<string, EntradaDiccionarioDemo>;
  seccionActual?: string;
  notasLista?: NotaDemoTutorial[];
  tutorialCompletado?: boolean;
  tutorialActivo?: boolean;
  tutorialPasoActual?: number;
  tutorialAudioMuteado?: boolean;
  tutorialRenderToken?: number;
  _soloLecturaPrevioTutorial?: boolean;
  _tourPrevIdiomaVal?: string;
  _tourPrevIdiomaTxt?: string;
  _tourPrevVozVal?: string;
  _tourPrevVozTxt?: string;
  demoSubrayadosTutorial?: DemoSubrayadoTutorial[];
  demoCapturasTutorial?: DemoCapturaTutorial[];
  _tutorialAudioEl?: HTMLAudioElement | null;
  _tutorialActiveUtterance?: SpeechSynthesisUtterance | null;
  eel?: {
    cargar_estado_tutorial?: () => () => Promise<EstadoTutorial>;
    guardar_estado_tutorial?: (completado?: boolean) => () => Promise<RpcStatusResponse | boolean>;
    limpiar_cache_audio_tutorial?: (idioma?: string | null) => () => Promise<RpcStatusResponse | void>;
    sintetizar_audio_tutorial?: (
      texto: string,
      voz: string,
      idioma: string
    ) => () => Promise<{ ok?: boolean; audio_b64?: string; mime?: string }>;
    guardar_diccionario?: (db: unknown) => () => Promise<unknown>;
    guardar_diccionario_teatro?: (db: unknown) => () => Promise<unknown>;
    limpiar_pasteleria?: () => () => Promise<unknown>;
    obtener_todos_subrayados?: (ruta?: string) => () => Promise<{ success: boolean; subrayados: DemoSubrayadoTutorial[] }>;
    obtener_capturas_libro?: (ruta?: string) => () => Promise<{ success: boolean; capturas: DemoCapturaTutorial[] }>;
    notas_listar?: (
      libro?: string,
      pag?: unknown,
      clasif?: unknown,
      q?: unknown
    ) => () => Promise<{ success: boolean; notas: NotaDemoTutorial[] }>;
    traducir_texto_backend?: (
      txt: string,
      orig: string,
      dest: string,
      mot: string
    ) => Promise<{ texto_traducido: string; origen_detectado: string }>;
  };
}
