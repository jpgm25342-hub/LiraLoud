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

const EDITOR_GENERAL_ID = 'nota-editor-content';
const TITULO_GENERAL_ID = 'nota-editor-titulo';
const BTN_DICTADO_GENERAL_ID = 'btn-dictar-nota-general';

interface ResaltadoSpec {
  color: string;
  textColor: string;
  titleKey: string;
  titleFallback: string;
}

const RESALTADORES_EDITOR: ReadonlyArray<ResaltadoSpec> = [
  { color: '#fff3cd', textColor: '#856404', titleKey: 'ttl-resaltado-amarillo', titleFallback: 'Resaltado Amarillo' },
  { color: '#d4edda', textColor: '#155724', titleKey: 'ttl-resaltado-verde', titleFallback: 'Resaltado Verde' },
  { color: '#d1ecf1', textColor: '#0c5460', titleKey: 'ttl-resaltado-azul', titleFallback: 'Resaltado Azul' },
];

export function NotasEditorToolbar() {
  return (
    <div className="notas-format-toolbar" style="position:relative;">
      <GrupoBotonesFormato items={FORMATOS_BASICOS} idSufijo="general" editorId={EDITOR_GENERAL_ID} />
      <div className="notas-fmt-sep" />
      <GrupoBotonesFormato items={FORMATOS_ENCABEZADO} idSufijo="general" editorId={EDITOR_GENERAL_ID} />
      <div className="notas-fmt-sep" />

      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNota('insertUnorderedList', null, EDITOR_GENERAL_ID)}
        title={traducirTextoLegacy('ttl-lista-vinetas', 'Lista con viñetas')}
        data-i18n-title="ttl-lista-vinetas"
      >
        •
      </button>
      <button
        type="button"
        className="notas-fmt-btn"
        onClick={() => aplicarFormatoNota('insertOrderedList', null, EDITOR_GENERAL_ID)}
        title={traducirTextoLegacy('ttl-lista-numerada', 'Lista numerada')}
        data-i18n-title="ttl-lista-numerada"
      >
        1.
      </button>
      <div className="notas-fmt-sep" />

      {RESALTADORES_EDITOR.map((res) => (
        <button
          key={res.color}
          type="button"
          className="notas-fmt-btn"
          onClick={() => aplicarFormatoNota('highlight', res.color, EDITOR_GENERAL_ID)}
          title={traducirTextoLegacy(res.titleKey, res.titleFallback)}
          data-i18n-title={res.titleKey}
          style={`background:${res.color}; color:${res.textColor};`}
        >
          A
        </button>
      ))}
      <div className="notas-fmt-sep" />

      <button
        type="button"
        className="notas-btn-mic"
        id={BTN_DICTADO_GENERAL_ID}
        onClick={() => toggleDictadoVozLegacy(EDITOR_GENERAL_ID, BTN_DICTADO_GENERAL_ID)}
        title={traducirTextoLegacy('ttl-dictar-voz', 'Dictar por Voz (Micrófono)')}
        data-i18n-title="ttl-dictar-voz"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
          <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
        </svg>
        <span className="btn-mic-txt" data-i18n="btn-dictar">
          {traducirTextoLegacy('btn-dictar', 'Dictar')}
        </span>
      </button>

      <div style="position:relative; margin-left:auto;">
        <button
          type="button"
          className="notas-btn-ia"
          id="btn-ia-nota-general"
          onClick={() => toggleMenuIANotaLegacy('general')}
          title={traducirTextoLegacy('ttl-ia-nota', 'Opciones de Inteligencia Artificial para esta nota')}
          data-i18n-title="ttl-ia-nota"
          style="display:inline-flex; align-items:center; gap:5px;"
        >
          <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
            <path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3zM5 15l.8 2.2L8 18l-2.2.8L5 21l-.8-2.2L2 18l2.2-.8L5 15z" />
          </svg>
          <span data-i18n="btn-ia-nota">
            {traducirTextoLegacy('btn-ia-nota', 'IA')}
          </span>
        </button>

        <div id="menu-ia-nota-general" className="menu-ia-nota-popup">
          {ACCIONES_IA_NOTAS.map((item) => (
            <button
              key={item.accion}
              type="button"
              className="menu-ia-nota-item"
              onClick={() => ejecutarAccionIANotaLegacy(item.accion, EDITOR_GENERAL_ID, TITULO_GENERAL_ID)}
              style="display:flex; align-items:center; gap:7px;"
            >
              <span>{item.iconoEmoji}</span>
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
