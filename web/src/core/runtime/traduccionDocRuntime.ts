import { getEelBridge } from '../webviewBridge';

export interface ResultadoTraduccionPagina {
  success: boolean;
  pagina?: number;
  bloques_traducidos?: number;
  puede_deshacer?: boolean;
  ya_traducida?: boolean;
  omitida_por_memoria?: boolean;
  error?: string;
}

export interface ResultadoInicioBatchTraduccion {
  success: boolean;
  total?: number;
  inicio?: number;
  fin?: number;
  error?: string;
}

type EelFn<T> = (...args: unknown[]) => Promise<T> | (() => Promise<T>);

async function invocarEel<T>(nombre: string, ...args: unknown[]): Promise<T | null> {
  const eel = getEelBridge() as Record<string, EelFn<T> | undefined> | null;
  const fn = eel?.[nombre];
  if (typeof fn !== 'function') return null;
  const res = fn(...args);
  if (typeof res === 'function') {
    return (res as () => Promise<T>)();
  }
  return res;
}

export async function traducirDocumentoPaginaRpc(
  paginaNum: number,
  origen: string,
  destino: string,
  motor: string,
  forzar = false
): Promise<ResultadoTraduccionPagina> {
  const res = await invocarEel<ResultadoTraduccionPagina>(
    'traducir_documento_pagina',
    paginaNum,
    origen,
    destino,
    motor,
    forzar
  );
  return res ?? { success: false, error: 'Bridge Eel no disponible' };
}

export async function iniciarTraduccionDocumentoBatchRpc(
  modo: 'rango' | 'todas',
  origen: string,
  destino: string,
  motor: string,
  desde?: number,
  hasta?: number,
  forzar = false
): Promise<ResultadoInicioBatchTraduccion> {
  const res = await invocarEel<ResultadoInicioBatchTraduccion>(
    'iniciar_traduccion_documento_batch',
    modo,
    origen,
    destino,
    motor,
    desde,
    hasta,
    forzar
  );
  return res ?? { success: false, error: 'Bridge Eel no disponible' };
}

export async function obtenerMemoriaTraduccionPdfRpc(
  destino: string
): Promise<{ success: boolean; paginas: number[]; error?: string }> {
  const res = await invocarEel<{ success: boolean; paginas: number[]; error?: string }>(
    'obtener_memoria_traduccion_pdf',
    destino
  );
  return res ?? { success: false, paginas: [], error: 'Bridge Eel no disponible' };
}

export async function cancelarTraduccionDocumentoRpc(): Promise<boolean> {
  const res = await invocarEel<boolean>('cancelar_traduccion_documento');
  return Boolean(res);
}
