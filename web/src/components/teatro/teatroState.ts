import { atom } from 'nanostores';
import {
  guardarTodosAjustesLegacy,
  leerContextoLecturaTeatroLegacy,
  leerDbTeatroLegacy,
  leerObraActualTeatroLegacy,
  leerPrivacidadLegacyDOM,
  sincronizarEstadoTeatroLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { crearLibroTeatroVacio } from './teatroLibroEngine';
import {
  normalizarDbTeatro,
  normalizarObraEsteLibro,
  serializarDbTeatroSinEsteLibro,
  serializarObraParaBridge,
  type ActorTeatroUI,
  type LibroTeatroEstado,
  type ObraTeatroUI,
  type TeatroMap,
  type VozTeatroOption,
} from './types';

export interface AvisoTeatroZenState {
  abierto: boolean;
  top: number;
  left: number;
}

export type ModoCapturaTeatro = 'dos_puntos' | 'marcaje';

export const $teatroAbierto = atom<boolean>(false);
export const $dbTeatro = atom<TeatroMap>({
  'Cuento General': { active: true, actors: {} },
});
export const $obraActualTeatro = atom<string | null>('Cuento General');
export const $libroTeatro = atom<LibroTeatroEstado>(crearLibroTeatroVacio());
export const $teatroActivoGlobal = atom<boolean>(false);
export const $modoCapturaTeatro = atom<ModoCapturaTeatro>('dos_puntos');
export const $idiomaTeatroFiltro = atom<string>('es');
export const $busquedaActoresTeatro = atom<string>('');
export const $vocesTeatroDisponibles = atom<VozTeatroOption[]>([]);
export const $avisoTeatroZen = atom<AvisoTeatroZenState>({
  abierto: false,
  top: 68,
  left: 25,
});

export function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

export function leerElementoValue(id: string): string {
  if (typeof document === 'undefined') return '';
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
    return el.value;
  }
  return '';
}

export function limpiarInputDOM(id: string, focus = false): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) {
    el.value = '';
    if (focus) el.focus();
  }
}

function resolverObraActiva(db: TeatroMap, candidata: string | null): string | null {
  if (candidata && candidata in db) return candidata;
  return Object.keys(db)[0] || null;
}

export function publicarEstadoTeatro(
  db: TeatroMap,
  obra: string | null = $obraActualTeatro.get(),
  libro: LibroTeatroEstado = $libroTeatro.get()
): void {
  const obraFinal = resolverObraActiva(db, obra);
  $dbTeatro.set(db);
  $obraActualTeatro.set(obraFinal);
  $libroTeatro.set(libro);
  sincronizarEstadoTeatroLegacy(db, obraFinal, libro);
}

function hayObjetoNoVacio(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && Object.keys(val).length > 0;
}

export function sincronizarDesdeLegacySiCambio(): void {
  const legDb = leerDbTeatroLegacy();
  if (!hayObjetoNoVacio(legDb)) return;
  const normDb = normalizarDbTeatro(legDb);
  const legObra = leerObraActualTeatroLegacy();
  publicarEstadoTeatro(normDb, legObra ?? $obraActualTeatro.get());
}

export function obtenerRepartoObraActiva(): Record<string, ActorTeatroUI> {
  const db = $dbTeatro.get();
  const obra = $obraActualTeatro.get();
  return obra && db[obra] ? db[obra].actors : {};
}

export async function asegurarAjustesHidratados(): Promise<boolean> {
  if ($ajustesHidratados.get()) return true;
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_ajustes_lectura !== 'function') {
    return false;
  }
  try {
    await hidratarAjustesDesdeBackend();
    return $ajustesHidratados.get();
  } catch {
    return false;
  }
}

export async function persistirAjustesTeatro(
  patch: Partial<Pick<AjustesLectura, 'obra_actual' | 'teatro_activo' | 'teatro_modo_captura'>>
): Promise<void> {
  const hidratado = await asegurarAjustesHidratados();
  if (!hidratado) {
    guardarTodosAjustesLegacy();
    return;
  }
  await guardarAjustesParciales(patch);
}

export async function hidratarTeatroDesdeBackend(): Promise<void> {
  await asegurarAjustesHidratados();
  const aj = $ajustes.get();
  const obraAj = aj.obra_actual;
  const modoCap = aj.teatro_modo_captura === 'marcaje' ? 'marcaje' : 'dos_puntos';
  $modoCapturaTeatro.set(modoCap);
  const legDb = leerDbTeatroLegacy();
  if (hayObjetoNoVacio(legDb)) {
    const norm = normalizarDbTeatro(legDb);
    const candidata = typeof obraAj === 'string' && obraAj in norm ? obraAj : null;
    publicarEstadoTeatro(norm, leerObraActualTeatroLegacy() ?? candidata);
    return;
  }
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_diccionario_teatro !== 'function') return;
  try {
    const raw: unknown = await bridge.cargar_diccionario_teatro()();
    const norm = normalizarDbTeatro(raw);
    const candidata = typeof obraAj === 'string' && obraAj in norm ? obraAj : null;
    publicarEstadoTeatro(norm, candidata);
  } catch {
    // Conservar reparto por defecto si Python aún no responde
  }
}

export async function cargarReglasLibroTeatro(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_reglas_libro !== 'function') return;
  try {
    const reglas: unknown = await bridge.cargar_reglas_libro()();
    const esteLibro = normalizarObraEsteLibro(reglas);
    publicarEstadoTeatro({ ...$dbTeatro.get(), 'Este Libro': esteLibro });
  } catch {
    // Ignorar fallo transitorio de reglas exclusivas
  }
}

export function guardarEsteLibroTeatroFireAndForget(
  esteLibro?: ObraTeatroUI
): void {
  if (!esteLibro) return;
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_reglas_libro !== 'function') return;
  void bridge
    .guardar_reglas_libro('', 'teatro', serializarObraParaBridge(esteLibro))()
    .catch(() => {});
}

export async function guardarTeatroPersistente(): Promise<void> {
  const db = $dbTeatro.get();
  const bridge = getEelBridge();
  const esteLibro = db['Este Libro'];
  if (esteLibro && typeof bridge?.guardar_reglas_libro === 'function') {
    await bridge.guardar_reglas_libro(
      '',
      'teatro',
      serializarObraParaBridge(esteLibro)
    )();
  }
  if (typeof bridge?.guardar_diccionario_teatro === 'function') {
    await bridge.guardar_diccionario_teatro(serializarDbTeatroSinEsteLibro(db))();
  }
}

export function esVozLocalOffline(voz: VozTeatroOption): boolean {
  if (voz.origen === 'edge' || voz.origen === 'sistema') return false;
  return (
    voz.id.startsWith('Local-') ||
    voz.origen === 'piper' ||
    voz.origen === 'kokoro' ||
    voz.origen === 'pocket'
  );
}

export function estaPrivacidadActivaTeatro(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}

export function leerContextoLecturaActual() {
  return leerContextoLecturaTeatroLegacy();
}
