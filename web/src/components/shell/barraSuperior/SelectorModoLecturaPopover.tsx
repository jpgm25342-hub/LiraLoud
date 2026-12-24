import { useEffect, useState } from 'preact/hooks';
import { useStore } from '@nanostores/preact';
import type { JSX } from 'preact';
import { $idiomaActual, t } from '../../../i18n';
import { $modoLectura } from '../../../store';
import type { ModoLectura } from '../../../store';
import { seleccionarModoLectura } from './barraAcciones';

const ANCHO_POPOVER_ESTIMADO = 284;

const TRAZO_ICONO = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.9',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function IconoModoLibro({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...TRAZO_ICONO} aria-hidden="true">
      <path d="M12 6.8C10.2 5.2 7.6 4.6 4.8 5v11.8c2.8-.4 5.4.2 7.2 1.8" />
      <path d="M12 6.8c1.8-1.6 4.4-2.2 7.2-1.8v11.8c-2.8-.4-5.4.2-7.2 1.8" />
      <line x1="12" y1="6.8" x2="12" y2="18.6" />
      <path d="M4.8 7.2H2.8a.8.8 0 0 0-.8.8v10.7a.8.8 0 0 0 .8.8h7c.9 0 1.6.4 2.2 1" />
      <path d="M19.2 7.2h2a.8.8 0 0 1 .8.8v10.7a.8.8 0 0 1-.8.8h-7c-.9 0-1.6.4-2.2 1" />
    </svg>
  );
}

export function IconoModoSinLectura({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...TRAZO_ICONO} aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" y1="9" x2="16" y2="15" />
      <line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  );
}

export function IconoModoComic({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" {...TRAZO_ICONO} aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="11" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="16" width="8" height="5" rx="1.5" />
    </svg>
  );
}

interface OpcionModoDef {
  modo: ModoLectura;
  titulo: string;
  subtitulo: string;
  i18n: string;
  i18nSub: string;
  icono: () => JSX.Element;
}

const OPCIONES_MODO: ReadonlyArray<OpcionModoDef> = [
  { modo: 'libro', titulo: 'Libro', subtitulo: 'Con voz', i18n: 'btn-modo-libro', i18nSub: 'sub-modo-libro', icono: () => <IconoModoLibro /> },
  { modo: 'sin_lectura', titulo: 'Sin lectura', subtitulo: 'Solo visor', i18n: 'btn-sin-lectura', i18nSub: 'sub-sin-lectura', icono: () => <IconoModoSinLectura /> },
  { modo: 'comic', titulo: 'Cómic', subtitulo: 'Viñetas', i18n: 'btn-modo-comic', i18nSub: 'sub-modo-comic', icono: () => <IconoModoComic /> },
];

function calcularPosicionPopover(): { top: number; left: number } {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { top: 64, left: 16 };
  }
  const btn = document.getElementById('btn-solo-lectura');
  if (!btn) return { top: 64, left: 16 };
  const rect = btn.getBoundingClientRect();
  const maxLeft = Math.max(12, window.innerWidth - ANCHO_POPOVER_ESTIMADO - 12);
  return {
    top: Math.round(rect.bottom + 8),
    left: Math.round(Math.max(12, Math.min(rect.left, maxLeft))),
  };
}

interface PropsPopoverModo {
  abierto: boolean;
  onCerrar: () => void;
}

export function SelectorModoLecturaPopover({ abierto, onCerrar }: PropsPopoverModo) {
  useStore($idiomaActual);
  const modoActual = useStore($modoLectura);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 64, left: 16 });

  useEffect(() => {
    if (!abierto) return;
    setPos(calcularPosicionPopover());
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onCerrar();
    };
    const onResize = () => setPos(calcularPosicionPopover());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const elegirModo = (modo: ModoLectura) => {
    seleccionarModoLectura(modo);
    onCerrar();
  };

  return (
    <>
      <div
        id="modo-lectura-popover-backdrop"
        className="modo-lectura-popover-backdrop"
        onClick={onCerrar}
      />
      <div
        id="modo-lectura-popover"
        className="modo-lectura-popover"
        role="menu"
        aria-label={t('aria-modo-lectura-popover', 'Seleccionar modo de lectura')}
        data-i18n-aria-label="aria-modo-lectura-popover"
        style={{ top: `${pos.top}px`, left: `${pos.left}px` }}
      >
        <div className="modo-lectura-grid">
          {OPCIONES_MODO.map((op) => {
            const activo = modoActual === op.modo;
            return (
              <button
                key={op.modo}
                type="button"
                role="menuitemradio"
                aria-checked={activo}
                data-modo={op.modo}
                className={`modo-lectura-opcion${activo ? ' activo' : ''}`}
                onClick={() => elegirModo(op.modo)}
              >
                <span className="modo-lectura-opcion-icono">{op.icono()}</span>
                <span className="modo-lectura-opcion-titulo" data-i18n={op.i18n}>
                  {t(op.i18n, op.titulo)}
                </span>
                <span className="modo-lectura-opcion-sub" data-i18n={op.i18nSub}>
                  {t(op.i18nSub, op.subtitulo)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
