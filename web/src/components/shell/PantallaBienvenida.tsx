import {
  lanzarAbrirPDF,
  lanzarAbrirTexto,
  lanzarAbrirURL,
  lanzarCaptura,
} from '../../engines/herramientas';
import {
  IconoCardCaptura,
  IconoCardPdf,
  IconoCardTexto,
  IconoCardUrl,
  IconoLibroBienvenida,
} from './LanzadorIconos';

export function PantallaBienvenida() {
  return (
    <div
      id="lira-bienvenida"
      className="overlay-bloqueante"
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        backgroundColor: 'var(--ui-canvas)', zIndex: 1000, position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <h1 style={{ color: 'var(--ui-ink)', fontSize: '28px', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
          <IconoLibroBienvenida />
          LiraLoud
        </h1>
        <p style={{ color: 'var(--ui-ink-muted)', fontSize: '14px', marginTop: '8px' }} data-i18n="bienvenida-subtitulo">
          ¿Qué te gustaría escuchar hoy?
        </p>
      </div>

      <div className="lanzador-grid">
        <div className="lanzador-card" onClick={() => { void lanzarAbrirPDF(); }}>
          <div className="lanzador-card-icono"><IconoCardPdf size={36} /></div>
          <div className="lanzador-card-titulo" data-i18n="bienvenida-card-pdf-titulo">Abrir Archivo</div>
          <div className="lanzador-card-sub" data-i18n="bienvenida-card-pdf-sub">.pdf · .epub · .docx · imágenes</div>
        </div>
        <div className="lanzador-card" onClick={() => lanzarAbrirURL()}>
          <div className="lanzador-card-icono"><IconoCardUrl size={36} /></div>
          <div className="lanzador-card-titulo" data-i18n="bienvenida-card-url-titulo">Pegar URL</div>
          <div className="lanzador-card-sub" data-i18n="bienvenida-card-url-sub">Artículos y blogs web</div>
        </div>
        <div className="lanzador-card" onClick={() => lanzarAbrirTexto()}>
          <div className="lanzador-card-icono"><IconoCardTexto size={36} /></div>
          <div className="lanzador-card-titulo" data-i18n="bienvenida-card-txt-titulo">Texto libre</div>
          <div className="lanzador-card-sub" data-i18n="bienvenida-card-txt-sub">Pegar texto directamente</div>
        </div>
        <div className="lanzador-card" onClick={() => { void lanzarCaptura(); }}>
          <div className="lanzador-card-icono"><IconoCardCaptura size={36} /></div>
          <div className="lanzador-card-titulo" data-i18n="bienvenida-card-cap-titulo">Modo Captura</div>
          <div className="lanzador-card-sub" data-i18n="bienvenida-card-cap-sub">Leer recortes de pantalla</div>
        </div>
      </div>
    </div>
  );
}
