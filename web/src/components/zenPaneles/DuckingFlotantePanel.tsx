import { getEelBridge } from '../../core/webviewBridge';
import { toggleMediaFondoPlayPause } from '../../engines/audio';
import { sincronizarDuckingNivel } from '../config';

function invocarSystemMedia(accion: 'prev' | 'next'): void {
  const eel = getEelBridge();
  const fn = accion === 'prev' ? eel?.system_media_prev : eel?.system_media_next;
  if (typeof fn === 'function') void fn()();
}

export function DuckingFlotantePanel() {
  return (
    <div
      id="panel-ducking-flotante"
      className="panel-flotante-ovalado"
      style={{ display: 'none' }}
      onMouseEnter={(ev) => { ev.currentTarget.style.opacity = '1'; }}
      onMouseLeave={(ev) => { ev.currentTarget.style.opacity = '0.15'; }}
    >
      <div style={{ fontWeight: 'bold', marginBottom: '5px', color: 'var(--ui-ink)', fontSize: '11px', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '1px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }} />

      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '15px', marginTop: '5px' }}>
        <button type="button" onClick={() => invocarSystemMedia('prev')} className="btn-secundario svg-btn" title="Atrasar" data-i18n-title="ducking-atrasar">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
          </svg>
        </button>
        <button type="button" onClick={() => toggleMediaFondoPlayPause()} className="btn-principal svg-btn-main" title="Pausa / Reproducir" data-i18n-title="ducking-play-pause" id="btn-fondo-play">
          <svg id="icono-fondo-play" viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
        <button type="button" onClick={() => invocarSystemMedia('next')} className="btn-secundario svg-btn" title="Adelantar" data-i18n-title="ducking-adelantar">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
          </svg>
        </button>
      </div>

      <div style={{ marginTop: '8px', width: '100%', display: 'flex', alignItems: 'center', gap: '5px' }}>
        <span id="contenedor-icono-ducking-flotante" style={{ color: 'var(--ui-ink-muted)', display: 'flex', alignItems: 'center' }}>
          <svg id="svg-ducking-flotante" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M3 9v6h4l5 5V4L7 9H3z" />
            <path id="ducking-onda-baja" d="M14.5 9.5c.7.7 1.1 1.6 1.1 2.5s-.4 1.8-1.1 2.5l1.4 1.4c1.1-1 1.7-2.4 1.7-3.9s-.6-2.9-1.7-3.9l-1.4 1.4z" />
            <path id="ducking-onda-media" d="M16.5 7.5c1.2 1.2 1.9 2.8 1.9 4.5s-.7 3.3-1.9 4.5l1.4 1.4c1.6-1.6 2.5-3.7 2.5-5.9s-.9-4.3-2.5-5.9l-1.4 1.4z" />
            <path id="ducking-onda-alta" d="M18.5 5.5c1.7 1.7 2.7 4 2.7 6.5s-1 4.8-2.7 6.5l1.4 1.4c2.1-2.1 3.3-4.9 3.3-7.9s-1.2-5.8-3.3-7.9l-1.4 1.4z" />
            <path id="ducking-icono-mute" d="M16.5 9.5l-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1 2.1-2.1-1.4-1.4-2.1 2.1-2.1-2.1z" style={{ display: 'none' }} />
          </svg>
        </span>
        <input
          type="range"
          id="rng-ducking-flotante"
          min={0}
          max={100}
          step={1}
          defaultValue="20"
          onInput={(ev) => { sincronizarDuckingNivel(ev.currentTarget.value); }}
          style={{ flex: 1 }}
        />
        <span id="lbl-ducking-flotante-nivel" style={{ fontSize: '10px', color: 'var(--ui-ink)', fontWeight: 'bold', minWidth: '32px', width: '32px', textAlign: 'right', display: 'inline-block' }}>
          20%
        </span>
      </div>
    </div>
  );
}
