import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import {
  formatearTamanoBytesUpdate,
  parsearLineasNotasRelease,
} from './actualizadorPure';
import {
  $actualizadorModal,
  abrirReleaseEnGithub,
  cerrarAppParaActualizar,
  cerrarModalActualizacion,
  iniciarDescargaActualizacion,
  omitirVersionActualizacion,
} from './actualizadorStore';

export function ActualizadorModal() {
  useStore($idiomaActual);
  const estado = useStore($actualizadorModal);
  const info = estado.info;
  const lineasNotas = parsearLineasNotasRelease(info?.notas);
  const tamanoStr = formatearTamanoBytesUpdate(info?.asset_tamano);
  const progresoPct = Math.max(0, Math.min(100, Math.round(estado.progreso)));

  return (
    <div
      id="modal-actualizador"
      className="overlay-bloqueante modal-actualizador-overlay"
      style={{ display: estado.abierto ? 'flex' : 'none' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-actualizador-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cerrarModalActualizacion();
        }
      }}
    >
      <div className="modal-actualizador-card">
        <div className="modal-actualizador-header">
          <div className="modal-actualizador-title-wrap">
            <span className="modal-actualizador-badge" aria-hidden="true">
              ↓
            </span>
            <div>
              <h3 id="modal-actualizador-titulo" className="modal-actualizador-title">
                {t('upd-modal-titulo', 'Nueva actualización disponible')}
              </h3>
              <div className="modal-actualizador-sub">
                {t('upd-version-actual', 'Actual')}: v{info?.version_actual || '2.2.0'} →{' '}
                {t('upd-version-nueva', 'Nueva')}: v{info?.version_nueva || ''}
              </div>
            </div>
          </div>
          {estado.fase !== 'descargando' && (
            <button
              type="button"
              className="modal-actualizador-close"
              onClick={cerrarModalActualizacion}
              aria-label={t('upd-btn-mas-tarde', 'Más tarde')}
            >
              ✕
            </button>
          )}
        </div>

        <div className="modal-actualizador-body">
          {tamanoStr && (
            <div className="modal-actualizador-meta">
              <span>
                {t('upd-archivo-instalador', 'Instalador:')}{' '}
                {info?.asset_nombre || 'LiraLoud_Setup.exe'}
              </span>
              <span>{tamanoStr}</span>
            </div>
          )}

          {lineasNotas.length > 0 && (
            <div className="modal-actualizador-notas">
              <h4 className="modal-actualizador-notas-titulo">
                {t('upd-notas-titulo', 'Novedades de esta versión')}
              </h4>
              <ul className="modal-actualizador-notas-lista">
                {lineasNotas.map((linea, idx) => (
                  <li key={`${idx}-${linea.slice(0, 16)}`}>{linea}</li>
                ))}
              </ul>
            </div>
          )}

          {estado.fase === 'descargando' && (
            <div className="modal-actualizador-progreso-wrap">
              <div className="modal-actualizador-progreso-label">
                <span>
                  {t('upd-estado-descargando', 'Descargando instalador... {progreso}%', {
                    progreso: progresoPct,
                  })}
                </span>
              </div>
              <div className="modal-actualizador-progreso-track">
                <div
                  className="modal-actualizador-progreso-fill"
                  style={{ width: `${progresoPct}%` }}
                />
              </div>
            </div>
          )}

          {estado.fase === 'listo_reiniciar' && (
            <div className="modal-actualizador-estado modal-actualizador-estado-exito">
              <div className="modal-actualizador-estado-msg">
                {t(
                  'upd-estado-listo',
                  'El instalador se ha iniciado. Cierra LiraLoud para completar la actualización.'
                )}
              </div>
              {estado.sha256Verificado && (
                <div className="modal-actualizador-sha">
                  {t('upd-sha256-verificado', 'Integridad SHA-256 verificada')}
                </div>
              )}
            </div>
          )}

          {estado.fase === 'error' && (
            <div className="modal-actualizador-estado modal-actualizador-estado-error">
              <div className="modal-actualizador-estado-msg">{estado.errorMsg}</div>
            </div>
          )}
        </div>

        <div className="modal-actualizador-footer">
          <div className="modal-actualizador-footer-sec">
            <button
              type="button"
              className="modal-actualizador-btn-sec"
              onClick={abrirReleaseEnGithub}
            >
              {t('upd-btn-github', 'Ver en GitHub')}
            </button>
            {estado.fase === 'disponible' && (
              <button
                type="button"
                className="modal-actualizador-btn-sec"
                onClick={omitirVersionActualizacion}
              >
                {t('upd-btn-omitir', 'Omitir esta versión')}
              </button>
            )}
          </div>

          <div className="modal-actualizador-footer-prim">
            {estado.fase !== 'descargando' && (
              <button
                type="button"
                className="modal-actualizador-btn-sec"
                onClick={cerrarModalActualizacion}
              >
                {t('upd-btn-mas-tarde', 'Más tarde')}
              </button>
            )}

            {(estado.fase === 'disponible' || estado.fase === 'error') && (
              <button
                type="button"
                className="modal-actualizador-btn-prim"
                onClick={() => void iniciarDescargaActualizacion()}
              >
                {t('upd-btn-actualizar', 'Actualizar ahora')}
              </button>
            )}

            {estado.fase === 'listo_reiniciar' && (
              <button
                type="button"
                className="modal-actualizador-btn-prim"
                onClick={cerrarAppParaActualizar}
              >
                {t('upd-btn-cerrar-ahora', 'Cerrar LiraLoud y actualizar')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
