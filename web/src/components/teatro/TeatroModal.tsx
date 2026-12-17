import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { TeatroActores } from './TeatroActores';
import { TeatroSidebar } from './TeatroSidebar';
import {
  $teatroAbierto,
  cerrarTeatro,
  establecerTeatroActivoGlobal,
  sincronizarIndicadorTeatroZen,
} from './teatroStore';

function IconoTeatroHeader() {
  return (
    <svg
      className="svg-icon"
      viewBox="-64 -64 768.00 768.00"
      width="20"
      height="20"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.0064"
      xmlns="http://www.w3.org/2000/svg"
      style="flex-shrink:0;"
      aria-hidden="true"
    >
      <path d="M206.86 245.15c-35.88 10.45-59.95 41.2-57.53 74.1 11.4-12.72 28.81-23.7 49.9-30.92l7.63-43.18zM95.81 295L64.08 115.49c-.29-1.62.28-2.62.24-2.65 57.76-32.06 123.12-49.01 189.01-49.01 1.61 0 3.23.17 4.85.19 13.95-13.47 31.73-22.83 51.59-26 18.89-3.02 38.05-4.55 57.18-5.32-9.99-13.95-24.48-24.23-41.77-27C301.27 1.89 277.24 0 253.32 0 176.66 0 101.02 19.42 33.2 57.06 9.03 70.48-3.92 98.48 1.05 126.58l31.73 179.51c14.23 80.52 136.33 142.08 204.45 142.08 3.59 0 6.75-.46 10.01-.8-13.52-17.08-28.94-40.48-39.5-67.58-47.61-12.98-106.06-51.62-111.93-84.79zm97.55-137.46c-.73-4.12-2.23-7.87-4.07-11.4-8.25 8.91-20.67 15.75-35.32 18.32-14.65 2.58-28.67.4-39.48-5.17-.52 3.94-.64 7.98.09 12.1 3.84 21.7 24.58 36.19 46.34 32.37 21.75-3.82 36.28-24.52 32.44-46.22zM606.8 120.9c-88.98-49.38-191.43-67.41-291.98-51.35-27.31 4.36-49.08 26.26-54.04 54.36l-31.73 179.51c-15.39 87.05 95.28 196.27 158.31 207.35 63.03 11.09 204.47-53.79 219.86-140.84l31.73-179.51c4.97-28.11-7.98-56.11-32.15-69.52zm-273.24 96.8c3.84-21.7 24.58-36.19 46.34-32.36 21.76 3.83 36.28 24.52 32.45 46.22-.73 4.12-2.23 7.87-4.07 11.4-8.25-8.91-20.67-15.75-35.32-18.32-14.65-2.58-28.67-.4-39.48 5.17-.53-3.95-.65-7.99.08-12.11zm70.47 198.76c-55.68-9.79-93.52-59.27-89.04-112.9 20.6 25.54 56.21 46.17 99.49 53.78 43.28 7.61 83.82.37 111.93-16.6-14.18 51.94-66.71 85.51-122.38 75.72zm130.3-151.34c-8.25-8.91-20.68-15.75-35.33-18.32-14.65-2.58-28.67-.4-39.48 5.17-.52-3.94-.64-7.98.09-12.1 3.84-21.7 24.58-36.19 46.34-32.37 21.75 3.83 36.28 24.52 32.45 46.22-.73 4.13-2.23 7.88-4.07 11.4z" />
    </svg>
  );
}

function useTeatroDialogLifecycle(abierto: boolean): void {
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
      cerrarTeatro();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierto]);
}

export function TeatroModal() {
  const abierto = useStore($teatroAbierto);
  useTeatroDialogLifecycle(abierto);

  return (
    <div
      id="modal-teatro"
      data-testid="modal-teatro"
      className="overlay-diccionario"
      role="dialog"
      aria-modal="true"
      aria-labelledby="teatro-modal-titulo-lbl"
      style={`display:${abierto ? 'flex' : 'none'};`}
    >
      <div id="panel-teatro">
        <div className="header-teatro">
          <span style="display:flex; align-items:center; gap:8px;">
            <IconoTeatroHeader />
            <span id="teatro-modal-titulo-lbl" data-i18n="lbl-casting-voces">
              Cásting de Voces
            </span>
          </span>
          <button
            type="button"
            className="btn-cerrar-x"
            onClick={cerrarTeatro}
          >
            ✕
          </button>
        </div>

        <TeatroSidebar />
        <TeatroActores />

        <div className="footer-teatro">
          <label style="font-size: 13px; font-weight: 700; color: var(--ui-mode-teatro); display: flex; align-items: center; gap: 8px; cursor: pointer;">
            <input
              type="checkbox"
              id="chk-teatro-global"
              className="switch-individual"
              onChange={(e) => {
                const checked = e.currentTarget.checked;
                sincronizarIndicadorTeatroZen();
                establecerTeatroActivoGlobal(checked);
              }}
            />
            <span data-i18n="lbl-activar-teatro">ACTIVAR MODO TEATRO</span>
          </label>
          <button
            type="button"
            className="btn-listo-teatro"
            onClick={cerrarTeatro}
            data-i18n="btn-listo"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
