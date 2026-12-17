/**
 * Tipos de dominio para el módulo de Configuración Avanzada (`config/`).
 */

export type TabConfigId =
  | 'tab-atajos'
  | 'tab-karaoke'
  | 'tab-estilo'
  | 'tab-rendimiento'
  | 'tab-idioma';

export type IdiomaUICodigo =
  | 'es'
  | 'en'
  | 'fr'
  | 'de'
  | 'zh'
  | 'pt'
  | 'ru'
  | 'ar'
  | 'hi'
  | 'bn';

export interface EstadoRendimientoConfig {
  altoRendimiento: boolean;
  bufferExtendido: boolean;
  precargaRAM: boolean;
  pretraducirPaginas: boolean;
  precargaHojas: number;
}

export interface AtajoAccionMeta {
  id: string;
  i18nKey: string;
  fallbackNombre: string;
  defaultCombo: string;
}

export type TraduccionMotor = 'online' | 'offline' | 'hibrido';

export type TraduccionModo = 'solo_traduccion' | 'subtitulos' | 'aprendizaje';

export interface LimitesVisiblesRecorte {
  minY: number;
  maxY: number;
  minX: number;
  maxX: number;
  cropH: number;
  cropV: number;
  activo: boolean;
}

export interface EstadoEstiloConfig {
  temaOscuro: boolean;
  paletaColor: string;
  colorResaltado: string;
  padKaraoke: number;
  colorGuia: string;
  padGuia: number;
  llenadoFluido: boolean;
  recortePDF: number;
  zoomPDF: number;
  margenPDF: number;
  mostrarKofi: boolean;
  hideFiltros: boolean;
  hideDicc: boolean;
  hideTeatro: boolean;
  hideMp3: boolean;
  modoZen: boolean;
  etiquetasZen: boolean;
  unirSoloLecturaZen: boolean;
}

export interface EstadoDuckingConfig {
  pausaSistema: boolean;
  activo: boolean;
  nivel: number;
}

export interface EstadoTraduccionConfig {
  activa: boolean;
  origen: string;
  destino: string;
  motor: TraduccionMotor;
  modo: TraduccionModo;
  subLineHeight: number;
  subWordGap: number;
}

export interface SubtituloPartituraRebanada {
  w?: string;
  s?: number;
  e?: number;
}

export interface SubtituloPalabraAudio {
  vIdx?: number;
}

export interface KokoroVozOption {
  id: string;
  label: string;
}

export interface KokoroVozGrupo {
  id: string;
  label: string;
  voces: readonly KokoroVozOption[];
}

export interface KokoroSelectOption {
  value: string;
  label: string;
  i18nKey?: string;
}

export interface KokoroBlendItem {
  id: string;
  nombre: string;
  nombreSimple: string;
  formula: string;
  voiceKey: string;
  acento: string;
  perfilEq: string;
  tipoOrigen: string;
  interpolacionDesc: string;
}

export interface EstadoVoiceLabConfig {
  nombre: string;
  vozA: string;
  vozB: string;
  vozC: string;
  pesoC: number;
  ratioAB: number;
  acento: string;
  perfilEq: string;
  expresividad: number;
  cadencia: number;
  probando: boolean;
  guardando: boolean;
  guardadoReciente: boolean;
  cargandoArchivo: boolean;
  textoBtnArchivo: string;
  grabando: boolean;
  procesandoGrabacion: boolean;
  textoBtnGrabar: string;
  tiempoGrabacion: string;
  cargandoLista: boolean;
}

export interface PocketCloneItem {
  id: string;
  nombre: string;
  nombreSimple: string;
}

export type AccionAtajo = string;

export interface EstadoAudioTabConfig {
  volumen: number;
  eqPiperPerfil: string;
  eqGraves: number;
  eqMedios: number;
  eqAgudos: number;
  eqCorte: number;
  idiomaDictado: string;
  usarBloques: boolean;
  sensibilidadSalto: number;
  detectarSangria: boolean;
}

export interface EstadoPocketCloneConfig {
  nombre: string;
  cargandoArchivo: boolean;
  textoBtnArchivo: string;
  grabando: boolean;
  procesandoGrabacion: boolean;
  textoBtnGrabar: string;
  tiempoGrabacion: string;
  cargandoLista: boolean;
}
