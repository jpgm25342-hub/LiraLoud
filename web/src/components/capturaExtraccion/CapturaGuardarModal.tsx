import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../compat/configLegacyHelpers';
import { t } from '../../i18n';
import { formatearEtiquetaPaginaCaptura } from './capturaExtraccionPure';
import {
  $capturaModales, actualizarTituloCaptura, cerrarModalGuardarCaptura, confirmarGuardarCaptura,
} from './capturaExtraccionStore';

function manejarKeydownGuardar(e: KeyboardEvent): void {
  if (!$capturaModales.get().guardarAbierto) return;
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrarModalGuardarCaptura(); return; }
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault(); e.stopPropagation(); void confirmarGuardarCaptura();
  }
}

export function CapturaGuardarModal() {
  const estado = useStore($capturaModales);
  const [, setLangTick] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const aplicar = () => { if (modalRef.current) aplicarTraduccionesLegacy(modalRef.current); setLangTick((v) => v + 1); };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', manejarKeydownGuardar, true);
    return () => window.removeEventListener('keydown', manejarKeydownGuardar, true);
  }, []);

  const etiquetaPag = formatearEtiquetaPaginaCaptura(estado.guardarPagina, t('cap-pag-prefijo', 'Página'));
  const textoGuardar = estado.guardando
    ? t('cap-btn-guardando', 'Guardando...')
    : t('cap-btn-guardar', 'Guardar Captura');

  return (
    <div
      ref={modalRef}
      id="modal-guardar-captura"
      data-v3-modal="true"
      className="overlay-bloqueante modal-captura-overlay"
      style={{ display: estado.guardarAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalGuardarCaptura(); }}
    >
      <div className="modal-captura-card modal-guardar-captura-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-captura-header">
          <div className="modal-captura-title-wrap">
            <svg className="lira-svg-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span data-i18n="cap-guardar-titulo">Guardar Recorte en Extracciones</span>
          </div>
          <div className="modal-captura-header-actions">
            <span id="lbl-captura-pagina" className="modal-captura-badge">{etiquetaPag}</span>
            <button type="button" className="modal-captura-close" onClick={cerrarModalGuardarCaptura} title="Cerrar" data-i18n-title="btn-cerrar" aria-label="Cerrar">&times;</button>
          </div>
        </div>
        <div className="modal-captura-body">
          <div className="modal-captura-preview-box">
            <img id="preview-recorte-img" src={estado.guardarDataUrl || undefined} alt="Vista previa del recorte" />
          </div>
          <div className="modal-captura-field">
            <label htmlFor="input-titulo-captura" className="modal-captura-label" data-i18n="cap-lbl-nombre">Nombre o motivo de la captura:</label>
            <input
              type="text" id="input-titulo-captura" className="modal-captura-input" value={estado.guardarTitulo}
              onInput={(e) => actualizarTituloCaptura((e.currentTarget as HTMLInputElement).value)}
              placeholder="Ej: Algoritmo Dijkstra, Diagrama de flujo, Gráfica..." data-i18n-placeholder="cap-ph-nombre"
            />
            <div className="modal-captura-help" data-i18n="cap-ayuda">Guarda fórmulas, algoritmos, tablas o fotos para repasarlos en cualquier momento.</div>
          </div>
        </div>
        <div className="modal-captura-footer">
          <button type="button" id="btn-cancelar-captura" onClick={cerrarModalGuardarCaptura} data-i18n="btn-cancelar">Cancelar</button>
          <button type="button" id="btn-confirmar-captura" disabled={estado.guardando} onClick={() => void confirmarGuardarCaptura()}>{textoGuardar}</button>
        </div>
      </div>
    </div>
  );
}
