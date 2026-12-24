import { useStore } from '@nanostores/preact';
import { useState } from 'preact/hooks';
import {
  $errorVerificacionEdad,
  $modalEdadExplicitoAbierto,
  $verificandoEdadExplicito,
  cerrarModalVerificacionEdad,
  confirmarEdadYDesactivarFiltroExplicito,
  obtenerFechaMaximaHoyIso,
} from '../../engines/herramientas';
import { $idiomaActual, t } from '../../i18n';
import { IconoBibliotecaCerrar, IconoBibliotecaEscudo } from './BibliotecaIconos';

function resolverMensajeErrorEdad(error: string | null): string | null {
  if (!error) return null;
  if (error === 'bib-edad-error-invalida' || error === 'bib-edad-error-menor') {
    return t(error);
  }
  return error;
}

export function BibliotecaVerificacionEdadModal() {
  useStore($idiomaActual);
  const abierto = useStore($modalEdadExplicitoAbierto);
  const errorRaw = useStore($errorVerificacionEdad);
  const verificando = useStore($verificandoEdadExplicito);
  const [fechaNacimiento, setFechaNacimiento] = useState('');

  if (!abierto) return null;

  const mensajeError = resolverMensajeErrorEdad(errorRaw);
  const manejarCerrar = () => {
    setFechaNacimiento('');
    cerrarModalVerificacionEdad();
  };
  const manejarSubmit = async (e: Event) => {
    e.preventDefault();
    const ok = await confirmarEdadYDesactivarFiltroExplicito(fechaNacimiento);
    if (ok) {
      setFechaNacimiento('');
    }
  };

  return (
    <div
      id="modal-bib-verificacion-edad"
      className="bib-age-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bib-age-title"
      onClick={manejarCerrar}
    >
      <div className="bib-age-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="bib-age-header">
          <div className="bib-age-heading">
            <span className="bib-age-icon">
              <IconoBibliotecaEscudo activo={false} />
            </span>
            <h2 id="bib-age-title" className="bib-age-title">
              {t('bib-edad-titulo')}
            </h2>
          </div>
          <button
            type="button"
            className="bib-icon-action"
            aria-label={t('bib-btn-cerrar')}
            onClick={manejarCerrar}
          >
            <IconoBibliotecaCerrar />
          </button>
        </div>

        <p className="bib-age-desc">{t('bib-edad-descripcion')}</p>

        <form className="bib-age-form" onSubmit={(e) => void manejarSubmit(e)}>
          <label className="bib-age-label" htmlFor="input-bib-fecha-nacimiento">
            {t('bib-edad-label-fecha')}
          </label>
          <input
            id="input-bib-fecha-nacimiento"
            type="date"
            className="bib-age-input"
            max={obtenerFechaMaximaHoyIso()}
            value={fechaNacimiento}
            onInput={(e) => setFechaNacimiento((e.currentTarget as HTMLInputElement).value)}
            required
          />

          {mensajeError && (
            <div className="bib-age-error" role="alert" data-testid="bib-age-error">
              {mensajeError}
            </div>
          )}

          <div className="bib-age-actions">
            <button
              type="button"
              id="btn-bib-edad-cancelar"
              className="bib-btn-secondary"
              onClick={manejarCerrar}
            >
              {t('bib-edad-btn-cancelar')}
            </button>
            <button
              type="submit"
              id="btn-bib-edad-confirmar"
              className="bib-btn-primary"
              disabled={verificando}
            >
              {t('bib-edad-btn-confirmar')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
