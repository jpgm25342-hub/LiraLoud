import {
  cerrarLanzador, ejecutarImportarTexto, ejecutarImportarURL, lanzarAbrirPDF,
  lanzarAbrirTexto, lanzarAbrirURL, lanzarCaptura, mostrarVistaGrid,
} from '../../engines/herramientas';
import { IconoCardCaptura, IconoCardPdf, IconoCardTexto, IconoCardUrl } from './LanzadorIconos';

export function LanzadorModal() {
  return (
    <div id="lira-lanzador-overlay" role="dialog" aria-modal="true">
      <div className="lanzador-modal-inner">
        <div className="lanzador-modal-header">
          <span className="lanzador-modal-titulo" data-i18n="lanzador-modal-titulo"> ¿Qué quieres abrir?</span>
          <button type="button" className="lanzador-btn-cerrar" onClick={() => cerrarLanzador()} title="Cerrar" data-i18n-title="btn-cerrar">&times;</button>
        </div>
        <div id="lanzador-vista-grid">
          <div className="lanzador-grid">
            <div className="lanzador-card" id="modal-lanzador-card-pdf" onClick={() => { void lanzarAbrirPDF(); }}>
              <div className="lanzador-card-icono"><IconoCardPdf size={28} /></div>
              <div className="lanzador-card-titulo" data-i18n="bienvenida-card-pdf-titulo">Abrir Archivo</div>
              <div className="lanzador-card-sub" data-i18n="lanzador-card-pdf-sub">.pdf &middot; .epub &middot; .docx &middot; img</div>
            </div>
            <div className="lanzador-card" onClick={() => lanzarAbrirURL()}>
              <div className="lanzador-card-icono"><IconoCardUrl size={28} /></div>
              <div className="lanzador-card-titulo" data-i18n="bienvenida-card-url-titulo">Pegar URL</div>
              <div className="lanzador-card-sub" data-i18n="lanzador-card-url-sub">artículo web</div>
            </div>
            <div className="lanzador-card" onClick={() => lanzarAbrirTexto()}>
              <div className="lanzador-card-icono"><IconoCardTexto size={28} /></div>
              <div className="lanzador-card-titulo" data-i18n="bienvenida-card-txt-titulo">Texto libre</div>
              <div className="lanzador-card-sub" data-i18n="lanzador-card-txt-sub">pegar texto</div>
            </div>
            <div className="lanzador-card" onClick={() => { void lanzarCaptura(); }}>
              <div className="lanzador-card-icono"><IconoCardCaptura size={28} /></div>
              <div className="lanzador-card-titulo" data-i18n="lanzador-card-cap-titulo">Captura</div>
              <div className="lanzador-card-sub" data-i18n="lanzador-card-cap-sub">imagen + OCR</div>
            </div>
          </div>
        </div>
        <div id="lira-url-submodal">
          <div className="lanzador-sub-header">
            <button type="button" className="lanzador-sub-back" onClick={() => mostrarVistaGrid()} data-i18n="lanzador-btn-volver">
              &larr; Volver
            </button>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#3d2d6b' }} data-i18n="bienvenida-card-url-titulo">
              Pegar URL
            </span>
          </div>
          <input
            type="url"
            id="lira-url-input"
            className="lanzador-url-input"
            placeholder="https://example.com/articulo"
            data-i18n-placeholder="lanzador-url-ph"
            onKeyDown={(ev) => { if (ev.key === 'Enter') void ejecutarImportarURL(); }}
          />
          <div id="lira-url-estado" className="lanzador-estado" />
          <button type="button" id="btn-ejecutar-url" className="lanzador-btn-accion" onClick={() => { void ejecutarImportarURL(); }} data-i18n="lanzador-btn-leer-pag">
            Leer página
          </button>
        </div>
        <div id="lira-texto-submodal">
          <div className="lanzador-sub-header">
            <button type="button" className="lanzador-sub-back" onClick={() => mostrarVistaGrid()} data-i18n="lanzador-btn-volver">
              &larr; Volver
            </button>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#3d2d6b' }} data-i18n="bienvenida-card-txt-titulo">
              {' '}Texto libre
            </span>
          </div>
          <textarea
            id="lira-texto-input"
            className="lanzador-textarea"
            placeholder="Pega aquí el texto que quieres escuchar..."
            data-i18n-placeholder="lanzador-txt-ph"
          />
          <div id="lira-texto-estado" className="lanzador-estado" />
          <button type="button" id="btn-ejecutar-texto" className="lanzador-btn-accion" onClick={() => { void ejecutarImportarTexto(); }} data-i18n="lanzador-btn-leer-txt">
            Leer texto
          </button>
        </div>
      </div>
    </div>
  );
}
