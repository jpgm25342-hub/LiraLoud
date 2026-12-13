import type { OracionKaraoke, PalabraKaraokeVisual } from '../../engines/audio/types';

export interface ControlesLecturaUiBridgeCallbacks {
  toggleMediaFondoPlayPause: () => void;
  buscarEnPDF: () => void;
  sincronizarSlider: (tipo: string) => void;
  sincronizarInput: (tipo: string) => void;
  toggleSidebarIzquierda: (colapsar?: boolean) => void;
  abrirLegalExterno: (nombreArchivo: string, forzarExterno?: boolean) => void;
  llenarTodosLosSelectores: () => Promise<void>;
  cambiarVozLive: () => Promise<void>;
  cambiarValorInput: (idSlider: string, delta: number) => void;
  aplicarCambiosLectura: () => Promise<void>;
  actConfig: () => Promise<void>;
  buscarOracionPorGeometria: (palabra: PalabraKaraokeVisual | null | undefined) => number;
  obtenerPalabrasDeOracion: (oracion: OracionKaraoke | null | undefined) => PalabraKaraokeVisual[];
  restaurarOracionesRecortadas: () => void;
  empezarDesdePalabra: (palabraObj: PalabraKaraokeVisual) => void;
  actualizarIconoMediaFondo: () => Promise<void>;
  toggleOpcionesSegmentacion: () => void;
}

export interface UiControlesEstadoLegacyParcial {
  velocidadLectura?: number;
  pitchLectura?: number;
  pausaPunto?: number;
  volumenPorcentaje?: number;
  vozPredeterminada?: string;
  vozActivaSnapshot?: string;
  currentReadingSession?: number;
  seguirTextoActivo?: boolean;
  isPlayingPiper?: boolean;
  palabraKaraoke?: PalabraKaraokeVisual | null;
  palabraPausada?: PalabraKaraokeVisual | null;
  leyendo?: boolean;
  indiceOracion?: number;
  oracionActiva?: OracionKaraoke | null;
  ultimoMomentoInicioPiper?: number;
  progresoFraccional?: number;
  listaPalabrasActuales?: PalabraKaraokeVisual[];
  lastProcessedSID?: number;
  duracionAudioAcumulada?: number;
  nextScheduleTime?: number;
  _oracionRecortadaActivaIdx?: number;
}
