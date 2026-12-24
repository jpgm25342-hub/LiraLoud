import { useStore } from '@nanostores/preact';
import {
  abrirLegalExternoLegacy,
  abrirTutorialLegacy,
} from '../../core/runtime/configRuntime';
import { $idiomaActual, t } from '../../i18n';
import { verificarActualizacionApp } from '../actualizador';
import { cerrarConfiguracion } from './configRendimientoStore';

export function ConfigFooter() {
  useStore($idiomaActual);
  return (
    <div class="modal-footer">
      <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            abrirLegalExternoLegacy('CREDITS.txt');
          }}
          class="link-footer-config"
        >
          <span data-i18n="lbl-credits">Credits & Legal Notice</span>
        </a>
        <span style={{ color: 'var(--ui-border)' }}>|</span>
        <a
          id="btn-tutorial-open"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            cerrarConfiguracion();
            abrirTutorialLegacy(0, { abrirHub: true });
          }}
          class="link-footer-config"
          title="Volver a abrir el tutorial de bienvenida y calibración"
          data-i18n-title="ttl-reabrir-tutorial"
        >
          <span data-i18n="btn-tutorial-open">Tutorial y Calibración</span>
        </a>
        <span style={{ color: 'var(--ui-border)' }}>|</span>
        <a
          id="btn-buscar-actualizaciones"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            cerrarConfiguracion();
            void verificarActualizacionApp({ manual: true });
          }}
          class="link-footer-config"
        >
          <span data-i18n="upd-btn-buscar">
            {t('upd-btn-buscar', 'Buscar actualizaciones')}
          </span>
        </a>
      </div>
      <button
        type="button"
        onClick={() => cerrarConfiguracion()}
        class="btn-principal btn-listo-config"
        data-i18n="btn-listo"
      >
        Listo
      </button>
    </div>
  );
}