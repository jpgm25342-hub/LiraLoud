import { useStore } from '@nanostores/preact';
import type { JSX } from 'preact';
import { memo } from 'preact/compat';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  copiarResultadoIA,
  escucharResultadoIA,
} from '../../engines/liraAIAudioEventos';
import {
  $promptsPersonalizados,
  editarPromptGuardado,
  ejecutarPromptGuardado,
  eliminarPromptGuardado,
  guardarPromptPersonalizado,
  importarResultadoIAANotas,
} from './liraAIPromptsStore';
import {
  ejecutarSolicitudIA,
  ejecutarSolicitudPersonalizada,
} from './liraAISolicitudesStore';

interface LiraAISolicitudesTabProps {
  activo: boolean;
}

interface CardSolicitudDef {
  tipo: string;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
  icono: () => JSX.Element;
}

const CARDS_SOLICITUD: readonly CardSolicitudDef[] = [
  {
    tipo: 'resumen',
    titleKey: 'lbl-ia-card-resumen',
    titleFallback: 'Resumen Ejecutivo',
    descKey: 'lbl-ia-card-resumen-desc',
    descFallback: 'Objetivo general, metodología, puntos clave y conclusión.',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    tipo: 'conclusiones',
    titleKey: 'lbl-ia-card-conclusiones',
    titleFallback: 'Conclusiones Clave',
    descKey: 'lbl-ia-card-conclusiones-desc',
    descFallback: 'Hallazgos numéricos, resultados e implicaciones.',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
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
    tipo: 'conceptos',
    titleKey: 'lbl-ia-card-conceptos',
    titleFallback: 'Glosario & Conceptos',
    descKey: 'lbl-ia-card-conceptos-desc',
    descFallback: 'Explicación concisa de términos técnicos y fórmulas.',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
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
    tipo: 'flashcards',
    titleKey: 'lbl-ia-card-flashcards',
    titleFallback: 'Preguntas de Estudio',
    descKey: 'lbl-ia-card-flashcards-desc',
    descFallback: '5 preguntas clave con respuestas para autoevaluación.',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
];

function ListaPromptsGuardados() {
  const lista = useStore($promptsPersonalizados);

  if (lista.length === 0) {
    return (
      <div style="font-size:11.5px; color:var(--ui-ink-muted); text-align:center; padding:6px;">
        No tienes prompts guardados aún.
      </div>
    );
  }

  return (
    <>
      {lista.map((p, idx) => (
        <div
          key={`${idx}-${p.titulo}`}
          className="ia-prompt-saved-card"
          style="background:var(--ui-panel); border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 8px); padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;"
        >
          <div style="flex:1; min-width:0;">
            <div
              className="ia-prompt-saved-title"
              style="font-weight:700; font-size:12px; color:var(--ui-ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"
            >
              {p.titulo || 'Prompt sin título'}
            </div>
            <div
              className="ia-prompt-saved-desc"
              style="font-size:11px; color:var(--ui-ink-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"
            >
              {p.prompt}
            </div>
          </div>
          <div style="display:flex; gap:4px; flex-shrink:0;">
            <button
              type="button"
              title="Ejecutar este prompt"
              onClick={() => ejecutarPromptGuardado(idx)}
              style="width:28px; min-width:28px; height:28px; padding:0 !important; display:inline-flex; align-items:center; justify-content:center; border:none; border-radius:var(--ui-radius-sm, 6px); cursor:pointer; background:var(--ui-active-bg); color:var(--ui-active-ink);"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                style="display:block;pointer-events:none;"
              >
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </button>
            <button
              type="button"
              title="Editar prompt"
              onClick={() => editarPromptGuardado(idx)}
              style="width:28px; min-width:28px; height:28px; padding:0 !important; display:inline-flex; align-items:center; justify-content:center; border:none; border-radius:var(--ui-radius-sm, 6px); cursor:pointer; background:var(--ui-control-bg); color:var(--ui-control-ink);"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                style="display:block;pointer-events:none;"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
            <button
              type="button"
              title="Eliminar prompt"
              onClick={() => void eliminarPromptGuardado(idx)}
              style="width:28px; min-width:28px; height:28px; padding:0 !important; display:inline-flex; align-items:center; justify-content:center; border:none; border-radius:var(--ui-radius-sm, 6px); cursor:pointer; background:var(--ui-control-bg); color:var(--ui-accent-warm);"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                style="display:block;pointer-events:none;"
              >
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

const TarjetaResultadoSolicitud = memo(
  function TarjetaResultadoSolicitud() {
    return (
      <div
        className="ia-resultado-box"
        id="ia-resultado-box"
        style="display:none;"
      >
        <div className="ia-resultado-header">
          <span
            className="ia-resultado-titulo"
            id="ia-resultado-titulo"
            style="display:flex; align-items:center; gap:5px;"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
            <span>
              {traducirTextoLegacy(
                'lbl-ia-resultado-titulo',
                'Resultado de Solicitud'
              )}
            </span>
          </span>
          <div className="ia-resultado-acciones">
            <button
              type="button"
              className="btn-accion-ia"
              id="btn-ia-escuchar-solicitud"
              data-testid="btn-ia-escuchar-solicitud"
              onClick={escucharResultadoIA}
              title={traducirTextoLegacy(
                'ttl-ia-escuchar',
                'Escuchar este resumen con la voz de Piper TTS'
              )}
              data-i18n-title="ttl-ia-escuchar"
              style="display:flex; align-items:center; gap:4px;"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
              <span data-i18n="btn-ia-escuchar">
                {traducirTextoLegacy('btn-ia-escuchar', 'Escuchar')}
              </span>
            </button>
            <button
              type="button"
              className="btn-accion-ia"
              data-testid="btn-ia-copiar-resultado"
              onClick={copiarResultadoIA}
              title={traducirTextoLegacy(
                'ttl-copiar-texto',
                'Copiar texto al portapapeles'
              )}
              data-i18n-title="ttl-copiar-texto"
              style="display:flex; align-items:center; gap:4px;"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span data-i18n="btn-copiar">
                {traducirTextoLegacy('btn-copiar', 'Copiar')}
              </span>
            </button>
            <button
              type="button"
              className="btn-accion-ia"
              data-testid="btn-ia-importar-notas"
              onClick={() => void importarResultadoIAANotas()}
              title={traducirTextoLegacy(
                'ttl-ia-a-notas',
                'Guardar esta respuesta como una nota del documento'
              )}
              data-i18n-title="ttl-ia-a-notas"
              style="display:flex; align-items:center; gap:4px;"
            >
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
              <span data-i18n="btn-ia-a-notas">
                {traducirTextoLegacy('btn-ia-a-notas', 'A Notas')}
              </span>
            </button>
          </div>
        </div>
        <div className="ia-resultado-cuerpo" id="ia-resultado-cuerpo" />
      </div>
    );
  },
  () => true
);

export function LiraAISolicitudesTab({ activo }: LiraAISolicitudesTabProps) {
  return (
    <div
      className={`ia-tab-panel${activo ? ' active' : ''}`}
      id="ia-tab-solicitudes"
    >
      <div className="ia-solicitudes-scroll">
        <div className="ia-grid-solicitudes">
          {CARDS_SOLICITUD.map((card) => (
            <button
              key={card.tipo}
              type="button"
              className="ia-card-solicitud"
              onClick={() => void ejecutarSolicitudIA(card.tipo)}
            >
              <span className="ia-card-icon">{card.icono()}</span>
              <span className="ia-card-title" data-i18n={card.titleKey}>
                {traducirTextoLegacy(card.titleKey, card.titleFallback)}
              </span>
              <span className="ia-card-desc" data-i18n={card.descKey}>
                {traducirTextoLegacy(card.descKey, card.descFallback)}
              </span>
            </button>
          ))}
        </div>

        <div
          className="ia-prompts-box"
          style="margin-top: 12px; padding: 10px; background: var(--ui-card); border: 1px solid var(--ui-divider); border-radius: var(--ui-radius-md, 10px);"
        >
          <label
            className="ia-prompts-label"
            style="display:flex; align-items:center; gap:5px; font-size: 11px; font-weight: 700; color: var(--ui-ink-muted); margin-bottom: 6px;"
          >
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            <span data-i18n="lbl-ia-prompts-guardados">
              {traducirTextoLegacy(
                'lbl-ia-prompts-guardados',
                'PROMPTS PERSONALIZADOS GUARDADOS:'
              )}
            </span>
          </label>
          <input
            type="text"
            id="ia-prompt-titulo"
            placeholder={traducirTextoLegacy(
              'ph-ia-prompt-titulo',
              'Nombre del prompt (ej: Resumen Clínico Detallado)...'
            )}
            data-i18n-placeholder="ph-ia-prompt-titulo"
            style="width:100%; box-sizing:border-box; padding:7px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 8px); font-size:12px; margin-bottom:6px; background:var(--ui-panel); color:var(--ui-ink);"
          />
          <textarea
            id="ia-input-solicitud-custom"
            rows={3}
            placeholder={traducirTextoLegacy(
              'ph-ia-prompt-custom',
              'Escribe o pega aquí tu prompt largo para reutilizarlo con un clic...'
            )}
            data-i18n-placeholder="ph-ia-prompt-custom"
            style="width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 8px); font-size:12px; resize:vertical; font-family:inherit; background:var(--ui-panel); color:var(--ui-ink);"
          />
          <div style="display:flex; gap:6px; margin-top:6px;">
            <button
              type="button"
              className="btn-accion-ia"
              data-testid="btn-ia-guardar-prompt"
              style="flex:1; background:var(--ui-control-bg); color:var(--ui-control-ink); border-color:var(--ui-divider); padding:7px 12px; justify-content:center;"
              onClick={() => void guardarPromptPersonalizado()}
              data-i18n="btn-ia-guardar-prompt"
            >
              {traducirTextoLegacy('btn-ia-guardar-prompt', 'Guardar Prompt')}
            </button>
            <button
              type="button"
              className="btn-accion-ia"
              data-testid="btn-ia-ejecutar-ahora"
              style="flex:1; background:var(--ui-active-bg); color:var(--ui-active-ink); border-color:var(--ui-active-bg); padding:7px 12px; justify-content:center;"
              onClick={ejecutarSolicitudPersonalizada}
              data-i18n="btn-ia-ejecutar-ahora"
            >
              {traducirTextoLegacy('btn-ia-ejecutar-ahora', 'Ejecutar Ahora')}
            </button>
          </div>
          <div
            id="ia-lista-prompts-guardados"
            style="display:flex; flex-direction:column; gap:6px; margin-top:10px;"
          >
            <ListaPromptsGuardados />
          </div>
        </div>

        <TarjetaResultadoSolicitud />
      </div>
    </div>
  );
}