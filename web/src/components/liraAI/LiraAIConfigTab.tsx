import { useStore } from '@nanostores/preact';
import {
  guardarTodosAjustesLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { LiraAICloudConfigCard } from './LiraAICloudConfigCard';
import { LiraAIOllamaCard } from './LiraAIOllamaCard';
import { LiraAITokenGaugeCard } from './LiraAITokenGaugeCard';
import {
  cambiarEmbedMotorIA,
  cambiarModeloEmbedOllamaIA,
  cambiarRerankerActivoIA,
  indexarDocumentoActualIA,
} from './liraAIOllamaTokensStore';
import {
  cambiarModoSalidaIA,
  validarProveedorIA,
} from './liraAIProveedoresStore';
import {
  $configProveedores,
  $embedMotorIA,
  $estadoIA,
  $modoSalidaIA,
  $ollamaEmbedModelIA,
  $progresoIndexacion,
  $rerankerActivoIA,
} from './liraAIState';
import type { EstadoProgresoIndexacionIA } from './types';

interface LiraAIConfigTabProps {
  activo: boolean;
}

function ProgresoIndexacionTexto({
  progreso,
}: {
  progreso: EstadoProgresoIndexacionIA;
}) {
  if (progreso.tono === 'exito') {
    return (
      <>
        ✅ <b>{progreso.titulo}</b> {progreso.detalle}
      </>
    );
  }
  if (progreso.tono === 'error') {
    return (
      <>
        ❌{' '}
        <span style="color:var(--ui-danger);">
          {progreso.titulo} {progreso.detalle}
        </span>
      </>
    );
  }
  return <>{progreso.detalle || ''}</>;
}

function ContenidoBotonIndexar({ enCurso }: { enCurso: boolean }) {
  if (enCurso) {
    return (
      <>
        <span className="ia-spinner" />{' '}
        {traducirTextoLegacy(
          'msg-ia-indexando-doc',
          'Indexando documento en ChromaDB...'
        )}
      </>
    );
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
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      <span data-i18n="btn-ia-reindexar">
        {traducirTextoLegacy(
          'btn-ia-reindexar',
          'Re-indexar Documento Actual'
        )}
      </span>
    </>
  );
}

function OllamaEmbedSelector({
  modelosEmbed,
  modeloSeleccionado,
}: {
  modelosEmbed: string[];
  modeloSeleccionado: string;
}) {
  return (
    <div
      id="ia-ollama-embed-wrapper"
      className="ia-info-row"
      style="flex-direction:column; align-items:flex-start; gap:4px; margin-bottom:10px;"
    >
      <label
        htmlFor="select-ia-ollama-embed"
        style="font-weight:600; font-size:12px; color:var(--ui-ink);"
        data-i18n="lbl-ia-ollama-embed"
      >
        {traducirTextoLegacy(
          'lbl-ia-ollama-embed',
          'Modelo de embeddings (Ollama):'
        )}
      </label>
      <select
        id="select-ia-ollama-embed"
        value={modeloSeleccionado}
        onChange={(e) => cambiarModeloEmbedOllamaIA(e.currentTarget.value)}
        style="width:100%; padding:6px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 6px); font-size:12px; background:var(--ui-panel); color:var(--ui-ink); cursor:pointer;"
      >
        {modelosEmbed.length > 0 ? (
          modelosEmbed.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))
        ) : (
          <>
            <option value="" disabled data-i18n="opt-ia-ollama-embed-offline">
              {traducirTextoLegacy(
                'opt-ia-ollama-embed-offline',
                'Ollama no conectado — usando respaldo'
              )}
            </option>
            <option value="qwen3-embedding:8b">qwen3-embedding:8b</option>
            <option value="nomic-embed-text">nomic-embed-text</option>
          </>
        )}
      </select>
    </div>
  );
}

function manejarEspejoLeerBloqueConfig(checked: boolean): void {
  const el = document.getElementById('chk-ia-leer-bloque');
  if (el instanceof HTMLInputElement) {
    el.checked = checked;
  }
  guardarTodosAjustesLegacy();
}

