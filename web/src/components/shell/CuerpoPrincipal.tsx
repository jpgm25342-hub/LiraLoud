import { cerrarSubtituloTraduccion } from '../config';
import { TraduccionScannerHud } from '../traduccion';
import {
  IconoOcrLupa,
  IconoOcrRayo,
  IconoSubtituloGlobo,
} from './SidebarIconos';
import { SidebarIzquierda } from './SidebarIzquierda';

export function CuerpoPrincipal() {
  return (
    <div id="contenedor-cuerpo-principal">
      <SidebarIzquierda />

      <div id="visor-container" style={{ position: 'relative' }}>
        <div id="pdf-crop-wrapper" style={{ overflow: 'hidden', display: 'inline-block', position: 'relative' }}>
          <canvas id="lienzo-pdf" />
        </div>
        <div id="lira-pdf-text-editor-layer" />

        <div id="ocr-scanner-overlay">
          <div className="ocr-laser-beam" />
          <div className="ocr-pantalla-card">
            <div className="ocr-card-icono-pulsante">
              <IconoOcrRayo />
            </div>
            <h3 id="ocr-hud-titulo" className="ocr-card-titulo" data-i18n="lbl-ocr-hud-titulo">Procesando Página...</h3>
            <div className="ocr-card-header">
              <div className="ocr-hud-spinner" />
              <IconoOcrLupa />
              <span id="ocr-hud-texto" className="ocr-card-texto-principal" data-i18n="lbl-ocr-hud-texto">Reconociendo texto con RapidOCR...</span>
            </div>
            <div className="ocr-card-barra-indeterminada">
              <div className="ocr-card-barra-linea" />
            </div>
          </div>
        </div>

        <TraduccionScannerHud />
      </div>

      <div id="subtitulo-traduccion-flotante" className="subtitulo-traduccion-overlay" style={{ display: 'none' }}>
        <div className="subtitulo-header">
          <span className="subtitulo-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <IconoSubtituloGlobo />
            <span data-i18n="lbl-subtitulo-tag">TRADUCCIÓN</span>
          </span>
          <span id="subtitulo-idiomas-tag" className="subtitulo-lang">AUTO ➔ ES</span>
          <button
            type="button"
            className="btn-cerrar-subtitulo"
            onClick={() => cerrarSubtituloTraduccion()}
            title="Ocultar subtítulo"
            data-i18n-title="ttl-ocultar-subtitulo"
          >
            ✕
          </button>
        </div>
        <div id="subtitulo-texto-traducido" className="subtitulo-cuerpo">...</div>
      </div>
    </div>
  );
}
