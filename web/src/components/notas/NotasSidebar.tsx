import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $clasificacionesNotas,
  $filtroNotasClasificacion,
  $filtroNotasModo,
  $notasLista,
  establecerFiltroNotasClasificacion,
  establecerFiltroNotasModo,
} from './notasStore';
import type { FiltroNotasModo } from './types';

interface ScopeBtnConfig {
  modo: FiltroNotasModo;
  i18nKey: string;
  fallback: string;
}

const MODOS_VISUALIZACION: ReadonlyArray<ScopeBtnConfig> = [
  { modo: 'pagina_actual', i18nKey: 'btn-notas-pag-actual', fallback: 'Pág. Actual' },
  { modo: 'todo_libro', i18nKey: 'btn-notas-este-libro', fallback: 'Este Libro' },
  { modo: 'global', i18nKey: 'btn-notas-todas', fallback: 'Todas las Notas' },
];

function ScopeIcon({ modo }: { modo: FiltroNotasModo }) {
  if (modo === 'pagina_actual') {
    return (
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    );
  }
  if (modo === 'todo_libro') {
    return (
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

export function NotasSidebar() {
  useStore($idiomaActual);
  const modoActual = useStore($filtroNotasModo);
  const clasifActual = useStore($filtroNotasClasificacion);
  const clasificaciones = useStore($clasificacionesNotas);
  const notasLista = useStore($notasLista);

  return (
    <div className="notas-sidebar">
      <div className="notas-seccion-titulo" data-i18n="lbl-notas-visualizacion">
        {traducirTextoLegacy('lbl-notas-visualizacion', 'Visualización')}
      </div>

      <div className="notas-scope-group">
        {MODOS_VISUALIZACION.map((item) => (
          <button
            key={item.modo}
            type="button"
            className={modoActual === item.modo ? 'notas-scope-btn activo' : 'notas-scope-btn'}
            data-modo={item.modo}
            onClick={() => establecerFiltroNotasModo(item.modo)}
            style="display:flex; align-items:center; gap:6px;"
          >
            <ScopeIcon modo={item.modo} />
            <span data-i18n={item.i18nKey}>
              {traducirTextoLegacy(item.i18nKey, item.fallback)}
            </span>
          </button>
        ))}
      </div>

      <div
        className="notas-seccion-titulo"
        style="margin-top:12px; display:flex; align-items:center; gap:5px;"
      >
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <line x1="7" y1="7" x2="7.01" y2="7" />
        </svg>
        <span data-i18n="lbl-notas-clasificaciones">
          {traducirTextoLegacy('lbl-notas-clasificaciones', 'Clasificaciones')}
        </span>
      </div>

      <div className="notas-clasif-lista" id="notas-clasif-lista">
        <button
          type="button"
          className={clasifActual === 'TODAS' ? 'notas-clasif-item activo' : 'notas-clasif-item'}
          onClick={() => establecerFiltroNotasClasificacion('TODAS')}
        >
          <span style="display:inline-flex; align-items:center; gap:6px;">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style="flex-shrink:0;" aria-hidden="true">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
            <span>{t('notas-todas-areas', 'Todas las áreas')}</span>
          </span>
          <span className="notas-badge">{notasLista.length}</span>
        </button>

        {clasificaciones.map((c) => {
          const activa = clasifActual.toLowerCase() === c.toLowerCase();
          const count = notasLista.filter(
            (n) => (n.clasificacion || 'General').toLowerCase() === c.toLowerCase()
          ).length;

          return (
            <button
              key={c}
              type="button"
              className={activa ? 'notas-clasif-item activo' : 'notas-clasif-item'}
              onClick={() => establecerFiltroNotasClasificacion(c)}
            >
              <span style="display:inline-flex; align-items:center; gap:6px;">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style="flex-shrink:0;" aria-hidden="true">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
                <span>
                  {c === 'General'
                    ? t('notas-area-general', 'General')
                    : c === 'LiraAI'
                      ? t('notas-area-lira-ai', 'LiraAI')
                      : c}
                </span>
              </span>
              <span className="notas-badge">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
