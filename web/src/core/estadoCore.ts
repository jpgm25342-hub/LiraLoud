import { registrarEstadoCoreLegacy } from '../compat/tutorialBridge';
import {
  ALIASES_IDIOMAS,
  IDIOMAS_VOCES,
  MAPA_IDIOMAS,
  nombresAcciones,
  obtenerNombreIdioma,
  poblarSelectIdiomas,
} from './estadoCatalogos';
import type { EstadoCoreInicial } from './types';

function obtenerSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return window.speechSynthesis;
  }
  return null;
}

export function crearEstadoCoreInicial(): EstadoCoreInicial {
  return {
    paginaActual: 0,
    totalPaginas: 0,
    datosPagina: null,
    canvas: null,
    panel: null,
    ctx: null,
    piperQueueTimer: null,
    isPlayingPiper: false,
    audioCtx: null,
    resaltadoBusqueda: null,
    resaltadoBBox: null,
    readingSessionID: 0,
    palabraKaraoke: null,
    palabraHover: null,
    oracionActiva: null,
    indiceOracion: -1,
    leyendo: false,
    nextScheduleTime: 0,
    synth: obtenerSpeechSynthesis(),
    currentReadingSession: 0,
    contadorPalabrasOracion: 0,
    piperSetupTimeout: null,
    velocidadLectura: 1.0,
    pitchLectura: 1.0,
    pausaPunto: 300,
    tamanoLetraActual: 14,
    nivelZoomPDF: 1.0,
    activeAudioSources: [],
    ajustesInicialesCargados: false,
    vocesPython: [],
    vocesSistema: [],
    vocesFavoritas: [],
    vozPredeterminada: '',
    volumenPorcentaje: 100,
    gainNode: null,
    cortesV: [],
    limitesH: {},
    zonasExcluidas: [],
    arrastre: { tipo: null, index: -1, colKey: null, cual: null },
    memoriaLayout: {},
    rutaPDFActual: '',
    dbDiccionario: {},
    seccionActual: null,
    misAtajos: {},
    timeoutGuardadoOrden: null,
    bloqueoCambioPagina: false,
    obraActualTeatro: null,
    dbTeatro: {},
    libroTeatro: { rutaDoc: '', obra: null, intervenciones: [], personajes: {} },
    progresoVisualActual: 0,
    intervaloMicroAvance: null,
    duracionAudioAcumulada: 0,
    tiempoInicioRealAudio: 0,
    latenciaGlobalMs: 0,
    umbralVelBaja: 1.5,
    umbralVelAlta: 5.5,
    factorCompensacionBaja: 1.10,
    factorCompensacionAlta: 0.85,
    multiplicadorKaraoke: 1.0,
    partituraActual: [],
    requestID_Karaoke: null,
    ultimoMomentoInicioPiper: 0,
    nombresAcciones,
    MAPA_IDIOMAS,
    obtenerNombreIdioma,
    IDIOMAS_VOCES,
    ALIASES_IDIOMAS,
    poblarSelectIdiomas,
  };
}

export function inicializarEstadoCore(): EstadoCoreInicial {
  const canvas =
    typeof document !== 'undefined' ? document.getElementById('lienzo-pdf') : null;
  const ctx =
    typeof HTMLCanvasElement !== 'undefined' && canvas instanceof HTMLCanvasElement
      ? canvas.getContext('2d')
      : null;
  const estado: EstadoCoreInicial = {
    ...crearEstadoCoreInicial(),
    canvas,
    ctx,
    panel: canvas,
  };
  registrarEstadoCoreLegacy(estado, ['canvas', 'ctx', 'panel']);
  return estado;
}
