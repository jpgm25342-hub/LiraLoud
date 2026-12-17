import { useStore } from '@nanostores/preact';
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $docNombreChatIA,
  autoAjustarTextarea,
  enviarMensajeChatIA,
  enviarSugerenciaChipIA,
  manejarKeydownChat,
  mostrarSaludoInicialChat,
  reiniciarChatIA,
} from './liraAIChatStore';
import {
  $configFuentesIA,
  construirTextoResumenFuentesIA,
} from './liraAIFuentesStore';
import { cambiarTabIA } from './liraAIOllamaTokensStore';
import { obtenerColorGaugePorPorcentaje } from './liraAIProveedoresCatalogo';
import { cambiarModoSalidaIA } from './liraAIProveedoresStore';
import { $estadoIA, $modoSalidaIA, $statsTokensIA } from './liraAIState';

interface LiraAIChatTabProps {
  activo: boolean;
}

interface ChipSugerenciaDef {
  clave: 'trata' | 'puntos' | 'metodo';
  i18nKey: string;
  fallback: string;
  icono: () => JSX.Element;
}

const CHIPS_SUGERENCIA_UI: readonly ChipSugerenciaDef[] = [
  {
    clave: 'trata',
    i18nKey: 'btn-ia-chip-trata',
    fallback: '¿De qué trata este PDF?',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7z" />
      </svg>
    ),
  },
  {
    clave: 'puntos',
    i18nKey: 'btn-ia-chip-puntos',
    fallback: 'Puntos más importantes',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
  },
  {
    clave: 'metodo',
    i18nKey: 'btn-ia-chip-metodo',
    fallback: 'Metodología usada',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M6 18h8" />
        <path d="M3 22h18" />
        <path d="M14 22a7 7 0 1 0 0-14h-1" />
        <path d="M9 14h2" />
        <path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2z" />
        <path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3" />
      </svg>
    ),
  },
];

function obtenerColoresBadgeFuentes(usaPdf: boolean): {
  background: string;
  color: string;
  borderColor: string;
} {
  if (!usaPdf) {
    return {
      background: 'var(--ui-accent-warm-tint)',
      color: 'var(--ui-warning)',
      borderColor: 'var(--ui-border)',
    };
  }
  return {
    background: 'var(--ui-accent-warm-tint)',
    color: 'var(--ui-accent-warm)',
    borderColor: 'var(--ui-divider)',
  };
}

