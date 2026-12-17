import type { JSX } from 'preact';
import { safeCheck, safeUI } from '../../core/runtime/bootstrapRuntime';
import { invocarGuardarAjustesZenLegacy } from '../../core/runtime/zenRuntime';
import { toggleSidebarIzquierda } from '../../engines/audio';
import { abrirDiccionario } from '../diccionario';
import { abrirModalDescarga } from '../exportadorMP3';
import { abrirModalIA } from '../liraAI';
import {
  cambiarIdiomaOCR, ejecutarOpcionOCRMenu, toggleAutoOCRClic,
  toggleMenuOCR, toggleOcrAltaPrecisionClic,
} from '../ocr';
import { abrirTeatro } from '../teatro';
import { TraduccionDocumentoSeccion } from '../traduccion';
import { IDIOMAS_TRADUCCION_ZEN } from '../zenPaneles';
import {
  IconoDiccionario, IconoFlechaDropdownOcr, IconoFlechaSidebar, IconoLiraAI, IconoMp3,
  IconoOcrAuto, IconoOcrBtn, IconoOcrForzar, IconoOcrPrecision, IconoOcrRango, IconoOcrTodo,
  IconoTeatro, IconoTraductor,
} from './SidebarIconos';

const OPCIONES_OCR_SIDEBAR: ReadonlyArray<{
  tipo: 'forzar' | 'rango' | 'todo';
  title: string;
  i18nTitle: string;
  i18n: string;
  label: string;
  Icono: () => JSX.Element;
}> = [
  { tipo: 'forzar', title: 'Reconocer texto de la página actual', i18nTitle: 'ttl-ocr-forzar', i18n: 'btn-ocr-forzar', label: 'Forzar OCR', Icono: IconoOcrForzar },
  { tipo: 'rango', title: 'Escanear un rango específico de páginas', i18nTitle: 'ttl-ocr-rango', i18n: 'btn-ocr-rango', label: 'Escanear por rango', Icono: IconoOcrRango },
  { tipo: 'todo', title: 'Escanear y reconocer todas las páginas del libro', i18nTitle: 'ttl-ocr-todo', i18n: 'btn-ocr-todo', label: 'Escanear todo el texto', Icono: IconoOcrTodo },
];

const CAMPOS_TRADUCCION: ReadonlyArray<{ srcId: string; dstId: string }> = [
  { srcId: 'sel-traduccion-origen', dstId: 'main-sel-traduccion-origen' },
  { srcId: 'sel-traduccion-destino', dstId: 'main-sel-traduccion-destino' },
  { srcId: 'sel-traduccion-modo', dstId: 'main-sel-traduccion-modo' },
];

function sincronizarTraduccionMainDesdeConfig(): void {
  const chk = document.getElementById('chk-traduccion-activa');
  if (chk instanceof HTMLInputElement) safeCheck('main-chk-traduccion-activa', chk.checked);
  for (const { srcId, dstId } of CAMPOS_TRADUCCION) {
    const sel = document.getElementById(srcId);
    if (sel instanceof HTMLSelectElement) safeUI(dstId, sel.value);
  }
}

function sincronizarCheckboxTraduccion(checked: boolean): void {
  safeCheck('chk-traduccion-activa', checked);
  document.getElementById('chk-traduccion-activa')?.dispatchEvent(new Event('change'));
}

function sincronizarSelectTraduccionMain(idDestino: string, valor: string): void {
  safeUI(idDestino, valor);
  document.getElementById(idDestino)?.dispatchEvent(new Event('change'));
}

