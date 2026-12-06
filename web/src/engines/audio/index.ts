import { leerModoSoloLecturaAudioLegacy } from '../../compat/audioLegacyHelpers';
import {
  registrarPuenteAudioEngine,
  registrarPuenteGestorVocesCombos,
  registrarPuenteUiControles,
  sincronizarEstadoAudioLegacy,
} from '../../compat/tutorialBridge';
import {
  actConfig, aplicarCambiosLectura, buscarOracionPorGeometria, cambiarValorInput, cambiarVozLive,
  destruirControlesLectura, empezarDesdePalabra, llenarTodosLosSelectores, obtenerPalabrasDeOracion,
  restaurarOracionesRecortadas, sincronizarInput, sincronizarSlider,
} from './controlesLecturaEngine';
import {
  abrirLegalExterno, actualizarIconoMediaFondo, buscarEnPDF, destruirUiControles,
  inicializarUiControles, toggleMediaFondoPlayPause, toggleOpcionesSegmentacion,
  toggleSidebarIzquierda,
} from './uiControlesEngine';
import {
  abrirComboLive, abrirComboSelect, destruirCombosLive, filtrarComboLive,
  filtrarComboSelect, filtrarVocesPorIdiomaLive, guardarPreferenciaIdioma,
  inicializarCombosLive, seleccionarComboLive, seleccionarComboSelect,
} from './combosLiveEngine';
import {
  actualizarBotonEstrella, actualizarListaVocesUI, cargarVocesSistema,
  destruirGestorVoces, esModoPrivacidadEstrictaActivo, fijarVozPredeterminada,
  filtrarVocesPorIdioma, inicializarGestorVoces, poblarSelectVocesSimples,
  recolectarVocesDisponibles, sincronizarVozConIdiomaUI, togglePinVoz,
} from './gestorVocesEngine';
import { esVozOnlineRestringida } from './vocesPure';
import { destruirFiltrosLectura, inicializarFiltrosLectura } from './filtrosLecturaEngine';
import {
  initAudioContext,
  loopKaraokeAltaPrecision,
  procesarAudioRaw,
} from './dspAudioEngine';
import { cicloConsumoPiper } from './dspAudioPiper';
import {
  actualizarBotonPlayPause,
  copiarTexto,
  limpiarTexto,
  notificarBloqueoSoloLectura,
  toggleModoSoloLectura,
} from './karaokeControles';
import {
  destruirMotorKaraoke,
  detenerLectura,
  hablarTexto,
  iniciarLectura,
  pausarLectura,
  reproducirSecuencia,
  resolverPalabraKaraoke,
  toggleLectura,
  togglePlayPause,
} from './karaokeEngine';
import { obtenerTraduccionOptimizada } from './karaokeTraduccion';
import { inicializarSoloLecturaRapida } from './soloLecturaEngine';
import type {
  AudioEngineMountRefs,
  AudioKaraokeCallbacks,
  AudioKaraokeEngineAPI,
} from './types';

export type {
  AudioEngineMountRefs,
  AudioKaraokeCallbacks,
  AudioKaraokeEngineAPI,
  BandaFiltroDsp,
  ConfigCompresorDsp,
  ConfigTraduccionSecuencia,
  EstadoAlineacionKaraoke,
  LimitesHornoProactivo,
  OracionKaraoke,
  PalabraKaraokeVisual,
  PaqueteAudioObjeto,
  PaqueteAudioPiper,
  ParametrosEqPersonalizado,
  PartituraPalabra,
  PcmBufferDecodificado,
  PerfilDspConfig,
  ResultadoTraduccion,
} from './types';

export {
  calcularDelayFinFrasePiper,
  construirPerfilPiperPersonalizado,
  decodificarBase64APcmFloat32,
  PERFILES_DSP_KOKORO,
  PERFILES_DSP_PIPER,
  resolverPerfilDspActivo,
} from './dspAudioPure';

export {
  buscarPalabraKaraokeCJK,
  buscarPalabraKaraokeLatina,
  calcularLimitesHorno,
  calcularProgresoPalabraKaraoke,
  crearEstadoAlineacionKaraoke,
  esVozLocalSegura,
  normUnicodeKaraoke,
  resolverPalabraKaraokePure,
  sanitizarMotorTraduccionPrivacidad,
} from './karaokePure';

export {
  conectarCadenaDSP,
  conectarFuenteAudioConDSP,
  detenerAudioDsp,
  initAudioContext,
  loopKaraokeAltaPrecision,
  procesarAudioRaw,
} from './dspAudioEngine';

export {
  cicloConsumoPiper,
  enrutarPaquetePiper,
  manejarFinFrasePiper,
} from './dspAudioPiper';

