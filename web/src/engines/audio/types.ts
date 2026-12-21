export interface BandaFiltroDsp {
  type: BiquadFilterType;
  frequency: number;
  gain?: number;
  Q?: number;
}

export interface ConfigCompresorDsp {
  threshold: number;
  knee: number;
  ratio: number;
  attack?: number;
  release?: number;
}

export interface PerfilDspConfig {
  filtros: BandaFiltroDsp[];
  comp: ConfigCompresorDsp;
}

export interface ParametrosEqPersonalizado {
  graves: number;
  medios: number;
  agudos: number;
  corte: number;
}

export interface PartituraPalabra {
  w: string;
  s: number;
  e: number;
  vIdx?: number;
  sub_i?: number;
  sub_t?: number;
}

export interface PaqueteAudioObjeto {
  t?: string;
  sid?: number;
  d?: string;
  sr?: number;
  data?: PartituraPalabra[];
}

export type PaqueteAudioPiper = PaqueteAudioObjeto | string;

export interface PalabraKaraokeVisual {
  texto: string;
  bbox?: [number, number, number, number];
  yaLeida?: boolean;
  _cjkSlice?: { startFrac: number; endFrac: number };
}

export interface OracionKaraoke {
  texto?: string;
  _textoOriginal?: string;
  rects?: Array<[number, number, number, number]>;
  palabras?: PalabraKaraokeVisual[];
  _palabrasOriginales?: PalabraKaraokeVisual[];
  personaje_teatro?: string;
  voz_teatro?: string;
}

export interface EstadoAlineacionKaraoke {
  cursorIdx: number;
  charOffset: number;
  lastPIdx: number;
  cachedResult: PalabraKaraokeVisual | null;
}

export interface ConfigTraduccionSecuencia {
  activa: boolean;
  origen: string;
  destino: string;
  motor: string;
  modo: string;
}

export interface ResultadoTraduccion {
  texto_traducido?: string;
  traducido?: string;
  origen_detectado?: string;
  [key: string]: unknown;
}

export interface LimitesHornoProactivo {
  limitePalabras: number;
  limiteOraciones: number;
}

export interface PcmBufferDecodificado {
  samples: Float32Array;
  int16Samples: Int16Array;
  rawBuffer: ArrayBuffer;
}

export interface AudioEngineMountRefs {
  btnPlay: HTMLElement | null;
  btnStop: HTMLElement | null;
  btnSoloLectura: HTMLElement | null;
  visorContainer: HTMLElement | null;
}

export interface AudioKaraokeCallbacks {
  initAudioContext: () => AudioContext | null;
  procesarAudioRaw: (b64Str: string, paqueteSID?: number) => void;
  cicloConsumoPiper: () => void;
  loopKaraokeAltaPrecision: () => void;
  notificarBloqueoSoloLectura: () => void;
  toggleModoSoloLectura: (activo: boolean, silencioso?: boolean) => void;
  hablarTexto: (
    texto: string,
    callback?: () => void,
    listaPalabrasVisuales?: PalabraKaraokeVisual[] | null,
    vozForzada?: string | null,
    esTransicionAutomatica?: boolean
  ) => Promise<void>;
  obtenerTraduccionOptimizada: (
    texto: string,
    origen: string,
    destino: string,
    motor: string
  ) => Promise<ResultadoTraduccion>;
  reproducirSecuencia: (idx: number, esAutomatico?: boolean) => Promise<void>;
  togglePlayPause: () => void;
  actualizarBotonPlayPause: (isLeyendo: boolean) => void;
  toggleLectura: () => void;
  iniciarLectura: () => Promise<void>;
  pausarLectura: () => void;
  limpiarTexto: (texto: string) => string;
  detenerLectura: (resetUI?: boolean) => void;
  resolverPalabraKaraoke: (
    pAudio: PartituraPalabra | null | undefined,
    listaPalabras: PalabraKaraokeVisual[] | null | undefined,
    pIdx?: number
  ) => PalabraKaraokeVisual | null;
  copiarTexto: () => void;
}

export interface AudioKaraokeEngineAPI {
  mount: (refs?: Partial<AudioEngineMountRefs>) => void;
  update: (refs?: Partial<AudioEngineMountRefs>) => void;
  destroy: () => void;
  dispose: () => void;
  callbacks: AudioKaraokeCallbacks;
}
