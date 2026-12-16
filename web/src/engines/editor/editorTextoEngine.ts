import {
  actualizarCapaSoloLecturaEditorLegacy,
  aplicarModoCursorEditorLegacy,
  cargarPaginaEditorLegacy,
  crearCuadroTextoPdfEel,
  desactivarOtrosModosEditorLegacy,
  deshacerEdicionPdfEditorEel,
  leerContextoDocumentoEditorLegacy,
  leerModoEditorTextoActivoLegacy,
  obtenerBloquesTextoPaginaEel,
  obtenerEscalaBaseEditorLegacy,
  sincronizarCursorVisorEditorLegacy,
  } from '../../core/runtime/editorRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import type { PdfBBox } from '../../types/bridge';
import { cargarCatalogoFuentesEditor } from './editorTextoFuentes';
import { crearControladorPopupEditor } from './editorTextoPopup';
import {
  calcularOrigenDesdeContainer,
  crearDivBloqueEditor,
} from './editorTextoProyeccion';
import {
  calcularPdfRectDesdeCanvas,
  calcularRectCanvasEditor,
  esAtajoDeshacerEditorTexto,
  getFontFamilyName,
  hexToRgbPdf,
  limpiarNombreFuenteJS,
  normalizarClaveFamiliaJS,
  rgbPdfToHex,
} from './editorTextoPure';
import type {
  BloqueTextoPdf,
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

function esNodoEditable(el: unknown): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

function aplicarRectVisualADivBloque(
  div: HTMLDivElement,
  rect: RectCanvasConClick | RectVisualEditor
): void {
  const clickX = 'clickX' in rect ? rect.clickX : rect.x;
  const clickY = 'clickY' in rect ? rect.clickY : rect.y;
  const clickW = 'clickW' in rect ? rect.clickW : rect.w;
  const clickH = 'clickH' in rect ? rect.clickH : rect.h;
  div.style.left = `${clickX}px`;
  div.style.top = `${clickY}px`;
  div.style.width = `${clickW}px`;
  div.style.height = `${clickH}px`;
  div.dataset.visualX = String(rect.x);
  div.dataset.visualY = String(rect.y);
  div.dataset.visualW = String(rect.w);
  div.dataset.visualH = String(rect.h);
}

export function crearMotorEditorTexto(): EditorTextoEngineAPI {
  let refs: EditorTextoMountRefs = crearRefsVacias();
  let modoCuadroTextoActivo = false;
  let deshaciendo = false;
  let mountController: AbortController | null = null;
  let resizeController: AbortController | null = null;
  let blocksController: AbortController | null = null;
  let cuadroController: AbortController | null = null;
  let canvasResizeObserver: ResizeObserver | null = null;
  let bloquesActuales: Array<{ bloque: BloqueTextoPdf; el: HTMLDivElement }> = [];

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

  function reproyectarBloquesEditor(): void {
    if (!leerModoEditorTextoActivoLegacy() || bloquesActuales.length === 0) return;
    if (!obtenerContextoProyeccion()) return;
    for (const item of bloquesActuales) {
      if (item.el.isConnected) {
        aplicarRectVisualADivBloque(item.el, calcRectCanvas(item.bloque.bbox));
      }
    }
    const editor = document.getElementById('lira-editor-popup');
    if (editor) {
      const idStr = editor.dataset.bloqueId;
      const bloque = bloquesActuales.find((b) => String(b.bloque.id) === idStr)?.bloque ?? null;
      popup.actualizarEscalaCanvas(calcRectCanvas, bloque);
    }
  }

  function desconectarResizeObserver(): void {
    canvasResizeObserver?.disconnect();
    canvasResizeObserver = null;
  }

  function conectarResizeObserver(): void {
    desconectarResizeObserver();
    if (typeof ResizeObserver === 'undefined') return;
    const canvas = resolverElemento(refs.canvas, 'lienzo-pdf');
    const wrapper = resolverElemento(refs.wrapper, 'pdf-crop-wrapper');
    if (!canvas && !wrapper) return;
    canvasResizeObserver = new ResizeObserver(() => {
      reproyectarBloquesEditor();
    });
    if (canvas) canvasResizeObserver.observe(canvas);
    if (wrapper) canvasResizeObserver.observe(wrapper);
  }

  async function renderizarBloquesEditor(): Promise<void> {
    const { rutaPDFActual, paginaActual } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    const capa = obtenerCapa();
    if (!capa) return;

    blocksController?.abort();
    blocksController = new AbortController();
    const { signal } = blocksController;
    bloquesActuales = [];
    capa.replaceChildren();

    const res = await obtenerBloquesTextoPaginaEel(rutaPDFActual, paginaActual);
    if (signal.aborted || !res?.success || !Array.isArray(res.bloques)) return;
    bloquesActuales = res.bloques.map((bloque) => ({
      bloque,
      el: crearDivBloqueEditor(
        bloque,
        calcRectCanvas(bloque.bbox),
        signal,
        popup.abrirEditorTexto
      ),
    }));
    capa.replaceChildren(...bloquesActuales.map((item) => item.el));
  }

  const popup = crearControladorPopupEditor({
    obtenerCapa,
    pdfRectFromCanvas,
    onDespuesGuardar: renderizarBloquesEditor,
  });

  function vincularResizeModoEditor(): void {
    conectarResizeObserver();
    if (resizeController) return;
    resizeController = new AbortController();
    window.addEventListener('resize', () => {
      reproyectarBloquesEditor();
    }, { signal: resizeController.signal });
  }

  function toggleModoEditorTexto(activo?: boolean): void {
    const nuevoEstado = typeof activo === 'boolean' ? activo : !leerModoEditorTextoActivoLegacy();
    sincronizarEstadoEngine({ modoEditorTextoActivo: nuevoEstado });
    const capa = obtenerCapa();
    actualizarBotonesUIEditorTexto(nuevoEstado);
    sincronizarCursorVisorEditorLegacy();

    if (nuevoEstado) {
      capa?.classList.add('activo');
      desactivarOtrosModosEditorLegacy();
      void cargarCatalogoFuentesEditor(false);
      void renderizarBloquesEditor();
      vincularResizeModoEditor();
      return;
    }

    bloquesActuales = [];
    if (capa) {
      capa.classList.remove('activo');
      capa.replaceChildren();
    }
    blocksController?.abort();
    blocksController = null;
    popup.cerrarEditorTexto();
    desconectarResizeObserver();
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

  async function ejecutarDeshacerEditorTexto(): Promise<void> {
    if (deshaciendo) return;
    const { rutaPDFActual, paginaActual } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    deshaciendo = true;
    try {
      const res = await deshacerEdicionPdfEditorEel(rutaPDFActual);
      if (res?.success) {
        await cargarPaginaEditorLegacy(paginaActual);
        await renderizarBloquesEditor();
      }
    } finally {
      deshaciendo = false;
    }
  }

  function puedeDeshacerEditorTexto(e: KeyboardEvent): boolean {
    if (!esAtajoDeshacerEditorTexto(e)) return false;
    if (!leerModoEditorTextoActivoLegacy() || hayDialogoActivo()) return false;
    if (typeof document === 'undefined' || document.getElementById('lira-editor-popup')) return false;
    return !esNodoEditable(document.activeElement) && !esNodoEditable(e.target);
  }

  function manejarDeshacerEditorTexto(e: KeyboardEvent): void {
    if (!puedeDeshacerEditorTexto(e)) return;
    e.preventDefault();
    void ejecutarDeshacerEditorTexto();
  }

  function mount(nuevosRefs?: Partial<EditorTextoMountRefs>): void {
    if (nuevosRefs) update(nuevosRefs);
    mountController?.abort();
    mountController = new AbortController();
    const { signal } = mountController;
    document.addEventListener('keydown', manejarEscapeGlobal, { signal });
    document.addEventListener('keydown', manejarDeshacerEditorTexto, { signal });
  }

  function update(nuevosRefs?: Partial<EditorTextoMountRefs>): void {
    if (!nuevosRefs) return;
    refs = {
      capa: resolverRef(nuevosRefs.capa, refs.capa),
      canvas: resolverRef(nuevosRefs.canvas, refs.canvas),
      wrapper: resolverRef(nuevosRefs.wrapper, refs.wrapper),
      container: resolverRef(nuevosRefs.container, refs.container),
    };
    if (leerModoEditorTextoActivoLegacy() && (nuevosRefs.canvas !== undefined || nuevosRefs.wrapper !== undefined)) {
      conectarResizeObserver();
    }
  }

  function destroy(): void {
    mountController?.abort();
    mountController = null;
    desconectarResizeObserver();
    resizeController?.abort();
    resizeController = null;
    blocksController?.abort();
    blocksController = null;
    cuadroController?.abort();
    cuadroController = null;
    bloquesActuales = [];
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
