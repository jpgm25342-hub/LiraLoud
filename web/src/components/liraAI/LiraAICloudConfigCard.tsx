import { useStore } from '@nanostores/preact';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { PROVEEDORES_CLOUD, esProveedorCloud } from './liraAIProveedoresCatalogo';
import {
  abrirConsolaProveedorActual,
  actualizarApiKeyProveedorActual,
  actualizarModeloCloudActual,
  probarConexionCloudIA,
  refrescarModelosProveedorActual,
  toggleVisibilidadApiKey,
} from './liraAIProveedoresStore';
import {
  $apiKeyVisible,
  $configProveedores,
  $estadoModelosCloud,
  $estadoTestCloud,
  $modelosCloudLista,
  $probandoConexionCloud,
  $refrescandoModelosCloud,
} from './liraAIState';
import type {
  ConfigProveedoresIA,
  EstadoMensajeUIIA,
  ModeloCloudItem,
  ProveedorCloudId,
  ProveedorCloudInfo,
} from './types';

const COLORES_POR_TONO: Record<EstadoMensajeUIIA['tono'], string> = {
  info: 'var(--ui-ink-muted)',
  exito: 'var(--ui-active-bg)',
  advertencia: 'var(--ui-accent-warm)',
  error: 'var(--ui-ink-muted)',
  neutral: 'var(--ui-ink-muted)',
};

function obtenerColorPorTono(tono: EstadoMensajeUIIA['tono']): string {
  return COLORES_POR_TONO[tono];
}

function resolverMetaCloud(
  config: ConfigProveedoresIA,
  modelosLista: ModeloCloudItem[]
): {
  esCloud: boolean;
  info: ProveedorCloudInfo;
  keyActual: string;
  modeloActual: string;
  opciones: ModeloCloudItem[];
} {
  const esCloud = esProveedorCloud(config.proveedorActivo);
  const provCloud: ProveedorCloudId = esProveedorCloud(config.proveedorActivo)
    ? config.proveedorActivo
    : 'gemini';
  const info = PROVEEDORES_CLOUD[provCloud];
  return {
    esCloud,
    info,
    keyActual: config.keys[provCloud] || '',
    modeloActual: config.modelos[provCloud] || info.defaultModelo,
    opciones: modelosLista.length > 0 ? modelosLista : info.modelos,
  };
}

function MensajeEstadoCloud({
  estado,
  negrita,
}: {
  estado: EstadoMensajeUIIA;
  negrita: boolean;
}) {
  if (!estado.texto) return null;
  return (
    <span
      style={{
        color: obtenerColorPorTono(estado.tono),
        fontWeight: negrita ? '600' : undefined,
      }}
    >
      {estado.texto}
    </span>
  );
}

function ContenidoRefrescarModelos({
  cargando,
}: {
  cargando: boolean;
}) {
  if (cargando) {
    return <>⏳ Cargando...</>;
  }
  return (
    <>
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
      <span data-i18n="btn-actualizar-lista">
        {traducirTextoLegacy('btn-actualizar-lista', 'Actualizar lista')}
      </span>
    </>
  );
}

function ContenidoProbarConexion({ probando }: { probando: boolean }) {
  if (probando) {
    return <>⏳ Verificando conexión...</>;
  }
  return (
    <>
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
      <span data-i18n="btn-probar-conexion-cloud">
        {traducirTextoLegacy(
          'btn-probar-conexion-cloud',
          'Probar Conexión con Proveedor'
        )}
      </span>
    </>
  );
}