export function LiraAIConfigTab({ activo }: LiraAIConfigTabProps) {
  const configProveedores = useStore($configProveedores);
  const modoSalida = useStore($modoSalidaIA);
  const progreso = useStore($progresoIndexacion);
  const embedMotor = useStore($embedMotorIA);
  const ollamaEmbedModel = useStore($ollamaEmbedModelIA);
  const rerankerActivo = useStore($rerankerActivoIA);
  const estadoIA = useStore($estadoIA);

  return (
    <div
      className={`ia-tab-panel${activo ? ' active' : ''}`}
      id="ia-tab-config"
    >
      <div className="ia-config-scroll">
        <div className="ia-config-card">
          <h4 style="display:flex; align-items:center; gap:6px; margin:0 0 4px 0;">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span data-i18n="lbl-ia-motor-titulo">
              {traducirTextoLegacy(
                'lbl-ia-motor-titulo',
                'Motor de Inteligencia Artificial'
              )}
            </span>
          </h4>
          <p
            style="font-size:12px; color:var(--ui-ink-muted); margin:0 0 10px 0; line-height:1.4;"
            data-i18n="lbl-ia-motor-desc"
          >
            {traducirTextoLegacy(
              'lbl-ia-motor-desc',
              'Elige entre ejecutar la IA de forma local y privada en tu PC o conectarte a modelos ultra rápidos en la nube.'
            )}
          </p>
          <div
            className="ia-info-row"
            style="flex-direction: column; align-items: flex-start; gap: 6px;"
          >
            <label
              style="font-weight:600; font-size:12px; color:var(--ui-ink);"
              data-i18n="lbl-ia-proveedor-activo"
            >
              {traducirTextoLegacy(
                'lbl-ia-proveedor-activo',
                'Proveedor Activo:'
              )}
            </label>
            <select
              id="sel-ia-proveedor"
              className="ia-select-proveedor"
              value={configProveedores.proveedorActivo}
              onChange={(e) => validarProveedorIA(e.currentTarget)}
              style="width:100%; padding:8px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 8px); font-size:13px; font-weight:600; background:var(--ui-card); color:var(--ui-ink); cursor:pointer;"
            >
              <option value="ollama" data-i18n="opt-ia-prov-ollama">
                {traducirTextoLegacy('opt-ia-prov-ollama', '💻 Local')}
              </option>
              <option value="gemini" data-i18n="opt-ia-prov-gemini">
                {traducirTextoLegacy('opt-ia-prov-gemini', '✨ Gemini')}
              </option>
              <option value="groq" data-i18n="opt-ia-prov-groq">
                {traducirTextoLegacy('opt-ia-prov-groq', '∅ Groq')}
              </option>
              <option value="openrouter" data-i18n="opt-ia-prov-openrouter">
                {traducirTextoLegacy('opt-ia-prov-openrouter', '⭕ OpenRouter')}
              </option>
              <option value="openai" data-i18n="opt-ia-prov-openai">
                {traducirTextoLegacy('opt-ia-prov-openai', '֎ ChatGPT')}
              </option>
              <option value="deepseek" data-i18n="opt-ia-prov-deepseek">
                {traducirTextoLegacy('opt-ia-prov-deepseek', '🐋 DeepSeek')}
              </option>
            </select>
          </div>
        </div>

        <LiraAIOllamaCard />
        <LiraAICloudConfigCard />
        <LiraAITokenGaugeCard />

        <div className="ia-config-card">
          <h4 style="display:flex; align-items:center; gap:6px;">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span data-i18n="lbl-ia-opciones-respuesta">
              {traducirTextoLegacy(
                'lbl-ia-opciones-respuesta',
                'Opciones de Respuesta y Lectura'
              )}
            </span>
          </h4>

          <div
            className="ia-info-row"
            style="flex-direction:column; align-items:flex-start; gap:4px; margin-bottom:10px;"
          >
            <label
              style="font-weight:600; font-size:12px; color:var(--ui-ink);"
              data-i18n="lbl-ia-modo-salida"
            >
              {traducirTextoLegacy(
                'lbl-ia-modo-salida',
                'Modo de Salida RAG:'
              )}
            </label>
            <select
              id="sel-ia-modo-salida-config"
              className="sel-ia-modo-salida"
              value={modoSalida}
              onChange={(e) => {
                cambiarModoSalidaIA(e.currentTarget.value);
                guardarTodosAjustesLegacy();
              }}
              style="width:100%; padding:6px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 6px); font-size:12px; background:var(--ui-panel); color:var(--ui-ink); cursor:pointer;"
            >
              <option value="trazabilidad" data-i18n="opt-ia-trazabilidad-largo">
                {traducirTextoLegacy(
                  'opt-ia-trazabilidad-largo',
                  '🎯 Trazabilidad 1:1 (Estructurado por secciones + Citas de Página)'
                )}
              </option>
              <option value="prosa" data-i18n="opt-ia-prosa-largo">
                {traducirTextoLegacy(
                  'opt-ia-prosa-largo',
                  '📖 Prosa Fluida (Síntesis Continua y Redacción Ejecutiva)'
                )}
              </option>
            </select>
          </div>

          <div className="ia-info-row">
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
              </svg>{' '}
              <span data-i18n="lbl-ia-leer-bloque-doc">
                {traducirTextoLegacy(
                  'lbl-ia-leer-bloque-doc',
                  'Leer bloque al dar clic en el documento:'
                )}
              </span>
            </span>
            <input
              type="checkbox"
              id="chk-ia-leer-bloque-config"
              defaultChecked
              onChange={(e) =>
                manejarEspejoLeerBloqueConfig(e.currentTarget.checked)
              }
              style="cursor:pointer; accent-color:var(--ui-active-bg); width:16px; height:16px;"
            />
          </div>
        </div>

        <div className="ia-config-card">
          <h4 style="display:flex; align-items:center; gap:6px;">
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="#6366f1"
              strokeWidth="2"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span data-i18n="lbl-ia-memoria-vectorial">
              {traducirTextoLegacy(
                'lbl-ia-memoria-vectorial',
                'Memoria Vectorial y Re-Indexación'
              )}
            </span>
          </h4>
          <p
            style="font-size:12px; color:var(--ui-ink-muted); margin:0 0 10px 0; line-height:1.4;"
            data-i18n="lbl-ia-memoria-vectorial-desc"
          >
            {traducirTextoLegacy(
              'lbl-ia-memoria-vectorial-desc',
              'El documento se indexa automáticamente. Si modificaste el PDF o cambiaste de modelo de embeddings, puedes forzar una re-vectorización limpia.'
            )}
          </p>
          <div
            className="ia-info-row"
            style="flex-direction:column; align-items:flex-start; gap:4px; margin-bottom:10px;"
          >
            <label
              htmlFor="select-ia-embed-motor"
              style="font-weight:600; font-size:12px; color:var(--ui-ink);"
              data-i18n="lbl-ia-embed-motor"
            >
              {traducirTextoLegacy(
                'lbl-ia-embed-motor',
                'Motor de Embeddings:'
              )}
            </label>
            <select
              id="select-ia-embed-motor"
              value={embedMotor}
              onChange={(e) => cambiarEmbedMotorIA(e.currentTarget.value)}
              style="width:100%; padding:6px 10px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-sm, 6px); font-size:12px; background:var(--ui-panel); color:var(--ui-ink); cursor:pointer;"
            >
              <option value="onnx_e5_small" data-i18n="opt-ia-embed-onnx">
                {traducirTextoLegacy(
                  'opt-ia-embed-onnx',
                  'Local ligero — multilingual-e5-small (ONNX, sin Ollama)'
                )}
              </option>
              <option value="bm25_only" data-i18n="opt-ia-embed-bm25">
                {traducirTextoLegacy(
                  'opt-ia-embed-bm25',
                  'Sin vectorización (Solo BM25 / FTS5)'
                )}
              </option>
              <option value="ollama" data-i18n="opt-ia-embed-ollama">
                {traducirTextoLegacy(
                  'opt-ia-embed-ollama',
                  'Ollama (modelos locales)'
                )}
              </option>
            </select>
          </div>
          {embedMotor === 'ollama' && (
            <OllamaEmbedSelector
              modelosEmbed={estadoIA.modelosEmbed}
              modeloSeleccionado={ollamaEmbedModel}
            />
          )}
          <div className="ia-info-row" style="margin-bottom:10px;">
            <label
              htmlFor="chk-ia-reranker"
              style="font-size:12px; color:var(--ui-ink); cursor:pointer;"
              data-i18n="lbl-ia-reranker"
            >
              {traducirTextoLegacy(
                'lbl-ia-reranker',
                'Modo precisión (reranker top-20)'
              )}
            </label>
            <input
              type="checkbox"
              id="chk-ia-reranker"
              checked={rerankerActivo}
              onChange={(e) => cambiarRerankerActivoIA(e.currentTarget.checked)}
              style="cursor:pointer; accent-color:var(--ui-active-bg); width:16px; height:16px;"
            />
          </div>
          <button
            type="button"
            className="btn-indexar-pdf"
            id="btn-ia-indexar"
            disabled={progreso.enCurso}
            onClick={() => void indexarDocumentoActualIA()}
            style="display:flex; align-items:center; justify-content:center; gap:6px;"
          >
            <ContenidoBotonIndexar enCurso={progreso.enCurso} />
          </button>
          <div
            className="ia-progress-bar-container"
            id="ia-progress-container"
            style={progreso.visible ? 'display:block;' : undefined}
          >
            <div
              className="ia-progress-bar"
              id="ia-progress-bar"
              style={`width:${progreso.porcentaje}%;`}
            />
          </div>
          <p
            id="ia-txt-progreso-index"
            style="font-size:11px; margin-top:8px; color:var(--ui-ink-muted); min-height:15px;"
          >
            <ProgresoIndexacionTexto progreso={progreso} />
          </p>
        </div>
      </div>
    </div>
  );
}