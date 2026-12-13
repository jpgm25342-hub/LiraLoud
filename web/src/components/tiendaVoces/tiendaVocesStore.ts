import { atom, map } from 'nanostores';
import {
  leerPrivacidadLegacyDOM,
  mostrarAlertaLegacy,
  mostrarToastLegacy,
  recargarCatalogoVocesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  hidratarAjustesDesdeBackend,
} from '../../store';
import {
  CATALOGO_TIENDA_FALLBACK,
  construirMensajeErrorDescarga,
  normalizarCatalogoVoces,
  normalizarResultadoDescarga,
  normalizarTokenHF,
  normalizarVozItem,
  type EstadoDescargaVoz,
  type EstadoEliminacionVoz,
  type TabTiendaVoces,
  type TokenHFEstado,
  type VozTiendaItem,
} from './types';

export const $tiendaVocesAbierta = atom<boolean>(false);
export const $tabTiendaVoces = atom<TabTiendaVoces>('buscar');
export const $busquedaTiendaVoces = atom<string>('');
export const $filtroMotorTiendaVoces = atom<string>('todos');
export const $catalogoTiendaVoces = atom<VozTiendaItem[]>([...CATALOGO_TIENDA_FALLBACK]);
export const $bloqueadoPrivacidadVoces = atom<boolean>(false);
export const $panelTokenHFAbierto = atom<boolean>(false);
export const $tokenHFEstado = atom<TokenHFEstado>({ hasToken: false, usuario: '' });
export const $ayudaTiendaVocesAbierta = atom<boolean>(false);

export const $descargasVocesEstado = map<Record<string, EstadoDescargaVoz>>({});
export const $eliminandoVocesEstado = map<Record<string, EstadoEliminacionVoz>>({});

function setMapEntry<T>(
  store: { get(): Record<string, T>; set(val: Record<string, T>): void },
  key: string,
  value: T
): void {
  store.set({ ...store.get(), [key]: value });
}

function deleteMapEntry<T>(
  store: { get(): Record<string, T>; set(val: Record<string, T>): void },
  key: string
): void {
  const current = store.get();
  if (!(key in current)) return;
  const next = { ...current };
  delete next[key];
  store.set(next);
}

function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

export function estaModoPrivacidadVocesActivo(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}

async function asegurarAjustesHidratados(): Promise<void> {
  if ($ajustesHidratados.get()) return;
  try {
    await hidratarAjustesDesdeBackend();
  } catch {
    // Continuar con estado local si eel no responde
  }
}

export async function abrirTiendaVoces(): Promise<void> {
  $tiendaVocesAbierta.set(true);
  await asegurarAjustesHidratados();
  void Promise.all([cargarEstadoTokenHF(), cargarTiendaVoces()]);
}

export function cerrarTiendaVoces(): void {
  $tiendaVocesAbierta.set(false);
}

export function cambiarTabTiendaVoces(tab: TabTiendaVoces): void {
  $tabTiendaVoces.set(tab === 'descargadas' ? 'descargadas' : 'buscar');
}

export function actualizarBusquedaTiendaVoces(query: string): void {
  $busquedaTiendaVoces.set(query);
}

export function actualizarFiltroMotorTiendaVoces(motor: string): void {
  $filtroMotorTiendaVoces.set(motor || 'todos');
}

export function togglePanelTokenHF(): void {
  $panelTokenHFAbierto.set(!$panelTokenHFAbierto.get());
}

export function toggleAyudaTiendaVoces(): void {
  $ayudaTiendaVocesAbierta.set(!$ayudaTiendaVocesAbierta.get());
}

export async function cargarEstadoTokenHF(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.obtener_token_hf_tienda !== 'function') return;
  try {
    const rawInfo: unknown = await bridge.obtener_token_hf_tienda()();
    $tokenHFEstado.set(normalizarTokenHF(rawInfo));
  } catch {
    // Mantener estado previo si falla la lectura
  }
}

export async function guardarTokenHFTienda(tokenRaw: string): Promise<boolean> {
  if (estaModoPrivacidadVocesActivo()) {
    mostrarToastLegacy(
      'Modo privacidad activo: validación de token en Hugging Face bloqueada.',
      'advertencia'
    );
    return false;
  }
  const token = tokenRaw.trim();
  if (!token) return false;
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_token_hf_tienda !== 'function') return false;
  try {
    await bridge.guardar_token_hf_tienda(token)();
    await cargarEstadoTokenHF();
    return true;
  } catch {
    return false;
  }
}

export async function quitarTokenHFTienda(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_token_hf_tienda !== 'function') return;
  try {
    await bridge.guardar_token_hf_tienda('')();
    await cargarEstadoTokenHF();
  } catch {
    // Ignorar error de red/IPC al limpiar token
  }
}

