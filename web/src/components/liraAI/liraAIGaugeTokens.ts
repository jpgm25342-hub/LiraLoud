import {
  $configProveedores,
  $statsTokensIA,
  estaPrivacidadActivaIA,
} from './liraAIState';
import type { ProveedorIAId, StatsTokensIA } from './types';

function normalizarNumero(raw: unknown): number {
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
}

async function obtenerStatsTokensBackend(
  prov: ProveedorIAId,
  key: string,
  forzarSyncAPI: boolean
): Promise<Record<string, unknown> | null> {
  const eel = window.eel;
  if (!eel) return null;

  const privacidad = estaPrivacidadActivaIA();
  const provSeguro: ProveedorIAId = privacidad ? 'ollama' : prov;

  let stats: Record<string, unknown> | null = null;
  if (
    !privacidad &&
    forzarSyncAPI &&
    typeof eel.rag_sincronizar_tokens_api === 'function'
  ) {
    stats = await eel.rag_sincronizar_tokens_api(provSeguro, key)();
  }
  if (!stats && typeof eel.rag_obtener_estadisticas_tokens === 'function') {
    stats = await eel.rag_obtener_estadisticas_tokens(provSeguro)();
  }
  return stats;
}

function parsearStatsTokens(raw: Record<string, unknown>): StatsTokensIA {
  const pctRaw = Number.parseFloat(String(raw.porcentaje_restante ?? 100));
  const pct = Number.isFinite(pctRaw) ? Math.max(0, Math.min(100, pctRaw)) : 100;
  return {
    porcentajeRestante: pct,
    tokensRestantes: normalizarNumero(raw.tokens_restantes),
    limiteTokens: normalizarNumero(raw.limite_tokens),
    tokensUsadosSesion: normalizarNumero(raw.tokens_usados_sesion),
    ultimoPromptTokens: normalizarNumero(raw.ultimo_prompt_tokens),
    ultimoCompletionTokens: normalizarNumero(raw.ultimo_completion_tokens),
    detalleApi:
      typeof raw.detalle_api === 'string' && raw.detalle_api
        ? raw.detalle_api
        : 'Información de cuota sincronizada',
  };
}

export async function actualizarGaugeTokensUI(
  forzarSyncAPI = false
): Promise<void> {
  try {
    if (typeof window.eel === 'undefined') return;
    const cfg = $configProveedores.get();
    const prov = estaPrivacidadActivaIA()
      ? 'ollama'
      : cfg.proveedorActivo || 'ollama';
    const key = prov === 'ollama' ? '' : cfg.keys[prov] || '';

    const raw = await obtenerStatsTokensBackend(prov, key, forzarSyncAPI);
    if (!raw || typeof raw !== 'object') return;

    const stats = parsearStatsTokens(raw);
    $statsTokensIA.set(stats);
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error actualizando gauge de tokens:', err);
  }
}
