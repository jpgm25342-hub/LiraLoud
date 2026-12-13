import { useStore } from '@nanostores/preact';
import type { JSX } from 'preact';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { cambiarTabIA, cerrarModalIA } from './liraAIOllamaTokensStore';
import {
  COLORES_BADGE_PROVEEDOR,
  esProveedorCloud,
} from './liraAIProveedoresCatalogo';
import { $configProveedores, $estadoIA } from './liraAIState';
import type { ProveedorIAId, TabIAId } from './types';

interface LiraAIHeaderProps {
  tabActivo: TabIAId;
}

interface TabDef {
  id: TabIAId;
  btnId: string;
  i18nKey: string;
  fallback: string;
  icono: () => JSX.Element;
}

const TABS_IA: readonly TabDef[] = [
  {
    id: 'chat',
    btnId: 'btn-tab-chat',
    i18nKey: 'tab-ia-chat',
    fallback: 'Chat con PDF',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style="vertical-align:middle; margin-right:4px;"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: 'solicitudes',
    btnId: 'btn-tab-solicitudes',
    i18nKey: 'tab-ia-solicitudes',
    fallback: 'Solicitudes & Resúmenes',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style="vertical-align:middle; margin-right:4px;"
      >
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    id: 'fuentes',
    btnId: 'btn-tab-fuentes',
    i18nKey: 'tab-ia-fuentes',
    fallback: 'Fuentes',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style="vertical-align:middle; margin-right:4px;"
      >
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    id: 'config',
    btnId: 'btn-tab-config',
    i18nKey: 'tab-ia-config',
    fallback: 'Memoria & Modelos',
    icono: () => (
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style="vertical-align:middle; margin-right:4px;"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

function IconoLiraAIHeader() {
  return (
    <svg
      className="svg-icon-ia"
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M208,512a24.84,24.84,0,0,1-23.34-16l-39.84-103.6a16.06,16.06,0,0,0-9.19-9.19L32,343.34a25,25,0,0,1,0-46.68l103.6-39.84a16.06,16.06,0,0,0,9.19-9.19L184.66,144a25,25,0,0,1,46.68,0l39.84,103.6a16.06,16.06,0,0,0,9.19,9.19l103,39.63A25.49,25.49,0,0,1,400,320.52a24.82,24.82,0,0,1-16,22.82l-103.6,39.84a16.06,16.06,0,0,0-9.19,9.19L231.34,496A24.84,24.84,0,0,1,208,512Zm66.85-254.84h0Z" />
      <path d="M88,176a14.67,14.67,0,0,1-13.69-9.4L57.45,122.76a7.28,7.28,0,0,0-4.21-4.21L9.4,101.69a14.67,14.67,0,0,1,0-27.38L53.24,57.45a7.31,7.31,0,0,0,4.21-4.21L74.16,9.79A15,15,0,0,1,86.23.11,14.67,14.67,0,0,1,101.69,9.4l16.86,43.84a7.31,7.31,0,0,0,4.21,4.21L166.6,74.31a14.67,14.67,0,0,1,0,27.38l-43.84,16.86a7.28,7.28,0,0,0-4.21,4.21L101.69,166.6A14.67,14.67,0,0,1,88,176Z" />
      <path d="M400,256a16,16,0,0,1-14.93-10.26l-22.84-59.37a8,8,0,0,0-4.6-4.6l-59.37-22.84a16,16,0,0,1,0-29.86l59.37-22.84a8,8,0,0,0,4.6-4.6L384.9,42.68a16.45,16.45,0,0,1,13.17-10.57,16,16,0,0,1,16.86,10.15l22.84,59.37a8,8,0,0,0,4.6,4.6l59.37,22.84a16,16,0,0,1,0,29.86l-59.37,22.84a8,8,0,0,0-4.6,4.6l-22.84,59.37A16,16,0,0,1,400,256Z" />
    </svg>
  );
}

function obtenerBadgeEstadoIA(
  proveedorActivo: ProveedorIAId,
  ollamaOnline: boolean
): { dotClass: string; dotBg: string; texto: string } {
  if (esProveedorCloud(proveedorActivo)) {
    const meta = COLORES_BADGE_PROVEEDOR[proveedorActivo];
    return {
      dotClass: 'ia-status-dot',
      dotBg: meta.color,
      texto: meta.etiqueta,
    };
  }
  return {
    dotClass: ollamaOnline ? 'ia-status-dot' : 'ia-status-dot offline',
    dotBg: '',
    texto: ollamaOnline ? 'Local' : 'Local (Offline)',
  };
}

function manejarCambioLeerBloque(checked: boolean): void {
  const espejo = document.getElementById('chk-ia-leer-bloque-config');
  if (espejo instanceof HTMLInputElement) {
    espejo.checked = checked;
  }
  guardarTodosAjustesLegacy();
}

export function LiraAIHeader({ tabActivo }: LiraAIHeaderProps) {
  const configProveedores = useStore($configProveedores);
  const estadoIA = useStore($estadoIA);
  const badge = obtenerBadgeEstadoIA(
    configProveedores.proveedorActivo,
    estadoIA.ollamaOnline
  );

  return (
    <>
      <div className="header-ia">
        <div className="header-ia-titulo">
          <IconoLiraAIHeader />
          <span id="ia-modal-titulo-lbl" data-i18n="lbl-ia-header-titulo">
            {traducirTextoLegacy(
              'lbl-ia-header-titulo',
              'LiraAI - Asistente de Documentos'
            )}
          </span>
        </div>
        <div className="header-ia-acciones">
          <label
            className="ia-toggle-leer-bloque"
            title={traducirTextoLegacy(
              'ttl-ia-leer-bloque',
              'Permite hacer clic directamente en cualquier párrafo o bloque para escucharlo'
            )}
            data-i18n-title="ttl-ia-leer-bloque"
          >
            <input
              type="checkbox"
              id="chk-ia-leer-bloque"
              defaultChecked
              onChange={(e) => manejarCambioLeerBloque(e.currentTarget.checked)}
            />
            <span style="display:flex; align-items:center; gap:5px;">
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
              </svg>
              <span data-i18n="lbl-ia-clic-leer-bloque">
                {traducirTextoLegacy(
                  'lbl-ia-clic-leer-bloque',
                  'Clic = Leer bloque'
                )}
              </span>
            </span>
          </label>
          <div
            className="ia-status-badge"
            id="ia-status-badge"
            title={traducirTextoLegacy(
              'ttl-ia-status-ollama',
              'Estado del motor local Ollama'
            )}
            data-i18n-title="ttl-ia-status-ollama"
          >
            <span
              className={badge.dotClass}
              id="ia-status-dot"
              style={badge.dotBg ? { background: badge.dotBg } : undefined}
            />
            <span id="ia-status-texto">{badge.texto}</span>
          </div>
          <button
            type="button"
            className="btn-cerrar-ia"
            data-testid="btn-cerrar-ia"
            onClick={cerrarModalIA}
            title={traducirTextoLegacy('ttl-cerrar-ia', 'Cerrar Asistente')}
            data-i18n-title="ttl-cerrar-ia"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="tabs-ia">
        {TABS_IA.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-ia-btn${tabActivo === tab.id ? ' active' : ''}`}
            id={tab.btnId}
            onClick={() => cambiarTabIA(tab.id)}
          >
            {tab.icono()}
            <span data-i18n={tab.i18nKey}>
              {traducirTextoLegacy(tab.i18nKey, tab.fallback)}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
