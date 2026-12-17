import { obtenerMetaBadgeCompatibilidad } from './compatibilidadHelpers';
import type {
  EstadoDescargaVoz,
  EstadoEliminacionVoz,
  VozTiendaItem,
} from './types';

export interface TiendaVocesCardTextos {
  eliminar: string;
  descargar: string;
  permiso: string;
  abrirHF: string;
}

export interface TiendaVocesCardProps {
  voz: VozTiendaItem;
  descarga?: EstadoDescargaVoz;
  estadoEliminacion?: EstadoEliminacionVoz;
  textos: TiendaVocesCardTextos;
  onDescargar: (motor: string, vozId: string) => void;
  onEliminar: (motor: string, vozId: string) => void;
  onTogglePausa: (vozId: string) => void;
  onCancelar: (vozId: string) => void;
  onAbrirRepoHF: (url: string) => void;
}

function PlayPauseGlyph({ pausada }: { pausada: boolean }) {
  if (pausada) {
    return (
      <svg
        className="lira-svg-icon lira-inline-svg"
        viewBox="0 0 24 24"
        width="13"
        height="13"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <polygon points="5 3 19 12 5 21 5 3" />
      </svg>
    );
  }
  return (
    <svg
      className="lira-svg-icon lira-inline-svg"
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <rect x="6" y="4" width="4" height="16" />
      <rect x="14" y="4" width="4" height="16" />
    </svg>
  );
}

function TiendaVocesCardControls({
  voz,
  descarga,
  eliminando,
  textos,
  onDescargar,
  onEliminar,
  onTogglePausa,
  onCancelar,
  onAbrirRepoHF,
}: {
  voz: VozTiendaItem;
  descarga?: EstadoDescargaVoz;
  eliminando: boolean;
  textos: TiendaVocesCardTextos;
  onDescargar: (motor: string, vozId: string) => void;
  onEliminar: (motor: string, vozId: string) => void;
  onTogglePausa: (vozId: string) => void;
  onCancelar: (vozId: string) => void;
  onAbrirRepoHF: (url: string) => void;
}) {
  if (voz.instalada) {
    return (
      <button
        type="button"
        id={`btn-del-${voz.id}`}
        className="btn-tienda-eliminar"
        disabled={eliminando}
        onClick={() => onEliminar(voz.motor, voz.id)}
      >
        {eliminando ? (
          <>
            <span className="tienda-spinner" /> Eliminando...
          </>
        ) : (
          textos.eliminar
        )}
      </button>
    );
  }

  if (descarga) {
    const pausada = descarga.estado === 'pausada';
    return (
      <div style="display:flex; gap:6px; align-items:center;">
        <button
          type="button"
          id={`btn-pause-${voz.id}`}
          className="btn-tienda-pausar"
          onClick={() => onTogglePausa(voz.id)}
        >
          <PlayPauseGlyph pausada={pausada} />{' '}
          {pausada ? 'Reanudar' : 'Pausar'}
        </button>
        <button
          type="button"
          id={`btn-cancel-${voz.id}`}
          className="btn-tienda-cancelar"
          onClick={() => onCancelar(voz.id)}
        >
          ✕ Cancelar
        </button>
      </div>
    );
  }

  const repoUrl = voz.gated && voz.repo_url ? voz.repo_url : '';
  return (
    <div style="display:flex; gap:6px; align-items:center;">
      {repoUrl ? (
        <button
          type="button"
          className="btn-tienda-hf-link"
          title={textos.abrirHF}
          onClick={() => onAbrirRepoHF(repoUrl)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style="width:14px; height:14px; flex-shrink:0;"
            aria-hidden="true"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </button>
      ) : null}
      <button
        type="button"
        id={`btn-dl-${voz.id}`}
        className="btn-tienda-descargar"
        onClick={() => onDescargar(voz.motor, voz.id)}
      >
        {textos.descargar}
      </button>
    </div>
  );
}

function resolveCardClass(estado?: EstadoEliminacionVoz): string | undefined {
  if (estado === 'eliminando') return 'tienda-voz-eliminando';
  if (estado === 'eliminada') return 'tienda-voz-eliminando tienda-voz-eliminada';
  return undefined;
}

export function TiendaVocesCard({
  voz,
  descarga,
  estadoEliminacion,
  textos,
  onDescargar,
  onEliminar,
  onTogglePausa,
  onCancelar,
  onAbrirRepoHF,
}: TiendaVocesCardProps) {
  const enDescarga = Boolean(descarga) && !voz.instalada;
  const pct = descarga?.pct ?? 0;
  const esGated = Boolean(voz.gated) && !voz.instalada;
  const compatMeta = voz.compatibilidad
    ? obtenerMetaBadgeCompatibilidad(voz.compatibilidad)
    : null;

  return (
    <div
      id={`tienda-voz-${voz.id}`}
      className={resolveCardClass(estadoEliminacion)}
      style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border:1px solid var(--ui-divider); border-radius:var(--ui-radius-md, 8px); gap:10px; background:var(--ui-card);"
    >
      <div style="flex:1; min-width:0;">
        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; font-weight:600; font-size:14px; color:var(--ui-ink);">
          <span>{voz.nombre}</span>
          <div className="tienda-voces-badge-container" style="display:inline-flex; align-items:center; gap:4px;">
            {compatMeta && voz.compatibilidad ? (
              <span
                className={`tienda-voces-badge tienda-voces-compat ${compatMeta.claseTono}`}
                title={compatMeta.titulo}
                data-compat-nivel={voz.compatibilidad.nivel}
                style="font-size:11px; font-weight:500; padding:1px 6px; border-radius:4px; border:1px solid currentColor;"
              >
                {compatMeta.etiqueta}
              </span>
            ) : null}
            {esGated ? (
              <span className="badge-tienda-gated" title={textos.permiso}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style="width:12px; height:12px; flex-shrink:0;"
                  aria-hidden="true"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>{textos.permiso}</span>
              </span>
            ) : null}
          </div>
        </div>
        <div style="font-size:12px; color:var(--ui-ink-muted);">
          {voz.idioma} · <b>{voz.peso}</b>
          {typeof voz.descargas === 'number' ? (
            <>
              {' · '}
              <span className="tienda-dl-count">
                {voz.descargas.toLocaleString()}
              </span>
            </>
          ) : null}
        </div>
        <div
          id={`prog-wrap-${voz.id}`}
          style={`display:${enDescarga ? 'block' : 'none'}; margin-top:6px; background:var(--ui-subcard); border-radius:4px; height:6px; overflow:hidden;`}
        >
          <div
            id={`prog-bar-${voz.id}`}
            style={`width:${pct}%; height:100%; background:var(--ui-active-bg); transition:width 0.15s;`}
          />
        </div>
      </div>

      <div>
        <TiendaVocesCardControls
          voz={voz}
          descarga={descarga}
          eliminando={estadoEliminacion === 'eliminando'}
          textos={textos}
          onDescargar={onDescargar}
          onEliminar={onEliminar}
          onTogglePausa={onTogglePausa}
          onCancelar={onCancelar}
          onAbrirRepoHF={onAbrirRepoHF}
        />
      </div>
    </div>
  );
}
