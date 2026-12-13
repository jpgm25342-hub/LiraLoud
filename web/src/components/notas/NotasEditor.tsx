import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import { traducirTextoLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  $clasificacionesNotas,
  $editorClasificacion,
  $editorContenidoSyncSeq,
  $editorEstadoGuardado,
  $editorLibro,
  $editorPaginaInput,
  $editorTitulo,
  $notaSeleccionada,
  actualizarEditorClasificacion,
  actualizarEditorPagina,
  actualizarEditorTitulo,
  confirmarEditorPagina,
  eliminarNotaActual,
  guardarNotaActual,
} from './notasStore';
import { NotasEditorToolbar } from './NotasEditorToolbar';
import type { EstadoGuardadoNota } from './types';

function getTextoGuardarEditor(estado: EstadoGuardadoNota): string {
  if (estado === 'guardando') return '⏳ Guardando...';
  if (estado === 'guardada') return '✅ Guardada';
  return traducirTextoLegacy('btn-guardar-nota', 'Guardar Nota');
}

export function NotasEditor() {
  const titulo = useStore($editorTitulo);
  const clasificacion = useStore($editorClasificacion);
  const paginaInput = useStore($editorPaginaInput);
  const libro = useStore($editorLibro);
  const estadoGuardado = useStore($editorEstadoGuardado);
  const syncSeq = useStore($editorContenidoSyncSeq);
  const clasificaciones = useStore($clasificacionesNotas);

  const editorRef = useRef<HTMLDivElement>(null);
  const tituloInputRef = useRef<HTMLInputElement>(null);
  const placeholderEditorProps: Record<string, string> = {
    placeholder: traducirTextoLegacy(
      'ph-contenido-nota-md',
      'Escribe tus apuntes aquí... (compatible con Markdown y Obsidian)'
    ),
  };

  useEffect(() => {
    const actual = $notaSeleccionada.get();
    if (editorRef.current) {
      editorRef.current.innerHTML = actual?.contenido ?? '';
    }
    if (actual && actual.ruta_absoluta === null && tituloInputRef.current) {
      tituloInputRef.current.focus();
      tituloInputRef.current.select();
    }
  }, [syncSeq]);

  const handleGuardar = () => {
    const html = editorRef.current?.innerHTML ?? '';
    void guardarNotaActual(html);
  };

  return (
    <div className="notas-editor-col">
      <div className="notas-editor-top">
        <input
          ref={tituloInputRef}
          type="text"
          id="nota-editor-titulo"
          className="notas-editor-titulo-input"
          value={titulo}
          onInput={(e) => actualizarEditorTitulo(e.currentTarget.value)}
          placeholder={traducirTextoLegacy(
            'ph-titulo-nota',
            'Título de la nota...'
          )}
          data-i18n-placeholder="ph-titulo-nota"
        />

        <div className="notas-meta-row">
          <div className="notas-meta-item">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            <span data-i18n="lbl-nota-area">
              {traducirTextoLegacy('lbl-nota-area', 'Área:')}
            </span>
            <input
              type="text"
              id="nota-editor-clasif"
              list="dl-clasificaciones"
              className="notas-meta-input"
              placeholder={traducirTextoLegacy(
                'ph-clasificacion-nota',
                'Clasificación...'
              )}
              data-i18n-placeholder="ph-clasificacion-nota"
              value={clasificacion}
              onInput={(e) => actualizarEditorClasificacion(e.currentTarget.value)}
              style="width:130px;"
            />
            <datalist id="dl-clasificaciones">
              {clasificaciones.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div className="notas-meta-item">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <span data-i18n="lbl-nota-pag">
              {traducirTextoLegacy('lbl-nota-pag', 'Pág:')}
            </span>
            <input
              type="number"
              id="nota-editor-pagina"
              className="notas-meta-input"
              value={paginaInput}
              min={1}
              onInput={(e) => actualizarEditorPagina(e.currentTarget.value)}
              onBlur={confirmarEditorPagina}
              style="width:50px;"
            />
          </div>

          <div className="notas-meta-item">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
            <span data-i18n="lbl-nota-libro">
              {traducirTextoLegacy('lbl-nota-libro', 'Libro:')}
            </span>
            <span id="nota-editor-libro" style="font-weight:600;">
              {libro}
            </span>
          </div>
        </div>
      </div>

      <NotasEditorToolbar />

      <div
        ref={editorRef}
        id="nota-editor-content"
        className="notas-content-editable"
        contentEditable={true}
        {...placeholderEditorProps}
        data-i18n-placeholder="ph-contenido-nota-md"
      />

      <div className="notas-editor-footer">
        <button
          type="button"
          className="notas-btn-delete"
          onClick={() => void eliminarNotaActual()}
          title={traducirTextoLegacy('ttl-eliminar-nota', 'Eliminar esta nota')}
          data-i18n-title="ttl-eliminar-nota"
          data-i18n="btn-eliminar-nota"
        >
          {traducirTextoLegacy('btn-eliminar-nota', 'Eliminar Nota')}
        </button>
        <button
          type="button"
          className="notas-btn-save"
          disabled={estadoGuardado === 'guardando'}
          onClick={handleGuardar}
          title={traducirTextoLegacy(
            'ttl-guardar-nota-md',
            'Guardar cambios en archivo Markdown'
          )}
          data-i18n-title="ttl-guardar-nota-md"
        >
          {getTextoGuardarEditor(estadoGuardado)}
        </button>
      </div>
    </div>
  );
}
