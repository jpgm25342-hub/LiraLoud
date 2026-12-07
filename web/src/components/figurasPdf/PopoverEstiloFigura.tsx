import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { eliminarFiguraActivaPdf } from '../../engines/herramientas/figurasPdfEngine';
import { obtenerNombreTipoFigura } from '../../engines/herramientas/figurasPdfPure';
import { t } from '../../i18n';
import { $figurasUi, aplicarCambioEstiloFigura, cerrarPopoverEstiloFigura } from './figurasUiStore';

const GROSORES = ['1', '2', '3', '4', '6', '8'] as const;

interface PopoverBodyProps {
  esArrow: boolean;
  colorBorde: string;
  colorRellenoInput: string;
  sinRelleno: boolean;
  grosor: number;
  onCambiarRelleno: (color: string) => void;
  onToggleSinRelleno: () => void;
}

function PopoverEstiloBody(p: PopoverBodyProps) {
  return (
    <div className="popover-fig-body">
      <div className="popover-fig-fila">
        <label id="pop-label-borde">{p.esArrow ? t('ttl-figura-color-flecha', 'Color de flecha') : t('lbl-figura-borde', 'Color de borde')}</label>
        <input type="color" id="pop-color-borde-fig" value={p.colorBorde} onChange={(e) => void aplicarCambioEstiloFigura({ color_borde: e.currentTarget.value })} />
      </div>
      <div className="popover-fig-fila" id="pop-fila-relleno" style={{ display: p.esArrow ? 'none' : 'flex' }}>
        <label>{t('lbl-figura-relleno', 'Color de relleno')}</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input type="color" id="pop-color-relleno-fig" value={p.colorRellenoInput} onChange={(e) => p.onCambiarRelleno(e.currentTarget.value)} />
          <button
            type="button" id="pop-btn-sin-relleno" className={`btn-sin-relleno${p.sinRelleno ? ' activo' : ''}`}
            title={t('ttl-figura-transparente', 'Sin relleno / Transparente')} onClick={p.onToggleSinRelleno}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="9" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
            </svg>
          </button>
        </div>
      </div>
      <div className="popover-fig-fila">
        <label>{t('lbl-figura-grosor', 'Grosor de borde')}</label>
        <select id="pop-select-grosor-fig" value={String(p.grosor)} onChange={(e) => void aplicarCambioEstiloFigura({ grosor: Number.parseFloat(e.currentTarget.value) || 2 })}>
          {GROSORES.map((g) => <option key={g} value={g}>{`${g} pt`}</option>)}
        </select>
      </div>
    </div>
  );
}

function construirClasePopover(arrastrando: boolean, manipulando: boolean): string {
  const partes = ['popover-estilo-figura'];
  if (arrastrando) partes.push('arrastrando');
  if (manipulando) partes.push('manipulando-figura');
  return partes.join(' ');
}

export function PopoverEstiloFigura() {
  const estado = useStore($figurasUi);
  const popRef = useRef<HTMLDivElement>(null);
  const dragCtrlRef = useRef<AbortController | null>(null);
  const ultimoRellenoRef = useRef('#ffffff');
  const [arrastrando, setArrastrando] = useState(false);
  const [, setLangTick] = useState(0);
  const [pos, setPos] = useState({ left: 0, top: 100, centered: true });

  useEffect(() => {
    const onIdioma = () => setLangTick((v) => v + 1);
    window.addEventListener('lira:idioma-cambiado', onIdioma);
    return () => { window.removeEventListener('lira:idioma-cambiado', onIdioma); dragCtrlRef.current?.abort(); };
  }, []);

  useEffect(() => {
    setPos({ left: estado.popoverLeft, top: estado.popoverTop, centered: estado.popoverCentered });
    if (!estado.popoverAbierto) setArrastrando(false);
  }, [estado.popoverAbierto, estado.popoverLeft, estado.popoverTop, estado.popoverCentered, estado.popoverElemento]);

  const sinRelleno = estado.popoverColorRelleno === 'none';
  if (!sinRelleno) ultimoRellenoRef.current = estado.popoverColorRelleno;

  const onHeaderMouseDown = (e: MouseEvent) => {
    if (e.button !== 0 || !popRef.current) return;
    if (e.target instanceof Element && e.target.closest('.btn-cerrar-popover-fig')) return;
    e.preventDefault(); e.stopPropagation();
    setArrastrando(true);
    const startX = e.clientX, startY = e.clientY;
    const initialLeft = popRef.current.offsetLeft, initialTop = popRef.current.offsetTop;
    dragCtrlRef.current?.abort();
    const ctrl = new AbortController();
    dragCtrlRef.current = ctrl;
    window.addEventListener('mousemove', (ev) => setPos({ left: Math.round(initialLeft + (ev.clientX - startX)), top: Math.round(initialTop + (ev.clientY - startY)), centered: false }), { signal: ctrl.signal });
    window.addEventListener('mouseup', () => { setArrastrando(false); ctrl.abort(); dragCtrlRef.current = null; }, { signal: ctrl.signal });
  };

  return (
    <div
      ref={popRef} id="popover-estilo-figura"
      className={construirClasePopover(arrastrando, estado.manipulandoPopover)}
      style={{
        display: estado.popoverAbierto ? 'block' : 'none',
        left: pos.centered ? '50%' : `${pos.left}px`, top: `${pos.top}px`,
        transform: pos.centered ? 'translateX(-50%)' : 'none',
      }}
    >
      <div className="popover-fig-header" onMouseDown={onHeaderMouseDown}>
        <span className="popover-fig-titulo" id="popover-fig-tipo-titulo">
          {`${t('lbl-estilo-figura', 'Estilo:')} ${obtenerNombreTipoFigura(estado.popoverElemento?.tipo_figura, t)}`}
        </span>
        <button type="button" className="btn-cerrar-popover-fig" title={t('ttl-cerrar', 'Cerrar')} onClick={cerrarPopoverEstiloFigura}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <PopoverEstiloBody
        esArrow={estado.popoverElemento?.tipo_figura === 'arrow'}
        colorBorde={estado.popoverColorBorde}
        colorRellenoInput={sinRelleno ? ultimoRellenoRef.current : estado.popoverColorRelleno}
        sinRelleno={sinRelleno}
        grosor={estado.popoverGrosor}
        onCambiarRelleno={(val) => { ultimoRellenoRef.current = val; void aplicarCambioEstiloFigura({ color_relleno: val }); }}
        onToggleSinRelleno={() => void aplicarCambioEstiloFigura({ color_relleno: sinRelleno ? (ultimoRellenoRef.current || '#3498db') : 'none' })}
      />
      <div className="popover-fig-footer">
        <button type="button" id="pop-btn-eliminar-fig" className="btn-popover-peligro" title={t('ctx-mover-eliminar', 'Eliminar')} onClick={() => void eliminarFiguraActivaPdf(estado.popoverElemento, true)}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" />
          </svg>
          <span>{t('ctx-mover-eliminar', 'Eliminar')}</span>
        </button>
        <button type="button" id="pop-btn-aplicar-fig" className="btn-popover-primario" onClick={cerrarPopoverEstiloFigura}>{t('btn-aplicar', 'Listo')}</button>
      </div>
    </div>
  );
}
