import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers de solo lectura e invocación sobre `window` y DOM para el módulo Zen
 * y sus paneles satélites. Prohibido asignar propiedades en `window.*`.
 */
import type { ZenLegacyWindowView } from './zenTypes';

const runtimeView = crearVistaRuntime<ZenLegacyWindowView>();
export function leerZenWin(): ZenLegacyWindowView | null {
  return runtimeView;
}

export function ejecutarAccionWindowZenLegacy(
  nombreFn: keyof ZenLegacyWindowView,
  ...args: unknown[]
): void {
  const fn = leerZenWin()?.[nombreFn];
  if (typeof fn === 'function') (fn as (...a: unknown[]) => unknown)(...args);
}

export function invocarCerrarModalZenLegacy(
  modalId: string,
  nombreFnCerrar: string | null
): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(modalId);
  if (!el || (el.style.display !== 'flex' && el.style.display !== 'block')) return;
  const win = leerZenWin() as Record<string, unknown> | null;
  const fn = nombreFnCerrar && win ? win[nombreFnCerrar] : null;
  if (typeof fn === 'function') (fn as () => void)();
  else el.style.display = 'none';
}

export function invocarSafeCheckZenLegacy(id: string, checked: boolean): boolean {
  const fn = leerZenWin()?.safeCheck;
  if (typeof fn !== 'function') return false;
  fn(id, checked);
  return true;
}

export function invocarSafeUIZenLegacy(id: string, valor: string | number): boolean {
  const fn = leerZenWin()?.safeUI;
  if (typeof fn !== 'function') return false;
  fn(id, valor);
  return true;
}

export async function invocarGuardarAjustesZenLegacy(forceRamReload = false): Promise<void> {
  const fn = leerZenWin()?.guardarTodosAjustes;
  if (typeof fn === 'function') await fn(forceRamReload);
}

export async function invocarActualizarFiltrosZenLegacy(resegmentar = true): Promise<void> {
  const fn = leerZenWin()?.actualizarFiltrosSnapshot;
  if (typeof fn === 'function') await fn(resegmentar);
}

export function invocarAplicarZoomZenLegacy(valor: number): void {
  const fn = leerZenWin()?.aplicarZoomDinamico;
  if (typeof fn === 'function') fn(valor);
}

export function invocarSystemMediaZenLegacy(accion: 'prev' | 'next'): void {
  const eel = leerZenWin()?.eel;
  const fn = accion === 'prev' ? eel?.system_media_prev : eel?.system_media_next;
  if (typeof fn === 'function') void fn()();
}

export function apagarMoverSiLimitesZenLegacy(): void {
  const win = leerZenWin();
  if (win?.modoMoverElementosActivo && typeof win.toggleModoMoverElementos === 'function') {
    win.toggleModoMoverElementos(false);
  }
}

export function sincronizarIndicadorTeatroZenLegacy(): void {
  const fn = leerZenWin()?.sincronizarIndicadorTeatroZen;
  if (typeof fn === 'function') fn();
}
