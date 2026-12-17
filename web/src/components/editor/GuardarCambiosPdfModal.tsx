import { useEffect } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import { t } from '../../i18n';
import { mapearClaveI18nTipoCambioPdf } from './guardadoSeguroPure';
import {
  $guardadoSeguroState,
  elegirCancelarGuardadoPdf,
  elegirDescartarCambiosPdf,
  elegirGuardarCambiosPdf,
} from './guardadoSeguroStore';

export function GuardarCambiosPdfModal() {
  const state = useStore($guardadoSeguroState);

  useEffect(() => {
    if (!state.abierto || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        elegirCancelarGuardadoPdf();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.abierto]);

  if (!state.abierto) return null;

  const descripcion =
    state.motivo === 'cerrar'
      ? t('pdf-guard-desc-cerrar', 'Si cierras LiraLoud sin guardar, puedes conservar los cambios o restaurar el PDF original.')
      : t('pdf-guard-desc-cambiar', 'Antes de abrir otro PDF, decide si quieres conservar estos cambios o restaurar el archivo original.');

  return (
    <div
      id="modal-guardar-cambios-pdf"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: 'flex' }}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) elegirCancelarGuardadoPdf();
      }}
    >
      <div className="modal-ocr-card modal-guardado-pdf-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-modal-header">
          <div className="ocr-modal-icon-badge" aria-hidden="true">
            <svg className="lira-svg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div>
            <h3 className="ocr-modal-title">{t('pdf-guard-titulo', 'Cambios sin confirmar en el PDF')}</h3>
            <span className="ocr-modal-subtitle">{t('pdf-guard-sub', 'El documento tiene modificaciones permanentes pendientes.')}</span>
          </div>
        </div>

        <p className="ocr-modal-desc">{descripcion}</p>

        {state.tipos.length > 0 && (
          <ul className="pdf-guard-lista-tipos">
            {state.tipos.map((tipo) => {
              const info = mapearClaveI18nTipoCambioPdf(tipo);
              return (
                <li key={tipo} className="pdf-guard-tipo-item">
                  <svg className="lira-svg-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{t(info.key, info.fallback)}</span>
                </li>
              );
            })}
          </ul>
        )}

        <div className="pdf-guard-footer">
          <button
            id="btn-pdf-guard-cancelar"
            type="button"
            className="ocr-btn-secondary"
            disabled={state.procesando}
            onClick={elegirCancelarGuardadoPdf}
          >
            {t('btn-cancelar', 'Cancelar')}
          </button>
          <button
            id="btn-pdf-guard-descartar"
            type="button"
            className="pdf-guard-btn-descartar"
            disabled={state.procesando}
            onClick={() => void elegirDescartarCambiosPdf()}
          >
            {t('pdf-guard-btn-descartar', 'Descartar cambios')}
          </button>
          <button
            id="btn-pdf-guard-guardar"
            type="button"
            className="pdf-guard-btn-guardar"
            disabled={state.procesando}
            onClick={() => void elegirGuardarCambiosPdf()}
          >
            {t('pdf-guard-btn-guardar', 'Guardar cambios')}
          </button>
        </div>
      </div>
    </div>
  );
}
