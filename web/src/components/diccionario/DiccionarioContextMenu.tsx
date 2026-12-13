import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import {
  $menuContextualTab,
  abrirRenombrarSeccionActual,
  cerrarMenuContextualTab,
  eliminarSeccionDesdeMenu,
} from './diccionarioStore';

export function DiccionarioContextMenu() {
  const menu = useStore($menuContextualTab);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menu.abierto) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (menuRef.current && target && !menuRef.current.contains(target)) {
        cerrarMenuContextualTab();
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [menu.abierto]);

  return (
    <div
      ref={menuRef}
      id="menu-contextual-tab"
      className="menu-contextual-custom"
      style={`display:${menu.abierto ? 'block' : 'none'}; left:${menu.x}px; top:${menu.y}px;`}
    >
      <div
        className="item-menu item-menu-flex"
        onClick={() => void abrirRenombrarSeccionActual()}
      >
        <svg
          className="lira-svg-icon"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
        <span data-i18n="ctx-renombrar-seccion">Cambiar nombre</span>
      </div>
      <div
        className="item-menu item-menu-flex borde-top"
        onClick={() => void eliminarSeccionDesdeMenu()}
      >
        <svg
          className="lira-svg-icon"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
        <span data-i18n="ctx-eliminar-seccion">Eliminar bloque</span>
      </div>
    </div>
  );
}
