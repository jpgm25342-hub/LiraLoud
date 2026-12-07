import { useStore } from '@nanostores/preact';
import { IDIOMAS_OCR_CATALOGO } from './ocrPure';
import {
  $ocrState, abrirModalRangoOCR, cambiarIdiomaOCR, cerrarModalOCRDecision,
  ignorarYEntrarAlPDF, seleccionarOpcionOCR, toggleOcrAltaPrecision,
} from './ocrStore';

export function OcrDecisionModal() {
  const estado = useStore($ocrState);

  return (
    <div
      id="modal-ocr-decision"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalDecisionAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalOCRDecision(); }}
    >
      <div className="modal-ocr-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-modal-header">
          <span className="ocr-modal-icon-badge">
            <svg className="lira-svg-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
            </svg>
          </span>
          <div>
            <h3 className="ocr-modal-title" data-i18n="ocr-dec-titulo">Documento Escaneado Detectado</h3>
            <span className="ocr-modal-subtitle" data-i18n="ocr-dec-sub">Tu archivo contiene páginas en imagen sin texto digital incrustado</span>
          </div>
        </div>

        <p className="ocr-modal-desc" data-i18n="ocr-dec-desc">
          Para habilitar el <b>karaoke visual</b> y la <b>lectura por voz</b>, es necesario extraer el texto mediante RapidOCR. ¿Cómo prefieres procesarlo?
        </p>

        <div className="ocr-decision-options">
          <button type="button" className="ocr-decision-btn" onClick={() => void seleccionarOpcionOCR('batch')}>
            <span className="ocr-decision-icon">
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title">
                <span data-i18n="ocr-dec-opt1-titulo">Procesar todo el documento ahora</span>
                <span className="ocr-decision-badge" data-i18n="ocr-dec-recomendado">Recomendado</span>
              </div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt1-desc">
                Escaneará todas las páginas en segundo plano para una lectura fluida e instantánea.
              </div>
            </div>
          </button>

          <button type="button" className="ocr-decision-btn" onClick={abrirModalRangoOCR}>
            <span className="ocr-decision-icon">
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" />
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title" data-i18n="ocr-dec-opt2-titulo">Procesar un rango de páginas específico</div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt2-desc">Elige exactamente qué páginas digitalizar con vistas previas en miniatura.</div>
            </div>
          </button>

          <button type="button" className="ocr-decision-btn ocr-decision-btn-secondary" onClick={() => void seleccionarOpcionOCR('demanda')}>
            <span className="ocr-decision-icon">
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title" data-i18n="ocr-dec-opt3-titulo">Procesar página por página sobre la marcha</div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt3-desc">Abre el documento y escanea automáticamente solo la página que estés leyendo.</div>
            </div>
          </button>
        </div>

        <div className="ocr-precision-toggle-row ocr-lang-row">
          <div>
            <div className="ocr-precision-title" data-i18n="ocr-dec-idioma-titulo">Idioma del documento (OCR)</div>
            <div className="ocr-precision-desc" data-i18n="ocr-dec-idioma-desc">Usa el modelo adecuado para conservar espacios y acentos. Los idiomas adicionales se descargan automáticamente la primera vez.</div>
          </div>
          <select id="sel-ocr-idioma-decision" className="ocr-lang-select" data-ocr-idioma-select data-ocr-populated="1" value={estado.idiomaOcr} onChange={(e) => cambiarIdiomaOCR((e.currentTarget as HTMLSelectElement).value)}>
            {IDIOMAS_OCR_CATALOGO.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select>
        </div>

        <label className="ocr-precision-toggle-row" htmlFor="chk-ocr-alta-precision-decision">
          <div>
            <div className="ocr-precision-title" data-i18n="ocr-dec-precision-titulo">OCR Alta Precisión (texto pequeño o denso)</div>
            <div className="ocr-precision-desc" data-i18n="ocr-dec-precision-desc">Tarda unos segundos más por página, pero es más preciso y presenta menos errores.</div>
          </div>
          <input type="checkbox" id="chk-ocr-alta-precision-decision" className="switch-individual" data-ocr-precision-toggle checked={estado.altaPrecision} onChange={(e) => toggleOcrAltaPrecision((e.currentTarget as HTMLInputElement).checked)} />
        </label>

        <div className="ocr-modal-footer">
          <label className="ocr-remember-label">
            <input type="checkbox" id="chk-ocr-recordar-decision" />
            <span data-i18n="ocr-dec-recordar">Recordar preferencia</span>
          </label>
          <button type="button" className="ocr-btn-ghost" onClick={ignorarYEntrarAlPDF}>
            <span data-i18n="ocr-dec-ignorar">Ignorar y entrar al documento</span>
            <svg className="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