export async function cargarTiendaVoces(): Promise<void> {
  if (estaModoPrivacidadVocesActivo()) {
    $bloqueadoPrivacidadVoces.set(true);
    return;
  }

  $bloqueadoPrivacidadVoces.set(false);
  const bridge = getEelBridge();
  if (typeof bridge?.obtener_catalogo_tienda_voces !== 'function') return;

  try {
    const rawCatalogo: unknown = await bridge.obtener_catalogo_tienda_voces()();
    const normalizado = normalizarCatalogoVoces(rawCatalogo);
    if (normalizado.length > 0) {
      $catalogoTiendaVoces.set(normalizado);
    }
  } catch {
    // Conservar catálogo local de respaldo
  }
}

export async function abrirRepoHFTienda(url: string): Promise<void> {
  if (!url) return;
  if (estaModoPrivacidadVocesActivo()) {
    mostrarToastLegacy(
      'Modo privacidad activo: enlaces externos bloqueados.',
      'advertencia'
    );
    return;
  }

  const bridge = getEelBridge();
  if (typeof bridge?.abrir_url_hf_tienda === 'function') {
    try {
      await bridge.abrir_url_hf_tienda(url)();
      return;
    } catch {
      // Fallback a window.open
    }
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank');
  }
}

export function actualizarProgresoVozTienda(vozId: string, pct: number): void {
  const actual = $descargasVocesEstado.get()[vozId];
  if (!actual) return;
  setMapEntry($descargasVocesEstado, vozId, {
    ...actual,
    pct: Number(pct) || 0,
  });
}

export function registrarBridgeEelTiendaVoces(): void {
  const bridge = getEelBridge();
  if (typeof bridge?.expose === 'function') {
    bridge.expose(actualizarProgresoVozTienda, 'actualizarProgresoVozTienda');
  }
}

export async function togglePausaDescargaTienda(vozId: string): Promise<void> {
  const actual = $descargasVocesEstado.get()[vozId];
  if (!actual) return;

  const pausar = actual.estado !== 'pausada';
  setMapEntry($descargasVocesEstado, vozId, {
    ...actual,
    estado: pausar ? 'pausada' : 'descargando',
  });

  const bridge = getEelBridge();
  if (!bridge) return;
  try {
    const rpc = pausar
      ? bridge.pausar_descarga_voz_tienda
      : bridge.reanudar_descarga_voz_tienda;
    if (typeof rpc === 'function') {
      await rpc(vozId)();
    }
  } catch {
    // Ignorar error transitorio de pausa/reanudación
  }
}

export async function cancelarDescargaTiendaUI(vozId: string): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.cancelar_descarga_voz_tienda === 'function') {
    try {
      await bridge.cancelar_descarga_voz_tienda(vozId)();
    } catch {
      // Limpiar estado local igualmente
    }
  }
  deleteMapEntry($descargasVocesEstado, vozId);
}

async function notificarFalloDescargaVoz(errorMsg: string): Promise<void> {
  const mensaje = construirMensajeErrorDescarga(errorMsg, traducirTextoLegacy);
  await mostrarAlertaLegacy(mensaje, 'advertencia');
}

export async function descargarVozTiendaUI(
  motor: string,
  vozId: string
): Promise<void> {
  if (estaModoPrivacidadVocesActivo()) {
    mostrarToastLegacy(
      'Modo privacidad activo: descargas externas bloqueadas.',
      'advertencia'
    );
    return;
  }

  const bridge = getEelBridge();
  if (typeof bridge?.descargar_voz_tienda !== 'function') return;

  setMapEntry($descargasVocesEstado, vozId, { estado: 'descargando', pct: 0 });
  try {
    const rawRes: unknown = await bridge.descargar_voz_tienda(motor, vozId)();
    deleteMapEntry($descargasVocesEstado, vozId);
    const res = normalizarResultadoDescarga(rawRes);
    if (res.ok) {
      await recargarCatalogoVocesLegacy();
      await cargarTiendaVoces();
      return;
    }
    if (!res.cancelada) {
      await notificarFalloDescargaVoz(res.error);
    }
  } catch {
    deleteMapEntry($descargasVocesEstado, vozId);
  }
}

function marcarVozNoInstaladaLocal(vozId: string): void {
  const actual = $catalogoTiendaVoces.get();
  $catalogoTiendaVoces.set(
    actual.map((v) => (v.id === vozId ? { ...v, instalada: false } : v))
  );
}

export async function eliminarVozTiendaUI(
  motor: string,
  vozId: string
): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.eliminar_voz_tienda !== 'function') return;

  setMapEntry($eliminandoVocesEstado, vozId, 'eliminando');
  try {
    const rawRes: unknown = await bridge.eliminar_voz_tienda(motor, vozId)();
    const res = normalizarResultadoDescarga(rawRes);
    if (res.ok) {
      setMapEntry($eliminandoVocesEstado, vozId, 'eliminada');
      marcarVozNoInstaladaLocal(vozId);
      deleteMapEntry($eliminandoVocesEstado, vozId);
      await recargarCatalogoVocesLegacy();
      await cargarTiendaVoces();
      return;
    }
  } catch {
    // Restaurar estado si falla la eliminación
  }
  deleteMapEntry($eliminandoVocesEstado, vozId);
}

export { normalizarVozItem };

