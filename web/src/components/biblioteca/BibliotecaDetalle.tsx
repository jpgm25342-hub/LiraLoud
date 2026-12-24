import { useStore } from '@nanostores/preact';
import {
  $capitulosManga,
  $cargandoCapitulos,
  $descargandoCapituloId,
  $descargandoLibroId,
  $descargandoTodosCapitulos,
  $errorAccionBiblioteca,
  $idiomaCapituloSeleccionado,
  $idiomasCapitulosManga,
  $progresoDescargaBiblioteca,
  $rutaTodosCapitulosLocal,
  abrirEnlaceExternoLibro,
  abrirODescargarLibro,
  alternarFavoritoLibro,
  cambiarIdiomaCapitulosManga,
  descargarYAbrirCapituloManga,
  descargarYUnirTodosCapitulosManga,
  esArticuloAcademico,
  etiquetaIdiomaCapitulo,
  formatearMegasDescarga,
  marcarLibroComoLeido,
  normalizarListaTexto,
  obtenerCapitulosDescargables,
  obtenerInicialesPortada,
  obtenerMetaPortadaRevista,
  seleccionarLibroBiblioteca,
  type CapituloMangaBiblioteca,
  type LibroCatalogo,
  type ProgresoDescargaBiblioteca,
} from '../../engines/herramientas';
import { $idiomaActual, t } from '../../i18n';
import {
  IconoBibliotecaCerrar,
  IconoBibliotecaCheck,
  IconoBibliotecaDescarga,
  IconoBibliotecaEstrella,
  IconoBibliotecaExterno,
  IconoBibliotecaLibro,
} from './BibliotecaIconos';
import { usePortadaBiblioteca } from './usePortadaBiblioteca';

interface BibliotecaDetalleProps {
  libro: LibroCatalogo;
}

function esMangaConCapitulos(libro: LibroCatalogo): boolean {
  return libro.fuente === 'mangadex' || libro.formato_descarga === 'mangadex_capitulos';
}

function renderAccionPrincipal(libro: LibroCatalogo, descargando: boolean) {
  if (esMangaConCapitulos(libro)) {
    return libro.url_externa ? (
      <button
        type="button"
        className="bib-btn-secondary"
        id="btn-bib-ver-externo"
        onClick={() => void abrirEnlaceExternoLibro(libro.url_externa)}
      >
        <IconoBibliotecaExterno />
        <span>{t('bib-capitulo-externo')}</span>
      </button>
    ) : null;
  }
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
    const textoExterno =
      libro.fuente === 'openlibrary' ? t('bib-btn-ver-externo') : t('bib-btn-ver-en-linea');
    return (
      <button
        type="button"
        className="bib-btn-primary"
        id="btn-bib-ver-externo"
        onClick={() => void abrirEnlaceExternoLibro(libro.url_externa)}
      >
        <IconoBibliotecaExterno />
        <span>{textoExterno}</span>
      </button>
    );
  }
  return null;
}

function etiquetaBotonCapitulo(estaDescargando: boolean, descargado?: boolean): string {
  if (estaDescargando) return t('bib-capitulo-descargando');
  return descargado ? t('bib-capitulo-abrir') : t('bib-capitulo-leer');
}

function FilaCapituloManga({
  libro,
  cap,
  descargandoCapId,
  descargandoTodos,
  idiomaActual,
}: {
  libro: LibroCatalogo;
  cap: CapituloMangaBiblioteca;
  descargandoCapId: string | null;
  descargandoTodos: boolean;
  idiomaActual: string;
}) {
  const estaDescargando = descargandoCapId === cap.id;
  const etiqueta = cap.capitulo ? `Cap. ${cap.capitulo}` : 'One-shot';
  const idiomaLabel = cap.idioma ? etiquetaIdiomaCapitulo(cap.idioma, t, idiomaActual) : '';
  const sub = [cap.titulo, idiomaLabel, cap.paginas > 0 ? `${cap.paginas} ${t('bib-capitulo-paginas')}` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="bib-chapter-row" data-chapter-id={cap.id}>
      <div className="bib-chapter-info">
        <strong className="bib-chapter-num">{etiqueta}</strong>
        {sub && <span className="bib-chapter-sub">{sub}</span>}
      </div>
      {cap.es_externo && cap.url_externa ? (
        <button
          type="button"
          className="bib-btn-secondary bib-chapter-btn"
          onClick={() => void abrirEnlaceExternoLibro(cap.url_externa)}
        >
          <IconoBibliotecaExterno />
          <span>{t('bib-capitulo-externo')}</span>
        </button>
      ) : (
        <button
          type="button"
          className="bib-btn-primary bib-chapter-btn"
          disabled={Boolean(descargandoCapId) || descargandoTodos}
          onClick={() => void descargarYAbrirCapituloManga(libro, cap)}
        >
          {cap.descargado ? <IconoBibliotecaLibro /> : <IconoBibliotecaDescarga />}
          <span>{etiquetaBotonCapitulo(estaDescargando, cap.descargado)}</span>
        </button>
      )}
    </div>
  );
}

