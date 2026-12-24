import {
  abrirMenuContextualLibro,
  alternarFavoritoLibro,
  normalizarListaTexto,
  obtenerInicialesPortada,
  obtenerMetaPortadaRevista,
  seleccionarLibroBiblioteca,
  type LibroCatalogo,
} from '../../engines/herramientas';
import { t } from '../../i18n';
import { IconoBibliotecaEstrella, IconoBibliotecaLibro } from './BibliotecaIconos';
import { usePortadaBiblioteca } from './usePortadaBiblioteca';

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

function PortadaFallbackTarjeta({ libro }: { libro: LibroCatalogo }) {
  const revista = obtenerMetaPortadaRevista(libro);
  if (revista) {
    return (
      <div className={`bib-journal-cover bib-journal-${revista.clase}`}>
        <span className="bib-journal-masthead">{revista.cabecera}</span>
        <span className="bib-journal-name">{revista.revista}</span>
        <span className="bib-journal-title">{libro.titulo}</span>
        {revista.pie && <span className="bib-journal-footer">{revista.pie}</span>}
      </div>
    );
  }
  return (
    <div className="bib-card-cover-fallback">
      <span className="bib-cover-icon">
        <IconoBibliotecaLibro />
      </span>
      <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
    </div>
  );
}

export function BibliotecaTarjeta({ libro }: BibliotecaTarjetaProps) {
  const { srcPortada, manejarErrorPortada } = usePortadaBiblioteca(libro);
  const badge = obtenerTextoBadge(libro);
  const autor = normalizarListaTexto(libro.autores)[0] || '';
  const etiquetasUsuario = normalizarListaTexto(libro.etiquetas_usuario);

  return (
    <article
      className="bib-card"
      data-book-id={libro.id}
      tabIndex={0}
      role="button"
      aria-label={libro.titulo}
      onClick={() => seleccionarLibroBiblioteca(libro)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        abrirMenuContextualLibro(libro, e.clientX, e.clientY);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          seleccionarLibroBiblioteca(libro);
        }
      }}
    >
      <div className="bib-card-cover">
        {srcPortada ? (
          <img
            src={srcPortada}
            alt={libro.titulo}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={manejarErrorPortada}
          />
        ) : (
          <PortadaFallbackTarjeta libro={libro} />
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
        {etiquetasUsuario.length > 0 && (
          <div className="bib-card-user-tags" data-testid="bib-card-user-tags">
            {etiquetasUsuario.slice(0, 2).map((tag) => (
              <span key={tag} className="bib-card-user-tag">
                {tag}
              </span>
            ))}
            {etiquetasUsuario.length > 2 && (
              <span className="bib-card-user-tag">+{etiquetasUsuario.length - 2}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
