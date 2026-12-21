type ManejadorSecuencia = () => void | Promise<void>;

let manejadorActual: ManejadorSecuencia | null = null;

export function registrarManejadorSecuencia(fn: ManejadorSecuencia | null): void {
  manejadorActual = fn;
}

export function solicitarReproducirSecuencia(): void {
  if (manejadorActual) {
    void manejadorActual();
  }
}
