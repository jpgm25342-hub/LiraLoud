import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { NotasEditor } from './NotasEditor';
import { NotasList } from './NotasList';
import { NotasSidebar } from './NotasSidebar';
import { vincularListenerSeleccionNotas } from './notasFormato';
import { vincularCierreMenuIANotaExterior } from './notasIA';
import {
  $modalLibroActivo,
  $modalNotasAbierto,
  $rutaNotasBaseActual,
  abrirCarpetaNotasExplorador,
  cambiarCarpetaNotasDialogo,
  cerrarModalNotas,
} from './notasStore';

function useModalNotasFocusAndEscape(abierta: boolean): void {
  const prevAbiertaRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierta && !prevAbiertaRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!abierta && prevAbiertaRef.current) {
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prevEl && document.contains(prevEl)) {
        try {
          prevEl.focus({ preventScroll: true });
        } catch {
          // Ignorar si ya no es enfocable
        }
      }
    }
    prevAbiertaRef.current = abierta;
  }, [abierta]);

  useEffect(() => {
    if (!abierta) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarModalNotas();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierta]);
}

function BadgeLibroHeader({ libro }: { libro: string }) {
  return (
    <span
      id="notas-header-libro-badge"
      className="nota-pill"
      style="font-size:11px; display:inline-flex; align-items:center; gap:4px;"
    >
      {libro ? (
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      )}
      <span>{libro || 'Todas las notas'}</span>
    </span>
  );
}

export function NotasModal() {
  const abierta = useStore($modalNotasAbierto);
  const libroActivo = useStore($modalLibroActivo);
  const rutaBase = useStore($rutaNotasBaseActual);

  useModalNotasFocusAndEscape(abierta);

  useEffect(() => {
    const limpiarSeleccion = vincularListenerSeleccionNotas();
    const limpiarMenuIA = vincularCierreMenuIANotaExterior();
    return () => {
      limpiarSeleccion();
      limpiarMenuIA();
    };
  }, []);

  const etiquetaCarpeta =
    rutaBase || traducirTextoLegacy('btn-abrir-carpeta-notas', 'Abrir Carpeta');

  return (
    <div
      id="modal-notas"
      data-testid="modal-notas"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notas-modal-titulo-lbl"
      style={`display:${abierta ? 'flex' : 'none'};`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          cerrarModalNotas();
        }
      }}
    >
      <div id="panel-notas" onClick={(e) => e.stopPropagation()}>
        <div className="notas-header">
          <div className="notas-header-titulo">
            <svg
              className="svg-icon"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style="width:22px;height:22px;color:currentColor;"
              aria-hidden="true"
            >
              <path d="M7 3H17C18.1046 3 19 3.89543 19 5V19C19 20.1046 18.1046 21 17 21H7C5.89543 21 5 20.1046 5 19V5C5 3.89543 5.89543 3 7 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M9 7H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M9 11H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M9 15H13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M5 6H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M5 10H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M5 14H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M5 18H3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <span id="notas-modal-titulo-lbl" data-i18n="lbl-cuaderno-notas-titulo">
              {traducirTextoLegacy(
                'lbl-cuaderno-notas-titulo',
                'Cuaderno de Notas y Apuntes'
              )}
            </span>
            <BadgeLibroHeader libro={libroActivo} />
          </div>

          <div className="notas-header-acciones">
            <button
              type="button"
              className="notas-btn-sec"
              onClick={() => void abrirCarpetaNotasExplorador()}
              title={traducirTextoLegacy(
                'ttl-abrir-carpeta-notas',
                'Abrir carpeta en el Explorador de archivos'
              )}
              data-i18n-title="ttl-abrir-carpeta-notas"
              style="display:inline-flex; align-items:center; gap:5px;"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
              <span
                id="notas-ruta-carpeta-lbl"
                style="max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"
              >
                {etiquetaCarpeta}
              </span>
            </button>

            <button
              type="button"
              className="notas-btn-sec"
              onClick={() => void cambiarCarpetaNotasDialogo()}
              title={traducirTextoLegacy(
                'ttl-cambiar-carpeta-notas',
                'Elegir carpeta personalizada (Vault de Obsidian)'
              )}
              data-i18n-title="ttl-cambiar-carpeta-notas"
              style="display:inline-flex; align-items:center; gap:5px;"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span data-i18n="btn-cambiar-carpeta-notas">
                {traducirTextoLegacy('btn-cambiar-carpeta-notas', 'Cambiar Carpeta')}
              </span>
            </button>

            <button
              type="button"
              className="notas-btn-close"
              onClick={cerrarModalNotas}
              title={traducirTextoLegacy('ttl-cerrar-esc', 'Cerrar (Esc)')}
              data-i18n-title="ttl-cerrar-esc"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="notas-body">
          <NotasSidebar />
          <NotasList />
          <NotasEditor />
        </div>
      </div>
    </div>
  );
}
