import {
  actualizarCapaSoloLecturaEditorLegacy,
  aplicarModoCursorEditorLegacy,
  crearCuadroTextoPdfEel,
  desactivarOtrosModosEditorLegacy,
  leerContextoDocumentoEditorLegacy,
  leerModoEditorTextoActivoLegacy,
  obtenerBloquesTextoPaginaEel,
  obtenerEscalaBaseEditorLegacy,
  sincronizarCursorVisorEditorLegacy,
} from '../../compat/editorLegacyHelpers';
import { sincronizarEstadoEditorLegacy } from '../../compat/tutorialBridge';
import type { PdfBBox } from '../../types/bridge';
import { cargarCatalogoFuentesEditor } from './editorTextoFuentes';
import { crearControladorPopupEditor } from './editorTextoPopup';
import { calcularOrigenDesdeContainer, crearDivBloqueEditor } from './editorTextoProyeccion';
import {
  calcularPdfRectDesdeCanvas,
  calcularRectCanvasEditor,
  getFontFamilyName,
  hexToRgbPdf,
  limpiarNombreFuenteJS,
  normalizarClaveFamiliaJS,
  rgbPdfToHex,
} from './editorTextoPure';
import type {
  EditorTextoEngineAPI,
  EditorTextoMountRefs,
  RectCanvasConClick,
  RectVisualEditor,
} from './types';

interface ContextoProyeccionEditor {
  wrapper: HTMLElement;
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  sc: number;
}

function crearRefsVacias(): EditorTextoMountRefs {
  return { capa: null, canvas: null, wrapper: null, container: null };
}

function resolverRef<T>(nuevo: T | undefined, actual: T): T {
  return nuevo !== undefined ? nuevo : actual;
}

function resolverElemento<T extends HTMLElement>(ref: T | null, id: string): T | null {
  if (ref && ref.isConnected) return ref;
  return typeof document !== 'undefined' ? (document.getElementById(id) as T | null) : null;
}

function actualizarBotonesUIEditorTexto(activo: boolean): void {
  if (typeof document === 'undefined') return;
  document.getElementById('group-text-editor')?.classList.toggle('active', activo);
  const btn = document.getElementById('btn-text-editor');
  if (btn) {
    btn.classList.toggle('activo', activo);
    btn.classList.toggle('active', activo);
  }
  document.getElementById('btn-edit-pdf')?.classList.toggle('activo', activo);
  document.querySelectorAll('.zen-item-editor-texto').forEach((el) => {
    el.classList.toggle('tool-active-underline', activo);
  });
  actualizarCapaSoloLecturaEditorLegacy();
}

function hayDialogoActivo(): boolean {
  return Boolean(
    typeof document !== 'undefined'
      && document.getElementById('lira-dialog-overlay')?.classList.contains('activo')
  );
}

function esTargetDentroCuadroTexto(target: HTMLElement | null): boolean {
  return Boolean(
    target && (target.closest('#lira-pdf-text-editor-layer') || target.closest('#btn-add-text-box') || target.id === 'lienzo-pdf')
  );
}

