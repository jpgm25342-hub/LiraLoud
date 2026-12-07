import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { calcularAjusteSubmenu } from './menuContextualElementosPure';
import type { SubmenuContextualId } from './menuContextualElementosStore';

export interface MenuContextualSubmenuProps {
  submenuId: string;
  submenuKey: Exclude<SubmenuContextualId, null>;
  accionName: string;
  titulo: string;
  icono: ComponentChildren;
  abierto: boolean;
  onAbrirSubmenu: (id: SubmenuContextualId) => void;
  onAlternarSubmenu: (id: Exclude<SubmenuContextualId, null>) => void;
  children: ComponentChildren;
}

function IconoChevron() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function MenuContextualSubmenu({
  submenuId,
  submenuKey,
  accionName,
  titulo,
  icono,
  abierto,
  onAbrirSubmenu,
  onAlternarSubmenu,
  children,
}: MenuContextualSubmenuProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const submenuRef = useRef<HTMLDivElement>(null);
  const [ajuste, setAjuste] = useState({ flipLeft: false, topPx: -4 });

  useLayoutEffect(() => {
    if (!abierto || !rowRef.current || !submenuRef.current) {
      setAjuste({ flipLeft: false, topPx: -4 });
      return;
    }
    const calc = calcularAjusteSubmenu(
      rowRef.current.getBoundingClientRect(),
      submenuRef.current.offsetWidth || 170,
      submenuRef.current.offsetHeight || 180,
      window.innerWidth,
      window.innerHeight
    );
    setAjuste(calc);
  }, [abierto]);

  return (
    <div
      ref={rowRef}
      className={`item-menu ctx-has-submenu${abierto ? ' abierto' : ''}`}
      role="menuitem"
      aria-haspopup="true"
      data-accion={accionName}
      onMouseEnter={() => onAbrirSubmenu(submenuKey)}
      onMouseLeave={() => onAbrirSubmenu(null)}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onAlternarSubmenu(submenuKey);
      }}
    >
      <span className="ctx-item-label">
        {icono}
        <span>{titulo}</span>
      </span>
      <IconoChevron />
      <div
        ref={submenuRef}
        id={submenuId}
        className={`ctx-submenu-flotante${ajuste.flipLeft ? ' flip-left' : ''}`}
        role="menu"
        style={{ top: `${ajuste.topPx}px` }}
      >
        {children}
      </div>
    </div>
  );
}
