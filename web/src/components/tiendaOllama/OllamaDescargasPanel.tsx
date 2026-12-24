import { useStore } from '@nanostores/preact';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { OllamaControlButtons } from './OllamaControlButtons';
import {
  $descargasActivas,
  cancelarDescargaOllama,
  pausarDescargaOllama,
  reanudarDescargaOllama,
} from './tiendaOllamaStore';
import { safeIdOllama } from './types';

export function OllamaDescargasPanel() {
  const descargasActivas = useStore($descargasActivas);
  const entries = Object.entries(descargasActivas);

  if (entries.length === 0) {
    return (
      <span data-i18n="lbl-ollama-sin-descargas">
        {traducirTextoLegacy(
          'lbl-ollama-sin-descargas',
          'No hay modelos con descarga pendiente'
        )}
      </span>
    );
  }

  return (
    <div style="display:flex; flex-direction:column; gap:8px;">
      {entries.map(([mod, infoM]) => {
        const safeId = safeIdOllama(mod);
        const statusColor = infoM.esError
          ? 'var(--ui-danger)'
          : infoM.pausado
            ? 'var(--ui-warning)'
            : 'var(--ui-accent-warm)';
        const statusText = infoM.esError
          ? infoM.estado
          : `${infoM.estado} (${infoM.pct}%)`;

        return (
          <div
            key={mod}
            id={`ollama-panel-row-${safeId}`}
            style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-bottom:6px; border-bottom:1px solid var(--ui-border-subtle);"
          >
            <div style="flex:1; min-width:0;">
              <div style="font-weight:600; color:inherit; word-break:break-all; font-size:11.5px;">
                {mod}
              </div>
              <div
                id={`ollama-panel-status-${safeId}`}
                style={`font-size:11px; color:${statusColor}; margin-top:2px;`}
              >
                {statusText}
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-shrink:0;">
              <OllamaControlButtons
                nombre={mod}
                estaPausado={infoM.pausado}
                idPrefijo={`panel-${safeId}`}
                onPausar={(n) => void pausarDescargaOllama(n)}
                onReanudar={(n) => void reanudarDescargaOllama(n)}
                onCancelar={(n) => void cancelarDescargaOllama(n)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
