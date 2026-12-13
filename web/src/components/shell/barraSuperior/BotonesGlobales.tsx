import { abrirConfiguracion } from '../../config';
import { IconoEngranaje } from './IconoEngranaje';
import { IconoKofi } from './IconoKofi';

const ESTILO_KOFI =
  'display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; background: #ff5e5b; color: white; text-decoration: none; border-radius: 20px; font-size: 13px; font-weight: bold; transition: transform 0.2s, background 0.2s; margin-top: 0px; cursor: pointer;';

const CSS_BARRA = `
.btn-kofi:hover {
    background: #ff3b38;
    transform: scale(1.05);
}

.svg-icon {
    width: 20px;
    height: 20px;
    vertical-align: middle;
    display: inline-block;
}
`;

export function BotonesGlobales() {
  return (
    <>
      <button type="button" className="btn-engranaje" id="btn-config" onClick={() => abrirConfiguracion()} title="Configuración Avanzada" data-i18n-title="lbl-config-titulo">
        <IconoEngranaje />
      </button>
      <a id="btn-kofi-global" href="https://ko-fi.com/liraprojects" target="_blank" rel="noopener noreferrer" className="btn-kofi" style={ESTILO_KOFI}>
        <span data-i18n="btn-kofi-global" style="display:flex; align-items:center; gap:5px;">
          <IconoKofi />
        </span>
      </a>
      <style>{CSS_BARRA}</style>
    </>
  );
}
