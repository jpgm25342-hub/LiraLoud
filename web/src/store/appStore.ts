import { atom, map } from 'nanostores';
import type { AjustesLectura } from '../types/bridge';

export const DEFAULT_AJUSTES_LECTURA: AjustesLectura = {
  velocidad: 1.0,
  tono: 1.0,
  pausa: 300,
  volumen: 100,
  idioma: 'Español',
  idioma_ui: 'es',
  modo_privacidad: false,
  tema_oscuro: false,
  auto_avance: true,
  seguirTexto: true,
  modo_zen: true,
  etiquetas_zen: true,
  tutorial_completado: false,
  comic_solo_globos: true,
  ia_embed_motor: 'onnx_e5_small',
  ia_embed_model: '',
  ia_reranker_activo: false,
};

/** Mapa reactivo tipado con los ajustes de lectura persistidos en Python. */
export const $ajustes = map<AjustesLectura>({ ...DEFAULT_AJUSTES_LECTURA });

/** Indicador de si los ajustes ya fueron hidratados desde `eel.cargar_ajustes_lectura()`. */
export const $ajustesHidratados = atom<boolean>(false);

/** Estado reactivo del Modo Privacidad Estricto (100 % offline). */
export const $modoPrivacidad = atom<boolean>(false);

/** Página actual activa en el visor (0 cuando no hay documento abierto). */
export const $paginaActual = atom<number>(0);

/** Total de páginas del documento activo. */
export const $totalPaginas = atom<number>(0);

/** Ruta absoluta del PDF/documento cargado actualmente, o `null` si no hay ninguno. */
export const $rutaPDFActual = atom<string | null>(null);

/** Indica si el motor de lectura/audio está reproduciendo actualmente. */
export const $leyendo = atom<boolean>(false);

export type ModoLectura = 'libro' | 'sin_lectura' | 'comic';

/** Modo de lectura actual del visor (`libro`, `sin_lectura`, `comic`). */
export const $modoLectura = atom<ModoLectura>('libro');

export interface AppStoreState {
  ajustes: AjustesLectura;
  modoPrivacidad: boolean;
  paginaActual: number;
  totalPaginas: number;
  rutaPDFActual: string | null;
  leyendo: boolean;
}
