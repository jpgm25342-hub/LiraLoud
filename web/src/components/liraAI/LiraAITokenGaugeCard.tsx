import { useStore } from '@nanostores/preact';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { actualizarGaugeTokensUI } from './liraAIGaugeTokens';
import {
  PROVEEDORES_CLOUD,
  esProveedorCloud,
  obtenerColorGaugePorPorcentaje,
} from './liraAIProveedoresCatalogo';
import {
  $configProveedores,
  $estadoIA,
  $statsTokensIA,
  estaPrivacidadActivaIA,
} from './liraAIState';
import type { ConfigProveedoresIA, EstadoLiraIA, ProveedorIAId } from './types';

function formatearPorcentajeGauge(pct: number): string {
  const decimales = pct < 100 && pct > 0 ? 1 : 0;
  return `${pct.toFixed(decimales)}%`;
}

function obtenerEtiquetaMotor(
  prov: ProveedorIAId,
  config: ConfigProveedoresIA,
  estado: EstadoLiraIA
): string {
  if (esProveedorCloud(prov)) {
    const nomProv = PROVEEDORES_CLOUD[prov].nombre;
    const modeloActual = config.modelos[prov] || '';
    return `Motor: ${nomProv} (${modeloActual})`;
  }
  const modeloLocal = estado.modeloChatSeleccionado || 'Ollama';
  return `Motor: Local Ollama (${modeloLocal})`;
}

export function LiraAITokenGaugeCard() {
  const stats = useStore($statsTokensIA);
  const configProveedores = useStore($configProveedores);
  const estadoIA = useStore($estadoIA);

  const pct = stats.porcentajeRestante;
  const circum = 2 * Math.PI * 48;
  const offset = circum - (pct / 100.0) * circum;
  const colorGauge = obtenerColorGaugePorPorcentaje(pct);
  const provSeguro: ProveedorIAId = estaPrivacidadActivaIA()
    ? 'ollama'
    : configProveedores.proveedorActivo;
  const motorBadge = obtenerEtiquetaMotor(
    provSeguro,
    configProveedores,
    estadoIA
  );

  return (
    <div className="ia-config-card" id="ia-card-tokens-monitor">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <h4 style="margin:0; display:flex; align-items:center; gap:6px;">
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
          <span data-i18n="lbl-ia-consumo-tokens">
            {traducirTextoLegacy(
              'lbl-ia-consumo-tokens',
              'Consumo de Tokens & Cuota'
            )}
          </span>
        </h4>
        <button
          type="button"
          className="btn-accion-ia"
          onClick={() => void actualizarGaugeTokensUI(true)}
          title={traducirTextoLegacy(
            'ttl-actualizar-stats',
            'Actualizar estadísticas en tiempo real'
          )}
          data-i18n-title="ttl-actualizar-stats"
          style="padding:3px 8px; font-size:11px; display:flex; align-items:center; gap:4px;"
        >
          <svg
            viewBox="0 0 24 24"
            width="11"
            height="11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M23 4v6h-6" />
            <path d="M1 20v-6h6" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          <span data-i18n="btn-actualizar">
            {traducirTextoLegacy('btn-actualizar', 'Actualizar')}
          </span>
        </button>
      </div>

      <div className="ia-token-gauge-container">
        <div className="ia-gauge-svg-wrap">
          <svg className="ia-token-gauge-svg" viewBox="0 0 120 120">
            <circle className="ia-gauge-bg" cx="60" cy="60" r="48" />
            <circle
              className="ia-gauge-bar"
              id="ia-token-gauge-bar"
              cx="60"
              cy="60"
              r="48"
              strokeDasharray={circum.toFixed(1)}
              strokeDashoffset={offset.toFixed(1)}
              style={{ stroke: colorGauge }}
            />
          </svg>
          <div className="ia-gauge-center-text">
            <span className="ia-gauge-percent" id="ia-gauge-percent">
              {formatearPorcentajeGauge(pct)}
            </span>
            <span className="ia-gauge-label" data-i18n="lbl-ia-restante">
              {traducirTextoLegacy('lbl-ia-restante', 'Restante')}
            </span>
          </div>
        </div>

        <div className="ia-token-stats-details">
          <div className="ia-token-stat-item">
            <span className="ia-stat-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
              <span data-i18n="lbl-ia-tokens-disp">{traducirTextoLegacy('lbl-ia-tokens-disp', 'Tokens Disponibles:')}</span>
            </span>
            <span
              className="ia-stat-val highlight"
              id="ia-stat-tokens-restantes"
            >
              {`${stats.tokensRestantes.toLocaleString()} / ${stats.limiteTokens.toLocaleString()}`}
            </span>
          </div>
          <div className="ia-token-stat-item">
            <span className="ia-stat-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              <span data-i18n="lbl-ia-tokens-sesion">{traducirTextoLegacy('lbl-ia-tokens-sesion', 'Usados en esta Sesión:')}</span>
            </span>
            <span className="ia-stat-val" id="ia-stat-tokens-sesion">
              {`${stats.tokensUsadosSesion.toLocaleString()} tokens`}
            </span>
          </div>
          <div className="ia-token-stat-item">
            <span className="ia-stat-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              <span data-i18n="lbl-ia-ultima-consulta">{traducirTextoLegacy('lbl-ia-ultima-consulta', 'Última Consulta:')}</span>
            </span>
            <span className="ia-stat-val sub" id="ia-stat-tokens-ultimo">
              {`${stats.ultimoPromptTokens.toLocaleString()} in + ${stats.ultimoCompletionTokens.toLocaleString()} out`}
            </span>
          </div>
          <div className="ia-token-stat-item" id="ia-row-token-detalle">
            <span className="ia-stat-name" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
              <span data-i18n="lbl-ia-cuota-reset">{traducirTextoLegacy('lbl-ia-cuota-reset', 'Cuota / Reset API:')}</span>
            </span>
            <span
              className="ia-stat-val"
              id="ia-stat-tokens-detalle"
              title={stats.detalleApi}
              style="color:var(--ui-accent-warm); font-size:11px; font-weight:600; text-align:right; word-break:break-word;"
            >
              {stats.detalleApi}
            </span>
          </div>
          <div className="ia-token-stat-badge" id="ia-token-provider-badge">
            <span id="ia-token-badge-text">{motorBadge}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
