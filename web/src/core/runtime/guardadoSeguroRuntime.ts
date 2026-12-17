export interface EstadoCambiosPdfBackend {
  pendiente: boolean;
  ruta: string;
  cantidad: number;
  tipos: string[];
}

export interface GuardarCambiosPdfResponse {
  success: boolean;
  error?: string;
}

export interface DescartarCambiosPdfResponse {
  success: boolean;
  restaurado?: boolean;
  error?: string;
}

export async function obtenerEstadoCambiosPdfRpc(): Promise<EstadoCambiosPdfBackend> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  const fn = bridge?.obtener_estado_cambios_pdf;
  if (!fn) {
    return { pendiente: false, ruta: '', cantidad: 0, tipos: [] };
  }
  const res = await fn()();
  return {
    pendiente: Boolean(res?.pendiente),
    ruta: typeof res?.ruta === 'string' ? res.ruta : '',
    cantidad: typeof res?.cantidad === 'number' ? res.cantidad : 0,
    tipos: Array.isArray(res?.tipos) ? res.tipos : [],
  };
}

export async function confirmarGuardadoPdfRpc(): Promise<GuardarCambiosPdfResponse> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  const fn = bridge?.confirmar_guardado_pdf_rpc;
  if (!fn) return { success: true };
  return fn()();
}

export async function descartarCambiosPdfRpc(): Promise<DescartarCambiosPdfResponse> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  const fn = bridge?.descartar_cambios_pdf_rpc;
  if (!fn) return { success: true, restaurado: false };
  return fn()();
}

export async function cerrarAplicacionConfirmadoRpc(): Promise<boolean> {
  const bridge = typeof window !== 'undefined' ? window.eel : undefined;
  const fn = bridge?.cerrar_aplicacion_confirmado;
  if (!fn) return false;
  return Boolean(await fn()());
}
