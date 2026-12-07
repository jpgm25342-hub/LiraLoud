import { ejecutarAccionWindowZenLegacy } from '../../compat/zenLegacyHelpers';
import { cambiarTabExtraccion } from '../capturaExtraccion';

export function SubrayadorExtraccionesModal() {
  return (
    <div
      id="modal-subrayados"
      className="overlay-diccionario modal-subrayados-overlay"
      style={{ display: 'none' }}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) ejecutarAccionWindowZenLegacy('cerrarPanelSubrayados');
      }}
    >
      <div id="panel-subrayados" className="subrayador-panel">
        <div className="header-ia">
          <div className="header-ia-titulo">
            <svg className="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: '20px', height: '20px' }} aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            <span data-i18n="ext-titulo">Gestor de Extracción</span>
          </div>
          <div className="header-ia-acciones">
            <button type="button" className="btn-cerrar-ia" onClick={() => ejecutarAccionWindowZenLegacy('cerrarPanelSubrayados')} title="Cerrar Gestor" data-i18n-title="ext-cerrar" aria-label="Cerrar">
              &times;
            </button>
          </div>
        </div>
        <div className="subrayador-subtitulo" data-i18n="ext-sub">
          Textos resaltados sincronizados con el PDF.
        </div>

        <div className="subrayador-filtros">
          <div className="subrayador-filtros-head">
            <span data-i18n="ext-filtros">Filtros</span>
            <button type="button" className="subrayador-limpiar-btn" onClick={() => ejecutarAccionWindowZenLegacy('limpiarFiltrosSubrayados')} data-i18n="ext-limpiar">
              Limpiar
            </button>
          </div>
          <div className="subrayador-filtros-row">
            <select id="filter-color" className="subrayador-select" defaultValue="" onChange={() => ejecutarAccionWindowZenLegacy('aplicarFiltrosSubrayados')}>
              <option value="" data-i18n="ext-color-todos">Todos los colores</option>
              <option value="#FFFF00" data-i18n="color-amarillo">Amarillo</option>
              <option value="#00FF00" data-i18n="color-verde">Verde</option>
              <option value="#00FFFF" data-i18n="color-cian">Cian</option>
              <option value="#FF00FF" data-i18n="color-magenta">Magenta</option>
              <option value="#f1c40f" data-i18n="color-naranja">Naranja</option>
              <option value="#e74c3c" data-i18n="color-rojo">Rojo</option>
            </select>
            <input type="number" id="filter-page" className="subrayador-input-pag" placeholder="Pág..." data-i18n-placeholder="ext-ph-pag" onInput={() => ejecutarAccionWindowZenLegacy('aplicarFiltrosSubrayados')} min={1} />
          </div>
        </div>

        <div className="tabs-extraccion">
          <button type="button" className="tab-extraccion active" data-tab="todas" onClick={() => cambiarTabExtraccion('todas')}>
            <span data-i18n="ext-tab-todas">Todas</span> <span id="count-ext-todas" className="subrayador-tab-count">(0)</span>
          </button>
          <button type="button" className="tab-extraccion" data-tab="textos" onClick={() => cambiarTabExtraccion('textos')}>
            <span className="subrayador-tab-label">
              <svg className="lira-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              <span data-i18n="ext-tab-subrayados">Subrayados</span> <span id="count-ext-textos" className="subrayador-tab-count">(0)</span>
            </span>
          </button>
          <button type="button" className="tab-extraccion" data-tab="capturas" onClick={() => cambiarTabExtraccion('capturas')}>
            <span className="subrayador-tab-label">
              <svg className="lira-svg-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              <span data-i18n="ext-tab-capturas">Capturas</span> <span id="count-ext-capturas" className="subrayador-tab-count">(0)</span>
            </span>
          </button>
        </div>

        <div id="extracted-texts" className="subrayador-lista" />
      </div>
    </div>
  );
}
