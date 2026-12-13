import type { AjustesLectura } from '../types/bridge';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  DEFAULT_AJUSTES_LECTURA,
} from './appStore';

/**
 * Hidrata el store central leyendo `ajustes_lectura.json` a través del puente
 * `window.eel.cargar_ajustes_lectura()`.
 */
export async function hidratarAjustesDesdeBackend(): Promise<AjustesLectura> {
  let remotos: AjustesLectura | undefined;

  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.cargar_ajustes_lectura === 'function'
  ) {
    remotos = await window.eel.cargar_ajustes_lectura()();
  }

  const combinados: AjustesLectura = {
    ...DEFAULT_AJUSTES_LECTURA,
    ...(remotos ?? {}),
  };

  $ajustes.set(combinados);
  $modoPrivacidad.set(Boolean(combinados.modo_privacidad));
  $ajustesHidratados.set(true);

  return combinados;
}

/**
 * Aplica un cambio parcial sobre `$ajustes`, sincroniza átomos derivados
 * (como `$modoPrivacidad`) y persiste el paquete actualizado vía
 * `window.eel.guardar_ajustes_lectura(...)`.
 */
export async function guardarAjustesParciales(
  patch: Partial<AjustesLectura>
): Promise<AjustesLectura> {
  const actual = $ajustes.get();
  const siguiente: AjustesLectura = {
    ...actual,
    ...patch,
  };

  $ajustes.set(siguiente);

  if (Object.prototype.hasOwnProperty.call(patch, 'modo_privacidad')) {
    $modoPrivacidad.set(Boolean(siguiente.modo_privacidad));
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.guardar_ajustes_lectura === 'function'
  ) {
    await window.eel.guardar_ajustes_lectura(siguiente)();
  }

  return siguiente;
}
