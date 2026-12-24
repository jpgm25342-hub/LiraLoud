import { useStore } from '@nanostores/preact';
import { useEffect, useRef } from 'preact/hooks';
import {
  abrirCuadernoDesdeNotaRapidaLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $clasificacionesNotas,
  $notaRapidaAbierta,
  $notaRapidaClasificacion,
  $notaRapidaEstadoGuardado,
  $notaRapidaPagina,
  $notaRapidaPaginaInput,
  $notaRapidaResetSeq,
  $notaRapidaTitulo,
  actualizarClasifNotaRapida,
  actualizarPaginaNotaRapida,
  actualizarTituloNotaRapida,
  cerrarPanelNotaRapida,
  confirmarPaginaNotaRapida,
  guardarNotaRapida,
} from './notasStore';
import { IconoModoLibro } from '../shell/barraSuperior/SelectorModoLecturaPopover';
import { NotaRapidaToolbar } from './NotaRapidaToolbar';
import type { EstadoGuardadoNota } from './types';

function useNotaRapidaFocusAndEscape(abierta: boolean): void {
  const prevAbiertaRef = useRef<boolean>(false);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (abierta && !prevAbiertaRef.current) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!abierta && prevAbiertaRef.current) {
      const prevEl = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prevEl && document.contains(prevEl)) {
        try {
          prevEl.focus({ preventScroll: true });
        } catch {
          // Ignorar si ya no es enfocable
        }
      }
    }
    prevAbiertaRef.current = abierta;
  }, [abierta]);

  useEffect(() => {
    if (!abierta) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cerrarPanelNotaRapida();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [abierta]);
}

function getTextoBotonGuardar(estado: EstadoGuardadoNota): string {
  if (estado === 'guardando') return '⏳ Guardando...';
  if (estado === 'guardada') return '✅ Guardada';
  return traducirTextoLegacy('btn-guardar', 'Guardar');
}

