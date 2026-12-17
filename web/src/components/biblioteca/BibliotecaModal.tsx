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
  separarCarrilesBiblioteca,
  separarLibrosDescargables,
  type BusquedaBibliotecaRespuesta,
  type CatalogoBibliotecaRespuesta,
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

function obtenerTextoCtaHero(libro: LibroCatalogo, descargando: boolean): string {
  if (descargando) return t('bib-descargando');
  return libro.ruta_local ? t('bib-btn-leer-local') : t('bib-btn-descargar-leer');
}

function BibliotecaHeroPortada({ libro }: { libro: LibroCatalogo }) {
  const [imgFallida, setImgFallida] = useState(false);
  if (libro.portada_url && !imgFallida) {
    return (
      <div className="bib-hero-cover">
        <img src={libro.portada_url} alt={libro.titulo} onError={() => setImgFallida(true)} />
      </div>
    );
  }
  return (
    <div className="bib-hero-cover">
      <div className="bib-card-cover-fallback bib-hero-fallback">
        <span className="bib-cover-icon">
          <IconoBibliotecaLibro />
        </span>
        <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
      </div>
    </div>
  );
}

function BibliotecaHero({ libro }: { libro: LibroCatalogo }) {
  const descargandoId = useStore($descargandoLibroId);
  const descargando = descargandoId === libro.id;
  const esLeible = Boolean(libro.ruta_local || (libro.leible_en_app && libro.url_descarga));

  return (
    <section className="bib-hero" data-book-id={libro.id}>
      <BibliotecaHeroPortada libro={libro} />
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
          {esLeible && (
            <button
              type="button"
              className="bib-btn-primary"
              disabled={descargando}
              onClick={() => void abrirODescargarLibro(libro)}
            >
              {libro.ruta_local ? <IconoBibliotecaLibro /> : <IconoBibliotecaDescarga />}
              <span>{obtenerTextoCtaHero(libro, descargando)}</span>
            </button>
          )}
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

function BibliotecaResultadosVista({
  resultados,
  filtro,
  onLimpiar,
}: {
  resultados: BusquedaBibliotecaRespuesta;
  filtro: FiltroBiblioteca;
  onLimpiar: () => void;
}) {
  const filtrados = filtrarLibrosBiblioteca(resultados.libros, filtro);
  const { descargables, soloReferencia } = separarLibrosDescargables(filtrados);

  return (
    <section className="bib-search-section" data-testid="bib-search-results">
      <div className="bib-shelf-header">
        <h3 className="bib-shelf-title">
          {t('bib-resultados-titulo')}: “{resultados.consulta}” ({filtrados.length})
        </h3>
        <button type="button" className="bib-btn-secondary" onClick={onLimpiar}>
          {t('bib-btn-limpiar')}
        </button>
      </div>
      {filtrados.length === 0 ? (
        <p className="bib-empty">{t('bib-sin-resultados')}</p>
      ) : (
        <div className="bib-results-groups">
          {descargables.length > 0 && (
            <div className="bib-results-subsection" data-testid="bib-search-downloadable">
              <h4 className="bib-subsection-title">
                {t('bib-resultados-descargables')} ({descargables.length})
              </h4>
              <div className="bib-results-grid">
                {descargables.map((libro) => (
                  <BibliotecaTarjeta key={`res-d-${libro.id}`} libro={libro} />
                ))}
              </div>
            </div>
          )}
          {soloReferencia.length > 0 && (
            <div className="bib-results-subsection bib-external-section" data-testid="bib-search-external">
              <h4 className="bib-subsection-title">
                {t('bib-resultados-externos')} ({soloReferencia.length})
              </h4>
              <div className="bib-results-grid">
                {soloReferencia.map((libro) => (
                  <BibliotecaTarjeta key={`res-e-${libro.id}`} libro={libro} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function BibliotecaCatalogoVista({
  catalogo,
  filtro,
}: {
  catalogo: CatalogoBibliotecaRespuesta | null;
  filtro: FiltroBiblioteca;
}) {
  const filtrados = catalogo ? filtrarCarrilesBiblioteca(catalogo.carriles, filtro) : [];
  const { principales, externos } = separarCarrilesBiblioteca(filtrados);
  const sinResultados = principales.length === 0 && externos.length === 0;

  return (
    <>
      {catalogo?.destacado && filtro === 'todos' && <BibliotecaHero libro={catalogo.destacado} />}
      {principales.map((carril) => (
        <BibliotecaCarril key={carril.id} carril={carril} />
      ))}
      {externos.length > 0 && (
        <div className="bib-external-section" data-testid="bib-external-section">
          <div className="bib-external-header">
            <h3 className="bib-external-title">{t('bib-apartado-externo-titulo')}</h3>
            <p className="bib-external-sub">{t('bib-apartado-externo-sub')}</p>
          </div>
          {externos.map((carril) => (
            <BibliotecaCarril key={carril.id} carril={carril} />
          ))}
        </div>
      )}
      {sinResultados && <p className="bib-empty">{t('bib-sin-resultados')}</p>}
    </>
  );
}

function hayAvisoOffline(
  catalogo: CatalogoBibliotecaRespuesta | null,
  resultados: BusquedaBibliotecaRespuesta | null
): boolean {
  const errRes = Boolean(resultados && (resultados.modo_offline || resultados.errores_api.length > 0));
  const errCat = Boolean(catalogo && (catalogo.modo_offline || catalogo.errores_api.length > 0));
  return errRes || errCat;
}

function useEscapeBiblioteca(abierta: boolean): void {
  useEffect(() => {
    if (!abierta) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if ($libroSeleccionado.get()) seleccionarLibroBiblioteca(null);
      else cerrarModalBiblioteca();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierta]);
}

function BibliotecaCuerpoContenido({
  buscando,
  cargando,
  catalogo,
  resultados,
  filtro,
  onLimpiar,
}: {
  buscando: boolean;
  cargando: boolean;
  catalogo: CatalogoBibliotecaRespuesta | null;
  resultados: BusquedaBibliotecaRespuesta | null;
  filtro: FiltroBiblioteca;
  onLimpiar: () => void;
}) {
  if (buscando) {
    return (
      <div className="bib-loading" role="status">
        <div className="bib-spinner" />
        <span>{t('bib-buscando')}</span>
      </div>
    );
  }
  if (resultados) {
    return (
      <BibliotecaResultadosVista resultados={resultados} filtro={filtro} onLimpiar={onLimpiar} />
    );
  }
  if (cargando && !catalogo) {
    return (
      <div className="bib-loading" role="status">
        <div className="bib-spinner" />
        <span>{t('bib-cargando')}</span>
      </div>
    );
  }
  return <BibliotecaCatalogoVista catalogo={catalogo} filtro={filtro} />;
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

  useEscapeBiblioteca(abierta);

  if (!abierta) {
    return <div id="modal-biblioteca" style={{ display: 'none' }} aria-hidden="true" />;
  }

  const modoOffline = hayAvisoOffline(catalogo, resultados);
  const manejarSubmit = (e: Event) => {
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

          <form className="bib-search-form" onSubmit={manejarSubmit}>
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
          <BibliotecaCuerpoContenido
            buscando={buscando}
            cargando={cargando}
            catalogo={catalogo}
            resultados={resultados}
            filtro={filtro}
            onLimpiar={manejarLimpiar}
          />
        </main>

        {seleccionado && <BibliotecaDetalle libro={seleccionado} />}
      </div>
    </div>
  );
}
