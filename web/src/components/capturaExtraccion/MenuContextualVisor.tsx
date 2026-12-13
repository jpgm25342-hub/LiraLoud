import { buscarEnPDF, copiarTexto } from '../../engines/audio';

export function MenuContextualVisor() {
  return (
    <div id="menu-contextual">
      <div className="item-menu item-menu-flex" id="opcion-leer">
        <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        </svg>
        <span data-i18n="menu-leer">Leer</span>
      </div>
      <div className="item-menu item-menu-flex" id="opcion-copiar" onClick={() => copiarTexto()}>
        <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        </svg>
        <span data-i18n="menu-copiar">Copiar</span>
      </div>
      <div className="item-menu item-menu-flex" id="opcion-buscar" onClick={() => buscarEnPDF()}>
        <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <span data-i18n="menu-buscar">Buscar</span>
      </div>
      <div className="item-menu item-menu-flex borde-top" id="opcion-agregar-dicc">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="svg-icon" style={{ width: '16px', height: '16px' }} aria-hidden="true">
          <path d="M10 22C7.17157 22 5.75736 22 4.87868 21.1213C4 20.2426 4 18.8284 4 16V8C4 5.17157 4 3.75736 4.87868 2.87868C5.75736 2 7.17157 2 10 2H14C16.8284 2 18.2426 2 19.1213 2.87868C20 3.75736 20 5.17157 20 8M14 22C16.8284 22 18.2426 22 19.1213 21.1213C20 20.2426 20 18.8284 20 16V12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M19.8978 16H7.89778C6.96781 16 6.50282 16 6.12132 16.1022C5.08604 16.3796 4.2774 17.1883 4 18.2235" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 16V9M7 2.5V5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13 16V19.5309C13 19.8065 13 19.9443 12.9051 20C12.8103 20.0557 12.6729 20.0076 12.3981 19.9115L10 19.0722" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        {' '}
        <span data-i18n="btn-dicc">Abreviaturas</span>
      </div>
    </div>
  );
}
