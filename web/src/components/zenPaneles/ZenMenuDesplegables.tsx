import type { JSX } from 'preact';
import { invocarServicioApp } from '../../core/appServices';
import { getRuntimeField } from '../../store/runtimeState';
import {
  calcularNuevoZoomZen, sincronizarSelectTraduccion, sincronizarTraduccionDesdeZen, toggleZenMenu,
} from '../../engines/herramientas';
import {
  cambiarIdiomaOCR, ejecutarOpcionOCRMenu, toggleAutoOCRClic, toggleOcrAltaPrecisionClic,
} from '../ocr';
import { actualizarCampoTraduccion } from '../config';
import { TraduccionDocumentoSeccion } from '../traduccion';
import {
  IDIOMAS_TRADUCCION_ZEN, IconoZenFiltros, IconoZenLimites, IconoZenOcr, IconoZenOcrAuto,
  IconoZenOcrForzar, IconoZenOcrPrecision, IconoZenOcrRango, IconoZenOcrTodo,
  IconoZenTraduccion, IconoZenZoom,
} from './ZenPanelMenuIconos';

const ESTILO_BTN_ZOOM = {
  padding: '6px 10px', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--ui-elevated)', color: 'var(--ui-ink)', border: '1px solid var(--ui-divider)', borderRadius: 'var(--ui-radius-sm)',
  transition: 'background 0.15s, color 0.15s',
} as const;

const OPCIONES_OCR_ZEN: ReadonlyArray<{
  tipo: 'forzar' | 'rango' | 'todo';
  title: string; i18nTitle: string; i18n: string; label: string; Icono: () => JSX.Element;
}> = [
  { tipo: 'forzar', title: 'Reconocer texto de la página actual', i18nTitle: 'ttl-ocr-forzar', i18n: 'btn-ocr-forzar-pag', label: 'Forzar OCR (Pág. actual)', Icono: IconoZenOcrForzar },
  { tipo: 'rango', title: 'Escanear un rango específico de páginas', i18nTitle: 'ttl-ocr-rango', i18n: 'btn-ocr-rango', label: 'Escanear por rango', Icono: IconoZenOcrRango },
  { tipo: 'todo', title: 'Escanear y reconocer todas las páginas del libro', i18nTitle: 'ttl-ocr-todo', i18n: 'btn-ocr-todo-doc', label: 'Escanear todo el documento', Icono: IconoZenOcrTodo },
];

function aplicarZoomZen(valor: number): void {
  invocarServicioApp('aplicarZoomDinamico', valor);
  void invocarServicioApp('guardarTodosAjustes', false);
}

export function ZenDetailsOcr() {
  return (
    <div className="zen-grid-item">
      <details id="zen-details-ocr" name="zen-menu-details" style={{ position: 'relative' }}>
        <summary className="zen-icon-btn" id="btn-zen-summary-ocr" style={{ listStyle: 'none' }} title="Opciones de OCR" data-i18n-title="ttl-opciones-ocr"><IconoZenOcr /></summary>
        <div className="zen-dropdown-popup">
          <h6 data-i18n="lbl-reconocimiento-rapidocr">Reconocimiento RapidOCR</h6>
          {OPCIONES_OCR_ZEN.map(({ tipo, title, i18nTitle, i18n, label, Icono }) => (
            <button key={tipo} type="button" className="zen-ocr-item" title={title} data-i18n-title={i18nTitle} onClick={() => { ejecutarOpcionOCRMenu(tipo); toggleZenMenu(false); }}>
              <Icono /><span data-i18n={i18n}>{label}</span>
            </button>
          ))}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', margin: '4px 0' }} />
          <button type="button" className="zen-ocr-item tool-active-underline" id="zen-btn-toggle-auto-ocr" onClick={() => { toggleAutoOCRClic(); void invocarServicioApp('guardarTodosAjustes', false); toggleZenMenu(false); }} title="Activar o desactivar el reconocimiento OCR automático al navegar" data-i18n-title="ttl-auto-ocr">
            <IconoZenOcrAuto /><span data-i18n="btn-auto-ocr">Auto-OCR al navegar</span>
          </button>
          <button type="button" className="zen-ocr-item" id="zen-btn-toggle-ocr-precision" data-ocr-precision-btn aria-pressed="false" onClick={() => { toggleOcrAltaPrecisionClic(); }} title="Mayor resolución y precisión para texto pequeño o denso (tarda un poco más)" data-i18n-title="ttl-ocr-alta-precision">
            <IconoZenOcrPrecision /><span data-i18n="btn-ocr-alta-precision">Alta precisión</span>
          </button>
          <div className="ocr-menu-lang-box" onClick={(ev) => ev.stopPropagation()}>
            <label htmlFor="zen-sel-ocr-idioma" data-i18n="lbl-ocr-idioma">Idioma OCR</label>
            <select id="zen-sel-ocr-idioma" className="ocr-lang-select" data-ocr-idioma-select defaultValue="latin" onChange={(ev) => cambiarIdiomaOCR(ev.currentTarget.value)}>
              <option value="latin">Latino (ES, EN, FR, DE, PT...)</option>
            </select>
          </div>
        </div>
      </details>
      <span className="zen-btn-label">OCR</span>
    </div>
  );
}

