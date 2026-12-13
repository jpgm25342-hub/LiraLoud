import { atom } from 'nanostores';
import {
  leerDbDiccionarioLegacy,
  leerSeccionActualDiccionarioLegacy,
  sincronizarDbDiccionarioLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  normalizarDiccionario,
  serializarDiccionarioSinEsteLibro,
  serializarEsteLibroParaBridge,
  type DiccionarioMap,
  type MenuContextualTabState,
  type SeccionDiccionarioUI,
} from './types';

export const $diccionarioAbierto = atom<boolean>(false);
export const $dbDiccionario = atom<DiccionarioMap>({
  General: { active: true, terms: {} },
});
export const $seccionActual = atom<string>('General');
export const $busquedaTerminos = atom<string>('');
export const $menuContextualTab = atom<MenuContextualTabState>({
  abierto: false,
  seccion: null,
  x: 0,
  y: 0,
});
export const $resaltarCajaAgregar = atom<boolean>(false);

let timeoutGuardadoSecciones: ReturnType<typeof setTimeout> | null = null;
let timeoutGuardadoOrden: ReturnType<typeof setTimeout> | null = null;
let timeoutResaltarCaja: ReturnType<typeof setTimeout> | null = null;

export function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

export function getInputElement(id: string): HTMLInputElement | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el : null;
}

export function resolverSeccionActiva(
  db: DiccionarioMap,
  candidata: string
): string {
  if (candidata && candidata in db) return candidata;
  return Object.keys(db)[0] || 'General';
}

export function publicarEstadoDiccionario(
  db: DiccionarioMap,
  seccion?: string
): void {
  const secFinal = resolverSeccionActiva(db, seccion ?? $seccionActual.get());
  $dbDiccionario.set(db);
  $seccionActual.set(secFinal);
  sincronizarDbDiccionarioLegacy(db, secFinal);
}

function hayObjetoNoVacio(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && Object.keys(val).length > 0;
}

export function sincronizarDesdeLegacySiCambio(): void {
  const legado = leerDbDiccionarioLegacy();
  if (hayObjetoNoVacio(legado)) {
    const secLeg = leerSeccionActualDiccionarioLegacy();
    publicarEstadoDiccionario(normalizarDiccionario(legado), secLeg ?? undefined);
  }
}

export async function hidratarDiccionarioDesdeBackend(): Promise<void> {
  const legado = leerDbDiccionarioLegacy();
  if (hayObjetoNoVacio(legado)) {
    publicarEstadoDiccionario(
      normalizarDiccionario(legado),
      leerSeccionActualDiccionarioLegacy() ?? undefined
    );
    return;
  }
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_diccionario !== 'function') return;
  try {
    const raw: unknown = await bridge.cargar_diccionario()();
    publicarEstadoDiccionario(normalizarDiccionario(raw));
  } catch {
    // Conservar estado por defecto si Python aún no responde
  }
}

export function guardarEsteLibroFireAndForget(
  esteLibro?: SeccionDiccionarioUI
): void {
  if (!esteLibro) return;
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_reglas_libro !== 'function') return;
  void bridge
    .guardar_reglas_libro('', 'diccionario', serializarEsteLibroParaBridge(esteLibro))()
    .catch(() => {});
}

export async function guardarDiccionarioSinEsteLibro(): Promise<void> {
  const db = $dbDiccionario.get();
  const bridge = getEelBridge();
  const esteLibro = db['Este Libro'];
  if (esteLibro && typeof bridge?.guardar_reglas_libro === 'function') {
    await bridge.guardar_reglas_libro(
      '',
      'diccionario',
      serializarEsteLibroParaBridge(esteLibro)
    )();
  }
  if (typeof bridge?.guardar_diccionario === 'function') {
    await bridge.guardar_diccionario(serializarDiccionarioSinEsteLibro(db))();
  }
}

export function programarGuardadoOrdenSecciones(): void {
  if (timeoutGuardadoSecciones !== null) clearTimeout(timeoutGuardadoSecciones);
  timeoutGuardadoSecciones = setTimeout(() => {
    void guardarDiccionarioSinEsteLibro();
  }, 500);
}

export function programarGuardadoOrdenTerminos(): void {
  if (timeoutGuardadoOrden !== null) clearTimeout(timeoutGuardadoOrden);
  timeoutGuardadoOrden = setTimeout(() => {
    void guardarDiccionarioSinEsteLibro();
  }, 500);
}

export function dispararResalteCajaAgregar(): void {
  $resaltarCajaAgregar.set(true);
  if (timeoutResaltarCaja !== null) clearTimeout(timeoutResaltarCaja);
  timeoutResaltarCaja = setTimeout(() => {
    $resaltarCajaAgregar.set(false);
  }, 1000);
}
