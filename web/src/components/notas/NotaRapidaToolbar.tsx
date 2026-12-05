import {
  ejecutarAccionIANotaLegacy,
  toggleDictadoVozLegacy,
  toggleMenuIANotaLegacy,
  traducirTextoLegacy,
} from '../../compat/tutorialBridge';
import { aplicarFormatoNota } from './notasFormato';
import {
  ACCIONES_IA_NOTAS,
  FORMATOS_BASICOS,
  FORMATOS_ENCABEZADO,
  GrupoBotonesFormato,
} from './notasToolbarConfig';

const EDITOR_RAPIDA_ID = 'nota-rapida-editor-content';
const TITULO_RAPIDA_ID = 'nota-rapida-titulo-input';
const BTN_DICTADO_ID = 'btn-dictar-nota-rapida';

export function NotaRapidaToolbar() {
  return (
    <div
      className="notas-format-toolbar"
      style="padding:4px 0; background:transparent; border-bottom:none; position:relative;"
    >
      <GrupoBotonesFormato items={FORMATOS_BASICOS} idSufijo="rapida" editorId={EDITOR_RAPIDA_ID} />
      <div className="notas-fmt-sep" />
      <GrupoBotonesFormato items={FORMATOS_ENCABEZADO} idSufijo="rapida" editorId={EDITOR_RAPIDA_ID} />
      <div className="notas-fmt-sep" />

      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNota('insertUnorderedList', null, EDITOR_RAPIDA_ID)}
        title={traducirTextoLegacy('fmt-lista', 'Lista')}
        data-i18n-title="fmt-lista"
      >
        •
      </button>
      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNota('highlight', '#fff3cd', EDITOR_RAPIDA_ID)}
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
          {ACCIONES_IA_NOTAS.map((item) => (
            <button
              key={item.accion}
              type="button"
              className="menu-ia-nota-item"
              onClick={() => ejecutarAccionIANotaLegacy(item.accion, EDITOR_RAPIDA_ID, TITULO_RAPIDA_ID)}
            >
              <span>{item.iconoEmoji}</span>{' '}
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
