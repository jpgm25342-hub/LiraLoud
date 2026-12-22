import { useStore } from '@nanostores/preact';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { OllamaDescargasPanel, abrirTiendaOllama } from '../tiendaOllama';
import {
  conectarOIniciarOllama,
  seleccionarModeloChatOllama,
} from './liraAIOllamaTokensStore';
import {
  $conectandoOllama,
  $configProveedores,
  $estadoIA,
  $estadoOllamaUI,
} from './liraAIState';
import type { EstadoOllamaUIIA } from './types';

function EstadoOllamaTexto({ estado }: { estado: EstadoOllamaUIIA }) {
  if (estado.estado === 'online') {
    return (
      <>
        <span style="color:var(--ui-success); font-weight:bold;">🟢 Conectado</span>{' '}
        ({estado.detalle})
      </>
    );
  }
  if (estado.estado === 'offline') {
    return (
      <>
        <span style="color:var(--ui-danger); font-weight:bold;">🔴 Desconectado</span>
        <br />
        <small style="color:var(--ui-ink-muted);">{estado.detalle}</small>
      </>
    );
  }
  return (
    <span>{traducirTextoLegacy('lbl-verificando', 'Verificando...')}</span>
  );
}

function ContenidoBotonOllama({ conectando }: { conectando: boolean }) {
  if (conectando) {
    return <>Conectando...</>;
  }
  return (
    <>
      <svg
        viewBox="0 0 24 24"
        width="13"
        height="13"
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
      <span data-i18n="btn-conectar-ollama">
        {traducirTextoLegacy('btn-conectar-ollama', 'Conectar / Iniciar Ollama')}
      </span>
    </>
  );
}

export function LiraAIOllamaCard() {
  const configProveedores = useStore($configProveedores);
  const estadoIA = useStore($estadoIA);
  const estadoOllamaUI = useStore($estadoOllamaUI);
  const conectandoOllama = useStore($conectandoOllama);

  const esOllama = configProveedores.proveedorActivo === 'ollama';
  const hayModelosLocal = estadoIA.modelosChat.length > 0;
  const modeloChatVal = hayModelosLocal
    ? estadoIA.modeloChatSeleccionado
    : 'llama3.2';

  return (
    <div
      className="ia-config-card"
      id="ia-card-local-ollama"
      style={`display:${esOllama ? 'block' : 'none'};`}
    >
      <h4 style="display:flex; align-items:center; gap:6px;">
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="#6366f1"
          strokeWidth="2"
        >
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </svg>
        <span data-i18n="lbl-ia-servidor-local">
          {traducirTextoLegacy(
            'lbl-ia-servidor-local',
            'Servidor y Modelos Locales (Ollama)'
          )}
        </span>
      </h4>

      <div className="ia-info-row">
        <span data-i18n="lbl-ia-estado-servidor">
          {traducirTextoLegacy(
            'lbl-ia-estado-servidor',
            'Estado del Servidor:'
          )}
        </span>
        <span id="ia-config-ollama-status">
          <EstadoOllamaTexto estado={estadoOllamaUI} />
        </span>
      </div>

      <div
        className="ia-info-row"
        style="flex-direction: column; align-items: flex-start; gap: 4px; padding-top: 8px;"
      >
        <span data-i18n="lbl-ia-modelo-local">
          {traducirTextoLegacy(
            'lbl-ia-modelo-local',
            'Modelo de Generación Local:'
          )}
        </span>
        <select
          id="ia-select-modelo-chat"
          value={modeloChatVal}
          onChange={(e) => {
            void seleccionarModeloChatOllama(e.currentTarget.value);
            guardarTodosAjustesLegacy();
          }}
          style="width:100%; padding:6px; border:1px solid var(--ui-divider); background:var(--ui-input-bg); color:var(--ui-ink); border-radius:6px; font-size:12px;"
        >
          {hayModelosLocal ? (
            estadoIA.modelosChat.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))
          ) : (
            <option value="llama3.2">llama3.2 (No detectado aún)</option>
          )}
        </select>
      </div>

      <div style="margin-top: 10px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; gap:8px;">
          <button
            type="button"
            className="btn-accion-ia"
            id="btn-conectar-ollama"
            disabled={conectandoOllama}
            onClick={() => void conectarOIniciarOllama()}
            style="flex:1; justify-content:center; padding:8px; display:flex; align-items:center; gap:6px;"
          >
            <ContenidoBotonOllama conectando={conectandoOllama} />
          </button>
          <button
            type="button"
            className="btn-accion-ia"
            id="btn-tienda-ollama"
            onClick={() => void abrirTiendaOllama()}
            style="padding:8px 12px; display:flex; align-items:center; gap:6px; background:var(--ui-active-bg); color:var(--ui-active-ink); border:none; border-radius:6px; cursor:pointer; font-weight:600;"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span data-i18n="btn-tienda">
              {traducirTextoLegacy('btn-tienda', 'Tienda')}
            </span>
          </button>
        </div>

        <label style="display:flex; align-items:center; gap:8px; font-size:12px; cursor:pointer; color:var(--ui-ink);">
          <input
            type="checkbox"
            id="chk-ollama-auto-inicio"
            onChange={() => guardarTodosAjustesLegacy()}
          />
          <span data-i18n="lbl-ollama-auto-inicio">
            {traducirTextoLegacy(
              'lbl-ollama-auto-inicio',
              'Arrancar Ollama al iniciar la aplicación'
            )}
          </span>
        </label>

        <label style="display:flex; align-items:center; gap:8px; font-size:12px; cursor:pointer; color:var(--ui-ink);">
          <input
            type="checkbox"
            id="chk-ollama-auto-solicitud"
            onChange={() => guardarTodosAjustesLegacy()}
          />
          <span data-i18n="lbl-ollama-auto-solicitud">
            {traducirTextoLegacy(
              'lbl-ollama-auto-solicitud',
              'Arrancar Ollama automáticamente al pedir solicitud de IA'
            )}
          </span>
        </label>

        <div
          id="ollama-descargas-panel"
          style="margin-top:4px; padding:8px 10px; background:var(--ui-elevated); border:1px solid var(--ui-divider); border-radius:8px; font-size:12px; color:var(--ui-ink-muted);"
        >
          <OllamaDescargasPanel />
        </div>
      </div>
    </div>
  );
}