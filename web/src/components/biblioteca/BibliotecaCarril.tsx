import { useStore } from '@nanostores/preact';
import { useRef } from 'preact/hooks';
import {
  $paginacionCarriles,
  cargarMasCarrilBiblioteca,
  esCarrilPaginable,
  esCarrilRecientesDerecha,
  normalizarListaTexto,
  type CarrilBiblioteca,
  type RazonPersonalizacion,
} from '../../engines/herramientas';
import { t } from '../../i18n';
import { IconoBibliotecaFlecha } from './BibliotecaIconos';
import { BibliotecaTarjeta } from './BibliotecaTarjeta';

interface BibliotecaCarrilProps {
  carril: CarrilBiblioteca;
}

function obtenerTextoRazon(razon?: RazonPersonalizacion): string | null {
  if (!razon) return null;
  if (razon.tipo === 'actividad') {
    const detalle = [
      ...normalizarListaTexto(razon.temas).slice(0, 2),
      ...normalizarListaTexto(razon.autores).slice(0, 1),
    ].join(' · ');
    return detalle ? `${t('bib-razon-actividad')}: ${detalle}` : t('bib-razon-actividad');
  }
  if (razon.tipo === 'cache') return t('bib-razon-cache');
  return t('bib-razon-idioma');
}

function TarjetaCargarMasCarril({
  carrilId,
  cargando,
  agotado,
}: {
  carrilId: string;
  cargando: boolean;
  agotado: boolean;
}) {
  if (!esCarrilPaginable(carrilId) || agotado) return null;
  return (
    <button
      type="button"
      className="bib-card-load-more"
      data-testid="bib-shelf-load-more"
      disabled={cargando}
      onClick={() => void cargarMasCarrilBiblioteca(carrilId)}
    >
      {cargando ? (
        <>
          <span className="ia-spinner ia-spinner-respuesta" aria-hidden="true" />
          <span className="bib-card-load-more-label">
            {t('bib-carril-cargando-mas')}
            <span className="ia-loading-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </span>
        </>
      ) : (
        <>
          <span className="bib-card-load-more-icon" aria-hidden="true">
            +
          </span>
          <span className="bib-card-load-more-label">{t('bib-carril-cargar-mas')}</span>
        </>
      )}
    </button>
  );
}

export function BibliotecaCarril({ carril }: BibliotecaCarrilProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const paginacion = useStore($paginacionCarriles);
  const estadoPag = paginacion[carril.id] || { pagina: 1, cargando: false, agotado: false };
  const textoRazon = obtenerTextoRazon(carril.razon_personalizacion);
  const esRtl = esCarrilRecientesDerecha(carril.id);

  const desplazar = (direccion: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const paso = Math.max(320, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direccion * paso, behavior: 'smooth' });
  };

  return (
    <section className="bib-shelf" data-shelf-id={carril.id}>
      <div className="bib-shelf-header">
        <div className="bib-shelf-heading">
          <h3 className="bib-shelf-title">{carril.titulo_texto || t(carril.titulo_key)}</h3>
          {textoRazon && <span className="bib-shelf-reason">{textoRazon}</span>}
        </div>
        <div className="bib-shelf-controls">
          <button
            type="button"
            className="bib-scroll-btn"
            aria-label={t('bib-carril-anterior')}
            title={t('bib-carril-anterior')}
            onClick={() => desplazar(-1)}
          >
            <IconoBibliotecaFlecha direccion="izq" />
          </button>
          <button
            type="button"
            className="bib-scroll-btn"
            aria-label={t('bib-carril-siguiente')}
            title={t('bib-carril-siguiente')}
            onClick={() => desplazar(1)}
          >
            <IconoBibliotecaFlecha direccion="der" />
          </button>
        </div>
      </div>

      <div
        className={`bib-shelf-track${esRtl ? ' bib-shelf-track-rtl' : ''}`}
        dir={esRtl ? 'rtl' : undefined}
        ref={trackRef}
      >
        {carril.libros.map((libro) => (
          <BibliotecaTarjeta key={`${carril.id}-${libro.id}`} libro={libro} />
        ))}
        <TarjetaCargarMasCarril
          carrilId={carril.id}
          cargando={estadoPag.cargando}
          agotado={estadoPag.agotado}
        />
      </div>
    </section>
  );
}
