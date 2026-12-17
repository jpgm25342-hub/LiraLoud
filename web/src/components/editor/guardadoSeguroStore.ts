import { map } from 'nanostores';
import {
  mostrarToastOcrLegacy,
  obtenerEelOcrLegacy,
} from '../../core/runtime/buscadorOcrRuntime';
import {
  cerrarAplicacionConfirmadoRpc,
  confirmarGuardadoPdfRpc,
  descartarCambiosPdfRpc,
  obtenerEstadoCambiosPdfRpc,
  type EstadoCambiosPdfBackend,
} from '../../core/runtime/guardadoSeguroRuntime';
import { t } from '../../i18n';
import { debePedirConfirmacionCambioPdf } from './guardadoSeguroPure';

export type MotivoGuardadoSeguro = 'cerrar' | 'cambiar';

export interface GuardadoSeguroState {
  abierto: boolean;
  motivo: MotivoGuardadoSeguro;
  procesando: boolean;
  tipos: string[];
  cantidad: number;
}

export const $guardadoSeguroState = map<GuardadoSeguroState>({
  abierto: false,
  motivo: 'cambiar',
  procesando: false,
  tipos: [],
  cantidad: 0,
});

let resolverCambioPendiente: ((continuar: boolean) => void) | null = null;
let bridgeRegistrado = false;
let huboDescarteReciente = false;

export function consumirUltimoDescartePdf(): boolean {
  const valor = huboDescarteReciente;
  huboDescarteReciente = false;
  return valor;
}

function resolverPendiente(valor: boolean): void {
  const resolver = resolverCambioPendiente;
  resolverCambioPendiente = null;
  if (resolver) {
    resolver(valor);
  }
}

export async function asegurarCambiosGuardadosAntesDeCambiarPdf(rutaDestino?: string): Promise<boolean> {
  const estado = await obtenerEstadoCambiosPdfRpc();
  const pedir = debePedirConfirmacionCambioPdf({
    pendiente: estado.pendiente,
    rutaActual: estado.ruta,
    rutaDestino,
  });
  if (!pedir) {
    return true;
  }
  resolverPendiente(false);
  $guardadoSeguroState.set({
    abierto: true,
    motivo: 'cambiar',
    procesando: false,
    tipos: estado.tipos,
    cantidad: estado.cantidad,
  });
  return new Promise<boolean>((resolve) => {
    resolverCambioPendiente = resolve;
  });
}

export function solicitar_confirmacion_cierre_pdf(info: EstadoCambiosPdfBackend): void {
  if (!info?.pendiente) {
    void cerrarAplicacionConfirmadoRpc();
    return;
  }
  $guardadoSeguroState.set({
    abierto: true,
    motivo: 'cerrar',
    procesando: false,
    tipos: Array.isArray(info.tipos) ? info.tipos : [],
    cantidad: typeof info.cantidad === 'number' ? info.cantidad : 0,
  });
}

export async function elegirGuardarCambiosPdf(): Promise<void> {
  const actual = $guardadoSeguroState.get();
  if (actual.procesando) return;
  $guardadoSeguroState.setKey('procesando', true);
  try {
    const res = await confirmarGuardadoPdfRpc();
    if (!res.success) {
      mostrarToastOcrLegacy(res.error || 'Error al guardar PDF', 'error');
      $guardadoSeguroState.setKey('procesando', false);
      return;
    }
    mostrarToastOcrLegacy(t('pdf-guard-ok-guardado', 'Cambios guardados en el PDF.'), 'success');
    $guardadoSeguroState.setKey('abierto', false);
    $guardadoSeguroState.setKey('procesando', false);
    if (actual.motivo === 'cerrar') {
      await cerrarAplicacionConfirmadoRpc();
    } else {
      resolverPendiente(true);
    }
  } catch {
    $guardadoSeguroState.setKey('procesando', false);
  }
}

export async function elegirDescartarCambiosPdf(): Promise<void> {
  const actual = $guardadoSeguroState.get();
  if (actual.procesando) return;
  $guardadoSeguroState.setKey('procesando', true);
  try {
    const res = await descartarCambiosPdfRpc();
    if (!res.success) {
      mostrarToastOcrLegacy(res.error || 'Error al descartar cambios', 'error');
      $guardadoSeguroState.setKey('procesando', false);
      return;
    }
    mostrarToastOcrLegacy(t('pdf-guard-ok-descartado', 'Cambios descartados. Se restauró el PDF original.'), 'info');
    $guardadoSeguroState.setKey('abierto', false);
    $guardadoSeguroState.setKey('procesando', false);
    if (actual.motivo === 'cerrar') {
      await cerrarAplicacionConfirmadoRpc();
    } else {
      huboDescarteReciente = true;
      resolverPendiente(true);
    }
  } catch {
    $guardadoSeguroState.setKey('procesando', false);
  }
}

export function elegirCancelarGuardadoPdf(): void {
  const actual = $guardadoSeguroState.get();
  if (actual.procesando) return;
  $guardadoSeguroState.setKey('abierto', false);
  if (actual.motivo === 'cambiar') {
    resolverPendiente(false);
  }
}

export function registrarBridgeGuardadoSeguro(): void {
  if (bridgeRegistrado) return;
  const eelObj = obtenerEelOcrLegacy();
  if (eelObj && typeof eelObj.expose === 'function') {
    eelObj.expose(solicitar_confirmacion_cierre_pdf, 'solicitar_confirmacion_cierre_pdf');
    bridgeRegistrado = true;
    return;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener(
      'lira:bridge-listo',
      () => {
        registrarBridgeGuardadoSeguro();
      },
      { once: true }
    );
  }
}
