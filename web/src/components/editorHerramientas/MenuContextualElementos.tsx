import { useStore } from '@nanostores/preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { invocarAccionElementoContextualLegacy } from '../../compat/editorHerramientasLegacyHelpers';
import type { ElementoContextualPdf } from '../../compat/editorHerramientasLegacyTypes';
import { traducirTextoLegacy } from '../../compat/legacyWindowHelpers';
import { MenuContextualSubmenu } from './MenuContextualSubmenu';
import {
  ANGULOS_ROTAR_ELEMENTO, calcularPosicionMenuContextual, OPCIONES_CAPAS_ELEMENTO,
} from './menuContextualElementosPure';
import {
  $menuCtxElementos, alternarSubmenuContextual, cerrarMenuContextualElementos,
  establecerSubmenuContextual,
} from './menuContextualElementosStore';

function ejecutarAccion(e: Event, accion: string, el: ElementoContextualPdf, extra?: number | string): void {
  e.preventDefault(); e.stopPropagation();
  cerrarMenuContextualElementos();
  invocarAccionElementoContextualLegacy(accion, el, extra);
}

const IcoReemplazar = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
  </svg>
);
const IcoRotar = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21 3 21 9 15 9" />
  </svg>
);
const IcoEstilo = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 0 0 18v-9h9" />
  </svg>
);
const IcoCapas = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" />
  </svg>
);
const IcoRotarLibre = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3" /><path d="M19.4 15a8 8 0 1 1-1.9-8.5" /><polyline points="19 3 19 8 14 8" />
  </svg>
);
const IcoEliminar = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

function ItemsImagenMenu({ el, submenuAbierto }: { el: ElementoContextualPdf; submenuAbierto: string | null }) {
  return (
    <>
      <div className="item-menu" role="menuitem" data-accion="reemplazar" onClick={(e) => ejecutarAccion(e, 'reemplazar', el)}>
        <span className="ctx-item-label"><IcoReemplazar /><span>{traducirTextoLegacy('ctx-mover-reemplazar', 'Reemplazar imagen')}</span></span>
      </div>
      <MenuContextualSubmenu
        submenuId="submenu-rotar-elementos" submenuKey="rotar" accionName="rotar"
        titulo={traducirTextoLegacy('ctx-mover-rotar', 'Rotar')} icono={<IcoRotar />}
        abierto={submenuAbierto === 'rotar'} onAbrirSubmenu={establecerSubmenuContextual} onAlternarSubmenu={alternarSubmenuContextual}
      >
        {ANGULOS_ROTAR_ELEMENTO.map((op) => (
          <div key={op.deg} className="item-menu" role="menuitem" data-angulo={String(op.deg)} onClick={(e) => ejecutarAccion(e, 'rotar', el, op.deg)}>
            <span className="ctx-item-label"><span>{traducirTextoLegacy(op.key, op.label)}</span></span>
          </div>
        ))}
        <div className="item-menu borde-top" role="menuitem" data-accion="restablecer-0" onClick={(e) => ejecutarAccion(e, 'restablecer-0', el)}>
          <span className="ctx-item-label"><span>{traducirTextoLegacy('ctx-mover-rotar-restablecer-0', 'Restablecer 0°')}</span></span>
        </div>
        <div className="item-menu" role="menuitem" data-accion="rotar-libre" onClick={(e) => ejecutarAccion(e, 'rotar-libre', el)}>
          <span className="ctx-item-label"><IcoRotarLibre /><span>{traducirTextoLegacy('ctx-mover-rotar-libre', 'Rotación libre')}</span></span>
        </div>
      </MenuContextualSubmenu>
    </>
  );
}

export function MenuContextualElementos() {
  const estado = useStore($menuCtxElementos);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const [, setLangTick] = useState(0);

  useEffect(() => {
    const onIdioma = () => setLangTick((v) => v + 1);
    const onMouseDown = (e: MouseEvent) => {
      if (!$menuCtxElementos.get().abierto || !menuRef.current) return;
      if (!menuRef.current.contains(e.target as Node)) cerrarMenuContextualElementos();
    };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape' && $menuCtxElementos.get().abierto) cerrarMenuContextualElementos(); };
    const onCerrar = () => { if ($menuCtxElementos.get().abierto) cerrarMenuContextualElementos(); };
    window.addEventListener('lira:idioma-cambiado', onIdioma); document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown); document.addEventListener('scroll', onCerrar, true);
    window.addEventListener('resize', onCerrar); window.addEventListener('blur', onCerrar);
    return () => {
      window.removeEventListener('lira:idioma-cambiado', onIdioma); document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown); document.removeEventListener('scroll', onCerrar, true);
      window.removeEventListener('resize', onCerrar); window.removeEventListener('blur', onCerrar);
    };
  }, []);

  useLayoutEffect(() => {
    if (!estado.abierto || !menuRef.current) return;
    setPos(calcularPosicionMenuContextual(
      estado.clientX, estado.clientY, menuRef.current.offsetWidth || 195,
      menuRef.current.offsetHeight || 120, window.innerWidth, window.innerHeight
    ));
  }, [estado.abierto, estado.clientX, estado.clientY, estado.elemento]);

  const el = estado.elemento;
  return (
    <div
      ref={menuRef} id="menu-contextual-elementos" className="menu-contextual-custom" role="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ display: estado.abierto ? 'block' : 'none', left: `${pos.left}px`, top: `${pos.top}px` }}
    >
      {el && (
        <>
          {el.tipo === 'figura' && (
            <div className="item-menu" role="menuitem" data-accion="estilo" onClick={(e) => ejecutarAccion(e, 'estilo', el)}>
              <span className="ctx-item-label"><IcoEstilo /><span>{traducirTextoLegacy('ctx-figura-estilo', 'Cambiar estilo y color')}</span></span>
            </div>
          )}
          {el.tipo === 'imagen' && <ItemsImagenMenu el={el} submenuAbierto={estado.submenuAbierto} />}
          <MenuContextualSubmenu
            submenuId="submenu-capas-elementos" submenuKey="capas" accionName="capas"
            titulo={traducirTextoLegacy('ctx-mover-capas', 'Capas')} icono={<IcoCapas />}
            abierto={estado.submenuAbierto === 'capas'} onAbrirSubmenu={establecerSubmenuContextual} onAlternarSubmenu={alternarSubmenuContextual}
          >
            {OPCIONES_CAPAS_ELEMENTO.map((op) => (
              <div key={op.accion} className="item-menu" role="menuitem" data-capa={op.accion} onClick={(e) => ejecutarAccion(e, 'capas', el, op.accion)}>
                <span className="ctx-item-label"><span>{traducirTextoLegacy(op.key, op.label)}</span></span>
              </div>
            ))}
          </MenuContextualSubmenu>
          <div className="item-menu borde-top ctx-item-peligro" role="menuitem" data-accion="eliminar" onClick={(e) => ejecutarAccion(e, 'eliminar', el)}>
            <span className="ctx-item-label"><IcoEliminar /><span>{traducirTextoLegacy('ctx-mover-eliminar', 'Eliminar')}</span></span>
          </div>
        </>
      )}
    </div>
  );
}
