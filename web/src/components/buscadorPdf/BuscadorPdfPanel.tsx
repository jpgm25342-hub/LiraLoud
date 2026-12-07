import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { limpiarTextoEmojiBuscadorLegacy, traducirBuscadorLegacy } from '../../compat/buscadorOcrLegacyHelpers';
import { aplicarTraduccionesLegacy } from '../../compat/configLegacyHelpers';
import {
  $buscadorPdf, abrirBuscadorPDF, actualizarQueryBusqueda, buscarMasResultadosPDF,
  cerrarBuscadorPDF, ejecutarBusquedaPDF, navegarBusquedaPDF, seleccionarCoincidenciaBusqueda,
  type EstadoBuscadorPdf,
} from './buscadorPdfStore';

function IconoBuscar({ size, extraClass }: { size: number; extraClass?: string }) {
  const cls = extraClass ? `lira-svg-icon ${extraClass}` : 'lira-svg-icon';
  return (
    <svg className={cls} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function textoContadorBusqueda(est: EstadoBuscadorPdf): string {
  if (est.estado === 'vacio') return '0/0';
  if (est.resultados.length === 0) return '';
  const idx = est.idxActual >= 0 ? est.idxActual : 0;
  return `${idx + 1}/${est.resultados.length}${est.hayMas ? '+' : ''}`;
}

function esPanelVisibleEnDom(panel: HTMLDivElement | null, abiertoStore: boolean): boolean {
  if (abiertoStore) return true;
  if (!panel) return false;
  return panel.style.display !== 'none' && getComputedStyle(panel).display !== 'none';
}

function ListaResultadosBusqueda({ est }: { est: EstadoBuscadorPdf }) {
  if (est.estado === 'buscando') {
    const txt = limpiarTextoEmojiBuscadorLegacy(traducirBuscadorLegacy('msg-buscando-doc', 'Buscando en el documento...'));
    return <div className="buscador-estado-msg"><IconoBuscar size={14} extraClass="buscador-estado-icon" /><span>{txt}</span></div>;
  }
  if (est.estado === 'vacio') {
    return <div className="buscador-estado-msg buscador-estado-vacio">{traducirBuscadorLegacy('msg-sin-coincidencias', 'Sin coincidencias.')}</div>;
  }
  if (est.estado === 'error') {
    return <div className="buscador-estado-msg buscador-estado-error">{traducirBuscadorLegacy('msg-error-busqueda', 'Error en el motor de búsqueda.')}</div>;
  }
  return (
    <>
      {est.resultados.map((res, idx) => (
        <div key={`${res.pagina}-${idx}`} className="buscador-resultado-item" onClick={() => seleccionarCoincidenciaBusqueda(res, idx)}>
          <div className="buscador-resultado-pag">{traducirBuscadorLegacy('lbl-pagina-num', `Página ${res.pagina}`, { num: res.pagina })}</div>
          <div className="buscador-resultado-frase">{`"${res.frase ?? ''}"`}</div>
        </div>
      ))}
      {est.hayMas && (
        <button id="btn-buscar-mas-pdf" type="button" className="buscador-btn-mas" disabled={est.cargandoMas} onClick={() => void buscarMasResultadosPDF()}>
          {est.cargandoMas ? traducirBuscadorLegacy('msg-buscando-mas-pdf', 'Buscando más...') : traducirBuscadorLegacy('btn-buscar-mas-pdf', 'Buscar más')}
        </button>
      )}
    </>
  );
}

export function BuscadorPdfPanel() {
  const estado = useStore($buscadorPdf);
  const [, setLangTick] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const aplicar = () => {
      if (panelRef.current) aplicarTraduccionesLegacy(panelRef.current);
      setLangTick((v) => v + 1);
    };
    aplicar();
    window.addEventListener('lira:idioma-cambiado', aplicar);
    return () => window.removeEventListener('lira:idioma-cambiado', aplicar);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
      if (e.ctrlKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (esPanelVisibleEnDom(panelRef.current, $buscadorPdf.get().abierto)) { cerrarBuscadorPDF(); return; }
        abrirBuscadorPDF();
        requestAnimationFrame(() => inputRef.current?.focus());
      } else if (e.key === 'Escape' && esPanelVisibleEnDom(panelRef.current, $buscadorPdf.get().abierto)) {
        e.preventDefault();
        cerrarBuscadorPDF();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div ref={panelRef} id="panel-busqueda" data-testid="panel-busqueda" data-v3-modal="true" className="buscador-panel" style={{ display: estado.abierto ? 'block' : 'none' }}>
      <div className="buscador-header">
        <span className="buscador-titulo-wrap">
          <IconoBuscar size={15} />
          <span data-i18n="buscador-titulo">BUSCAR EN PDF</span>
        </span>
        <div className="buscador-controles">
          <span id="busqueda-contador" className="buscador-contador">{textoContadorBusqueda(estado)}</span>
          <button type="button" className="buscador-nav-btn" onClick={() => navegarBusquedaPDF(-1)} title="Coincidencia anterior" data-i18n-title="buscador-ant">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <button type="button" className="buscador-nav-btn" onClick={() => navegarBusquedaPDF(1)} title="Siguiente coincidencia" data-i18n-title="buscador-sig">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
          <button type="button" className="buscador-close-btn" onClick={cerrarBuscadorPDF} title="Cerrar" data-i18n-title="btn-cerrar" aria-label="Cerrar">&times;</button>
        </div>
      </div>
      <div className="buscador-body">
        <input ref={inputRef} type="text" id="input-busqueda-pdf" className="buscador-input" value={estado.query} placeholder={traducirBuscadorLegacy('buscador-ph', 'Escribe y presiona Enter...')} onInput={(e) => actualizarQueryBusqueda((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.isComposing) void ejecutarBusquedaPDF(); }} />
        <div id="resultados-busqueda" className="buscador-resultados"><ListaResultadosBusqueda est={estado} /></div>
      </div>
    </div>
  );
}
