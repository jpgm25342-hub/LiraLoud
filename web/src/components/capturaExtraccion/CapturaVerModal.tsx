import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { t } from '../../i18n';
import {
  formatearEtiquetaPaginaCaptura,
  normalizarTituloCaptura,
} from './capturaExtraccionPure';
import {
  $capturaModales,
  cerrarModalVerCaptura,
  copiarImagenPortapapeles,
} from './capturaExtraccionStore';

function manejarKeydownVer(e: KeyboardEvent): void {
  if (!$capturaModales.get().verAbierto) return;
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    cerrarModalVerCaptura();
  }
}

export function CapturaVerModal() {
  const estado = useStore($capturaModales);
  const [, setLangTick] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const aplicar = () => {
      if (modalRef.current) aplicarTraduccionesLegacy(modalRef.current);
      setLangTick((v) => v + 1);
    };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', manejarKeydownVer, true);
    return () => window.removeEventListener('keydown', manejarKeydownVer, true);
  }, []);

  const titulo = normalizarTituloCaptura(estado.verTitulo, t('cap-ver-titulo', 'Captura de pantalla'));
  const pag = estado.verPagina !== null
    ? formatearEtiquetaPaginaCaptura(estado.verPagina, t('cap-pag-prefijo', 'Página'))
    : '';

  return (
    <div
      ref={modalRef}
      id="modal-ver-captura"
      data-v3-modal="true"
      className="overlay-bloqueante modal-captura-overlay modal-ver-captura-overlay"
      style={{ display: estado.verAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalVerCaptura(); }}
    >
      <div className="modal-captura-card modal-ver-captura-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-captura-header">
          <div className="modal-captura-title-wrap">
            <svg className="lira-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span id="lightbox-titulo-captura" className="modal-ver-captura-titulo">{titulo}</span>
            <span id="lightbox-pag-captura" className="modal-captura-badge">{pag}</span>
          </div>
          <div className="modal-captura-header-actions">
            <button
              type="button"
              id="lightbox-btn-copiar"
              className="btn-captura-copiar"
              onClick={() => void copiarImagenPortapapeles(estado.verSrc, true)}
            >
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
              </svg>
              <span
                id="lightbox-btn-copiar-texto"
                style={{ display: estado.copiadoLightbox ? 'none' : undefined }}
                data-i18n="cap-btn-copiar-img"
              >
                Copiar imagen
              </span>
              {estado.copiadoLightbox && (
                <span className="captura-copiado-texto">{t('cap-btn-copiado', '¡Copiado!')}</span>
              )}
            </button>
            <button type="button" className="modal-captura-close" onClick={cerrarModalVerCaptura} title="Cerrar" data-i18n-title="btn-cerrar" aria-label="Cerrar">&times;</button>
          </div>
        </div>
        <div className="modal-ver-captura-body">
          <img id="lightbox-img-captura" src={estado.verSrc || undefined} alt="Captura ampliada" />
        </div>
      </div>
    </div>
  );
}
