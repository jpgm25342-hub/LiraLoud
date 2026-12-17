import { useStore } from '@nanostores/preact';
import { useState } from 'preact/hooks';
import {
  $descargandoLibroId,
  abrirEnlaceExternoLibro,
  abrirODescargarLibro,
  alternarFavoritoLibro,
  marcarLibroComoLeido,
  obtenerInicialesPortada,
  seleccionarLibroBiblioteca,
  type LibroCatalogo,
} from '../../engines/herramientas';
import { t } from '../../i18n';
import {
  IconoBibliotecaCerrar,
  IconoBibliotecaCheck,
  IconoBibliotecaDescarga,
  IconoBibliotecaEstrella,
  IconoBibliotecaExterno,
  IconoBibliotecaLibro,
} from './BibliotecaIconos';

interface BibliotecaDetalleProps {
  libro: LibroCatalogo;
}

function renderAccionPrincipal(
  libro: LibroCatalogo,
  descargando: boolean
) {
  if (libro.ruta_local) {
    return (
      <button
        type="button"
        className="bib-btn-primary"
        id="btn-bib-abrir-local"
        onClick={() => void abrirODescargarLibro(libro)}
      >
        <IconoBibliotecaLibro />
        <span>{t('bib-btn-leer-local')}</span>
      </button>
    );
  }
  if (libro.leible_en_app && libro.url_descarga) {
    return (
      <button
        type="button"
        className="bib-btn-primary"
        id="btn-bib-descargar-leer"
        disabled={descargando}
        onClick={() => void abrirODescargarLibro(libro)}
      >
        <IconoBibliotecaDescarga />
        <span>{descargando ? t('bib-descargando') : t('bib-btn-descargar-leer')}</span>
      </button>
    );
  }
  if (libro.url_externa) {
    return (
      <button
        type="button"
        className="bib-btn-primary"
        id="btn-bib-ver-externo"
        onClick={() => void abrirEnlaceExternoLibro(libro.url_externa)}
      >
        <IconoBibliotecaExterno />
        <span>{t('bib-btn-ver-externo')}</span>
      </button>
    );
  }
  return null;
}

export function BibliotecaDetalle({ libro }: BibliotecaDetalleProps) {
  const descargandoId = useStore($descargandoLibroId);
  const [imgFallida, setImgFallida] = useState(false);
  const descargando = descargandoId === libro.id;
  const mostrarImg = Boolean(libro.portada_url) && !imgFallida;

  return (
    <div
      className="bib-detail-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={libro.titulo}
      onClick={() => seleccionarLibroBiblioteca(null)}
    >
      <div className="bib-detail-panel" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="bib-detail-close"
          aria-label={t('bib-btn-cerrar')}
          onClick={() => seleccionarLibroBiblioteca(null)}
        >
          <IconoBibliotecaCerrar />
        </button>

        <div className="bib-detail-layout">
          <div className="bib-detail-cover">
            {mostrarImg ? (
              <img
                src={libro.portada_url}
                alt={libro.titulo}
                onError={() => setImgFallida(true)}
              />
            ) : (
              <div className="bib-card-cover-fallback bib-detail-cover-fallback">
                <span className="bib-cover-icon">
                  <IconoBibliotecaLibro />
                </span>
                <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
              </div>
            )}
          </div>

          <div className="bib-detail-body">
            <h2 className="bib-detail-title">{libro.titulo}</h2>
            <p className="bib-detail-authors">
              <strong>{t('bib-detalle-autores')}:</strong> {libro.autores.join(', ')}
            </p>

            <div className="bib-detail-chips">
              <span className="bib-chip">
                {t('bib-detalle-fuente')}: {libro.fuente}
              </span>
              {libro.formato_descarga && (
                <span className="bib-chip">
                  {t('bib-detalle-formato')}: {libro.formato_descarga.toUpperCase()}
                </span>
              )}
              {libro.anio && (
                <span className="bib-chip">
                  {t('bib-detalle-anio')}: {libro.anio}
                </span>
              )}
              {libro.idiomas.length > 0 && (
                <span className="bib-chip">
                  {t('bib-detalle-idiomas')}: {libro.idiomas.slice(0, 3).join(', ')}
                </span>
              )}
            </div>

            {libro.temas.length > 0 && (
              <div className="bib-detail-topics">
                <span className="bib-detail-label">{t('bib-detalle-temas')}:</span>
                <div className="bib-detail-chips">
                  {libro.temas.slice(0, 6).map((tema) => (
                    <span key={tema} className="bib-topic-pill">
                      {tema}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="bib-detail-synopsis">
              <span className="bib-detail-label">{t('bib-detalle-sinopsis')}:</span>
              <p>{libro.sinopsis || t('bib-detalle-sin-sinopsis')}</p>
            </div>

            <div className="bib-detail-actions">
              {renderAccionPrincipal(libro, descargando)}

              <button
                type="button"
                className={`bib-btn-secondary${libro.es_favorito ? ' activo' : ''}`}
                id="btn-bib-detalle-fav"
                onClick={() => void alternarFavoritoLibro(libro)}
              >
                <IconoBibliotecaEstrella llena={libro.es_favorito} />
                <span>
                  {libro.es_favorito ? t('bib-btn-favorito-rem') : t('bib-btn-favorito-add')}
                </span>
              </button>

              <button
                type="button"
                className={`bib-btn-secondary${libro.en_leidos ? ' activo' : ''}`}
                id="btn-bib-detalle-leido"
                onClick={() => void marcarLibroComoLeido(libro)}
              >
                <IconoBibliotecaCheck />
                <span>{libro.en_leidos ? t('bib-btn-leido') : t('bib-btn-marcar-leido')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
