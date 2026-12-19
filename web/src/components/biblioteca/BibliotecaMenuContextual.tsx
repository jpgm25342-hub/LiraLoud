import { useStore } from '@nanostores/preact';
import { useEffect, useState } from 'preact/hooks';
import {
  $etiquetasPersonalizadas,
  $menuContextualLibro,
  alternarEtiquetaEnLibro,
  cerrarMenuContextualLibro,
} from '../../engines/herramientas';
import { $idiomaActual, t } from '../../i18n';
import { IconoBibliotecaCheck } from './BibliotecaIconos';

function calcularPosicionMenu(x: number, y: number): { left: number; top: number } {
  const ancho = 260;
  const alto = 280;
  const maxX = typeof window !== 'undefined' ? Math.max(12, window.innerWidth - ancho - 12) : x;
  const maxY = typeof window !== 'undefined' ? Math.max(12, window.innerHeight - alto - 12) : y;
  return {
    left: Math.max(12, Math.min(x, maxX)),
    top: Math.max(12, Math.min(y, maxY)),
  };
}

export function BibliotecaMenuContextual() {
  useStore($idiomaActual);
  const ctx = useStore($menuContextualLibro);
  const etiquetas = useStore($etiquetasPersonalizadas);
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');

  useEffect(() => {
    if (!ctx) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('#menu-contextual-bib-libro')) return;
      cerrarMenuContextualLibro();
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [ctx]);

  if (!ctx) return null;

  const { libro, x, y } = ctx;
  const pos = calcularPosicionMenu(x, y);
  const asignadas = new Set((libro.etiquetas_usuario || []).map((e) => e.toLowerCase()));

  const manejarCrearYAsignar = async (e: Event) => {
    e.preventDefault();
    const ok = await alternarEtiquetaEnLibro(libro, nuevaEtiqueta);
    if (ok) {
      setNuevaEtiqueta('');
    }
  };

  return (
    <div
      id="menu-contextual-bib-libro"
      className="bib-ctx-menu"
      role="menu"
      data-testid="bib-book-context-menu"
      style={{ left: `${pos.left}px`, top: `${pos.top}px` }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="bib-ctx-header">
        <span className="bib-ctx-book-title" title={libro.titulo}>
          {libro.titulo}
        </span>
        <span className="bib-ctx-subtitle">{t('bib-ctx-etiquetas-titulo')}</span>
      </div>

      <div className="bib-ctx-list">
        {etiquetas.length === 0 ? (
          <p className="bib-ctx-empty">{t('bib-ctx-sin-etiquetas')}</p>
        ) : (
          etiquetas.map((etiqueta) => {
            const activa = asignadas.has(etiqueta.toLowerCase());
            return (
              <button
                key={etiqueta}
                type="button"
                role="menuitemcheckbox"
                aria-checked={activa}
                className={`bib-ctx-item${activa ? ' activo' : ''}`}
                data-ctx-tag={etiqueta}
                onClick={() => void alternarEtiquetaEnLibro(libro, etiqueta)}
              >
                <span className="bib-ctx-check">{activa && <IconoBibliotecaCheck />}</span>
                <span className="bib-ctx-item-label">{etiqueta}</span>
              </button>
            );
          })
        )}
      </div>

      <form className="bib-ctx-form" onSubmit={(e) => void manejarCrearYAsignar(e)}>
        <input
          id="input-bib-ctx-etiqueta"
          type="text"
          className="bib-ctx-input"
          maxLength={40}
          placeholder={t('bib-ctx-nueva-etiqueta')}
          value={nuevaEtiqueta}
          onInput={(e) => setNuevaEtiqueta((e.currentTarget as HTMLInputElement).value)}
        />
        <button
          type="submit"
          id="btn-bib-ctx-agregar"
          className="bib-btn-primary bib-ctx-add-btn"
        >
          +
        </button>
      </form>
    </div>
  );
}
