import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { DiccionarioContextMenu } from './DiccionarioContextMenu';
import { DiccionarioSidebar } from './DiccionarioSidebar';
import { DiccionarioTerminos } from './DiccionarioTerminos';
import {
  $diccionarioAbierto,
  cerrarDiccionario,
  cerrarMenuContextualTab,
} from './diccionarioStore';

function IconoLibroDiccionario() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="svg-icon"
      style="width:18px; height:18px;"
      aria-hidden="true"
    >
      <path
        d="M10 22C7.17157 22 5.75736 22 4.87868 21.1213C4 20.2426 4 18.8284 4 16V8C4 5.17157 4 3.75736 4.87868 2.87868C5.75736 2 7.17157 2 10 2H14C16.8284 2 18.2426 2 19.1213 2.87868C20 3.75736 20 5.17157 20 8M14 22C16.8284 22 18.2426 22 19.1213 21.1213C20 20.2426 20 18.8284 20 16V12"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M19.8978 16H7.89778C6.96781 16 6.50282 16 6.12132 16.1022C5.08604 16.3796 4.2774 17.1883 4 18.2235"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 16V9M7 2.5V5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M13 16V19.5309C13 19.8065 13 19.9443 12.9051 20C12.8103 20.0557 12.6729 20.0076 12.3981 19.9115L10 19.0722"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function useDiccionarioDialogLifecycle(abierto: boolean): void {
  const prevAbiertoRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierto && !prevAbiertoRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!abierto && prevAbiertoRef.current) {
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
    prevAbiertoRef.current = abierto;
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) {
        return;
      }
      e.preventDefault();
      cerrarDiccionario();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierto]);
}

export function DiccionarioModal() {
  const abierto = useStore($diccionarioAbierto);
  useDiccionarioDialogLifecycle(abierto);

  return (
    <>
      <div
        id="modal-diccionario"
        data-testid="modal-diccionario"
        className="overlay-diccionario"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dicc-modal-titulo-lbl"
        style={`display:${abierto ? 'flex' : 'none'};`}
        onClick={() => cerrarMenuContextualTab()}
      >
        <div
          id="panel-diccionario"
          onClick={(e) => {
            e.stopPropagation();
            cerrarMenuContextualTab();
          }}
        >
          <div className="header-dicc">
            <span style="display:flex; align-items:center; gap:8px;">
              <IconoLibroDiccionario />
              <span id="dicc-modal-titulo-lbl" data-i18n="lbl-abreviaturas-titulo">
                Abreviaturas
              </span>
            </span>
            <button
              type="button"
              className="btn-cerrar-x"
              onClick={cerrarDiccionario}
            >
              ✕
            </button>
          </div>

          <div className="cuerpo-dicc">
            <DiccionarioSidebar />
            <DiccionarioTerminos />
          </div>
        </div>
      </div>

      <DiccionarioContextMenu />
    </>
  );
}