export {
  alimentarHornoOracionFutura,
  cancelarTimersTraduccion,
  mostrarSubtituloSiCorresponde,
  obtenerTraduccionOptimizada,
  programarHornoProactivo,
  reproducirModoAprendizajeDual,
  reproducirModoSoloTraduccion,
} from './karaokeTraduccion';

export {
  actualizarBotonPlayPause,
  copiarTexto,
  limpiarTexto,
  notificarBloqueoSoloLectura,
  resolverVozSeguraParaLectura,
  toggleModoSoloLectura,
} from './karaokeControles';

export {
  detenerLectura,
  hablarTexto,
  iniciarLectura,
  manejarFinDePaginaLectura,
  pausarLectura,
  reproducirSecuencia,
  resolverPalabraKaraoke,
  toggleLectura,
  togglePlayPause,
} from './karaokeEngine';

export type { FlagsMascaraParentesis, PalabraMascaraInput, ReglaModalEsc, ResultadoMascaraParentesis } from './filtrosLecturaPure';
export { aplicarMascaraParentesisPure, MODALES_CIERRE_ESC, normalizarVolumenPorcentaje } from './filtrosLecturaPure';
export {
  actualizarFiltrosSnapshot, aplicarMascaraParentesis, cerrarModalesAbiertos, destruirFiltrosLectura,
  inicializarFiltrosLectura, obtenerEstadosFiltros, sincronizarIconosYTextosModales, sincronizarVolumen,
} from './filtrosLecturaEngine';
export type {
  DimensionesImagenSoloLectura, FlagsHerramientaSoloLectura, GeometriaPalabraSoloLectura, VistaRapidaSoloLecturaInput,
} from './soloLecturaPure';
export {
  calcularGeometriaPalabraSoloLectura, construirDatosPaginaSoloLectura, hayHerramientaEdicionActiva, normalizarPalabrasRapidas,
} from './soloLecturaPure';
export {
  actualizarEstadoInteractivoCapaSoloLectura, cargarPaginaSoloLecturaRapida, inicializarSoloLecturaRapida,
  limpiarCapaTextoSoloLectura, mostrarOverlayCargaAudio, sincronizarCapaTextoSoloLectura,
} from './soloLecturaEngine';
export type {
  OpcionesFiltrarCombo, OpcionesPoblarVocesSimples, SeleccionComboDetalle,
  VozDisponible, VozPythonItem, VozSistemaItem,
} from './vocesPure';
export {
  clasificarVozPython, clasificarVozSistema, coincideOpcionCombo, esVozOnlineRestringida,
  MAPA_IDIOMAS_LIVE_ALIAS, recolectarVocesDisponiblesPure, resolverCodigoIdiomaLive, vozCoincideConIdioma,
} from './vocesPure';
export {
  actualizarBotonEstrella, actualizarListaVocesUI, cargarVocesSistema, clonarOpcionesSelect,
  destruirGestorVoces, esModoPrivacidadEstrictaActivo, fijarVozPredeterminada, filtrarVocesPorIdioma,
  inicializarGestorVoces, poblarSelectVocesSimples, recolectarVocesDisponibles,
  sincronizarVozConIdiomaUI, togglePinVoz,
} from './gestorVocesEngine';
export {
  abrirComboLive, abrirComboSelect, destruirCombosLive, filtrarComboLive, filtrarComboSelect,
  filtrarVocesPorIdiomaLive, guardarPreferenciaIdioma, inicializarCombosLive,
  seleccionarComboLive, seleccionarComboSelect,
} from './combosLiveEngine';
export type { BBoxRect } from './lecturaManualPure';
export {
  acotarValorInput, buscarIndicePalabraEnOracionPure, buscarOracionPorGeometriaPure,
  calcularDeltaValorInput, centroBBox, obtenerPalabrasDeOracionPure,
  oracionContienePalabraCercana, puntoDentroDeRectsOracion,
} from './lecturaManualPure';
export {
  actConfig, aplicarCambiosLectura, buscarOracionPorGeometria, cambiarValorInput, cambiarVozLive,
  destruirControlesLectura, empezarDesdePalabra, llenarTodosLosSelectores, obtenerPalabrasDeOracion,
  restaurarOracionesRecortadas, sincronizarInput, sincronizarSlider,
} from './controlesLecturaEngine';
export {
  abrirLegalExterno, actualizarIconoMediaFondo, buscarEnPDF, destruirUiControles,
  inicializarUiControles, toggleMediaFondoPlayPause, toggleOpcionesSegmentacion,
  toggleSidebarIzquierda,
} from './uiControlesEngine';

let instanciaMotorAudioKaraoke: AudioKaraokeEngineAPI | null = null;

