import { leerEditorHerramientasWin } from '../../compat/editorHerramientasLegacyHelpers';
import type { LiraEditorCursoresApi } from '../../compat/editorHerramientasLegacyTypes';
import {
  CLASES_RESIZE,
  estaEnBordeElemento,
  MAPA_CLASES_MODO_EDITOR,
  MAPA_CURSORES_EDITOR,
  MAPA_CURSORES_HANDLE,
  resolverCursorEditor,
  resolverCursorElementoEditable,
  resolverCursorHandle,
} from './editorCursoresPure';

const CLASES_MODO = Object.values(MAPA_CLASES_MODO_EDITOR);

export function resolverModoCursorActivo(): string {
  const w = leerEditorHerramientasWin();
  if (w?.modoFigurasActivo) return 'figura';
  if (w?.modoEditorTextoActivo || w?.modoCuadroTextoActivo) return 'texto';
  if (w?.modoMoverElementosActivo) return 'mover';
  return 'navegacion';
}

export function aplicarModoCursorEditor(herramienta: string, objetivo?: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  const container = objetivo || document.getElementById('visor-container');
  const canvas = document.getElementById('lienzo-pdf');
  const claseActiva = MAPA_CLASES_MODO_EDITOR[herramienta];

  for (const el of [container, canvas]) {
    if (!el) continue;
    for (const cls of CLASES_MODO) el.classList.remove(cls);
    if (claseActiva) {
      el.classList.add(claseActiva);
    } else {
      el.style.cursor = '';
    }
  }
}

export function sincronizarCursorVisor(): string {
  const modo = resolverModoCursorActivo();
  aplicarModoCursorEditor(modo);
  const w = leerEditorHerramientasWin();
  const subrayadorActivo = Boolean(w?.modoSubrayadorActivo || w?.modoBorradorActivo);
  if (modo === 'navegacion' && subrayadorActivo && typeof w?.actualizarCursorSubrayador === 'function') {
    w.actualizarCursorSubrayador();
  }
  return modo;
}

export function setEstadoArrastreCursorEditor(activo: boolean, dirResize?: string | null): void {
  if (typeof document === 'undefined' || !document.body) return;
  const body = document.body;
  body.classList.remove('editor-arrastrando', ...CLASES_RESIZE);
  if (!activo) return;

  if (dirResize && MAPA_CURSORES_HANDLE[dirResize]) {
    const tipo = MAPA_CURSORES_HANDLE[dirResize].replace('-resize', '');
    body.classList.add(`editor-redimensionando-${tipo}`);
    return;
  }
  body.classList.add('editor-arrastrando');
}

export function aplicarCursorHoverBorde(
  el: HTMLElement | null | undefined,
  clientX: number,
  clientY: number,
  cursorInterior = 'text',
  margen = 8
): string {
  if (!el || typeof el.getBoundingClientRect !== 'function') return cursorInterior;
  const cursor = resolverCursorElementoEditable(
    clientX,
    clientY,
    el.getBoundingClientRect(),
    margen,
    cursorInterior
  );
  el.style.cursor = cursor;
  return cursor;
}

export function construirApiEditorCursores(): LiraEditorCursoresApi {
  return {
    MAPA_CURSORES_EDITOR,
    MAPA_CURSORES_HANDLE,
    resolverCursorEditor,
    resolverCursorHandle,
    resolverModoCursorActivo,
    sincronizarCursorVisor,
    aplicarModoCursorEditor,
    setEstadoArrastreCursorEditor,
    estaEnBordeElemento,
    resolverCursorElementoEditable,
    aplicarCursorHoverBorde,
  };
}