function BotonDescargarTodosCapitulos({
  libro,
  descargables,
  idiomaActivo,
  deshabilitado,
  descargandoTodos,
  yaDescargado,
}: {
  libro: LibroCatalogo;
  descargables: CapituloMangaBiblioteca[];
  idiomaActivo: string;
  deshabilitado: boolean;
  descargandoTodos: boolean;
  yaDescargado: boolean;
}) {
  if (descargables.length < 2) return null;
  const etiquetaBase = yaDescargado
    ? `${t('bib-capitulos-abrir-todos')} (${descargables.length})`
    : `${t('bib-capitulos-descargar-todos')} (${descargables.length})`;
  const texto = descargandoTodos ? t('bib-capitulos-descargando-todos') : etiquetaBase;

  return (
    <div className="bib-chapters-batch-bar">
      <button
        type="button"
        id="btn-bib-descargar-todos-capitulos"
        data-testid="bib-download-all-chapters"
        className="bib-btn-primary bib-chapters-batch-btn"
        disabled={deshabilitado}
        onClick={() => void descargarYUnirTodosCapitulosManga(libro, descargables, idiomaActivo)}
      >
        {yaDescargado ? <IconoBibliotecaLibro /> : <IconoBibliotecaDescarga />}
        <span>{texto}</span>
      </button>
    </div>
  );
}

function BarraProgresoDescargaBiblioteca({
  progreso,
}: {
  progreso: ProgresoDescargaBiblioteca | null;
}) {
  if (!progreso || !progreso.activo) return null;
  const etiquetaFase =
    progreso.fase === 'uniendo' ? t('bib-progreso-uniendo') : t('bib-progreso-descargando');
  const textoMegas =
    progreso.bytes_totales && progreso.bytes_totales > 0
      ? `${formatearMegasDescarga(progreso.bytes_descargados)} / ${formatearMegasDescarga(progreso.bytes_totales)}`
      : formatearMegasDescarga(progreso.bytes_descargados);
  const partesDetalle = [
    progreso.total_capitulos > 1
      ? `${t('bib-progreso-capitulo')} ${progreso.capitulo_actual}/${progreso.total_capitulos}`
      : '',
    progreso.total_paginas > 0
      ? `${t('bib-progreso-pagina')} ${progreso.pagina_actual}/${progreso.total_paginas}`
      : '',
    textoMegas,
  ].filter(Boolean);

  return (
    <div
      className="bib-download-progress"
      data-testid="bib-download-progress"
      role="status"
      aria-live="polite"
    >
      <div className="bib-download-progress-top">
        <span className="bib-download-progress-phase">{etiquetaFase}</span>
        <strong className="bib-download-progress-pct">{progreso.porcentaje}%</strong>
      </div>
      <div
        className="bib-download-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progreso.porcentaje}
      >
        <div
          className="bib-download-progress-fill"
          style={{ width: `${progreso.porcentaje}%` }}
        />
      </div>
      <div className="bib-download-progress-meta">{partesDetalle.join(' · ')}</div>
    </div>
  );
}