export function LiraAICloudConfigCard() {
  const configProveedores = useStore($configProveedores);
  const modelosCloudLista = useStore($modelosCloudLista);
  const apiKeyVisible = useStore($apiKeyVisible);
  const estadoModelos = useStore($estadoModelosCloud);
  const estadoTest = useStore($estadoTestCloud);
  const refrescandoModelos = useStore($refrescandoModelosCloud);
  const probandoConexion = useStore($probandoConexionCloud);

  const meta = resolverMetaCloud(configProveedores, modelosCloudLista);

  return (
    <div
      className="ia-config-card"
      id="ia-card-cloud-config"
      style={`display:${meta.esCloud ? 'block' : 'none'};`}
    >
      <h4
        id="ia-cloud-card-title"
        style="display:flex; align-items:center; gap:6px;"
      >
        <svg
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />
        </svg>
        <span>{meta.info.cardTitulo}</span>
      </h4>

      <div style="background: var(--ui-card); border-left: 3px solid var(--ui-accent-warm); padding: 8px 12px; border-radius: 4px; margin-bottom: 12px; font-size: 11.5px; color: var(--ui-ink); line-height: 1.4; display:flex; align-items:flex-start; gap:6px;">
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          style="flex-shrink:0; margin-top:1px;"
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <div data-i18n="lbl-ia-privacidad-directa">
          <b>Privacidad Directa:</b> Tu clave se guarda exclusivamente en tu PC y
          las consultas van directo al proveedor seleccionado sin intermediarios.
        </div>
      </div>

      <div
        className="ia-info-row"
        style="flex-direction: column; align-items: flex-start; gap: 6px;"
      >
        <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
          <label
            style="font-weight:600; font-size:12px; color:var(--ui-ink);"
            id="lbl-ia-api-key"
            data-i18n="lbl-ia-api-key"
          >
            {traducirTextoLegacy(
              'lbl-ia-api-key',
              'API Key del Proveedor:'
            )}
          </label>
          <button
            type="button"
            className="btn-link-key"
            id="btn-ia-obtener-key"
            onClick={abrirConsolaProveedorActual}
            title={`Abrir consola oficial de ${meta.info.nombre}`}
            style="background:none; border:none; color:var(--ui-accent-warm); font-size:11px; font-weight:600; cursor:pointer; text-decoration:underline; display:flex; align-items:center; gap:4px;"
          >
            {meta.info.linkTexto}
          </button>
        </div>

        <div style="display:flex; width:100%; gap:6px;">
          <input
            type={apiKeyVisible ? 'text' : 'password'}
            id="txt-ia-api-key"
            value={meta.keyActual}
            placeholder={meta.info.placeholder}
            onInput={(e) => {
              actualizarApiKeyProveedorActual(e.currentTarget.value);
              guardarTodosAjustesLegacy();
            }}
            onChange={(e) => {
              actualizarApiKeyProveedorActual(e.currentTarget.value);
              guardarTodosAjustesLegacy();
            }}
            onBlur={() => guardarTodosAjustesLegacy()}
            style="flex:1; padding:8px 10px; border:1px solid var(--ui-divider); background:var(--ui-input-bg); color:var(--ui-ink); border-radius:6px; font-size:12px; font-family:monospace;"
          />
          <button
            type="button"
            className="btn-toggle-eye"
            onClick={toggleVisibilidadApiKey}
            title={traducirTextoLegacy(
              'ttl-mostrar-ocultar-key',
              'Mostrar/Ocultar clave'
            )}
            data-i18n-title="ttl-mostrar-ocultar-key"
            style="padding:0 10px; border:1px solid var(--ui-divider); background:var(--ui-elevated); color:var(--ui-ink); border-radius:6px; cursor:pointer;"
          >
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="ia-info-row"
        style="flex-direction: column; align-items: flex-start; gap: 4px; padding-top: 8px;"
      >
        <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
          <span
            style="font-weight:600; font-size:12px; color:var(--ui-ink);"
            data-i18n="lbl-ia-modelo-nube"
          >
            {traducirTextoLegacy('lbl-ia-modelo-nube', 'Modelo en la Nube:')}
          </span>
          <button
            type="button"
            id="btn-refrescar-modelos-cloud"
            onClick={() => void refrescarModelosProveedorActual(true)}
            title={traducirTextoLegacy(
              'ttl-refrescar-modelos-cloud',
              'Consultar modelos disponibles en tiempo real desde la API oficial'
            )}
            data-i18n-title="ttl-refrescar-modelos-cloud"
            style="background:none; border:none; color:var(--ui-accent-warm); font-size:11.5px; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:4px;"
          >
            <ContenidoRefrescarModelos cargando={refrescandoModelos} />
          </button>
        </div>

        <select
          id="sel-ia-modelo-cloud"
          value={meta.modeloActual}
          onChange={(e) => {
            void actualizarModeloCloudActual(e.currentTarget.value);
            guardarTodosAjustesLegacy();
          }}
          style="width:100%; padding:6px; border:1px solid var(--ui-divider); background:var(--ui-input-bg); color:var(--ui-ink); border-radius:6px; font-size:12px; font-weight:500;"
        >
          {meta.opciones.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre || m.id}
            </option>
          ))}
          <option value="__custom_model_prompt__">
            ✍️ Escribir otro modelo...
          </option>
        </select>

        <small
          id="lbl-info-modelos-cloud"
          style="font-size:11px; color:var(--ui-ink-muted); margin-top:2px;"
        >
          <MensajeEstadoCloud
            estado={estadoModelos}
            negrita={estadoModelos.tono === 'exito'}
          />
        </small>
      </div>

      <div style="margin-top: 12px; display:flex; gap:8px; align-items:center;">
        <button
          type="button"
          className="btn-accion-ia"
          id="btn-ia-test-cloud"
          disabled={probandoConexion}
          onClick={() => void probarConexionCloudIA()}
          style="flex:1; justify-content:center; padding:8px; display:flex; align-items:center; gap:6px;"
        >
          <ContenidoProbarConexion probando={probandoConexion} />
        </button>
      </div>

      <div
        id="ia-cloud-test-status"
        style="font-size:11.5px; margin-top:6px; min-height:16px;"
      >
        <MensajeEstadoCloud
          estado={estadoTest}
          negrita={estadoTest.tono !== 'info'}
        />
      </div>
    </div>
  );
}
