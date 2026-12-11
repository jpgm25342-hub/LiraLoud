import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import { aplicarFormatoNota } from './notasFormato';
import {
  BotonDictadoNotas,
  FORMATOS_BASICOS,
  FORMATOS_ENCABEZADO,
  GrupoBotonesFormato,
  MenuIANotas,
} from './notasToolbarConfig';

const EDITOR_RAPIDA_ID = 'nota-rapida-editor-content';
const TITULO_RAPIDA_ID = 'nota-rapida-titulo-input';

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

      <BotonDictadoNotas
        btnId="btn-dictar-nota-rapida"
        editorId={EDITOR_RAPIDA_ID}
        iconSize={13}
        titleKey="notas-dictar-title"
      />
      <MenuIANotas
        tipo="rapida"
        editorId={EDITOR_RAPIDA_ID}
        tituloId={TITULO_RAPIDA_ID}
        titleKey="notas-ia-title"
      />
    </div>
  );
}
