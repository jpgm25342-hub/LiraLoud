import { useStore } from '@nanostores/preact';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { LiraAIFuenteNotasCard } from './LiraAIFuenteNotasCard';
import { LiraAIFuenteSubrayadosCard } from './LiraAIFuenteSubrayadosCard';
import {
  $configFuentesIA,
  actualizarEstadoFuentesUI,
  construirTextoResumenFuentesIA,
} from './liraAIFuentesStore';

interface LiraAIFuentesTabProps {
  activo: boolean;
}

export function LiraAIFuentesTab({ activo }: LiraAIFuentesTabProps) {
  const configFuentes = useStore($configFuentesIA);
  const textoResumen = construirTextoResumenFuentesIA(configFuentes);

  return (
    <div
      className={`ia-tab-panel${activo ? ' active' : ''}`}
      id="ia-tab-fuentes"
    >
      <div className="ia-config-scroll">
        <div className="ia-config-card">
          <h4 style="display:flex; align-items:center; gap:6px; margin:0 0 4px 0;">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="var(--ui-svg-main)"
              strokeWidth="2"
            >
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span data-i18n="lbl-ia-fuentes-titulo">
              {traducirTextoLegacy(
                'lbl-ia-fuentes-titulo',
                'Fuentes de Información para Lira AI'
              )}
            </span>
          </h4>
          <p
            style="font-size:12px; color:var(--ui-ink-muted); margin:0 0 10px 0; line-height:1.4;"
            data-i18n="lbl-ia-fuentes-desc"
          >
            {traducirTextoLegacy(
              'lbl-ia-fuentes-desc',
              'Selecciona qué fuentes alimentar a la IA para responder tus dudas y generar resúmenes:'
            )}
          </p>
          <div
            id="ia-fuentes-resumen-banner"
            style="background:var(--ui-card); border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 8px); padding:8px 12px; font-size:12px; font-weight:600; color:var(--ui-ink); display:flex; align-items:center; gap:6px;"
          >
            <span style="display:flex; align-items:center; gap:4px;">
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <circle cx="12" cy="12" r="6" />
                <circle cx="12" cy="12" r="2" />
              </svg>
              <span data-i18n="lbl-ia-contexto-activo">
                {traducirTextoLegacy(
                  'lbl-ia-contexto-activo',
                  'Contexto activo:'
                )}
              </span>
            </span>{' '}
            <span id="ia-fuentes-resumen-texto">{textoResumen}</span>
          </div>
        </div>

        <div className="ia-config-card ia-fuente-card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div style="display:flex; align-items:center; gap:10px;">
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="var(--ui-svg-main)"
                strokeWidth="2"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <div>
                <h4
                  style="margin:0; font-size:13px;"
                  data-i18n="lbl-ia-fuente-pdf-titulo"
                >
                  {traducirTextoLegacy(
                    'lbl-ia-fuente-pdf-titulo',
                    'Documento Activo (PDF)'
                  )}
                </h4>
                <span
                  style="font-size:11px; color:var(--ui-ink-muted);"
                  data-i18n="lbl-ia-fuente-pdf-desc"
                >
                  {traducirTextoLegacy(
                    'lbl-ia-fuente-pdf-desc',
                    'Búsqueda vectorial RAG en todo el libro'
                  )}
                </span>
              </div>
            </div>
            <input
              type="checkbox"
              id="chk-ia-fuente-pdf"
              className="switch-individual"
              defaultChecked
              onChange={() => {
                actualizarEstadoFuentesUI();
                guardarTodosAjustesLegacy();
              }}
            />
          </div>
        </div>

        <LiraAIFuenteSubrayadosCard
          mostrarOpciones={configFuentes.subrayados}
        />
        <LiraAIFuenteNotasCard mostrarOpciones={configFuentes.notas} />
      </div>
    </div>
  );
}