export function LiraAIChatTab({ activo }: LiraAIChatTabProps) {
  const docNombre = useStore($docNombreChatIA);
  const configFuentes = useStore($configFuentesIA);
  const modoSalida = useStore($modoSalidaIA);
  const stats = useStore($statsTokensIA);
  const estadoIA = useStore($estadoIA);
  const historialRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = historialRef.current;
    if (el && el.childElementCount === 0) {
      mostrarSaludoInicialChat();
    }
  }, []);

  const resumenFuentes = construirTextoResumenFuentesIA(configFuentes);
  const coloresFuentes = obtenerColoresBadgeFuentes(configFuentes.pdf);
  const colorMiniDot = obtenerColorGaugePorPorcentaje(stats.porcentajeRestante);

  return (
    <div
      className={`ia-tab-panel${activo ? ' active' : ''}`}
      id="ia-tab-chat"
    >
      <div
        className="ia-chat-doc-header"
        style="display: flex; justify-content: space-between; align-items: center; padding: 6px 14px; background: var(--ui-card); border-bottom: 1px solid var(--ui-divider); font-size: 11.5px; color: var(--ui-ink-muted);"
      >
        <div style="display:flex; align-items:center; gap:8px; overflow:hidden; max-width:55%;">
          <span
            id="ia-chat-doc-nombre"
            title={docNombre}
            style="display:flex; align-items:center; gap:5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            {docNombre}
          </span>
          <span
            id="ia-badge-fuentes-activas"
            onClick={() => cambiarTabIA('fuentes')}
            title={traducirTextoLegacy(
              'ttl-ia-fuentes-activas',
              'Fuentes activas para esta consulta (clic para configurar)'
            )}
            data-i18n-title="ttl-ia-fuentes-activas"
            style={{
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: coloresFuentes.background,
              color: coloresFuentes.color,
              fontSize: '10.5px',
              fontWeight: '700',
              padding: '2px 7px',
              borderRadius: '10px',
              border: `1px solid ${coloresFuentes.borderColor}`,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="11"
              height="11"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            {`Fuentes: ${resumenFuentes}`}
          </span>
        </div>

        <div style="display:flex; align-items:center; gap:6px;">
          <select
            id="sel-ia-modo-salida"
            className="sel-ia-modo-salida"
            value={modoSalida}
            onChange={(e) => {
              cambiarModoSalidaIA(e.currentTarget.value);
              guardarTodosAjustesLegacy();
            }}
            title={traducirTextoLegacy(
              'ttl-ia-modo-salida',
              'Estilo de respuesta del RAG: Trazabilidad 1:1 o Prosa Fluida'
            )}
            data-i18n-title="ttl-ia-modo-salida"
            style="padding:2px 6px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 6px); font-size:11px; font-weight:600; background:var(--ui-input-bg); color:var(--ui-ink); cursor:pointer;"
          >
            <option value="trazabilidad" data-i18n="opt-ia-trazabilidad-corto">
              {traducirTextoLegacy(
                'opt-ia-trazabilidad-corto',
                '🎯 Trazabilidad 1:1'
              )}
            </option>
            <option value="prosa" data-i18n="opt-ia-prosa-corto">
              {traducirTextoLegacy('opt-ia-prosa-corto', '📖 Prosa Fluida')}
            </option>
          </select>

          <div
            className="ia-chat-mini-token-badge"
            id="ia-chat-mini-tokens"
            title={traducirTextoLegacy(
              'ttl-ia-mini-tokens',
              'Tokens restantes para este proveedor (clic para ver detalles)'
            )}
            data-i18n-title="ttl-ia-mini-tokens"
            onClick={() => cambiarTabIA('config')}
            style="cursor:pointer; display:flex; align-items:center; gap:5px; background:var(--ui-card); border:1px solid var(--ui-divider); padding:2px 8px; border-radius:12px; font-size:11px; font-weight:600; color:var(--ui-ink-muted); transition:all 0.2s;"
          >
            <span
              className="ia-mini-dot"
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: colorMiniDot,
                display: 'inline-block',
              }}
            />
            <span id="ia-mini-tokens-texto">
              {`Tokens: ${stats.porcentajeRestante.toFixed(0)}%`}
            </span>
          </div>

          <button
            type="button"
            className="ia-btn-reiniciar-chat"
            onClick={() => void reiniciarChatIA()}
            title={traducirTextoLegacy(
              'ttl-ia-reiniciar-chat',
              'Reiniciar chat y borrar memoria de este documento'
            )}
            data-i18n-title="ttl-ia-reiniciar-chat"
            style="background: var(--ui-card); border: 1px solid var(--ui-divider); padding: 3px 8px; border-radius: var(--ui-radius-sm, 6px); font-size: 11px; color: var(--ui-ink-muted); cursor: pointer; display: flex; align-items: center; gap: 4px; transition: all 0.2s;"
          >
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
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
            <span data-i18n="btn-ia-reiniciar">
              {traducirTextoLegacy('btn-ia-reiniciar', 'Reiniciar')}
            </span>
          </button>
        </div>
      </div>

      {/* Host imperativo gestionado por liraAIChatStore.ts y liraAIAudioEngine.ts */}
      <div className="ia-chat-historial" id="ia-chat-historial" ref={historialRef} />

      <div className="ia-sugerencias-box">
        {CHIPS_SUGERENCIA_UI.map((chip) => (
          <button
            key={chip.clave}
            type="button"
            className="ia-chip-sugerencia"
            onClick={() => void enviarSugerenciaChipIA(chip.clave)}
          >
            {chip.icono()}
            <span data-i18n={chip.i18nKey}>
              {traducirTextoLegacy(chip.i18nKey, chip.fallback)}
            </span>
          </button>
        ))}
      </div>

      <div className="ia-input-container">
        <textarea
          className="ia-textarea"
          id="ia-chat-input"
          data-testid="ia-chat-input"
          placeholder={traducirTextoLegacy(
            'ph-ia-chat-input',
            'Haz una pregunta sobre el documento...'
          )}
          data-i18n-placeholder="ph-ia-chat-input"
          rows={1}
          onInput={(e) => autoAjustarTextarea(e.currentTarget)}
          onKeyDown={(e) => manejarKeydownChat(e)}
        />
        <button
          type="button"
          className="btn-enviar-ia"
          id="btn-ia-chat-enviar"
          data-testid="btn-ia-chat-enviar"
          disabled={estadoIA.enProceso}
          onClick={() => void enviarMensajeChatIA()}
          title={traducirTextoLegacy('ttl-ia-enviar', 'Enviar mensaje (Enter)')}
          data-i18n-title="ttl-ia-enviar"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
