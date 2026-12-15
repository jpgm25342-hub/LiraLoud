import { atom } from 'nanostores';
import { leerPrivacidadLegacyDOM } from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  hidratarAjustesDesdeBackend,
} from '../../store';
import type { AtajosMapa } from '../../types/bridge';
import type {
  AccionAtajo,
  EstadoAudioTabConfig,
  EstadoDuckingConfig,
  EstadoEstiloConfig,
  EstadoPocketCloneConfig,
  EstadoRendimientoConfig,
  EstadoTraduccionConfig,
  EstadoVoiceLabConfig,
  IdiomaUICodigo,
  KokoroBlendItem,
  PocketCloneItem,
  TabConfigId,
  TraduccionModo,
  TraduccionMotor,
} from './types';

const TABS_VALIDOS: ReadonlySet<string> = new Set<TabConfigId>([
  'tab-atajos',
  'tab-karaoke',
  'tab-estilo',
  'tab-rendimiento',
  'tab-idioma',
]);

const IDIOMAS_VALIDOS: ReadonlySet<string> = new Set<IdiomaUICodigo>([
  'es',
  'en',
  'fr',
  'de',
  'zh',
  'pt',
  'ru',
  'ar',
  'hi',
  'bn',
]);

const MOTORES_TRADUCCION_VALIDOS: ReadonlySet<string> = new Set<TraduccionMotor>([
  'online',
  'offline',
  'hibrido',
]);

const MODOS_TRADUCCION_VALIDOS: ReadonlySet<string> = new Set<TraduccionModo>([
  'solo_traduccion',
  'subtitulos',
  'aprendizaje',
]);

export const $configAbierto = atom<boolean>(false);
export const $tabConfigActivo = atom<TabConfigId>('tab-atajos');
export const $idiomaUI = atom<IdiomaUICodigo>('es');
export const $estadoRendimiento = atom<EstadoRendimientoConfig>({
  altoRendimiento: false,
  bufferExtendido: false,
  precargaRAM: false,
  pretraducirPaginas: false,
  precargaHojas: 2,
});
export const $atajos = atom<AtajosMapa>({});
export const $atajoEscuchando = atom<AccionAtajo | null>(null);
export const $atajoPreviewTeclas = atom<string>('');
export const $estadoAudio = atom<EstadoAudioTabConfig>({
  volumen: 100,
  eqPiperPerfil: 'estudio',
  eqGraves: 0,
  eqMedios: 0,
  eqAgudos: 0,
  eqCorte: 8000,
  idiomaDictado: 'auto',
  usarBloques: true,
  sensibilidadSalto: 0.5,
  detectarSangria: true,
});
export const $estadoEstilo = atom<EstadoEstiloConfig>({
  temaOscuro: false,
  paletaColor: 'cafe',
  colorResaltado: '#ffff00',
  padKaraoke: 2,
  colorGuia: '#00b4ff',
  padGuia: 2,
  llenadoFluido: false,
  recortePDF: 0,
  zoomPDF: 100,
  margenPDF: 20,
  mostrarKofi: true,
  hideFiltros: false,
  hideDicc: false,
  hideTeatro: false,
  hideMp3: false,
  modoZen: true,
  etiquetasZen: true,
  unirSoloLecturaZen: false,
});
export const $estadoDucking = atom<EstadoDuckingConfig>({
  pausaSistema: false,
  activo: false,
  nivel: 20,
});
export const $estadoTraduccion = atom<EstadoTraduccionConfig>({
  activa: false,
  origen: 'auto',
  destino: 'es',
  motor: 'online',
  modo: 'solo_traduccion',
  subLineHeight: 12,
  subWordGap: 2,
});
export const $estadoVoiceLab = atom<EstadoVoiceLabConfig>({
  nombre: '',
  vozA: 'ef_dora',
  vozB: 'af_bella',
  vozC: 'ninguna',
  pesoC: 0,
  ratioAB: 70,
  acento: 'es-419',
  perfilEq: 'estudio',
  expresividad: 1.0,
  cadencia: 1.0,
  probando: false,
  guardando: false,
  guardadoReciente: false,
  cargandoArchivo: false,
  textoBtnArchivo: 'Cargar Audio...',
  grabando: false,
  procesandoGrabacion: false,
  textoBtnGrabar: 'Grabar Voz',
  tiempoGrabacion: '00:00',
  cargandoLista: false,
});
export const $blendsKokoro = atom<KokoroBlendItem[]>([]);
export const $estadoPocketClone = atom<EstadoPocketCloneConfig>({
  nombre: '',
  cargandoArchivo: false,
  textoBtnArchivo: 'Cargar Audio...',
  grabando: false,
  procesandoGrabacion: false,
  textoBtnGrabar: 'Grabar Voz',
  tiempoGrabacion: '00:00',
  cargandoLista: false,
});
export const $clonesPocket = atom<PocketCloneItem[]>([]);

export function normalizarTabConfig(tabId: string): TabConfigId {
  return TABS_VALIDOS.has(tabId) ? (tabId as TabConfigId) : 'tab-atajos';
}

export function normalizarIdiomaUICodigo(codigo: string): IdiomaUICodigo {
  const limpio = codigo.trim().toLowerCase();
  return IDIOMAS_VALIDOS.has(limpio) ? (limpio as IdiomaUICodigo) : 'es';
}

export function normalizarTraduccionMotor(val: string): TraduccionMotor {
  const limpio = val.trim().toLowerCase();
  return MOTORES_TRADUCCION_VALIDOS.has(limpio) ? (limpio as TraduccionMotor) : 'online';
}

export function normalizarTraduccionModo(val: string): TraduccionModo {
  const limpio = val.trim().toLowerCase();
  return MODOS_TRADUCCION_VALIDOS.has(limpio) ? (limpio as TraduccionModo) : 'solo_traduccion';
}

export async function asegurarAjustesHidratadosConfig(): Promise<void> {
  if (!$ajustesHidratados.get()) {
    await hidratarAjustesDesdeBackend();
  }
}

export function estaPrivacidadActivaConfig(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}
