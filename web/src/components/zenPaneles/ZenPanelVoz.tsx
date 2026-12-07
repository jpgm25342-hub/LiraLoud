import { abrirTiendaVoces } from '../tiendaVoces';

export function ZenPanelVoz() {
  return (
    <div id="zen-panel-voz" className="zen-panel" style={{ display: 'none' }}>
      <h5 style={{ margin: '0 0 10px 0', color: '#34495e', borderBottom: '1px solid #eee', paddingBottom: '5px' }} data-i18n="lbl-ajustes-voz">
        Ajustes de Voz
      </h5>

      <div id="zen-voz-select-container" style={{ marginBottom: '10px' }} />
      <div id="zen-velocidad-container" style={{ marginBottom: '15px' }} />

      <details style={{ marginBottom: '5px' }}>
        <summary style={{ fontSize: '12px', fontWeight: 'bold', color: '#2980b9', cursor: 'pointer', padding: '5px 0' }} data-i18n="lbl-avanzados">
          Avanzados
        </summary>
        <div style={{ paddingTop: '5px' }}>
          <div id="zen-pausa-container" style={{ marginBottom: '10px' }} />
          <div id="zen-tono-container" style={{ marginBottom: '5px' }} />
          <button type="button" className="btn-tienda-voces" onClick={() => { void abrirTiendaVoces(); }}>
            <svg width="14" height="14">
              <use href="assets/icons.svg#icon-mic" />
            </svg>
            <span data-i18n="btn-anadir-voces">Añadir más voces</span>
          </button>
        </div>
      </details>
    </div>
  );
}
