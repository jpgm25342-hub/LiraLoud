import { useStore } from '@nanostores/preact';
import { t } from '../../i18n';
import { $traduccionDocState } from './traduccionDocStore';

function IconoTraducirHud() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 8 6 6" />
      <path d="m4 14 6-6 2-3" />
      <path d="M2 5h12" />
      <path d="M7 2h1" />
      <path d="m22 22-5-10-5 10" />
      <path d="M14 18h6" />
    </svg>
  );
}

export function TraduccionScannerHud() {
  const estado = useStore($traduccionDocState);
  const visible = estado.hudScannerVisible;

  return (
    <div
      id="trad-doc-scanner-overlay"
      style={{ display: visible ? 'flex' : 'none', opacity: visible ? 1 : 0 }}
    >
      <div className="ocr-laser-beam" />
      <div className="ocr-pantalla-card">
        <div className="ocr-card-icono-pulsante">
          <IconoTraducirHud />
        </div>
        <h3 className="ocr-card-titulo" data-i18n="trad-doc-hud-titulo">
          {t('trad-doc-hud-titulo', 'Traduciendo Página...')} ({estado.hudScannerPagina})
        </h3>
        <div className="ocr-card-header">
          <div className="ocr-hud-spinner" />
          <span className="ocr-card-texto-principal" data-i18n="trad-doc-hud-texto">
            {estado.hudScannerTexto || t('trad-doc-hud-texto', 'Traduciendo párrafos y ajustando tipografía...')}
          </span>
        </div>
        <div className="ocr-card-barra-indeterminada">
          <div className="ocr-card-barra-linea" />
        </div>
      </div>
    </div>
  );
}
