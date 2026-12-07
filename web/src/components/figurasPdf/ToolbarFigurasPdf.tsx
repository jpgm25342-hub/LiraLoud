import { useStore } from '@nanostores/preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { TipoFiguraPdf } from '../../compat/moverFigurasLegacyTypes';
import { insertarImagenDesdeToolbarFiguras, toggleModoFiguras } from '../../engines/herramientas/figurasPdfEngine';
import { t } from '../../i18n';
import {
  $figurasUi, seleccionarTipoFiguraUi, setColorBordeFiguraUi,
  setColorRellenoFiguraUi, setGrosorBordeFiguraUi, toggleSinRellenoFiguraUi,
} from './figurasUiStore';

const GROSORES = ['1', '2', '3', '4', '6', '8'] as const;

function IconoTipoFigura({ tipo }: { tipo: TipoFiguraPdf }) {
  if (tipo === 'circle') return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /></svg>;
  if (tipo === 'arrow') return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>;
  if (tipo === 'crop_img') return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3.2 2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /></svg>;
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /></svg>;
}

function BotonTipoFigura({ tipo, activo, titulo }: { tipo: TipoFiguraPdf; activo: boolean; titulo: string }) {
  return (
    <button
      type="button"
      className={`btn-figura-tipo ${activo ? 'activo' : ''}`}
      data-tipo={tipo}
      title={titulo}
      onClick={(e) => { e.stopPropagation(); seleccionarTipoFiguraUi(tipo); }}
    >
      <IconoTipoFigura tipo={tipo} />
    </button>
  );
}

export function ToolbarFigurasPdf() {
  const estado = useStore($figurasUi);
  const [, setLangTick] = useState(0);
  const ultimoRellenoRef = useRef('#ffffff');

  useEffect(() => {
    const onIdioma = () => setLangTick((v) => v + 1);
    window.addEventListener('lira:idioma-cambiado', onIdioma);
    return () => window.removeEventListener('lira:idioma-cambiado', onIdioma);
  }, []);

  const sinRelleno = estado.colorRelleno === 'none';
  const esArrow = estado.tipoSeleccionado === 'arrow';
  const onColorRelleno = (val: string) => { ultimoRellenoRef.current = val; setColorRellenoFiguraUi(val); };

  return (
    <div
      id="toolbar-figuras-pdf"
      className="toolbar-figuras-flotante"
      style={{ display: estado.toolbarVisible ? 'flex' : 'none', top: `${estado.toolbarTop}px` }}
    >
      <div className="toolbar-figuras-grupo">
        <BotonTipoFigura tipo="rect" activo={estado.tipoSeleccionado === 'rect'} titulo={t('ttl-figura-rect', 'Rectángulo')} />
        <BotonTipoFigura tipo="circle" activo={estado.tipoSeleccionado === 'circle'} titulo={t('ttl-figura-circulo', 'Círculo / Óvalo')} />
        <BotonTipoFigura tipo="arrow" activo={estado.tipoSeleccionado === 'arrow'} titulo={t('ttl-figura-flecha', 'Flecha')} />
        <BotonTipoFigura tipo="crop_img" activo={estado.tipoSeleccionado === 'crop_img'} titulo={t('ttl-figura-recortar-zona', 'Recortar diagrama/zona como imagen (Shift: duplicar)')} />
        <button
          type="button" id="btn-figura-agregar-imagen" className="btn-figura-tipo"
          disabled={estado.insertandoImagen} title={t('ttl-figura-imagen', 'Agregar imagen')}
          onClick={(e) => { e.stopPropagation(); void insertarImagenDesdeToolbarFiguras(); }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
          </svg>
        </button>
      </div>
      <div className="toolbar-figuras-separador" />
      <div className="toolbar-figuras-item" title={t('ttl-figura-color-borde', 'Color')}>
        <label htmlFor="input-color-borde-fig">{t('lbl-figura-borde', 'Borde')}</label>
        <input
          type="color" id="input-color-borde-fig" value={estado.colorBorde}
          onInput={(e) => setColorBordeFiguraUi(e.currentTarget.value)}
          onChange={(e) => setColorBordeFiguraUi(e.currentTarget.value)}
        />
      </div>
      <div className="toolbar-figuras-separador" id="toolbar-sep-relleno" style={{ display: esArrow ? 'none' : 'block' }} />
      <div className="toolbar-figuras-item" id="toolbar-item-relleno" style={{ display: esArrow ? 'none' : 'flex' }} title={t('ttl-figura-color-relleno', 'Color de relleno')}>
        <label htmlFor="input-color-relleno-fig">{t('lbl-figura-relleno', 'Relleno')}</label>
        <input
          type="color" id="input-color-relleno-fig"
          value={sinRelleno ? ultimoRellenoRef.current : estado.colorRelleno}
          onInput={(e) => onColorRelleno(e.currentTarget.value)}
          onChange={(e) => onColorRelleno(e.currentTarget.value)}
        />
        <button
          type="button" id="btn-toggle-sin-relleno"
          className={`btn-sin-relleno ${sinRelleno ? 'activo' : ''}`}
          title={t('ttl-figura-transparente', 'Sin relleno / Transparente')}
          onClick={(e) => { e.stopPropagation(); toggleSinRellenoFiguraUi(ultimoRellenoRef.current || '#3498db'); }}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="12" cy="12" r="9" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </button>
      </div>
      <div className="toolbar-figuras-separador" />
      <div className="toolbar-figuras-item" title={t('ttl-figura-grosor', 'Grosor de borde')}>
        <label htmlFor="select-grosor-fig">{t('lbl-figura-grosor', 'Grosor')}</label>
        <select id="select-grosor-fig" value={String(estado.grosorBorde)} onChange={(e) => setGrosorBordeFiguraUi(Number.parseFloat(e.currentTarget.value) || 2)}>
          {GROSORES.map((g) => <option key={g} value={g}>{`${g} pt`}</option>)}
        </select>
      </div>
      <button
        type="button" className="btn-cerrar-toolbar-fig" title={t('ttl-cerrar', 'Cerrar')}
        onClick={(e) => { e.stopPropagation(); toggleModoFiguras(false); }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}
