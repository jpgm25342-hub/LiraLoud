import { useStore } from '@nanostores/preact';
import { $traduccionDocState, cancelarTraduccionDoc } from './traduccionDocStore';

export function TraduccionProgresoModal() {
  const estado = useStore($traduccionDocState);

  return (
    <div
      id="modal-trad-doc-progreso"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalProgresoAbierto ? 'flex' : 'none' }}
    >
      <div className="modal-ocr-card modal-ocr-progreso-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-progreso-hero-icon">
          <svg className="lira-svg-icon" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 8l6 6" />
            <path d="M4 14l6-6 2-3" />
            <path d="M2 5h12" />
            <path d="M7 2h1" />
            <path d="M22 22l-5-10-5 10" />
            <path d="M14 18h6" />
          </svg>
        </div>
        <h3 className="ocr-modal-title ocr-progreso-title" data-i18n="trad-doc-prog-titulo">
          Traduciendo documento PDF
        </h3>
        <p id="trad-doc-progreso-texto-estado" className="ocr-progreso-sub" data-i18n="trad-doc-prog-estado">
          {estado.progresoTextoEstado}
        </p>

        <div className="ocr-progreso-bar-track">
          <div
            id="barra-trad-doc-progreso-fill"
            className="ocr-progreso-bar-fill"
            style={{ width: `${estado.progresoPorcentaje}%` }}
          />
        </div>

        <div className="ocr-progreso-meta">
          <span id="trad-doc-progreso-contador">{estado.progresoContador}</span>
          <span id="trad-doc-progreso-porcentaje">{`${estado.progresoPorcentaje}%`}</span>
        </div>

        <div id="trad-doc-progreso-tiempo-estimado" className="ocr-progreso-eta">
          <svg className="lira-svg-icon ocr-eta-svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span id="trad-doc-progreso-tiempo-texto">{estado.progresoTiempoTexto}</span>
        </div>

        <button type="button" className="ocr-btn-cancel" onClick={() => void cancelarTraduccionDoc()}>
          <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <rect x="9" y="9" width="6" height="6" />
          </svg>
          <span data-i18n="trad-doc-prog-cancelar">Cancelar traducción</span>
        </button>
      </div>
    </div>
  );
}