function leerRefsAudioDOM(): Partial<AudioEngineMountRefs> {
  if (typeof document === 'undefined') return {};
  return {
    btnPlay: document.getElementById('btn-play'),
    btnStop: document.getElementById('btn-stop'),
    btnSoloLectura: document.getElementById('btn-solo-lectura'),
    visorContainer: document.getElementById('visor-container'),
  };
}

function crearCallbacksAudioKaraoke(): AudioKaraokeCallbacks {
  return {
    initAudioContext,
    procesarAudioRaw,
    cicloConsumoPiper,
    loopKaraokeAltaPrecision,
    notificarBloqueoSoloLectura,
    toggleModoSoloLectura: (activo, silencioso = false) =>
      toggleModoSoloLectura(activo, silencioso, detenerLectura),
    hablarTexto,
    obtenerTraduccionOptimizada,
    reproducirSecuencia,
    togglePlayPause,
    actualizarBotonPlayPause,
    toggleLectura,
    iniciarLectura,
    pausarLectura,
    limpiarTexto,
    detenerLectura,
    resolverPalabraKaraoke,
    copiarTexto,
  };
}

export function crearMotorAudioKaraoke(): AudioKaraokeEngineAPI {
  let refs: AudioEngineMountRefs = {
    btnPlay: null,
    btnStop: null,
    btnSoloLectura: null,
    visorContainer: null,
  };

  function mount(nuevasRefs: Partial<AudioEngineMountRefs> = {}): void {
    refs = {
      btnPlay: nuevasRefs.btnPlay !== undefined ? nuevasRefs.btnPlay : refs.btnPlay,
      btnStop: nuevasRefs.btnStop !== undefined ? nuevasRefs.btnStop : refs.btnStop,
      btnSoloLectura:
        nuevasRefs.btnSoloLectura !== undefined ? nuevasRefs.btnSoloLectura : refs.btnSoloLectura,
      visorContainer:
        nuevasRefs.visorContainer !== undefined ? nuevasRefs.visorContainer : refs.visorContainer,
    };
  }

  function update(nuevasRefs: Partial<AudioEngineMountRefs> = {}): void {
    mount(nuevasRefs);
  }

  function destroy(): void {
    destruirMotorKaraoke();
    destruirFiltrosLectura();
    destruirGestorVoces();
    destruirCombosLive();
    destruirControlesLectura();
    destruirUiControles();
    refs = { btnPlay: null, btnStop: null, btnSoloLectura: null, visorContainer: null };
  }

  return {
    mount,
    update,
    destroy,
    dispose: destroy,
    callbacks: crearCallbacksAudioKaraoke(),
  };
}

export function inicializarMotorAudioKaraoke(): AudioKaraokeEngineAPI {
  if (instanciaMotorAudioKaraoke) {
    instanciaMotorAudioKaraoke.update(leerRefsAudioDOM());
    return instanciaMotorAudioKaraoke;
  }

  sincronizarEstadoAudioLegacy({
    lastProcessedSID: -1,
    modoSoloLecturaActivo: leerModoSoloLecturaAudioLegacy(),
    cacheTraduccionesJS: new Map(),
    promesasTraduccionJS: new Map(),
  });

  const motor = crearMotorAudioKaraoke();
  motor.mount(leerRefsAudioDOM());
  registrarPuenteAudioEngine(motor.callbacks);
  registrarPuenteGestorVocesCombos({
    togglePinVoz, abrirComboLive, filtrarComboLive, seleccionarComboLive,
    cargarVocesSistema, filtrarVocesPorIdioma, fijarVozPredeterminada,
    esModoPrivacidadEstrictaActivo, esVozOnlineRestringida, recolectarVocesDisponibles,
    poblarSelectVocesSimples, actualizarListaVocesUI, actualizarBotonEstrella,
    sincronizarVozConIdiomaUI, guardarPreferenciaIdioma, filtrarVocesPorIdiomaLive,
    abrirComboSelect, filtrarComboSelect, seleccionarComboSelect,
  });
  registrarPuenteUiControles({
    toggleMediaFondoPlayPause, buscarEnPDF, sincronizarSlider, sincronizarInput,
    toggleSidebarIzquierda, abrirLegalExterno, llenarTodosLosSelectores, cambiarVozLive,
    cambiarValorInput, aplicarCambiosLectura, actConfig, buscarOracionPorGeometria,
    obtenerPalabrasDeOracion, restaurarOracionesRecortadas, empezarDesdePalabra,
    actualizarIconoMediaFondo, toggleOpcionesSegmentacion,
  });
  inicializarFiltrosLectura();
  inicializarSoloLecturaRapida();
  inicializarGestorVoces();
  inicializarCombosLive();
  inicializarUiControles();
  instanciaMotorAudioKaraoke = motor;
  return motor;
}
