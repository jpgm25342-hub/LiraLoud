import { useState } from 'preact/hooks';
import {
  alternarFavoritoLibro,
  obtenerInicialesPortada,
  seleccionarLibroBiblioteca,
  type LibroCatalogo,
} from '../../engines/herramientas';
import { t } from '../../i18n';
import { IconoBibliotecaEstrella, IconoBibliotecaLibro } from './BibliotecaIconos';

interface BibliotecaTarjetaProps {
  libro: LibroCatalogo;
}

function obtenerTextoBadge(libro: LibroCatalogo): { clase: string; texto: string } {
  if (libro.ruta_local) {
    return { clase: 'bib-badge bib-badge-local', texto: t('bib-badge-local') };
  }
  if (libro.categoria === 'comic') {
    return { clase: 'bib-badge bib-badge-leible', texto: t('bib-badge-comic') };
  }
  if (libro.categoria === 'manhwa') {
    return { clase: 'bib-badge bib-badge-leible', texto: t('bib-badge-manhwa') };
  }
  if (libro.categoria === 'manga') {
    return { clase: 'bib-badge bib-badge-leible', texto: t('bib-badge-manga') };
  }
  if (libro.leible_en_app) {
    return { clase: 'bib-badge bib-badge-leible', texto: t('bib-badge-leible') };
  }
  return { clase: 'bib-badge bib-badge-catalogo', texto: t('bib-badge-catalogo') };
}

export function BibliotecaTarjeta({ libro }: BibliotecaTarjetaProps) {
  const [imgFallida, setImgFallida] = useState(false);
  const mostrarImg = Boolean(libro.portada_url) && !imgFallida;
  const badge = obtenerTextoBadge(libro);
  const autor = libro.autores[0] || '';

  return (
    <article
      className="bib-card"
      data-book-id={libro.id}
      tabIndex={0}
      role="button"
      aria-label={libro.titulo}
      onClick={() => seleccionarLibroBiblioteca(libro)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          seleccionarLibroBiblioteca(libro);
        }
      }}
    >
      <div className="bib-card-cover">
        {mostrarImg ? (
          <img
            src={libro.portada_url}
            alt={libro.titulo}
            loading="lazy"
            onError={() => setImgFallida(true)}
          />
        ) : (
          <div className="bib-card-cover-fallback">
            <span className="bib-cover-icon">
              <IconoBibliotecaLibro />
            </span>
            <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
          </div>
        )}

        <span className={badge.clase}>{badge.texto}</span>

        {libro.ultima_pagina > 0 && (
          <span className="bib-badge-pagina">
            {t('bib-badge-pagina')} {libro.ultima_pagina}
          </span>
        )}

        <button
          type="button"
          className={`bib-card-fav-btn${libro.es_favorito ? ' activo' : ''}`}
          title={libro.es_favorito ? t('bib-btn-favorito-rem') : t('bib-btn-favorito-add')}
          aria-label={libro.es_favorito ? t('bib-btn-favorito-rem') : t('bib-btn-favorito-add')}
          onClick={(e) => {
            e.stopPropagation();
            void alternarFavoritoLibro(libro);
          }}
        >
          <IconoBibliotecaEstrella llena={libro.es_favorito} />
        </button>
      </div>

      <div className="bib-card-meta">
        <h4 className="bib-card-title" title={libro.titulo}>
          {libro.titulo}
        </h4>
        <p className="bib-card-author" title={autor}>
          {autor}
        </p>
      </div>
    </article>
  );
}