export function NotaRapidaPanel() {
  const abierta = useStore($notaRapidaAbierta);
  const titulo = useStore($notaRapidaTitulo);
  const clasificacion = useStore($notaRapidaClasificacion);
  const pagina = useStore($notaRapidaPagina);
  const paginaInput = useStore($notaRapidaPaginaInput);
  const estadoGuardado = useStore($notaRapidaEstadoGuardado);
  const resetSeq = useStore($notaRapidaResetSeq);
  const clasificaciones = useStore($clasificacionesNotas);

  const editorRef = useRef<HTMLDivElement>(null);
  const placeholderEditorProps: Record<string, string> = {
    placeholder: traducirTextoLegacy(
      'notas-ph-apuntes',
      'Escribe tus apuntes aquí...'
    ),
  };

  useNotaRapidaFocusAndEscape(abierta);

  useEffect(() => {
    if (!abierta) {
      editorRef.current?.replaceChildren();
      return;
    }
    const rafId = requestAnimationFrame(() => {
      editorRef.current?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [abierta, resetSeq]);

  const handleGuardar = () => {
    const contenidoHtml = editorRef.current?.innerHTML ?? '';
    void guardarNotaRapida(contenidoHtml);
  };

  const handleAbrirCuaderno = () => {
    abrirCuadernoDesdeNotaRapidaLegacy();
    cerrarPanelNotaRapida();
  };

  return (
    <div
      id="panel-nota-rapida"
      data-testid="panel-nota-rapida"
      role="dialog"
      aria-label={traducirTextoLegacy('nota-rapida-titulo', 'Nota Rápida')}
      style={`display:${abierta ? 'flex' : 'none'};`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="nota-rapida-header">
        <div className="nota-rapida-titulo">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style="width:18px;height:18px; color:var(--ui-accent-warm);"
            aria-hidden="true"
          >
            <path
              d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M18.5 2.5C19.3284 1.67157 20.6716 1.67157 21.5 2.5C22.3284 3.32843 22.3284 4.67157 21.5 5.5L12 15L8 16L9 12L18.5 2.5Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span data-i18n="nota-rapida-titulo">
            {traducirTextoLegacy('nota-rapida-titulo', 'Nota Rápida')}
          </span>
          <span
            id="nota-rapida-lbl-pag"
            className="nota-pill"
            style="font-size:10px;"
          >
            Pág. {pagina}
          </span>
        </div>

        <div className="nota-rapida-controles">
          <button
            type="button"
            className="notas-btn-sec"
            id="btn-nota-rapida-cuaderno"
            onClick={handleAbrirCuaderno}
            title={traducirTextoLegacy(
              'nota-rapida-abrir-cuaderno',
              'Abrir Gestor Completo de Notas'
            )}
            data-i18n-title="nota-rapida-abrir-cuaderno"
            style="padding:3px 7px; font-size:11px; gap:4px;"
          >
            <IconoModoLibro size={13} />
            <span data-i18n="nota-rapida-btn-cuaderno">
              {traducirTextoLegacy('nota-rapida-btn-cuaderno', 'Cuaderno')}
            </span>
          </button>
          <button
            type="button"
            className="notas-btn-close"
            onClick={cerrarPanelNotaRapida}
            title={traducirTextoLegacy('btn-cerrar', 'Cerrar (Esc)')}
            data-i18n-title="btn-cerrar"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="nota-rapida-body">
        <input
          type="text"
          id="nota-rapida-titulo-input"
          className="nota-rapida-input-titulo"
          value={titulo}
          onInput={(e) => actualizarTituloNotaRapida(e.currentTarget.value)}
          placeholder={traducirTextoLegacy(
            'notas-ph-titulo',
            'Título de la nota...'
          )}
          data-i18n-placeholder="notas-ph-titulo"
        />

        <div className="nota-rapida-row-meta">
          <span
            className="notas-meta-item"
            style="font-weight:600; gap:4px;"
          >
            <svg
              viewBox="0 0 24 24"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              <line x1="7" y1="7" x2="7.01" y2="7" />
            </svg>
            <span data-i18n="notas-lbl-area">
              {traducirTextoLegacy('notas-lbl-area', 'Área:')}
            </span>
          </span>
          <input
            type="text"
            id="nota-rapida-clasif-input"
            list="dl-clasificaciones-rapida"
            className="notas-meta-input"
            placeholder={traducirTextoLegacy(
              'notas-ph-clasif',
              'Clasificación...'
            )}
            data-i18n-placeholder="notas-ph-clasif"
            value={clasificacion}
            onInput={(e) => actualizarClasifNotaRapida(e.currentTarget.value)}
            style="flex:1;"
          />
          <datalist id="dl-clasificaciones-rapida">
            {clasificaciones.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <input
            type="number"
            id="nota-rapida-pagina"
            className="notas-meta-input"
            value={paginaInput}
            min={1}
            onInput={(e) => actualizarPaginaNotaRapida(e.currentTarget.value)}
            onBlur={confirmarPaginaNotaRapida}
            style="width:45px;"
            title={traducirTextoLegacy('notas-num-pag', 'Número de página')}
            data-i18n-title="notas-num-pag"
          />
        </div>

        <NotaRapidaToolbar />

        <div
          ref={editorRef}
          id="nota-rapida-editor-content"
          className="nota-rapida-editor"
          contentEditable={true}
          {...placeholderEditorProps}
          data-i18n-placeholder="notas-ph-apuntes"
        />
      </div>

      <div className="nota-rapida-footer">
        <button
          type="button"
          className="notas-btn-sec"
          onClick={cerrarPanelNotaRapida}
          style="font-size:11px;"
          data-i18n="btn-cancelar"
        >
          {traducirTextoLegacy('btn-cancelar', 'Cancelar')}
        </button>
        <button
          type="button"
          className="notas-btn-save"
          id="btn-guardar-nota-rapida"
          disabled={estadoGuardado === 'guardando'}
          onClick={handleGuardar}
          style="padding:5px 14px; font-size:12px;"
        >
          {getTextoBotonGuardar(estadoGuardado)}
        </button>
      </div>
    </div>
  );
}
