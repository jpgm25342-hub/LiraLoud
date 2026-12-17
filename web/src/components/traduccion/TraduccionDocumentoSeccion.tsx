import { useStore } from '@nanostores/preact';
import type { JSX } from 'preact';
import {
  $traduccionDocState,
  abrirModalRangoTraduccion,
  forzarTraduccionPaginaActualDoc,
  iniciarTodasPaginasTraduccion,
  toggleTraduccionPaginaPorPagina,
} from './traduccionDocStore';

interface TraduccionDocumentoSeccionProps {
  prefijoId?: 'main' | 'zen';
  onAccion?: () => void;
}

interface BotonTradDocConfig {
  modo: 'pagina' | 'rango' | 'todas' | 'forzar';
  i18n: string;
  i18nTitle: string;
  label: string;
  title: string;
  accion: () => void;
  Icono: () => JSX.Element;
}

function IconoPaginaActual() {
  return (
    <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>
  );
}

function IconoRangoPaginas() {
  return (
    <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5v14" />
      <path d="M20 5v14" />
      <path d="M8 12h8" />
      <polyline points="11 9 8 12 11 15" />
      <polyline points="13 9 16 12 13 15" />
    </svg>
  );
}

function IconoTodasPaginas() {
  return (
    <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      <path d="M9 8h7" />
      <path d="M9 12h7" />
    </svg>
  );
}

function IconoForzarTraduccion() {
  return (
    <svg className="lira-svg-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10" />
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
  );
}

const BOTONES_TRAD_DOC: ReadonlyArray<BotonTradDocConfig> = [
  {
    modo: 'pagina',
    i18n: 'btn-trad-doc-pagina',
    i18nTitle: 'ttl-trad-doc-pagina',
    label: 'Página por página',
    title: 'Traducir la página actual dentro del PDF',
    accion: () => { void toggleTraduccionPaginaPorPagina(); },
    Icono: IconoPaginaActual,
  },
  {
    modo: 'rango',
    i18n: 'btn-trad-doc-rango',
    i18nTitle: 'ttl-trad-doc-rango',
    label: 'Por rango',
    title: 'Traducir un rango específico de páginas del PDF',
    accion: () => { abrirModalRangoTraduccion(); },
    Icono: IconoRangoPaginas,
  },
  {
    modo: 'todas',
    i18n: 'btn-trad-doc-todas',
    i18nTitle: 'ttl-trad-doc-todas',
    label: 'Todas las páginas',
    title: 'Traducir todas las páginas del documento PDF',
    accion: () => { void iniciarTodasPaginasTraduccion(); },
    Icono: IconoTodasPaginas,
  },
  {
    modo: 'forzar',
    i18n: 'btn-trad-doc-forzar',
    i18nTitle: 'ttl-trad-doc-forzar',
    label: 'Forzar traducción',
    title: 'Volver a traducir la página actual ignorando la memoria',
    accion: () => { void forzarTraduccionPaginaActualDoc(); },
    Icono: IconoForzarTraduccion,
  },
];

export function TraduccionDocumentoSeccion({ prefijoId = 'main', onAccion }: TraduccionDocumentoSeccionProps) {
  const estado = useStore($traduccionDocState);

  return (
    <div className="trad-doc-seccion">
      <hr className="trad-doc-divider" />
      <h6 className="trad-doc-heading" data-i18n="lbl-trad-doc-titulo">
        Traducción del Documento
      </h6>
      <div className="trad-doc-acciones">
        {BOTONES_TRAD_DOC.map(({ modo, i18n, i18nTitle, label, title, accion, Icono }) => {
          const esActivo = modo === 'pagina' && estado.paginaPorPaginaActiva;
          return (
            <button
              key={modo}
              type="button"
              id={`${prefijoId}-btn-trad-doc-${modo}`}
              data-trad-doc={modo}
              className={`trad-doc-btn${esActivo ? ' activo' : ''}`}
              aria-pressed={modo === 'pagina' ? estado.paginaPorPaginaActiva : undefined}
              disabled={estado.enCurso}
              title={title}
              data-i18n-title={i18nTitle}
              onClick={() => {
                onAccion?.();
                accion();
              }}
            >
              <Icono />
              <span data-i18n={i18n}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
