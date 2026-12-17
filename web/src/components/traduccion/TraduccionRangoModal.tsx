import { useStore } from '@nanostores/preact';
import { formatearResumenRangoTraduccion } from './traduccionDocPure';
import {
  $traduccionDocState,
  actualizarPreviewRangoTraduccion,
  cambiarPasoRangoTraduccion,
  cerrarModalRangoTraduccion,
  confirmarRangoTraduccion,
} from './traduccionDocStore';

interface TarjetaRangoTradProps {
  tipo: 'desde' | 'hasta';
  i18nKey: string;
  labelFallback: string;
  valor: number;
  maxPags: number;
  src: string;
  cargando: boolean;
}

function TarjetaRangoTraduccion(props: TarjetaRangoTradProps) {
  const { tipo, i18nKey, labelFallback, valor, maxPags, src, cargando } = props;
  return (
    <div className="ocr-rango-card">
      <span className="ocr-rango-header-label">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="svg-icon" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <span data-i18n={i18nKey}>{labelFallback}</span>
      </span>
      <div className="ocr-rango-input-group">
        <button type="button" className="ocr-rango-btn-step" onClick={() => cambiarPasoRangoTraduccion(tipo, -1)}>-</button>
        <input
          type="number"
          id={`trad-doc-rango-input-${tipo}`}
          className="ocr-rango-input"
          min={1}
          max={maxPags}
          value={valor}
          onChange={(e) => {
            const parsed = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10);
            actualizarPreviewRangoTraduccion(tipo, Number.isFinite(parsed) ? parsed : 1);
          }}
        />
        <button type="button" className="ocr-rango-btn-step" onClick={() => cambiarPasoRangoTraduccion(tipo, 1)}>+</button>
      </div>
      <div className="ocr-rango-img-box">
        <img
          id={`trad-doc-rango-img-${tipo}`}
          src={src}
          alt="Cargando..."
          style={{ opacity: cargando ? 0.35 : 1 }}
        />
        <span id={`trad-doc-rango-tag-${tipo}`} className="ocr-rango-img-tag">{`Pág. ${valor}`}</span>
      </div>
    </div>
  );
}

export function TraduccionRangoModal() {
  const estado = useStore($traduccionDocState);

  return (
    <div
      id="modal-trad-doc-rango"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalRangoAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalRangoTraduccion(); }}
    >
      <div className="modal-ocr-card modal-ocr-rango-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-rango-header">
          <h3 className="ocr-modal-title" data-i18n="trad-doc-rango-titulo">Traducir Rango de Páginas</h3>
          <span className="ocr-modal-subtitle" data-i18n="trad-doc-rango-sub">
            Selecciona el rango exacto de páginas a traducir dentro del PDF
          </span>
        </div>

        <div className="ocr-rango-preview-container">
          <TarjetaRangoTraduccion
            tipo="desde"
            i18nKey="trad-doc-rango-desde"
            labelFallback="Desde Página"
            valor={estado.rangoDesde}
            maxPags={estado.totalPaginasRango}
            src={estado.previewDesdeSrc}
            cargando={estado.previewDesdeCargando}
          />
          <TarjetaRangoTraduccion
            tipo="hasta"
            i18nKey="trad-doc-rango-hasta"
            labelFallback="Hasta Página"
            valor={estado.rangoHasta}
            maxPags={estado.totalPaginasRango}
            src={estado.previewHastaSrc}
            cargando={estado.previewHastaCargando}
          />
        </div>

        <div id="trad-doc-rango-resumen" className="ocr-rango-resumen">
          {formatearResumenRangoTraduccion(estado.rangoDesde, estado.rangoHasta)}
        </div>

        <div className="ocr-rango-footer">
          <button type="button" className="ocr-btn-secondary" onClick={cerrarModalRangoTraduccion} data-i18n="btn-cancelar">
            Cancelar
          </button>
          <button
            type="button"
            id="btn-trad-doc-rango-confirmar"
            className="ocr-btn-primary"
            onClick={() => void confirmarRangoTraduccion()}
            data-i18n="trad-doc-rango-iniciar"
          >
            Traducir Rango
          </button>
        </div>
      </div>
    </div>
  );
}
