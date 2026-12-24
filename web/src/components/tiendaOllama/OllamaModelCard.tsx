import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import { OllamaControlButtons } from './OllamaControlButtons';
import {
  safeIdOllama,
  type EstadoDescargaLocal,
  type ModeloHF,
  type ProgresoTarjetaOllama,
  type TipoModeloOllama,
} from './types';

export interface OllamaModelCardProps {
  modelo: ModeloHF;
  yaInstalado: boolean;
  estadoDescarga?: EstadoDescargaLocal;
  ultimoPct: number;
  progreso?: ProgresoTarjetaOllama;
  onInstalar: (nombre: string, tipo: TipoModeloOllama) => void;
  onPausar: (nombre: string) => void;
  onReanudar: (nombre: string) => void;
  onCancelar: (nombre: string) => void;
}

function resolverEstadoProgresoCard(
  progreso: ProgresoTarjetaOllama | undefined,
  enCurso: boolean,
  estaPausado: boolean,
  ultimoPct: number
): { visible: boolean; color: string; texto: string } {
  if (progreso?.visible) {
    return { visible: true, color: progreso.color, texto: progreso.texto };
  }
  if (enCurso) {
    return {
      visible: true,
      color: 'var(--ui-hover-ink)',
      texto: estaPausado
        ? t('lbl-ollama-pausado-pct', 'Pausado ({pct}%)', { pct: ultimoPct })
        : t('lbl-ollama-descargando-pct', 'Descargando ({pct}%)', { pct: ultimoPct }),
    };
  }
  return { visible: false, color: 'var(--ui-hover-ink)', texto: '' };
}

function resolverTextoBotonCard(
  enCurso: boolean,
  estaPausado: boolean,
  yaInstalado: boolean,
  progreso: ProgresoTarjetaOllama | undefined
): { key: string; texto: string } {
  if (enCurso) {
    return estaPausado
      ? { key: 'btn-ollama-pausado', texto: t('btn-ollama-pausado', 'Pausado') }
      : { key: 'btn-ollama-descargando', texto: t('btn-ollama-descargando', 'Descargando...') };
  }
  if (yaInstalado) {
    return { key: 'btn-ollama-usar-modelo', texto: t('btn-ollama-usar-modelo', 'Usar modelo') };
  }
  if (progreso?.visible && progreso.color === '#d63031' && progreso.texto !== 'Cancelado') {
    return { key: 'btn-ollama-reintentar', texto: t('btn-ollama-reintentar', 'Reintentar') };
  }
  return { key: 'btn-ollama-instalar-usar', texto: t('btn-ollama-instalar-usar', 'Instalar y Usar') };
}

export function OllamaModelCard({
  modelo,
  yaInstalado,
  estadoDescarga,
  ultimoPct,
  progreso,
  onInstalar,
  onPausar,
  onReanudar,
  onCancelar,
}: OllamaModelCardProps) {
  useStore($idiomaActual);
  const safeId = safeIdOllama(modelo.hf_tag);
  const tipo: TipoModeloOllama =
    modelo.pipeline === 'feature-extraction' ? 'embed' : 'chat';
  const enCurso =
    estadoDescarga === 'descargando' || estadoDescarga === 'pausado';
  const estaPausado = estadoDescarga === 'pausado';

  const { visible: progVisible, color: progColor, texto: progTexto } =
    resolverEstadoProgresoCard(progreso, enCurso, estaPausado, ultimoPct);
  const botonInfo = resolverTextoBotonCard(enCurso, estaPausado, yaInstalado, progreso);

  return (
    <div style="border:1px solid var(--ui-border); border-radius:8px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:10px; background:var(--ui-card); color:var(--ui-ink);">
      <div style="flex:1; min-width:0;">
        <div style="font-weight:700; font-size:12.5px; word-break:break-all;">
          {modelo.id}
        </div>
        <div style="font-size:11px; color:var(--ui-ink-muted); margin-top:3px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span style="display:inline-flex; align-items:center; gap:3px;">
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
              <polyline points="17 21 17 13 7 13 7 21" />
              <polyline points="7 3 7 8 15 8" />
            </svg>
            {modelo.peso || 'N/D'}
          </span>
          <span>•</span>
          <span style="display:inline-flex; align-items:center; gap:3px;">
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {Number(modelo.downloads).toLocaleString()}{' '}
            <span data-i18n="lbl-ollama-descargas-sufijo">
              {t('lbl-ollama-descargas-sufijo', 'descargas')}
            </span>
          </span>
          <span>•</span>
          <span style="display:inline-flex; align-items:center; gap:3px;">
            <svg
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="var(--ui-svg-main)"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
            {Number(modelo.likes).toLocaleString()}
          </span>
        </div>
        <div
          id={`ollama-prog-${safeId}`}
          style={`font-size:11px; color:${progColor}; margin-top:4px; display:${progVisible ? 'block' : 'none'};`}
        >
          {progTexto}
        </div>
      </div>

      <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
        <div
          id={`ollama-card-ctrl-${safeId}`}
          style={`display:${enCurso ? 'flex' : 'none'}; align-items:center; gap:4px;`}
        >
          <OllamaControlButtons
            nombre={modelo.hf_tag}
            estaPausado={estaPausado}
            idPrefijo={`card-${safeId}`}
            onPausar={onPausar}
            onReanudar={onReanudar}
            onCancelar={onCancelar}
          />
        </div>
        <button
          type="button"
          id={`btn-ollama-${safeId}`}
          disabled={enCurso}
          data-i18n={botonInfo.key}
          onClick={() => onInstalar(modelo.hf_tag, tipo)}
          style={`padding:6px 10px; border:none; border-radius:6px; cursor:pointer; font-size:12px; font-weight:600; background:${yaInstalado ? 'var(--ui-active-bg)' : 'var(--ui-control-bg)'}; color:${yaInstalado ? 'var(--ui-active-ink)' : 'var(--ui-control-ink)'}; white-space:nowrap;`}
        >
          {botonInfo.texto}
        </button>
      </div>
    </div>
  );
}