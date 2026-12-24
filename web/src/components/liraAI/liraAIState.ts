import { atom } from 'nanostores';
import {
  leerPrivacidadLegacyDOM,
  sincronizarObjetosLiraAILegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from '../../store';
import {
  crearConfigProveedoresInicial,
  crearEstadoIAInicial,
  crearStatsTokensInicial,
  esProveedorCloud,
} from './liraAIProveedoresCatalogo';
import type {
  ConfigProveedoresIA,
  EmbedMotorIA,
  EstadoLiraIA,
  EstadoMensajeUIIA,
  EstadoOllamaUIIA,
  EstadoProgresoIndexacionIA,
  ModeloCloudItem,
  ModoSalidaIA,
  StatsTokensIA,
  TabIAId,
} from './types';

export const $liraAIAbierto = atom<boolean>(false);
export const $tabIAActivo = atom<TabIAId>('chat');
export const $configProveedores = atom<ConfigProveedoresIA>(
  crearConfigProveedoresInicial()
);
export const $estadoIA = atom<EstadoLiraIA>(crearEstadoIAInicial());
export const $embedMotorIA = atom<EmbedMotorIA>('onnx_e5_small');
export const $ollamaEmbedModelIA = atom<string>('');
export const $rerankerActivoIA = atom<boolean>(false);
export const $modoSalidaIA = atom<ModoSalidaIA>('trazabilidad');
export const $statsTokensIA = atom<StatsTokensIA>(crearStatsTokensInicial());
export const $estadoOllamaHtml = atom<string>('');
export const $estadoOllamaUI = atom<EstadoOllamaUIIA>({
  estado: 'verificando',
  detalle: '',
});
export const $progresoIndexacion = atom<EstadoProgresoIndexacionIA>({
  visible: false,
  porcentaje: 0,
  textoHtml: '',
  enCurso: false,
  tono: 'info',
  titulo: '',
  detalle: '',
});
export const $estadoTestCloud = atom<EstadoMensajeUIIA>({
  tono: 'neutral',
  texto: '',
});
export const $estadoModelosCloud = atom<EstadoMensajeUIIA>({
  tono: 'neutral',
  texto: '',
});
export const $modelosCloudLista = atom<ModeloCloudItem[]>([]);
export const $apiKeyVisible = atom<boolean>(false);
export const $conectandoOllama = atom<boolean>(false);
export const $iniciandoOllama = atom<boolean>(false);
export const $refrescandoModelosCloud = atom<boolean>(false);
export const $probandoConexionCloud = atom<boolean>(false);

let syncInicialIACompletada = false;
let promesaSyncInicialIA: Promise<void> | null = null;

export function estaSyncInicialIACompletada(): boolean {
  return syncInicialIACompletada;
}

export function marcarSyncInicialIACompletada(): void {
  syncInicialIACompletada = true;
}

export function obtenerPromesaSyncInicialIA(): Promise<void> | null {
  return promesaSyncInicialIA;
}

export function registrarPromesaSyncInicialIA(promesa: Promise<void>): void {
  promesaSyncInicialIA = promesa;
}

export async function esperarSyncInicialIA(): Promise<void> {
  if (promesaSyncInicialIA) {
    await promesaSyncInicialIA;
  }
}

export function normalizarEmbedMotorIA(valor: unknown): EmbedMotorIA {
  if (valor === 'bm25_only' || valor === 'ollama') return valor;
  return 'onnx_e5_small';
}

export function invocarConfigurarRecuperacionEel(
  motor: EmbedMotorIA,
  modelo: string,
  reranker: boolean
): void {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.rag_configurar_recuperacion;
  if (typeof rpc === 'function') {
    void rpc(motor, modelo, reranker)();
  }
}

export function invocarConfigurarProveedorEel(
  prov: string,
  key: string,
  modelo: string
): void {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.rag_configurar_proveedor;
  if (typeof rpc === 'function') {
    void rpc(prov, key, modelo)();
  }
}

export function estaPrivacidadActivaIA(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}

export async function asegurarAjustesHidratadosIA(): Promise<void> {
  if (!$ajustesHidratados.get()) {
    await hidratarAjustesDesdeBackend();
  }
}

export function sincronizarEstadoConLegacyIA(): void {
  sincronizarObjetosLiraAILegacy(
    $configProveedores.get(),
    $estadoIA.get(),
    $modoSalidaIA.get()
  );
}

export function actualizarConfigProveedoresState(
  updater: (prev: ConfigProveedoresIA) => ConfigProveedoresIA
): ConfigProveedoresIA {
  const siguiente = updater($configProveedores.get());
  $configProveedores.set(siguiente);
  sincronizarEstadoConLegacyIA();
  return siguiente;
}

export function actualizarEstadoIAState(
  updater: (prev: EstadoLiraIA) => EstadoLiraIA
): EstadoLiraIA {
  const siguiente = updater($estadoIA.get());
  $estadoIA.set(siguiente);
  sincronizarEstadoConLegacyIA();
  return siguiente;
}

export function actualizarBadgeEstadoIA(_proveedor: string): void {
  // Badge #ia-status-badge gestionado reactivamente por LiraAIHeader.tsx
}

export async function persistirAjustesIA(): Promise<void> {
  await esperarSyncInicialIA();
  await asegurarAjustesHidratadosIA();
  const cfg = $configProveedores.get();
  const estado = $estadoIA.get();
  const modo = $modoSalidaIA.get();

  const proveedorPersistido =
    estaPrivacidadActivaIA() && esProveedorCloud(cfg.proveedorActivo)
      ? 'ollama'
      : cfg.proveedorActivo;

  if (
    typeof window !== 'undefined' &&
    typeof window.eel?.guardar_api_keys_json === 'function'
  ) {
    try {
      await window.eel.guardar_api_keys_json({
        proveedorActivo: proveedorPersistido,
        keys: { ...cfg.keys },
        modelos: { ...cfg.modelos },
      })();
    } catch {
      // Silencioso para no bloquear flujo UI
    }
  }

  await guardarAjustesParciales({
    ia_proveedor_activo: proveedorPersistido,
    ia_cloud_keys: { ...cfg.keys },
    ia_cloud_modelos: { ...cfg.modelos },
    ia_modelo_chat: estado.modeloChatSeleccionado,
    ia_modelo_embed: estado.modeloEmbedSeleccionado,
    ia_modo_salida: modo,
    ia_embed_motor: $embedMotorIA.get(),
    ia_embed_model: $ollamaEmbedModelIA.get(),
    ia_reranker_activo: $rerankerActivoIA.get(),
  });
}