function SelectorCapitulosManga({ libro }: { libro: LibroCatalogo }) {
  const idiomaActual = useStore($idiomaActual);
  const capitulos = useStore($capitulosManga);
  const idiomas = useStore($idiomasCapitulosManga);
  const idiomaSel = useStore($idiomaCapituloSeleccionado);
  const cargando = useStore($cargandoCapitulos);
  const descargandoCapId = useStore($descargandoCapituloId);
  const descargandoTodos = useStore($descargandoTodosCapitulos);
  const rutaTodosLocal = useStore($rutaTodosCapitulosLocal);
  const progresoDescarga = useStore($progresoDescargaBiblioteca);
  const idiomaActivo = idiomaSel || idiomas[0] || '';
  const descargables = obtenerCapitulosDescargables(capitulos);

  return (
    <section className="bib-chapters-box" data-testid="bib-chapters-list">
      <div className="bib-chapters-header">
        <span className="bib-detail-label">{t('bib-capitulos-titulo')}</span>
        {idiomas.length > 0 && (
          <label className="bib-lang-bar" htmlFor="sel-bib-capitulo-idioma">
            <span className="bib-lang-label">{t('bib-detalle-idiomas')}:</span>
            <select
              id="sel-bib-capitulo-idioma"
              className="bib-lang-select"
              data-testid="bib-chapters-lang-select"
              aria-label={t('bib-detalle-idiomas')}
              value={idiomaActivo}
              disabled={cargando || descargandoTodos}
              onChange={(e) => {
                const lang = (e.currentTarget as HTMLSelectElement).value;
                cambiarIdiomaCapitulosManga(libro, lang);
              }}
            >
              {idiomas.map((lang) => (
                <option key={lang} value={lang}>
                  {etiquetaIdiomaCapitulo(lang, t, idiomaActual)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!cargando && (
        <BotonDescargarTodosCapitulos
          libro={libro}
          descargables={descargables}
          idiomaActivo={idiomaActivo}
          deshabilitado={Boolean(descargandoCapId) || descargandoTodos}
          descargandoTodos={descargandoTodos}
          yaDescargado={Boolean(rutaTodosLocal)}
        />
      )}
      <BarraProgresoDescargaBiblioteca progreso={progresoDescarga} />
      {cargando ? (
        <p className="bib-chapters-status">{t('bib-capitulos-cargando')}</p>
      ) : capitulos.length === 0 ? (
        <p className="bib-chapters-status">{t('bib-capitulos-vacio')}</p>
      ) : (
        <div className="bib-chapters-scroll">
          {capitulos.map((cap) => (
            <FilaCapituloManga
              key={cap.id}
              libro={libro}
              cap={cap}
              descargandoCapId={descargandoCapId}
              descargandoTodos={descargandoTodos}
              idiomaActual={idiomaActual}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function BibliotecaDetallePortada({ libro }: { libro: LibroCatalogo }) {
  const { srcPortada, manejarErrorPortada } = usePortadaBiblioteca(libro);
  if (srcPortada) {
    return (
      <div className="bib-detail-cover">
        <img
          src={srcPortada}
          alt={libro.titulo}
          referrerPolicy="no-referrer"
          onError={manejarErrorPortada}
        />
      </div>
    );
  }
  const revista = obtenerMetaPortadaRevista(libro);
  if (revista) {
    return (
      <div className="bib-detail-cover">
        <div className={`bib-journal-cover bib-journal-cover-detail bib-journal-${revista.clase}`}>
          <span className="bib-journal-masthead">{revista.cabecera}</span>
          <span className="bib-journal-name">{revista.revista}</span>
          <span className="bib-journal-title">{libro.titulo}</span>
          {revista.pie && <span className="bib-journal-footer">{revista.pie}</span>}
        </div>
      </div>
    );
  }
  return (
    <div className="bib-detail-cover">
      <div className="bib-card-cover-fallback bib-detail-cover-fallback">
        <span className="bib-cover-icon">
          <IconoBibliotecaLibro />
        </span>
        <span className="bib-cover-initials">{obtenerInicialesPortada(libro.titulo)}</span>
      </div>
    </div>
  );
}

function BibliotecaDetalleMeta({ libro }: { libro: LibroCatalogo }) {
  const idiomaActual = useStore($idiomaActual);
  const idiomas = normalizarListaTexto(libro.idiomas);
  const temas = normalizarListaTexto(libro.temas);
  return (
    <>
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
        {idiomas.length > 0 && (
          <span className="bib-chip">
            {t('bib-detalle-idiomas')}: {idiomas.slice(0, 3).map((code) => etiquetaIdiomaCapitulo(code, t, idiomaActual)).join(', ')}
          </span>
        )}
      </div>

      {temas.length > 0 && (
        <div className="bib-detail-topics">
          <span className="bib-detail-label">{t('bib-detalle-temas')}:</span>
          <div className="bib-detail-chips">
            {temas.slice(0, 6).map((tema) => (
              <span key={tema} className="bib-topic-pill">
                {tema}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bib-detail-synopsis">
        <span className="bib-detail-label">
          {esArticuloAcademico(libro) ? t('bib-detalle-abstract') : t('bib-detalle-sinopsis')}:
        </span>
        <p>{libro.sinopsis || t('bib-detalle-sin-sinopsis')}</p>
      </div>
    </>
  );
}

function BannerErrorDetalle({
  error,
  urlExterna,
  fuente,
}: {
  error: string | null;
  urlExterna?: string;
  fuente?: string;
}) {
  if (!error) return null;
  const textoExterno =
    fuente === 'openlibrary' ? t('bib-btn-ver-externo') : t('bib-btn-ver-en-linea');
  return (
    <div className="bib-banner bib-banner-error" role="alert">
      <span>{error}</span>
      {urlExterna && (
        <button
          type="button"
          className="bib-btn-secondary"
          onClick={() => void abrirEnlaceExternoLibro(urlExterna)}
        >
          <IconoBibliotecaExterno />
          <span>{textoExterno}</span>
        </button>
      )}
    </div>
  );
}

export function BibliotecaDetalle({ libro }: BibliotecaDetalleProps) {
  const descargandoId = useStore($descargandoLibroId);
  const progresoDescarga = useStore($progresoDescargaBiblioteca);
  const errorAccion = useStore($errorAccionBiblioteca);
  const descargando = descargandoId === libro.id;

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
          <BibliotecaDetallePortada libro={libro} />

          <div className="bib-detail-body">
            <h2 className="bib-detail-title">{libro.titulo}</h2>
            <p className="bib-detail-authors">
              <strong>{t('bib-detalle-autores')}:</strong> {normalizarListaTexto(libro.autores).join(', ')}
            </p>

            <BibliotecaDetalleMeta libro={libro} />

            <BannerErrorDetalle error={errorAccion} urlExterna={libro.url_externa} fuente={libro.fuente} />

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

            {!esMangaConCapitulos(libro) && (
              <BarraProgresoDescargaBiblioteca progreso={progresoDescarga} />
            )}

            {esMangaConCapitulos(libro) && <SelectorCapitulosManga libro={libro} />}
          </div>
        </div>
      </div>
    </div>
  );
}
