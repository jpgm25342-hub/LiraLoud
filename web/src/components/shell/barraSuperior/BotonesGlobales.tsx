import { abrirConfiguracion } from '../../config';
import { solicitarReproducirSecuencia } from '../../../engines/audio/secuenciaVinietasTrigger';
import { IconoEngranaje } from './IconoEngranaje';
import { IconoKofi } from './IconoKofi';
import { IconoSecuencia } from './IconoSecuencia';

const ESTILO_KOFI =
  'display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; background: var(--ui-control-bg); color: var(--ui-control-ink); text-decoration: none; border-radius: 20px; font-size: 13px; font-weight: bold; transition: transform 0.2s, background 0.2s, color 0.2s; margin-top: 0px; cursor: pointer;';

export function BotonesGlobales() {
  return (
    <>
      <button type="button" className="btn-engranaje" id="btn-config" onClick={() => abrirConfiguracion()} title="Configuración Avanzada" data-i18n-title="lbl-config-titulo">
        <IconoEngranaje />
      </button>
      <button
        type="button"
        id="btn-reproducir-secuencia"
        className="btn-secuencia-vinietas oculto-modo"
        onClick={() => solicitarReproducirSecuencia()}
        title="Reproducir secuencia de viñetas"
        data-i18n-title="btn-reproducir-secuencia-title"
      >
        <IconoSecuencia />
        <span data-i18n="btn-reproducir-secuencia">Secuencia</span>
      </button>
      <a id="btn-kofi-global" href="https://ko-fi.com/liraprojects" target="_blank" rel="noopener noreferrer" className="btn-kofi" style={ESTILO_KOFI}>
        <span data-i18n="btn-kofi-global" style="display:flex; align-items:center; gap:5px;">
          <IconoKofi />
        </span>
      </a>
    </>
  );
}