export function ZenDetailsTraduccion() {
  const alCambiar = (tipo: 'origen' | 'destino' | 'modo', valor: string): void => {
    actualizarCampoTraduccion(tipo, valor);
    sincronizarSelectTraduccion(tipo, valor);
    void invocarServicioApp('guardarTodosAjustes', false);
  };
  return (
    <div className="zen-grid-item">
      <details id="zen-details-traduccion" name="zen-menu-details" style={{ position: 'relative' }}>
        <summary className="zen-icon-btn" style={{ listStyle: 'none' }} title="Traducción en Tiempo Real" data-i18n-title="lbl-traduccion-titulo"><IconoZenTraduccion /></summary>
        <div className="zen-dropdown-popup">
          <h6 data-i18n="lbl-traduccion-titulo">Traducción en Tiempo Real</h6>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', paddingBottom: '6px', borderBottom: '1px dashed var(--ui-divider)' }}>
            <label htmlFor="zen-chk-traduccion-activa" data-i18n="lbl-activar-al-leer" style={{ fontSize: '11px', fontWeight: 600, cursor: 'pointer', color: 'var(--ui-ink)' }}>Activar al Leer</label>
            <input type="checkbox" id="zen-chk-traduccion-activa" className="switch-individual" defaultChecked={false} onChange={(ev) => { actualizarCampoTraduccion('activa', ev.currentTarget.checked); sincronizarTraduccionDesdeZen(ev.currentTarget.checked); void invocarServicioApp('guardarTodosAjustes', false); }} />
          </div>
          <div className="zen-campo-traduccion">
            <label data-i18n="lbl-idioma-origen-corto">Idioma Origen:</label>
            <select id="zen-sel-traduccion-origen" defaultValue="auto" onChange={(ev) => alCambiar('origen', ev.currentTarget.value)}>
              <option value="auto" data-i18n="opt-auto-detect">🌐 Autodetectar</option>
              {IDIOMAS_TRADUCCION_ZEN.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </div>
          <div className="zen-campo-traduccion">
            <label data-i18n="lbl-idioma-destino-corto">Idioma Destino:</label>
            <select id="zen-sel-traduccion-destino" defaultValue="es" onChange={(ev) => alCambiar('destino', ev.currentTarget.value)}>
              <option value="es">Español (Spanish)</option>
              <option value="en">Inglés (English)</option>
              {IDIOMAS_TRADUCCION_ZEN.slice(2).map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </div>
          <div className="zen-campo-traduccion" style={{ marginBottom: 0 }}>
            <label data-i18n="lbl-traduccion-modo">Modo de Lectura:</label>
            <select id="zen-sel-traduccion-modo" defaultValue="solo_traduccion" onChange={(ev) => alCambiar('modo', ev.currentTarget.value)}>
              <option value="solo_traduccion" data-i18n="opt-modo-solo-trad">🔊 Solo Traducción</option>
              <option value="subtitulos" data-i18n="opt-modo-subtitulos-corto">📺 Subtítulos Traducidos</option>
              <option value="aprendizaje" data-i18n="opt-modo-aprendizaje-corto">🎓 Modo Aprendizaje</option>
            </select>
          </div>
          <TraduccionDocumentoSeccion
            prefijoId="zen"
            onAccion={() => {
              const det = document.getElementById('zen-details-traduccion');
              if (det instanceof HTMLDetailsElement) det.open = false;
            }}
          />
        </div>
      </details>
      <span className="zen-btn-label" data-i18n="btn-traduccion">Traductor</span>
    </div>
  );
}

interface ZenDetailsSlotProps {
  id: string; summaryId?: string; title: string; i18nTitle: string;
  containerId: string; containerStyle: JSX.CSSProperties; labelI18n: string; labelTexto: string;
  icono: JSX.Element;
}

function ZenDetailsSlot({ id, summaryId, title, i18nTitle, containerId, containerStyle, labelI18n, labelTexto, icono }: ZenDetailsSlotProps) {
  return (
    <div className="zen-grid-item">
      <details id={id} name="zen-menu-details" style={{ position: 'relative' }}>
        <summary className="zen-icon-btn" id={summaryId} style={{ listStyle: 'none' }} title={title} data-i18n-title={i18nTitle}>{icono}</summary>
        <div className="zen-dropdown-popup">
          <h6 data-i18n={i18nTitle}>{title}</h6>
          <div id={containerId} style={containerStyle} />
        </div>
      </details>
      <span className="zen-btn-label" data-i18n={labelI18n}>{labelTexto}</span>
    </div>
  );
}

export const ZenDetailsFiltros = () => (
  <ZenDetailsSlot id="zen-details-filtros" title="Filtros" i18nTitle="lbl-filtros" containerId="zen-filtros-container" containerStyle={{ display: 'flex', flexDirection: 'column', gap: '5px' }} labelI18n="lbl-zen-filtro" labelTexto="Filtro" icono={<IconoZenFiltros />} />
);

export const ZenDetailsLimites = () => (
  <ZenDetailsSlot id="zen-details-limites" summaryId="btn-zen-summary-limites" title="Límites" i18nTitle="lbl-limites-chk" containerId="zen-limites-container" containerStyle={{ display: 'flex', justifyContent: 'center', gap: '5px' }} labelI18n="lbl-zen-limite" labelTexto="Límite" icono={<IconoZenLimites />} />
);

export function ZenDetailsZoom() {
  return (
    <div className="zen-grid-item">
      <details id="zen-details-zoom" name="zen-menu-details" style={{ position: 'relative' }}>
        <summary className="zen-icon-btn" id="btn-zen-summary-zoom" style={{ listStyle: 'none' }} title="Zoom (Acercar / Alejar)" data-i18n-title="ttl-zoom-menu"><IconoZenZoom /></summary>
        <div className="zen-dropdown-popup">
          <h6 data-i18n="lbl-zoom-del-pdf">Zoom del PDF</h6>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', padding: '4px' }}>
            <button type="button" className="btn-accion-ia btn-zen-zoom-ctrl" title="Alejar (-)" data-i18n-title="ttl-zoom-out" style={ESTILO_BTN_ZOOM} onClick={() => aplicarZoomZen(calcularNuevoZoomZen(getRuntimeField<number>('nivelZoomPDF'), -15))}><IconoZenZoom tipo="menos" /></button>
            <button type="button" id="btn-zen-zoom-reset" className="btn-accion-ia btn-zen-zoom-ctrl" title="Restablecer al 100%" data-i18n-title="ttl-zoom-reset" style={{ ...ESTILO_BTN_ZOOM, minWidth: '52px', fontSize: '11.5px', fontWeight: 700 }} onClick={() => aplicarZoomZen(100)}>100%</button>
            <button type="button" className="btn-accion-ia btn-zen-zoom-ctrl" title="Acercar (+)" data-i18n-title="ttl-zoom-in" style={ESTILO_BTN_ZOOM} onClick={() => aplicarZoomZen(calcularNuevoZoomZen(getRuntimeField<number>('nivelZoomPDF'), 15))}><IconoZenZoom tipo="mas" /></button>
          </div>
        </div>
      </details>
      <span className="zen-btn-label" data-i18n="lbl-zen-zoom">Zoom</span>
    </div>
  );
}
