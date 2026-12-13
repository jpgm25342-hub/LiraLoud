import { useStore } from '@nanostores/preact';
import { $ocrState, cancelarBatchOCRYLeer } from './ocrStore';

export function OcrProgresoModal() {
  const estado = useStore($ocrState);

  return (
    <div
      id="modal-ocr-progreso"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalProgresoAbierto ? 'flex' : 'none' }}
    >
      <div className="modal-ocr-card modal-ocr-progreso-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-progreso-hero-icon">
          <svg className="lira-svg-icon" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </div>
        <h3 className="ocr-modal-title ocr-progreso-title" data-i18n="ocr-prog-titulo">
          Procesando documento con RapidOCR
        </h3>
        <p id="ocr-progreso-texto-estado" className="ocr-progreso-sub">
          {estado.progresoTextoEstado}
        </p>

        <div className="ocr-progreso-bar-track">
          <div
            id="barra-ocr-progreso-fill"
            className="ocr-progreso-bar-fill"
            style={{ width: `${estado.progresoPorcentaje}%` }}
          />
        </div>

        <div className="ocr-progreso-meta">
          <span id="ocr-progreso-contador">{estado.progresoContador}</span>
          <span id="ocr-progreso-porcentaje">{`${estado.progresoPorcentaje}%`}</span>
        </div>

        <div id="ocr-progreso-tiempo-estimado" className="ocr-progreso-eta">
          <svg className="lira-svg-icon ocr-eta-svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span id="ocr-progreso-tiempo-texto">{estado.progresoTiempoTexto}</span>
        </div>

        <button type="button" className="ocr-btn-cancel" onClick={cancelarBatchOCRYLeer}>
          <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <rect x="9" y="9" width="6" height="6" />
          </svg>
          <span data-i18n="ocr-prog-cancelar">Cancelar y Empezar a Leer Ahora</span>
        </button>
      </div>
    </div>
  );
}
