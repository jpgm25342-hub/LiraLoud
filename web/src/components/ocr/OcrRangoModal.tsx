import { useStore } from '@nanostores/preact';
import { formatearResumenRangoOcr } from './ocrPure';
import {
  $ocrState,
  actualizarPreviewRangoOCR,
  cambiarPasoRangoOCR,
  cerrarModalRangoOCR,
  iniciarRangoOCRConfirmado,
  volverADecisionOCR,
} from './ocrStore';

interface TarjetaRangoProps {
  tipo: 'desde' | 'hasta';
  i18nKey: string;
  labelFallback: string;
  valor: number;
  maxPags: number;
  src: string;
  cargando: boolean;
}

function TarjetaRangoOcr(props: TarjetaRangoProps) {
  const { tipo, i18nKey, labelFallback, valor, maxPags, src, cargando } = props;
  return (
    <div className="ocr-rango-card">
      <span className="ocr-rango-header-label">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="svg-icon" aria-hidden="true">
          <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
          <line x1="4" y1="22" x2="4" y2="15" />
        </svg>
        <span data-i18n={i18nKey}>{labelFallback}</span>
      </span>
      <div className="ocr-rango-input-group">
        <button type="button" className="ocr-rango-btn-step" onClick={() => cambiarPasoRangoOCR(tipo, -1)}>-</button>
        <input
          type="number"
          id={`ocr-rango-input-${tipo}`}
          className="ocr-rango-input"
          min={1}
          max={maxPags}
          value={valor}
          onChange={(e) => {
            const parsed = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10);
            actualizarPreviewRangoOCR(tipo, Number.isFinite(parsed) ? parsed : 1);
          }}
        />
        <button type="button" className="ocr-rango-btn-step" onClick={() => cambiarPasoRangoOCR(tipo, 1)}>+</button>
      </div>
      <div className="ocr-rango-img-box">
        <img
          id={`ocr-rango-img-${tipo}`}
          src={src}
          alt="Cargando..."
          style={{ opacity: cargando ? 0.35 : 1 }}
        />
        <span id={`ocr-rango-tag-${tipo}`} className="ocr-rango-img-tag">{`Pág. ${valor}`}</span>
      </div>
    </div>
  );
}

export function OcrRangoModal() {
  const estado = useStore($ocrState);

  return (
    <div
      id="modal-ocr-rango"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalRangoAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalRangoOCR(); }}
    >
      <div className="modal-ocr-card modal-ocr-rango-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-rango-header">
          <h3 className="ocr-modal-title" data-i18n="ocr-rango-titulo">Escanear Rango de Páginas con OCR</h3>
          <span className="ocr-modal-subtitle" data-i18n="ocr-rango-sub">
            Verifica las miniaturas para seleccionar con precisión tus páginas útiles
          </span>
        </div>

        <div className="ocr-rango-preview-container">
          <TarjetaRangoOcr
            tipo="desde"
            i18nKey="ocr-rango-desde"
            labelFallback="Desde Página"
            valor={estado.rangoDesde}
            maxPags={estado.totalPaginasRango}
            src={estado.previewDesdeSrc}
            cargando={estado.previewDesdeCargando}
          />
          <TarjetaRangoOcr
            tipo="hasta"
            i18nKey="ocr-rango-hasta"
            labelFallback="Hasta Página"
            valor={estado.rangoHasta}
            maxPags={estado.totalPaginasRango}
            src={estado.previewHastaSrc}
            cargando={estado.previewHastaCargando}
          />
        </div>

        <div id="ocr-rango-resumen" className="ocr-rango-resumen">
          {formatearResumenRangoOcr(estado.rangoDesde, estado.rangoHasta)}
        </div>

        <div className="ocr-rango-footer">
          <button type="button" className="ocr-btn-secondary" onClick={volverADecisionOCR} data-i18n="btn-volver">
            Volver
          </button>
          <button
            type="button"
            id="btn-ocr-rango-confirmar"
            className="ocr-btn-primary"
            onClick={() => void iniciarRangoOCRConfirmado()}
            data-i18n="ocr-rango-iniciar"
          >
            Iniciar OCR en este Rango
          </button>
        </div>
      </div>
    </div>
  );
}
