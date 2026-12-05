import {
  esProveedorCloud,
  obtenerColorGaugePorPorcentaje,
  PROVEEDORES_CLOUD,
} from './liraAIProveedoresCatalogo';
import {
  $configProveedores,
  $estadoIA,
  $statsTokensIA,
  estaPrivacidadActivaIA,
} from './liraAIState';
import type { ProveedorIAId, StatsTokensIA } from './types';

function setTextoElemento(id: string, valor: string): void {
  const el = document.getElementById(id);
  if (el) el.innerText = valor;
}

function formatearNumero(n: unknown): string {
  if (typeof n === 'number' && Number.isFinite(n)) {
    return n.toLocaleString();
  }
  if (typeof n === 'string' && n.trim().length > 0) {
    return n;
  }
  return '0';
}

function normalizarNumero(raw: unknown): number {
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
}

function aplicarAnilloGaugeDOM(pct: number): void {
  const circum = 2 * Math.PI * 48;
  const offset = circum - (pct / 100.0) * circum;
  const bar = document.getElementById('ia-token-gauge-bar');
  const miniDot = document.querySelector('#ia-chat-mini-tokens .ia-mini-dot');
  if (!bar) return;

  bar.style.strokeDasharray = `${circum.toFixed(1)}`;
  bar.style.strokeDashoffset = `${offset.toFixed(1)}`;
  const color = obtenerColorGaugePorPorcentaje(pct);
  bar.style.stroke = color;
  if (miniDot instanceof HTMLElement) {
    miniDot.style.background = color;
  }
}

function obtenerEtiquetasModeloGauge(prov: ProveedorIAId): {
  nomProv: string;
  modeloActual: string;
} {
  const cfg = $configProveedores.get();
  const est = $estadoIA.get();
  if (esProveedorCloud(prov)) {
    return {
      nomProv: PROVEEDORES_CLOUD[prov].nombre,
      modeloActual: cfg.modelos[prov] || '',
    };
  }
  return {
    nomProv: 'Local Ollama',
    modeloActual: est.modeloChatSeleccionado || 'Ollama',
  };
}

function aplicarTextosGaugeDOM(
  prov: ProveedorIAId,
  stats: StatsTokensIA
): void {
  const pct = stats.porcentajeRestante;
  const decimales = pct < 100 && pct > 0 ? 1 : 0;
  setTextoElemento('ia-gauge-percent', `${pct.toFixed(decimales)}%`);
  setTextoElemento('ia-mini-tokens-texto', `Tokens: ${pct.toFixed(0)}%`);
  setTextoElemento(
    'ia-stat-tokens-restantes',
    `${formatearNumero(stats.tokensRestantes)} / ${formatearNumero(stats.limiteTokens)}`
  );
  setTextoElemento(
    'ia-stat-tokens-sesion',
    `${formatearNumero(stats.tokensUsadosSesion)} tokens`
  );
  setTextoElemento(
    'ia-stat-tokens-ultimo',
    `${formatearNumero(stats.ultimoPromptTokens)} in + ${formatearNumero(stats.ultimoCompletionTokens)} out`
  );

  const { nomProv, modeloActual } = obtenerEtiquetasModeloGauge(prov);
  setTextoElemento('ia-token-badge-text', `Motor: ${nomProv} (${modeloActual})`);

  const txtDetalle = document.getElementById('ia-stat-tokens-detalle');
  if (txtDetalle) {
    txtDetalle.innerText = stats.detalleApi;
    txtDetalle.title = stats.detalleApi;
  }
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
    aplicarAnilloGaugeDOM(stats.porcentajeRestante);
    aplicarTextosGaugeDOM(prov, stats);
  } catch (err) {
    console.warn('⚠️ [LiraAI] Error actualizando gauge de tokens:', err);
  }
}