export function SidebarIzquierda() {
  return (
    <aside id="sidebar-izquierda" className="sidebar-izq">
      <div className="sidebar-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: '6px', padding: '0 2px' }}>
        <span className="sidebar-titulo" data-i18n="lbl-sidebar-menu" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-ink-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Menú</span>
        <button
          type="button" id="btn-toggle-sidebar" className="btn-toggle-sidebar"
          onClick={() => { toggleSidebarIzquierda(); void invocarGuardarAjustesZenLegacy(false); }}
          title="Retraer / Expandir menú lateral" data-i18n-title="ttl-toggle-sidebar"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '6px', color: 'var(--ui-ink-muted)', transition: 'background 0.2s, transform 0.3s' }}
        >
          <IconoFlechaSidebar />
        </button>
      </div>

      <div className="dropdown-ocr-container" id="dropdown-ocr-container">
        <button
          type="button" className="btn-secundario" id="btn-menu-ocr"
          onClick={(ev) => toggleMenuOCR(ev)} title="Opciones de OCR" data-i18n-title="ttl-opciones-ocr"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}
        >
          <IconoOcrBtn />
          <span>OCR</span>
          <IconoFlechaDropdownOcr />
        </button>
        <div className="dropdown-ocr-menu" id="dropdown-ocr-menu">
          {OPCIONES_OCR_SIDEBAR.map(({ tipo, title, i18nTitle, i18n, label, Icono }) => (
            <button key={tipo} type="button" className="dropdown-ocr-item" onClick={() => ejecutarOpcionOCRMenu(tipo)} title={title} data-i18n-title={i18nTitle}>
              <Icono />
              <span data-i18n={i18n}>{label}</span>
            </button>
          ))}
          <div style={{ borderTop: '1px solid var(--ui-divider)', margin: '4px 0' }} />
          <button
            type="button"
            className="dropdown-ocr-item tool-active-underline"
            id="btn-toggle-auto-ocr"
            onClick={() => { toggleAutoOCRClic(); void invocarGuardarAjustesZenLegacy(false); }}
            title="Activar o desactivar el reconocimiento OCR automático al navegar"
            data-i18n-title="ttl-auto-ocr"
          >
            <IconoOcrAuto />
            <span data-i18n="btn-auto-ocr">Auto-OCR al navegar</span>
          </button>
          <button
            type="button"
            className="dropdown-ocr-item"
            id="btn-toggle-ocr-precision"
            data-ocr-precision-btn
            aria-pressed="false"
            onClick={() => toggleOcrAltaPrecisionClic()}
            title="Mayor resolución y precisión para texto pequeño o denso (tarda un poco más)"
            data-i18n-title="ttl-ocr-alta-precision"
          >
            <IconoOcrPrecision />
            <span data-i18n="btn-ocr-alta-precision">Alta precisión</span>
          </button>
          <div className="ocr-menu-lang-box ocr-menu-lang-box-dark" onClick={(ev) => ev.stopPropagation()}>
            <label htmlFor="sel-ocr-idioma" data-i18n="lbl-ocr-idioma">Idioma OCR</label>
            <select id="sel-ocr-idioma" className="ocr-lang-select" data-ocr-idioma-select defaultValue="latin" onChange={(ev) => cambiarIdiomaOCR(ev.currentTarget.value)}>
              <option value="latin">Latino (ES, EN, FR, DE, PT...)</option>
            </select>
          </div>
        </div>
      </div>

      <button type="button" className="btn-secundario" id="btn-dicc" onClick={() => abrirDiccionario()} style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
        <IconoDiccionario />
        <span data-i18n="btn-dicc">Abreviaturas</span>
      </button>

      {/* Modo Teatro uses global Warm Café UI controls palette (--ui-control-bg + green hover, NO purple; ref var(--ui-mode-teatro) for theme contract) */}
      <button type="button" className="btn-secundario" id="btn-teatro" style={{ display: 'flex', alignItems: 'center', gap: '5px', justifyContent: 'center' }} onClick={() => abrirTeatro()}>
        <IconoTeatro /> <span data-i18n="btn-teatro">Modo Teatro</span>
      </button>

      <details id="details-traduccion-main" style={{ position: 'relative', display: 'block', width: '100%' }} onToggle={(ev) => { if (ev.currentTarget.open) sincronizarTraduccionMainDesdeConfig(); }}>
        <summary className="btn-secundario" style={{ display: 'flex', alignItems: 'center', gap: '5px', justifyContent: 'center', fontWeight: 'bold', listStyle: 'none', cursor: 'pointer' }} title="Traducción en Tiempo Real" data-i18n-title="lbl-traduccion-titulo">
          <IconoTraductor />
          <span data-i18n="btn-traduccion">Traductor</span>
        </summary>
        <div className="zen-dropdown-popup" style={{ width: '250px', left: 0, top: 'calc(100% + 5px)', transform: 'none', zIndex: 1000, boxShadow: 'var(--ui-shadow-menu)', borderRadius: 'var(--ui-radius-sm)', padding: '12px' }}>
          <h6 data-i18n="lbl-traduccion-titulo" style={{ marginTop: 0, fontSize: '13px', color: 'var(--ui-ink)', borderBottom: '1px solid var(--ui-divider)', paddingBottom: '6px', marginBottom: '10px' }}>Traducción en Tiempo Real</h6>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <label htmlFor="main-chk-traduccion-activa" data-i18n="lbl-activar-al-leer" style={{ fontSize: '12px', fontWeight: 600, cursor: 'pointer', color: 'var(--ui-ink)' }}>Activar al Leer</label>
            <input type="checkbox" id="main-chk-traduccion-activa" className="switch-individual" defaultChecked={false} onChange={(ev) => sincronizarCheckboxTraduccion(ev.currentTarget.checked)} />
          </div>
          <div style={{ marginBottom: '8px' }}>
            <label data-i18n="lbl-idioma-origen-corto" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-ink-muted)', display: 'block', marginBottom: '2px' }}>Idioma Origen:</label>
            <select id="main-sel-traduccion-origen" style={{ width: '100%', padding: '4px', fontSize: '12px', borderRadius: 'var(--ui-radius-sm)', border: '1px solid var(--ui-divider)', background: 'var(--ui-input-bg)', color: 'var(--ui-ink)' }} defaultValue="auto" onChange={(ev) => sincronizarSelectTraduccionMain('sel-traduccion-origen', ev.currentTarget.value)}>
              <option value="auto" data-i18n="opt-auto-detect">🌐 Autodetectar</option>
              {IDIOMAS_TRADUCCION_ZEN.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: '8px' }}>
            <label data-i18n="lbl-idioma-destino-corto" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-ink-muted)', display: 'block', marginBottom: '2px' }}>Idioma Destino:</label>
            <select id="main-sel-traduccion-destino" style={{ width: '100%', padding: '4px', fontSize: '12px', borderRadius: 'var(--ui-radius-sm)', border: '1px solid var(--ui-divider)', background: 'var(--ui-input-bg)', color: 'var(--ui-ink)' }} defaultValue="es" onChange={(ev) => sincronizarSelectTraduccionMain('sel-traduccion-destino', ev.currentTarget.value)}>
              <option value="es">Español (Spanish)</option>
              <option value="en">Inglés (English)</option>
              {IDIOMAS_TRADUCCION_ZEN.slice(2).map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
            </select>
          </div>
          <div style={{ marginBottom: 0 }}>
            <label data-i18n="lbl-traduccion-modo" style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--ui-ink-muted)', display: 'block', marginBottom: '2px' }}>Modo de Lectura:</label>
            <select id="main-sel-traduccion-modo" style={{ width: '100%', padding: '4px', fontSize: '12px', borderRadius: 'var(--ui-radius-sm)', border: '1px solid var(--ui-divider)', background: 'var(--ui-input-bg)', color: 'var(--ui-ink)' }} defaultValue="solo_traduccion" onChange={(ev) => sincronizarSelectTraduccionMain('sel-traduccion-modo', ev.currentTarget.value)}>
              <option value="solo_traduccion" data-i18n="opt-modo-solo-trad">🔊 Solo Traducción</option>
              <option value="subtitulos" data-i18n="opt-modo-subtitulos-corto">📺 Subtítulos Traducidos</option>
              <option value="aprendizaje" data-i18n="opt-modo-aprendizaje-corto">🎓 Modo Aprendizaje</option>
            </select>
          </div>
          <TraduccionDocumentoSeccion
            prefijoId="main"
            onAccion={() => {
              const det = document.getElementById('details-traduccion-main');
              if (det instanceof HTMLDetailsElement) det.open = false;
            }}
          />
        </div>
      </details>

      {/* LiraAI uses global Warm Café UI controls palette (--ui-control-bg + green hover; ref var(--ui-mode-ia) for theme contract) */}
      <button type="button" className="btn-secundario" id="btn-ia" style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', fontWeight: 'bold' }} onClick={() => abrirModalIA()} title="Asistente de IA (Chat y Resúmenes)" data-i18n-title="ttl-asistente-ia">
        <IconoLiraAI />
        <span data-i18n="btn-ia">LiraAI</span>
      </button>

      <button type="button" className="btn-secundario" id="btn-abrir-descarga" onClick={() => abrirModalDescarga()} style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }} title="Guardar como MP3" data-i18n-title="btn-guardar-mp3">
        <IconoMp3 />
        <span>MP3</span>
      </button>
    </aside>
  );
}
