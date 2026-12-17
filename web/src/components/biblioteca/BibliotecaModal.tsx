import { useStore } from '@nanostores/preact';
import { useEffect, useState } from 'preact/hooks';
import {
  $bibliotecaAbierta,
  $buscandoLibros,
  $cargandoCatalogo,
  $catalogoBiblioteca,
  $consultaBusqueda,
  $descargandoLibroId,
  $errorAccionBiblioteca,
  $filtroBiblioteca,
  $libroSeleccionado,
  $resultadosBusqueda,
  abrirODescargarLibro,
  alternarFavoritoLibro,
  buscarEnBiblioteca,
  cargarCatalogoBiblioteca,
  cerrarModalBiblioteca,
  establecerFiltroBiblioteca,
  filtrarCarrilesBiblioteca,
  filtrarLibrosBiblioteca,
  limpiarBusquedaBiblioteca,
  obtenerInicialesPortada,
  seleccionarLibroBiblioteca,
  type FiltroBiblioteca,
  type LibroCatalogo,
} from '../../engines/herramientas';
import { $idiomaActual, t } from '../../i18n';
import { BibliotecaCarril } from './BibliotecaCarril';
import { BibliotecaDetalle } from './BibliotecaDetalle';
import {
  IconoBibliotecaBuscar,
  IconoBibliotecaCerrar,
  IconoBibliotecaDescarga,
  IconoBibliotecaEstrella,
  IconoBibliotecaLibro,
  IconoBibliotecaOffline,
  IconoBibliotecaRefrescar,
} from './BibliotecaIconos';
import { BibliotecaTarjeta } from './BibliotecaTarjeta';

const FILTROS: readonly { id: FiltroBiblioteca; key: string }[] = [
  { id: 'todos', key: 'bib-filtro-todos' },
  { id: 'leibles', key: 'bib-filtro-leibles' },
  { id: 'favoritos', key: 'bib-filtro-favoritos' },
];

