import {
  aplicarFormatoNotaLegacy,
  ejecutarAccionIANotaLegacy,
  toggleDictadoVozLegacy,
  toggleMenuIANotaLegacy,
  traducirTextoLegacy,
} from '../../compat/tutorialBridge';

const EDITOR_RAPIDA_ID = 'nota-rapida-editor-content';
const TITULO_RAPIDA_ID = 'nota-rapida-titulo-input';
const BTN_DICTADO_ID = 'btn-dictar-nota-rapida';

interface FormatoBtnConfig {
  id: string;
  cmd: string;
  arg: string | null;
  titleKey: string;
  titleFallback: string;
  label: string;
  tag: 'b' | 'i' | 'u' | 's' | 'text';
  preventMouseDown?: boolean;
}

const BOTONES_FORMATO_BASICO: ReadonlyArray<FormatoBtnConfig> = [
  { id: 'btn-fmt-bold-rapida', cmd: 'bold', arg: null, titleKey: 'fmt-negrita', titleFallback: 'Negrita (B)', label: 'B', tag: 'b' },
  { id: 'btn-fmt-italic-rapida', cmd: 'italic', arg: null, titleKey: 'fmt-cursiva', titleFallback: 'Cursiva (I)', label: 'I', tag: 'i' },
  { id: 'btn-fmt-underline-rapida', cmd: 'underline', arg: null, titleKey: 'fmt-subrayado', titleFallback: 'Subrayado (U)', label: 'U', tag: 'u' },
  { id: 'btn-fmt-strike-rapida', cmd: 'strikeThrough', arg: null, titleKey: 'fmt-tachado', titleFallback: 'Tachado', label: 'S', tag: 's' },
];

const BOTONES_ENCABEZADO: ReadonlyArray<FormatoBtnConfig> = [
  { id: 'btn-fmt-h1-rapida', cmd: 'heading', arg: '<h1>', titleKey: 'fmt-h1', titleFallback: 'Encabezado 1', label: 'H1', tag: 'text', preventMouseDown: true },
  { id: 'btn-fmt-h2-rapida', cmd: 'heading', arg: '<h2>', titleKey: 'fmt-h2', titleFallback: 'Encabezado 2', label: 'H2', tag: 'text', preventMouseDown: true },
  { id: 'btn-fmt-h3-rapida', cmd: 'heading', arg: '<h3>', titleKey: 'fmt-h3', titleFallback: 'Encabezado 3', label: 'H3', tag: 'text', preventMouseDown: true },
];

interface AccionIAConfig {
  accion: 'mejorar' | 'ortografia' | 'expandir' | 'custom';
  icono: string;
  i18nKey: string;
  fallback: string;
}

const ACCIONES_IA_RAPIDA: ReadonlyArray<AccionIAConfig> = [
  { accion: 'mejorar', icono: '✍️', i18nKey: 'notas-ia-mejorar', fallback: 'Mejorar redacción' },
  { accion: 'ortografia', icono: '🔤', i18nKey: 'notas-ia-ortografia', fallback: 'Corregir ortografía' },
  { accion: 'expandir', icono: '💡', i18nKey: 'notas-ia-expandir', fallback: 'Explicar conceptos' },
  { accion: 'custom', icono: '🎯', i18nKey: 'notas-ia-custom', fallback: 'Petición personalizada...' },
];

function renderEtiquetaFormato(tag: FormatoBtnConfig['tag'], label: string) {
  if (tag === 'b') return <b>{label}</b>;
  if (tag === 'i') return <i>{label}</i>;
  if (tag === 'u') return <u>{label}</u>;
  if (tag === 's') return <s>{label}</s>;
  return label;
}

function GrupoBotonesFormato({ items }: { items: ReadonlyArray<FormatoBtnConfig> }) {
  return (
    <>
      {items.map((btn) => (
        <button
          key={btn.id}
          type="button"
          className="notas-fmt-btn"
          id={btn.id}
          onMouseDown={btn.preventMouseDown ? (e) => e.preventDefault() : undefined}
          onClick={() => aplicarFormatoNotaLegacy(btn.cmd, btn.arg, EDITOR_RAPIDA_ID)}
          title={traducirTextoLegacy(btn.titleKey, btn.titleFallback)}
          data-i18n-title={btn.titleKey}
        >
          {renderEtiquetaFormato(btn.tag, btn.label)}
        </button>
      ))}
    </>
  );
}

export function NotaRapidaToolbar() {
  return (
    <div
      className="notas-format-toolbar"
      style="padding:4px 0; background:transparent; border-bottom:none; position:relative;"
    >
      <GrupoBotonesFormato items={BOTONES_FORMATO_BASICO} />
      <div className="notas-fmt-sep" />
      <GrupoBotonesFormato items={BOTONES_ENCABEZADO} />
      <div className="notas-fmt-sep" />

      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNotaLegacy('insertUnorderedList', null, EDITOR_RAPIDA_ID)}
        title={traducirTextoLegacy('fmt-lista', 'Lista')}
        data-i18n-title="fmt-lista"
      >
        •
      </button>
      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNotaLegacy('highlight', '#fff3cd', EDITOR_RAPIDA_ID)}
        title={traducirTextoLegacy('fmt-resaltador', 'Resaltador')}
        data-i18n-title="fmt-resaltador"
        style="background:#fff3cd; color:#856404; font-size:10px;"
      >
        A
      </button>

      <button
        type="button"
        className="notas-btn-mic"
        id={BTN_DICTADO_ID}
        onClick={() => toggleDictadoVozLegacy(EDITOR_RAPIDA_ID, BTN_DICTADO_ID)}
        title={traducirTextoLegacy('notas-dictar-title', 'Dictar por Voz (Micrófono)')}
        data-i18n-title="notas-dictar-title"
      >
        <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
          <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
        </svg>
        <span className="btn-mic-txt" data-i18n="notas-btn-dictar">
          {traducirTextoLegacy('notas-btn-dictar', 'Dictar')}
        </span>
      </button>

      <div style="position:relative; margin-left:auto;">
        <button
          type="button"
          className="notas-btn-ia"
          id="btn-ia-nota-rapida"
          onClick={() => toggleMenuIANotaLegacy('rapida')}
          title={traducirTextoLegacy('notas-ia-title', 'Opciones de Inteligencia Artificial para esta nota')}
          data-i18n-title="notas-ia-title"
          data-i18n="notas-btn-ia"
        >
          {traducirTextoLegacy('notas-btn-ia', '✨ IA')}
        </button>
        <div id="menu-ia-nota-rapida" className="menu-ia-nota-popup">
          {ACCIONES_IA_RAPIDA.map((item) => (
            <button
              key={item.accion}
              type="button"
              className="menu-ia-nota-item"
              onClick={() => ejecutarAccionIANotaLegacy(item.accion, EDITOR_RAPIDA_ID, TITULO_RAPIDA_ID)}
            >
              <span>{item.icono}</span>{' '}
              <span data-i18n={item.i18nKey}>
                {traducirTextoLegacy(item.i18nKey, item.fallback)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
