import { useStore } from '@nanostores/preact';
import { useState } from 'preact/hooks';
import {
  $etiquetasPersonalizadas,
  $misLibrosBiblioteca,
  $seguirLeyendoMisLibros,
  construirCarrilesMisLibros,
  crearEtiquetaPersonalizada,
  eliminarEtiquetaPersonalizada,
  type FiltroBiblioteca,
  type LibroCatalogo,
} from '../../engines/herramientas';
import { $idiomaActual, t } from '../../i18n';
import { BibliotecaCarril } from './BibliotecaCarril';
import { IconoBibliotecaCerrar } from './BibliotecaIconos';

function contarLibrosConEtiqueta(libros: readonly LibroCatalogo[], etiqueta: string): number {
  const objetivo = etiqueta.toLowerCase();
  return libros.filter((l) =>
    (l.etiquetas_usuario || []).some((e) => e.toLowerCase() === objetivo)
  ).length;
}

export function BibliotecaMisLibrosVista({ filtro }: { filtro: FiltroBiblioteca }) {
  useStore($idiomaActual);
  const misLibros = useStore($misLibrosBiblioteca);
  const seguirLeyendo = useStore($seguirLeyendoMisLibros);
  const etiquetas = useStore($etiquetasPersonalizadas);
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');

  const carriles = construirCarrilesMisLibros(misLibros, etiquetas, filtro, seguirLeyendo);

  const manejarCrearEtiqueta = async (e: Event) => {
    e.preventDefault();
    const ok = await crearEtiquetaPersonalizada(nuevaEtiqueta);
    if (ok) {
      setNuevaEtiqueta('');
    }
  };

  return (
    <section className="bib-mybooks-section" data-testid="bib-mybooks-view">
      <div className="bib-mybooks-bar">
        <div className="bib-mybooks-bar-head">
          <div>
            <h3 className="bib-mybooks-title">{t('bib-etiquetas-titulo')}</h3>
            <p className="bib-mybooks-hint">{t('bib-ctx-hint-clic-derecho')}</p>
          </div>
          <form
            className="bib-tag-create-form"
            onSubmit={(e) => void manejarCrearEtiqueta(e)}
          >
            <input
              id="input-bib-nueva-etiqueta"
              type="text"
              className="bib-tag-input"
              maxLength={40}
              placeholder={t('bib-etiquetas-placeholder')}
              value={nuevaEtiqueta}
              onInput={(e) => setNuevaEtiqueta((e.currentTarget as HTMLInputElement).value)}
            />
            <button
              type="submit"
              id="btn-bib-crear-etiqueta"
              className="bib-btn-primary bib-tag-create-btn"
            >
              {t('bib-etiquetas-crear')}
            </button>
          </form>
        </div>

        <div className="bib-tag-chips" data-testid="bib-custom-tags-list">
          {etiquetas.length === 0 ? (
            <span className="bib-tag-empty">{t('bib-etiquetas-vacio')}</span>
          ) : (
            etiquetas.map((etiqueta) => (
              <span key={etiqueta} className="bib-tag-chip" data-tag-name={etiqueta}>
                <span className="bib-tag-chip-label">
                  {etiqueta} ({contarLibrosConEtiqueta(misLibros, etiqueta)})
                </span>
                <button
                  type="button"
                  className="bib-tag-chip-del"
                  title={t('bib-etiquetas-eliminar')}
                  aria-label={`${t('bib-etiquetas-eliminar')} ${etiqueta}`}
                  onClick={() => void eliminarEtiquetaPersonalizada(etiqueta)}
                >
                  <IconoBibliotecaCerrar />
                </button>
              </span>
            ))
          )}
        </div>
      </div>

      {carriles.length === 0 ? (
        <p className="bib-empty">{t('bib-mis-libros-vacio')}</p>
      ) : (
        carriles.map((carril) => <BibliotecaCarril key={carril.id} carril={carril} />)
      )}
    </section>
  );
}
