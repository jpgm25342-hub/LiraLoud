import type {
  AudioEstadoLegacyParcial,
  SoloLecturaEstadoLegacyParcial,
  VocesEstadoLegacyParcial,
} from './audioLegacyTypes';
import type { BootstrapEstadoLegacyParcial } from './bootstrapLegacyTypes';
import type { EditorTextoEstadoLegacyParcial } from './editorLegacyTypes';
import type { PdfEstadoLegacyParcial } from './pdfLegacyTypes';
import type { SubrayadorEstadoLegacyParcial } from './subrayadorLegacyTypes';
import type { UiControlesEstadoLegacyParcial } from './uiControlesLegacyTypes';
import type { VisorEstadoLegacyParcial } from './visorLegacyTypes';

export const PDF_LEGACY_SYNC_KEYS: ReadonlyArray<Exclude<keyof PdfEstadoLegacyParcial, '_alphaLayoutIA'>> = [
  'rutaPDFActual', 'paginaActual', 'totalPaginas', 'datosPagina', 'oracionActiva',
  'indiceOracion', 'memoriaLayout', 'cortesV', 'limitesH', 'zonasExcluidas',
  'bloqueoCambioPagina', 'tipoDocumento', 'corteVSeleccionado', 'autoContinuarLectura',
  '_preservarResaltadoEnSalto', 'resaltadoBusqueda', 'resaltadoBBox',
  'imagenCacheadaCanvas', 'imagenCacheadaSrc', '_liraSnippetsMap',
];

export const VISOR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof VisorEstadoLegacyParcial> = [
  'palabraHover', 'leyendo', 'arrastre', 'zonasExcluidas', 'zonaExcluidaHoverIndex',
  'hoverTacheZonaExcluida', 'arrastreZonaExcluida', 'isDraggingSubrayador', 'startIndexSubrayado',
  'currentIndexSubrayado', 'isRightClickErasing', 'handleJustClicked', 'creandoZonaExcluida',
  'zonaExcluidaTemp', 'puntoInicioZona', 'corteVSeleccionado', 'palabraContextual',
  'imagenCacheadaCanvas', 'imagenCacheadaSrc', 'memoriaLayout', 'cortesV', 'limitesH',
];

export const SUBRAYADOR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof SubrayadorEstadoLegacyParcial> = [
  'modoSubrayadorActivo', 'modoBorradorActivo', 'colorSubrayadorActual',
  'subrayadosTemporales', 'isDraggingSubrayador', 'startIndexSubrayado',
  'currentIndexSubrayado', 'isRightClickErasing', 'subrayadosPendientes',
];

export const EDITOR_LEGACY_SYNC_KEYS: ReadonlyArray<keyof EditorTextoEstadoLegacyParcial> = [
  'modoEditorTextoActivo', 'catalogoFuentesEditor',
];

export const AUDIO_LEGACY_SYNC_KEYS: ReadonlyArray<keyof AudioEstadoLegacyParcial> = [
  'audioCtx', 'gainNode', 'isPlayingPiper', 'piperQueueTimer', 'leyendo',
  'readingSessionID', 'currentReadingSession', 'nextScheduleTime',
  'ultimoMomentoInicioPiper', 'lastProcessedSID', 'piperSampleRate',
  'partituraActual', 'requestID_Karaoke', 'progresoFraccional', 'ultimoIdxAudio',
  'palabraKaraoke', 'palabraPausada', 'listaPalabrasActuales', 'activeAudioSources',
  'duracionAudioAcumulada', 'contadorPalabrasOracion', 'colaEsperaPalabras',
  'subtituloEsAudioDirecto', 'modoSoloLecturaActivo', '_karaokeAlignState',
  'cacheTraduccionesJS', 'promesasTraduccionJS', 'onPiperEndCallback',
  'piperSetupTimeout', 'timerAutoAvance', '_oracionRecortadaActivaIdx',
  'piperJsCompensacion', 'oracionActiva', 'indiceOracion',
  'autoContinuarLectura', 'vozActivaSnapshot', 'vozPredeterminada',
  'vozIntencionUsuario',
];

export const BOOTSTRAP_LEGACY_SYNC_KEYS: ReadonlyArray<keyof BootstrapEstadoLegacyParcial> = [
  'ajustesInicialesCargados', 'vocesPython', 'vocesFavoritas', 'vozPredeterminada',
  'dbDiccionario', 'seccionActual', 'dbTeatro', 'obraActualTeatro', 'misAtajos',
  'velocidadLectura', 'pitchLectura', 'pausaPunto', 'volumenPorcentaje', 'seguirTextoActivo',
  'nivelZoomPDF', 'tamanoLetraActual', 'tutorialCompletado', 'idiomaDictadoActual',
  'perfilEqPiperActivo', 'rutaNotasPersonalizada', 'filtroNotasModo', 'filtroNotasClasificacion',
  'precargaHojas', 'ollamaAutoSolicitud', 'progresoVisualActual', 'intervaloMicroAvance',
  'configProveedores', 'estadoIA',
];

export const SOLO_LECTURA_LEGACY_SYNC_KEYS: ReadonlyArray<keyof SoloLecturaEstadoLegacyParcial> = [
  'modoSoloLecturaActivo', '_preservarResaltadoEnSalto', 'paginaActual',
  'indiceOracion', 'palabraHover', 'tokenCargaActual', 'cortesV',
  'limitesH', 'zonasExcluidas', 'imagenCacheadaCanvas', 'imagenCacheadaSrc',
  'datosPagina', 'totalPaginas',
];

export const VOCES_LEGACY_SYNC_KEYS: ReadonlyArray<keyof VocesEstadoLegacyParcial> = [
  'vocesSistema', 'vocesFavoritas', 'vozPredeterminada', 'vozIntencionUsuario',
];

export const CONTROLES_LECTURA_SYNC_KEYS: ReadonlyArray<keyof UiControlesEstadoLegacyParcial> = [
  'velocidadLectura', 'pitchLectura', 'pausaPunto', 'volumenPorcentaje',
  'vozPredeterminada', 'vozActivaSnapshot', 'currentReadingSession',
  'seguirTextoActivo', 'isPlayingPiper', 'palabraKaraoke', 'palabraPausada',
  'leyendo', 'indiceOracion', 'oracionActiva', 'ultimoMomentoInicioPiper',
  'progresoFraccional', 'listaPalabrasActuales', 'lastProcessedSID',
  'duracionAudioAcumulada', 'nextScheduleTime', '_oracionRecortadaActivaIdx',
];
