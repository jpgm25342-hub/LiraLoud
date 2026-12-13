import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { aplicarFormatoNota } from './notasFormato';
import {
  BotonDictadoNotas,
  FORMATOS_BASICOS,
  FORMATOS_ENCABEZADO,
  GrupoBotonesFormato,
  MenuIANotas,
} from './notasToolbarConfig';

const EDITOR_GENERAL_ID = 'nota-editor-content';
const TITULO_GENERAL_ID = 'nota-editor-titulo';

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

      <BotonDictadoNotas
        btnId="btn-dictar-nota-general"
        editorId={EDITOR_GENERAL_ID}
        iconSize={14}
        titleKey="ttl-dictar-voz"
      />
      <MenuIANotas
        tipo="general"
        editorId={EDITOR_GENERAL_ID}
        tituloId={TITULO_GENERAL_ID}
        titleKey="ttl-ia-nota"
      />
    </div>
  );
}
