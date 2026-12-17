import { safeIdOllama } from './types';

export interface OllamaControlButtonsProps {
  nombre: string;
  estaPausado: boolean;
  idPrefijo: string;
  onPausar: (nombre: string) => void;
  onReanudar: (nombre: string) => void;
  onCancelar: (nombre: string) => void;
}

const BTN_PAUSA_STYLE =
  'width:30px; min-width:30px; height:30px; padding:0 !important; display:inline-flex; align-items:center; justify-content:center; border:none; border-radius:6px; cursor:pointer; background:var(--ui-warning); color:var(--ui-control-ink); flex-shrink:0;';

const BTN_CANCELAR_STYLE =
  'width:30px; min-width:30px; height:30px; padding:0 !important; display:inline-flex; align-items:center; justify-content:center; border:none; border-radius:6px; cursor:pointer; background:var(--ui-danger); color:var(--ui-control-ink); flex-shrink:0;';

const SVG_ICON_STYLE =
  'display:block;min-width:16px;min-height:16px;flex-shrink:0;pointer-events:none;';

export function OllamaControlButtons({
  nombre,
  estaPausado,
  idPrefijo,
  onPausar,
  onReanudar,
  onCancelar,
}: OllamaControlButtonsProps) {
  const pausaLabel = estaPausado ? 'Reanudar descarga' : 'Pausar descarga';
  const safePrefijo = idPrefijo || safeIdOllama(nombre);

  return (
    <>
      <button
        type="button"
        id={`btn-ollama-${safePrefijo}-pausa`}
        title={pausaLabel}
        aria-label={pausaLabel}
        onClick={() => (estaPausado ? onReanudar(nombre) : onPausar(nombre))}
        style={BTN_PAUSA_STYLE}
      >
        {estaPausado ? (
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={SVG_ICON_STYLE}
          >
            <polygon points="5 3 19 12 5 21 5 3" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={SVG_ICON_STYLE}
          >
            <rect x="6" y="4" width="4" height="16" />
            <rect x="14" y="4" width="4" height="16" />
          </svg>
        )}
      </button>
      <button
        type="button"
        id={`btn-ollama-${safePrefijo}-cancelar`}
        title="Cancelar descarga"
        aria-label="Cancelar descarga"
        onClick={() => onCancelar(nombre)}
        style={BTN_CANCELAR_STYLE}
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={SVG_ICON_STYLE}
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </>
  );
}
