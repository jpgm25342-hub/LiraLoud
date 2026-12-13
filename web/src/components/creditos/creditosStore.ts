import { atom } from 'nanostores';
import { parsearCreditosTxt, type BloqueCreditos } from './creditosPure';

export type EstadoCargaCreditos = 'idle' | 'cargando' | 'listo' | 'error';

export interface CreditosModalState {
  abierto: boolean;
  estado: EstadoCargaCreditos;
  bloques: BloqueCreditos[];
}

export const $creditosModal = atom<CreditosModalState>({
  abierto: false,
  estado: 'idle',
  bloques: [],
});

let _bloquesCreditosCache: BloqueCreditos[] | null = null;

function reiniciarScrollCreditos(): void {
  if (typeof document === 'undefined') return;
  const cuerpo = document.getElementById('creditos-contenido');
  if (cuerpo) cuerpo.scrollTop = 0;
}

export async function abrirModalCreditos(): Promise<void> {
  reiniciarScrollCreditos();
  if (_bloquesCreditosCache) {
    $creditosModal.set({ abierto: true, estado: 'listo', bloques: _bloquesCreditosCache });
    return;
  }
  $creditosModal.set({ abierto: true, estado: 'cargando', bloques: [] });
  try {
    const resp = await fetch('CREDITS.txt', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const txt = await resp.text();
    const bloques = parsearCreditosTxt(txt);
    _bloquesCreditosCache = bloques;
    $creditosModal.set({ abierto: $creditosModal.get().abierto, estado: 'listo', bloques });
  } catch (err) {
    console.warn('⚠️ [CreditosModal] No se pudo cargar CREDITS.txt:', err);
    $creditosModal.set({ abierto: $creditosModal.get().abierto, estado: 'error', bloques: [] });
  }
}

export function cerrarModalCreditos(): void {
  $creditosModal.set({ ...$creditosModal.get(), abierto: false });
}
