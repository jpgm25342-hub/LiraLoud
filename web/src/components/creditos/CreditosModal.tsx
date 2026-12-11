import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { aplicarTraduccionesLegacy } from '../../core/runtime/configRuntime';
import { abrirLegalExternoLegacy } from '../../core/runtime/herramientasRuntime';
import type { BloqueCreditos, SegmentoCreditos } from './creditosPure';
import { $creditosModal, cerrarModalCreditos, type EstadoCargaCreditos } from './creditosStore';

function SegmentosCreditosView({ segmentos }: { segmentos: SegmentoCreditos[] }) {
  return (
    <>
      {segmentos.map((seg, i) =>
        seg.tipo === 'url' ? (
          <a key={i} href={seg.valor} target="_blank" rel="noopener noreferrer" className="creditos-link">
            {seg.valor}
          </a>
        ) : (
          seg.valor
        )
      )}
    </>
  );
}

function BloqueCreditosView({ bloque }: { bloque: BloqueCreditos }) {
  const contenido = <SegmentosCreditosView segmentos={bloque.segmentos} />;
  if (bloque.tipo === 'h4') return <h4 className="creditos-h4">{contenido}</h4>;
  if (bloque.tipo === 'h5') return <h5 className="creditos-h5">{contenido}</h5>;
  if (bloque.tipo === 'p') return <p className="creditos-p">{contenido}</p>;
  return <div className={`creditos-${bloque.tipo}`}>{contenido}</div>;
}

function CuerpoCreditos({ estado, bloques }: { estado: EstadoCargaCreditos; bloques: BloqueCreditos[] }) {
  if (estado === 'error') {
    return (
      <p className="creditos-p">
        No se pudo cargar CREDITS.txt dentro de la ventana. Usa el botón &quot;Abrir CREDITS.txt&quot; abajo.
      </p>
    );
  }
  if (estado === 'listo') {
    return (
      <>
        {bloques.map((bloque, idx) => (
          <BloqueCreditosView key={idx} bloque={bloque} />
        ))}
      </>
    );
  }
  return <div className="modal-creditos-loading">Cargando créditos...</div>;
}

function IconoInfoCreditos() {
  return (
    <span className="modal-creditos-badge" aria-hidden="true">
      <svg className="lira-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
      </svg>
    </span>
  );
}

export function CreditosModal() {
  const estado = useStore($creditosModal);
  const modalRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const aplicar = () => {
      if (modalRef.current) aplicarTraduccionesLegacy(modalRef.current);
    };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  useEffect(() => {
    if (!estado.abierto) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrarModalCreditos();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [estado.abierto]);

  return (
    <div
      ref={modalRef}
      id="modal-creditos"
      data-testid="modal-creditos"
      data-v3-modal="true"
      className="overlay-bloqueante modal-creditos-overlay"
      style={{ display: estado.abierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalCreditos(); }}
    >
      <div className="modal-creditos-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-creditos-header">
          <div className="modal-creditos-title-wrap">
            <IconoInfoCreditos />
            <div>
              <h3 className="modal-creditos-title" data-i18n="lbl-credits">Créditos y Aviso Legal</h3>
              <span className="modal-creditos-sub">LiraLoud 2.0 • GNU GPL v3</span>
            </div>
          </div>
          <button type="button" className="modal-creditos-close" onClick={cerrarModalCreditos} title="Cerrar" aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div ref={bodyRef} id="creditos-contenido" className="modal-creditos-body">
          <CuerpoCreditos estado={estado.estado} bloques={estado.bloques} />
        </div>

        <div className="modal-creditos-footer">
          <button type="button" className="modal-creditos-btn-sec" onClick={() => abrirLegalExternoLegacy('CREDITS.txt', true)}>
            Abrir CREDITS.txt
          </button>
          <button type="button" className="btn-principal btn-listo-config" onClick={cerrarModalCreditos} data-i18n="btn-listo">
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