function BibliotecaHero({ libro }: { libro: LibroCatalogo }) {
  const descargandoId = useStore($descargandoLibroId);
  const [imgFallida, setImgFallida] = useState(false);
  const descargando = descargandoId === libro.id;
  const esLeible = Boolean(libro.ruta_local || (libro.leible_en_app && libro.url_descarga));

  return (
    <section className="bib-hero" data-book-id={libro.id}>
      <div className="bib-hero-cover">
        {libro.portada_url && !imgFallida ? (
          <img
            src={libro.portada_url}
            alt={libro.titulo}
            onError={() => setImgFallida(true)}
          />
        ) : (
          <div className="bib-card-cover-fallback bib-hero-fallback">
            <span className="bib-cover-icon">
              <IconoBibliotecaLibro />
            </span>
            <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
          </div>
        )}
      </div>

      <div className="bib-hero-content">
        <div className="bib-hero-badges">
          <span className="bib-chip">{libro.fuente}</span>
          {libro.temas.slice(0, 3).map((tema) => (
            <span key={tema} className="bib-topic-pill">
              {tema}
            </span>
          ))}
        </div>
        <h2 className="bib-hero-title">{libro.titulo}</h2>
        <p className="bib-hero-author">{libro.autores.join(', ')}</p>
        {libro.sinopsis && <p className="bib-hero-synopsis">{libro.sinopsis}</p>}

        <div className="bib-hero-actions">
          {esLeible ? (
            <button
              type="button"
              className="bib-btn-primary"
              disabled={descargando}
              onClick={() => void abrirODescargarLibro(libro)}
            >
              {libro.ruta_local ? <IconoBibliotecaLibro /> : <IconoBibliotecaDescarga />}
              <span>
                {descargando
                  ? t('bib-descargando')
                  : libro.ruta_local
                    ? t('bib-btn-leer-local')
                    : t('bib-btn-descargar-leer')}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            className="bib-btn-secondary"
            onClick={() => seleccionarLibroBiblioteca(libro)}
          >
            <span>{t('bib-btn-ver-detalle')}</span>
          </button>

          <button
            type="button"
            className={`bib-btn-secondary${libro.es_favorito ? ' activo' : ''}`}
            onClick={() => void alternarFavoritoLibro(libro)}
          >
            <IconoBibliotecaEstrella llena={libro.es_favorito} />
            <span>
              {libro.es_favorito ? t('bib-btn-favorito-rem') : t('bib-btn-favorito-add')}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

export function BibliotecaModal() {
  useStore($idiomaActual);
  const abierta = useStore($bibliotecaAbierta);
  const catalogo = useStore($catalogoBiblioteca);
  const resultados = useStore($resultadosBusqueda);
  const consultaActiva = useStore($consultaBusqueda);
  const filtro = useStore($filtroBiblioteca);
  const seleccionado = useStore($libroSeleccionado);
  const cargando = useStore($cargandoCatalogo);
  const buscando = useStore($buscandoLibros);
  const errorAccion = useStore($errorAccionBiblioteca);

  const [inputBusqueda, setInputBusqueda] = useState('');

  useEffect(() => {
    if (!abierta) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if ($libroSeleccionado.get()) {
        seleccionarLibroBiblioteca(null);
      } else {
        cerrarModalBiblioteca();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierta]);

  if (!abierta) {
    return <div id="modal-biblioteca" style={{ display: 'none' }} aria-hidden="true" />;
  }

  const carrilesVisibles = catalogo ? filtrarCarrilesBiblioteca(catalogo.carriles, filtro) : [];
  const resultadosFiltrados = resultados ? filtrarLibrosBiblioteca(resultados.libros, filtro) : [];
  const modoOffline = Boolean(
    (resultados && (resultados.modo_offline || resultados.errores_api.length > 0)) ||
      (catalogo && (catalogo.modo_offline || catalogo.errores_api.length > 0))
  );

  const manejarSubmitBusqueda = (e: Event) => {
    e.preventDefault();
    void buscarEnBiblioteca(inputBusqueda);
  };

  const manejarLimpiar = () => {
    setInputBusqueda('');
    limpiarBusquedaBiblioteca();
  };

  return (
    <div
      id="modal-biblioteca"
      className="bib-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('bib-titulo')}
      style={{ display: 'flex' }}
      onClick={cerrarModalBiblioteca}
    >
      <div className="bib-modal-shell" onClick={(e) => e.stopPropagation()}>
        <header className="bib-header">
          <div className="bib-brand">
            <span className="bib-brand-icon">
              <IconoBibliotecaLibro />
            </span>
            <div>
              <h1 className="bib-title">{t('bib-titulo')}</h1>
              <p className="bib-subtitle">{t('bib-subtitulo')}</p>
            </div>
          </div>

          <form className="bib-search-form" onSubmit={manejarSubmitBusqueda}>
            <div className="bib-search-input-wrap">
              <span className="bib-search-icon">
                <IconoBibliotecaBuscar />
              </span>
              <input
                id="input-busqueda-biblioteca"
                type="search"
                className="bib-search-input"
                placeholder={t('bib-buscar-placeholder')}
                value={inputBusqueda}
                onInput={(e) => setInputBusqueda((e.currentTarget as HTMLInputElement).value)}
              />
              {(inputBusqueda || consultaActiva) && (
                <button
                  type="button"
                  className="bib-search-clear"
                  aria-label={t('bib-btn-limpiar')}
                  onClick={manejarLimpiar}
                >
                  <IconoBibliotecaCerrar />
                </button>
              )}
            </div>
            <button type="submit" id="btn-bib-buscar" className="bib-btn-primary">
              {t('bib-btn-buscar')}
            </button>
          </form>

          <div className="bib-header-actions">
            <button
              type="button"
              id="btn-bib-refrescar"
              className="bib-icon-action"
              title={t('bib-btn-refrescar')}
              aria-label={t('bib-btn-refrescar')}
              disabled={cargando}
              onClick={() => void cargarCatalogoBiblioteca(true)}
            >
              <IconoBibliotecaRefrescar />
            </button>
            <button
              type="button"
              id="btn-bib-cerrar"
              className="bib-icon-action"
              title={t('bib-btn-cerrar')}
              aria-label={t('bib-btn-cerrar')}
              onClick={cerrarModalBiblioteca}
            >
              <IconoBibliotecaCerrar />
            </button>
          </div>
        </header>

        <div className="bib-toolbar">
          <div className="bib-filters" role="tablist" aria-label={t('bib-titulo')}>
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filtro === f.id}
                className={`bib-filter-pill${filtro === f.id ? ' activo' : ''}`}
                data-filter={f.id}
                onClick={() => establecerFiltroBiblioteca(f.id)}
              >
                {t(f.key)}
              </button>
            ))}
          </div>
        </div>

        <main className="bib-body">
          {modoOffline && (
            <div className="bib-banner bib-banner-warning" role="status" data-testid="bib-offline-banner">
              <IconoBibliotecaOffline />
              <span>{t('bib-offline-aviso')}</span>
            </div>
          )}

          {errorAccion && (
            <div className="bib-banner bib-banner-error" role="alert">
              <span>{errorAccion}</span>
            </div>
          )}

          {buscando ? (
            <div className="bib-loading" role="status">
              <div className="bib-spinner" />
              <span>{t('bib-buscando')}</span>
            </div>
          ) : resultados ? (
            <section className="bib-search-section" data-testid="bib-search-results">
              <div className="bib-shelf-header">
                <h3 className="bib-shelf-title">
                  {t('bib-resultados-titulo')}: “{resultados.consulta}” ({resultadosFiltrados.length})
                </h3>
                <button type="button" className="bib-btn-secondary" onClick={manejarLimpiar}>
                  {t('bib-btn-limpiar')}
                </button>
              </div>
              {resultadosFiltrados.length > 0 ? (
                <div className="bib-results-grid">
                  {resultadosFiltrados.map((libro) => (
                    <BibliotecaTarjeta key={`res-${libro.id}`} libro={libro} />
                  ))}
                </div>
              ) : (
                <p className="bib-empty">{t('bib-sin-resultados')}</p>
              )}
            </section>
          ) : cargando && !catalogo ? (
            <div className="bib-loading" role="status">
              <div className="bib-spinner" />
              <span>{t('bib-cargando')}</span>
            </div>
          ) : (
            <>
              {catalogo?.destacado && filtro === 'todos' && (
                <BibliotecaHero libro={catalogo.destacado} />
              )}
              {carrilesVisibles.length > 0 ? (
                carrilesVisibles.map((carril) => (
                  <BibliotecaCarril key={carril.id} carril={carril} />
                ))
              ) : (
                <p className="bib-empty">{t('bib-sin-resultados')}</p>
              )}
            </>
          )}
        </main>

        {seleccionado && <BibliotecaDetalle libro={seleccionado} />}
      </div>
    </div>
  );
}