export function crearMotorEditorTexto(): EditorTextoEngineAPI {
  let refs: EditorTextoMountRefs = crearRefsVacias();
  let modoCuadroTextoActivo = false;
  let mountController: AbortController | null = null;
  let resizeController: AbortController | null = null;
  let blocksController: AbortController | null = null;
  let cuadroController: AbortController | null = null;

  const obtenerCapa = (): HTMLElement | null => resolverElemento(refs.capa, 'lira-pdf-text-editor-layer');

  function obtenerContextoProyeccion(): ContextoProyeccionEditor | null {
    const { paginaActual, nivelZoomPDF } = leerContextoDocumentoEditorLegacy();
    const baseEscala = obtenerEscalaBaseEditorLegacy(paginaActual);
    if (!baseEscala) return null;
    const wrapper = resolverElemento(refs.wrapper, 'pdf-crop-wrapper');
    const canvas = resolverElemento(refs.canvas, 'lienzo-pdf');
    const container = resolverElemento(refs.container, 'visor-container');
    if (!wrapper || !canvas || !container) return null;
    return { wrapper, canvas, container, sc: baseEscala * nivelZoomPDF };
  }

  function calcRectCanvas(bboxPdf: PdfBBox): RectCanvasConClick | RectVisualEditor {
    const ctx = obtenerContextoProyeccion();
    if (!ctx) return { x: 0, y: 0, w: 0, h: 0 };
    return calcularRectCanvasEditor(
      bboxPdf,
      ctx.sc,
      ctx.wrapper.offsetLeft + ctx.canvas.offsetLeft,
      ctx.wrapper.offsetTop + ctx.canvas.offsetTop
    );
  }

  function pdfRectFromCanvas(rectVisual: RectVisualEditor): PdfBBox {
    const ctx = obtenerContextoProyeccion();
    if (!ctx) return [0, 0, 0, 0];
    const origen = calcularOrigenDesdeContainer(ctx.wrapper, ctx.canvas, ctx.container);
    return calcularPdfRectDesdeCanvas(rectVisual, ctx.sc, origen.x, origen.y);
  }

  async function renderizarBloquesEditor(): Promise<void> {
    const { rutaPDFActual, paginaActual } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    const capa = obtenerCapa();
    if (!capa) return;

    blocksController?.abort();
    blocksController = new AbortController();
    const { signal } = blocksController;
    capa.replaceChildren();

    const res = await obtenerBloquesTextoPaginaEel(rutaPDFActual, paginaActual);
    if (signal.aborted || !res?.success || !Array.isArray(res.bloques)) return;
    const nodos = res.bloques.map((b) =>
      crearDivBloqueEditor(b, calcRectCanvas(b.bbox), signal, popup.abrirEditorTexto)
    );
    capa.replaceChildren(...nodos);
  }

  const popup = crearControladorPopupEditor({
    obtenerCapa,
    pdfRectFromCanvas,
    onDespuesGuardar: renderizarBloquesEditor,
  });

  function toggleModoEditorTexto(activo?: boolean): void {
    const nuevoEstado = typeof activo === 'boolean' ? activo : !leerModoEditorTextoActivoLegacy();
    sincronizarEstadoEditorLegacy({ modoEditorTextoActivo: nuevoEstado });
    const capa = obtenerCapa();
    actualizarBotonesUIEditorTexto(nuevoEstado);
    sincronizarCursorVisorEditorLegacy();

    if (nuevoEstado) {
      capa?.classList.add('activo');
      desactivarOtrosModosEditorLegacy();
      void cargarCatalogoFuentesEditor(false);
      void renderizarBloquesEditor();
      if (!resizeController) {
        resizeController = new AbortController();
        window.addEventListener('resize', () => {
          if (leerModoEditorTextoActivoLegacy()) {
            void cargarCatalogoFuentesEditor(false);
            void renderizarBloquesEditor();
          }
        }, { signal: resizeController.signal });
      }
      return;
    }

    if (capa) {
      capa.classList.remove('activo');
      capa.replaceChildren();
    }
    blocksController?.abort();
    blocksController = null;
    popup.cerrarEditorTexto();
    resizeController?.abort();
    resizeController = null;
  }

  function manejarSalidaCuadroTexto(e: Event): void {
    if (!modoCuadroTextoActivo) return;
    if (e.type === 'keydown' && ((e as KeyboardEvent).key !== 'Escape' || hayDialogoActivo())) return;
    if (e.type === 'pointerdown' && esTargetDentroCuadroTexto(e.target as HTMLElement | null)) return;
    toggleModoCuadroTexto(false);
  }

  function crearCuadroTextoEnClick(e: MouseEvent): void {
    if (!modoCuadroTextoActivo) return;
    const canvas = resolverElemento(refs.canvas, 'lienzo-pdf');
    const wrapper = resolverElemento(refs.wrapper, 'pdf-crop-wrapper');
    const container = resolverElemento(refs.container, 'visor-container');
    const capa = obtenerCapa();
    if (!canvas || !wrapper || !container || !capa) return;

    const { rutaPDFActual, paginaActual, nivelZoomPDF } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    const wrapperRect = wrapper.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const clickX = e.clientX - containerRect.left - (wrapperRect.left - containerRect.left) - canvas.offsetLeft;
    const clickY = e.clientY - containerRect.top - (wrapperRect.top - containerRect.top) - canvas.offsetTop;
    const sc = (obtenerEscalaBaseEditorLegacy(paginaActual) || 1.0) * nivelZoomPDF;
    const pdfX = clickX / sc;
    const pdfY = clickY / sc;
    const bbox: PdfBBox = [pdfX, pdfY, pdfX + 100, pdfY + 50];

    void crearCuadroTextoPdfEel(rutaPDFActual, paginaActual, bbox).then((res) => {
      if (res?.success) {
        void cargarCatalogoFuentesEditor(false);
        void renderizarBloquesEditor();
      }
    });
  }

  function toggleModoCuadroTexto(activo: boolean): void {
    modoCuadroTextoActivo = Boolean(activo);
    const btn = document.getElementById('btn-add-text-box');
    const capa = obtenerCapa();
    btn?.classList.toggle('activo', modoCuadroTextoActivo);

    cuadroController?.abort();
    cuadroController = null;

    if (modoCuadroTextoActivo) {
      capa?.classList.add('activo', 'editor-editando-texto');
      aplicarModoCursorEditorLegacy('texto');
      if (leerModoEditorTextoActivoLegacy()) toggleModoEditorTexto(false);

      cuadroController = new AbortController();
      const { signal } = cuadroController;
      document.addEventListener('keydown', manejarSalidaCuadroTexto, { signal });
      document.addEventListener('pointerdown', manejarSalidaCuadroTexto, { signal });
      resolverElemento(refs.canvas, 'lienzo-pdf')?.addEventListener('click', crearCuadroTextoEnClick, { signal });
      return;
    }

    if (capa) {
      capa.classList.remove('activo', 'editor-editando-texto');
      capa.replaceChildren();
    }
    aplicarModoCursorEditorLegacy('navegacion');
  }

  function manejarEscapeGlobal(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !leerModoEditorTextoActivoLegacy()) return;
    if (hayDialogoActivo()) return;
    const editor = document.getElementById('lira-editor-popup');
    if (editor) {
      const btnCancel = editor.querySelector('.btn-cancelar') as HTMLButtonElement | null;
      if (btnCancel && btnCancel.style.display !== 'none') btnCancel.click();
      else popup.cerrarEditorTexto();
      return;
    }
    toggleModoEditorTexto(false);
  }

  function mount(nuevosRefs?: Partial<EditorTextoMountRefs>): void {
    if (nuevosRefs) update(nuevosRefs);
    mountController?.abort();
    mountController = new AbortController();
    document.addEventListener('keydown', manejarEscapeGlobal, { signal: mountController.signal });
  }

  function update(nuevosRefs?: Partial<EditorTextoMountRefs>): void {
    if (!nuevosRefs) return;
    refs = {
      capa: resolverRef(nuevosRefs.capa, refs.capa),
      canvas: resolverRef(nuevosRefs.canvas, refs.canvas),
      wrapper: resolverRef(nuevosRefs.wrapper, refs.wrapper),
      container: resolverRef(nuevosRefs.container, refs.container),
    };
  }

  function destroy(): void {
    mountController?.abort();
    mountController = null;
    resizeController?.abort();
    resizeController = null;
    blocksController?.abort();
    blocksController = null;
    cuadroController?.abort();
    cuadroController = null;
    modoCuadroTextoActivo = false;
    popup.destroy();
  }

  return {
    mount,
    update,
    destroy,
    dispose: destroy,
    callbacks: {
      toggleModoEditorTexto,
      renderizarBloquesEditor,
      calcRectCanvas,
      pdfRectFromCanvas,
      toggleModoCuadroTexto,
      crearCuadroTextoEnClick,
      abrirEditorTexto: popup.abrirEditorTexto,
      cerrarEditorTexto: popup.cerrarEditorTexto,
      cargarCatalogoFuentesEditor,
      rgbPdfToHex,
      hexToRgbPdf,
      getFontFamilyName,
      normalizarClaveFamiliaJS,
      limpiarNombreFuenteJS,
    },
  };
}
