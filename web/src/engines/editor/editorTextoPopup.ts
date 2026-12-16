import {
  cargarPaginaEditorLegacy,
  editarTextoPdfEel,
  esPrivacidadActivaEditorLegacy,
  leerContextoDocumentoEditorLegacy,
  liraAlertEditorLegacy,
  liraConfirmEditorLegacy,
  notificarBloqueoPrivacidadEditorLegacy,
} from '../../core/runtime/editorRuntime';
import { t } from '../../i18n';
import type { PdfBBox } from '../../types/bridge';
import {
  actualizarBotonDescargaFuenteEditor,
  abrirBuscadorFuentesEditor,
  cargarCatalogoFuentesEditor,
  descargarFuenteDesdeEditor,
  inyectarFontFaceLocalEditor,
  poblarSelectFuentesEditor,
} from './editorTextoFuentes';
import {
  actualizarContrasteBotonColorDOM,
  actualizarContrasteEditorDOM,
  actualizarTooltipEditorDOM,
  construirPayloadGuardarEditor,
  crearDOMPopupEditorTexto,
} from './editorTextoPopupDOM';
import {
  aplicarCambioDeEstiloEditor,
  manejarAtajoCtrlEditor,
  manejarInputAreaEditor,
  sincronizarBarraConCursorEditor,
} from './editorTextoPopupEstilos';
import {
  calcularDimensionesResizePopup,
  calcularEscalaCanvasEditor,
  construirSpansInicialesEditor,
  fusionarSegmentosContiguos,
  hexToRgbPdf,
  limpiarNombreFuenteJS,
  normalizarColorHex,
  ptAPxVisualEditor,
} from './editorTextoPure';
import {
  extraerSegmentosPlanos,
  renderizarSegmentosEnEditor,
} from './editorTextoSegmentosDOM';
import type { BloqueTextoPdf, EditorPopupContext, RectCanvasConClick, RectVisualEditor } from './types';

export interface ControladorPopupEditor {
  abrirEditorTexto: (bloquePdf: BloqueTextoPdf, rectVisual: RectVisualEditor) => void;
  cerrarEditorTexto: () => void;
  actualizarEscalaCanvas: (
    calcRect: (bbox: PdfBBox) => RectVisualEditor | RectCanvasConClick,
    bloqueActual?: BloqueTextoPdf | null
  ) => void;
  destroy: () => void;
}

export interface DepsPopupEditor {
  obtenerCapa: () => HTMLElement | null;
  pdfRectFromCanvas: (rectVisual: RectVisualEditor) => PdfBBox;
  onDespuesGuardar: () => Promise<void>;
}

interface DragPopupEstado {
  el: HTMLElement;
  startX: number;
  startY: number;
  startLeft: number;
  startTop: number;
}

interface ResizePopupEstado {
  el: HTMLElement;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  maxWidth: number;
  maxHeight: number;
}

function resolverLimitesResize(
  startWidth: number,
  startHeight: number
): { maxWidth: number; maxHeight: number } {
  const contRect = document.getElementById('visor-container')?.getBoundingClientRect();
  const contW = contRect?.width ?? 900;
  const contH = contRect?.height ?? 600;
  return {
    maxWidth: Math.max(220, startWidth, contW - 20),
    maxHeight: Math.max(90, startHeight, contH - 20),
  };
}

export function crearControladorPopupEditor(deps: DepsPopupEditor): ControladorPopupEditor {
  let popupController: AbortController | null = null;
  let dragController: AbortController | null = null;
  let resizeController: AbortController | null = null;
  let focusTimer: ReturnType<typeof setTimeout> | null = null;
  let colorApplyTimer: ReturnType<typeof setTimeout> | null = null;
  let dragInfo: DragPopupEstado | null = null;
  let resizeInfo: ResizePopupEstado | null = null;

  function cancelarTimers(): void {
    if (focusTimer !== null) {
      clearTimeout(focusTimer);
      focusTimer = null;
    }
    if (colorApplyTimer !== null) {
      clearTimeout(colorApplyTimer);
      colorApplyTimer = null;
    }
  }

  function detenerArrastre(): void {
    dragInfo = null;
    dragController?.abort();
    dragController = null;
  }

  function detenerResize(): void {
    resizeInfo = null;
    resizeController?.abort();
    resizeController = null;
  }

  function cerrarEditorTexto(): void {
    cancelarTimers();
    detenerArrastre();
    detenerResize();
    popupController?.abort();
    popupController = null;
    document.getElementById('lira-editor-popup')?.remove();
  }

  async function guardarCambios(ctx: EditorPopupContext): Promise<void> {
    const { rutaPDFActual, paginaActual } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    const datosEnvio = construirPayloadGuardarEditor(ctx, deps.pdfRectFromCanvas, hexToRgbPdf);
    const restaurarBotones = (): void => {
      ctx.btnG.textContent = ctx.hasUnsavedChanges
        ? t('editor-pdf-btn-guardar-cambios', 'Guardar cambios')
        : t('editor-pdf-btn-guardar', 'Guardar');
      ctx.btnG.disabled = false;
      ctx.btnCancel.disabled = false;
    };

    ctx.btnG.textContent = '...';
    ctx.btnG.disabled = true;
    ctx.btnCancel.disabled = true;

    const res = await editarTextoPdfEel(rutaPDFActual, paginaActual, datosEnvio);
    if (res?.success) {
      ctx.hasUnsavedChanges = false;
      cerrarEditorTexto();
      await cargarPaginaEditorLegacy(paginaActual);
      await deps.onDespuesGuardar();
      return;
    }
    await liraAlertEditorLegacy(t('editor-pdf-error-guardar', 'Error guardando cambios.'), 'advertencia');
    restaurarBotones();
  }

  function vincularEventosBarra(ctx: EditorPopupContext, signal: AbortSignal): void {
    ctx.btnBuscarFuente.addEventListener('click', (e) => {
      e.stopPropagation();
      void abrirBuscadorFuentesEditor(ctx, () => {
        actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, ctx.bloquePdf.fuente_sugerida);
        actualizarTooltipEditorDOM(ctx);
      });
    }, { signal });

    ctx.btnDescargarFuente.addEventListener('click', (e) => {
      e.stopPropagation();
      if (esPrivacidadActivaEditorLegacy()) {
        actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, ctx.bloquePdf.fuente_sugerida);
        notificarBloqueoPrivacidadEditorLegacy('descarga de tipografías');
        return;
      }
      void descargarFuenteDesdeEditor(ctx, () => {
        actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, ctx.bloquePdf.fuente_sugerida);
        actualizarTooltipEditorDOM(ctx);
      });
    }, { signal });

    ctx.selFuente.addEventListener('change', () => {
      if (ctx.sincronizandoToolbar) return;
      const nuevaFam = limpiarNombreFuenteJS(ctx.selFuente.value);
      void inyectarFontFaceLocalEditor(nuevaFam);
      actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, ctx.bloquePdf.fuente_sugerida);
      aplicarCambioDeEstiloEditor(ctx, () => ({ fuente: nuevaFam }));
    }, { signal });

    ctx.inpTamano.addEventListener('change', () => {
      if (ctx.sincronizandoToolbar) return;
      const raw = Number.parseFloat(ctx.inpTamano.value) || ctx.tamanoInicial;
      const nuevoTam = Math.max(4, Math.min(72, raw));
      ctx.inpTamano.value = nuevoTam.toFixed(1);
      aplicarCambioDeEstiloEditor(ctx, () => ({ tamano: nuevoTam }));
    }, { signal });

    const aplicarColor = (): void => {
      const nuevoColor = normalizarColorHex(ctx.inpColor.value);
      actualizarContrasteBotonColorDOM(ctx.btnColorApply, nuevoColor);
      aplicarCambioDeEstiloEditor(ctx, () => ({ color: nuevoColor }));
    };

    ctx.inpColor.addEventListener('input', () => {
      if (!ctx.sincronizandoToolbar) aplicarColor();
    }, { signal });

    ctx.btnColorApply.addEventListener('click', () => {
      aplicarColor();
      ctx.btnColorApply.classList.add('activo');
      if (colorApplyTimer !== null) clearTimeout(colorApplyTimer);
      colorApplyTimer = setTimeout(() => {
        colorApplyTimer = null;
        ctx.btnColorApply.classList.remove('activo');
      }, 200);
    }, { signal });

    const toggles: Array<[HTMLButtonElement, 'negrita' | 'cursiva' | 'subrayado']> = [
      [ctx.btnBold, 'negrita'],
      [ctx.btnItalic, 'cursiva'],
      [ctx.btnUnderline, 'subrayado'],
    ];
    for (const [btn, prop] of toggles) {
      btn.addEventListener('click', () => {
        aplicarCambioDeEstiloEditor(ctx, (lista) => ({
          [prop]: !(lista.length > 0 && lista.every((s) => Boolean(s[prop]))),
        }));
      }, { signal });
    }
  }

  function iniciarArrastre(ctx: EditorPopupContext, e: MouseEvent): void {
    e.preventDefault();
    detenerArrastre();
    dragInfo = {
      el: ctx.editor,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: Number.parseFloat(ctx.editor.style.left) || 0,
      startTop: Number.parseFloat(ctx.editor.style.top) || 0,
    };
    dragController = new AbortController();
    const { signal } = dragController;
    document.addEventListener('mousemove', (ev: MouseEvent) => {
      if (!dragInfo) return;
      dragInfo.el.style.left = `${dragInfo.startLeft + (ev.clientX - dragInfo.startX)}px`;
      dragInfo.el.style.top = `${dragInfo.startTop + (ev.clientY - dragInfo.startY)}px`;
    }, { signal });
    document.addEventListener('mouseup', () => {
      detenerArrastre();
    }, { signal });
  }

  function iniciarResize(ctx: EditorPopupContext, e: MouseEvent): void {
    e.preventDefault();
    e.stopPropagation();
    detenerResize();
    const startWidth = ctx.editor.offsetWidth || Number.parseFloat(ctx.editor.style.width) || 620;
    const startHeight = ctx.editor.offsetHeight || Number.parseFloat(ctx.editor.style.height) || 200;
    const { maxWidth, maxHeight } = resolverLimitesResize(startWidth, startHeight);
    resizeInfo = {
      el: ctx.editor,
      startX: e.clientX,
      startY: e.clientY,
      startWidth,
      startHeight,
      maxWidth,
      maxHeight,
    };
    resizeController = new AbortController();
    const { signal } = resizeController;
    document.addEventListener('mousemove', (ev: MouseEvent) => {
      if (!resizeInfo) return;
      const dims = calcularDimensionesResizePopup({
        startWidth: resizeInfo.startWidth,
        startHeight: resizeInfo.startHeight,
        deltaX: ev.clientX - resizeInfo.startX,
        deltaY: ev.clientY - resizeInfo.startY,
        maxWidth: resizeInfo.maxWidth,
        maxHeight: resizeInfo.maxHeight,
      });
      resizeInfo.el.style.width = `${dims.width}px`;
      resizeInfo.el.style.height = `${dims.height}px`;
      if (dims.width !== resizeInfo.startWidth) {
        ctx.cajaRedimensionada = true;
        ctx.evaluarCambiosPendientes();
      }
    }, { signal });
    document.addEventListener('mouseup', () => {
      detenerResize();
    }, { signal });
  }

  function vincularEventosArea(ctx: EditorPopupContext, signal: AbortSignal): void {
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const r = sel.getRangeAt(0);
      if (ctx.editorArea.contains(r.commonAncestorContainer)) {
        ctx.ultimoRangoSeleccion = r.cloneRange();
        sincronizarBarraConCursorEditor(ctx);
      }
    }, { signal });

    ctx.editorArea.addEventListener('keyup', () => sincronizarBarraConCursorEditor(ctx), { signal });
    ctx.editorArea.addEventListener('mouseup', () => sincronizarBarraConCursorEditor(ctx), { signal });
    ctx.editorArea.addEventListener('input', () => manejarInputAreaEditor(ctx), { signal });
    ctx.editorArea.addEventListener('keydown', (e: KeyboardEvent) => {
      manejarAtajoCtrlEditor(e, ctx);
      if (e.key !== 'Escape') return;
      if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return;
      e.stopPropagation();
      if (ctx.hasUnsavedChanges) ctx.btnCancel.click();
      else cerrarEditorTexto();
    }, { signal });

    ctx.btnG.addEventListener('click', (e) => {
      e.stopPropagation();
      void guardarCambios(ctx);
    }, { signal });
    ctx.btnCancel.addEventListener('click', async (e) => {
      e.stopPropagation();
      const txtConfirm = t('editor-pdf-confirm-descartar', 'Hay cambios sin guardar. ¿Descartar y cerrar?');
      if (!ctx.hasUnsavedChanges || await liraConfirmEditorLegacy(txtConfirm, 'advertencia')) {
        cerrarEditorTexto();
      }
    }, { signal });
    ctx.handle.addEventListener('mousedown', (e) => iniciarArrastre(ctx, e), { signal });
    ctx.resizeHandle.addEventListener('mousedown', (e) => iniciarResize(ctx, e), { signal });
  }

  function abrirEditorTexto(bloquePdf: BloqueTextoPdf, rectVisual: RectVisualEditor): void {
    cerrarEditorTexto();
    const capa = deps.obtenerCapa();
    if (!capa) return;

    const escalaCanvas = calcularEscalaCanvasEditor(rectVisual, bloquePdf.bbox);
    const metaInicial = {
      ...construirSpansInicialesEditor(bloquePdf),
      escalaCanvas,
    };
    const serializacionInicial = JSON.stringify(fusionarSegmentosContiguos(metaInicial.spansIniciales));
    const dom = crearDOMPopupEditorTexto(rectVisual, metaInicial);

    const ctx: EditorPopupContext = {
      ...metaInicial,
      ...dom,
      bloquePdf,
      escalaCanvas,
      cajaRedimensionada: false,
      hasUnsavedChanges: false,
      sincronizandoToolbar: false,
      ultimoRangoSeleccion: null,
      estiloDefaultActual: () => ({
        fuente: limpiarNombreFuenteJS(dom.selFuente.value || metaInicial.familiaInicial),
        tamano: Math.max(4, Number.parseFloat(dom.inpTamano.value) || metaInicial.tamanoInicial),
        color: normalizarColorHex(dom.inpColor.value || metaInicial.colorInicial),
        negrita: dom.btnBold.classList.contains('activo'),
        cursiva: dom.btnItalic.classList.contains('activo'),
        subrayado: dom.btnUnderline.classList.contains('activo'),
      }),
      evaluarCambiosPendientes: () => {
        const actualSerial = JSON.stringify(extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual()));
        ctx.hasUnsavedChanges = actualSerial !== serializacionInicial || ctx.cajaRedimensionada;
        ctx.btnG.textContent = ctx.hasUnsavedChanges
          ? t('editor-pdf-btn-guardar-cambios', 'Guardar cambios')
          : t('editor-pdf-btn-guardar', 'Guardar');
        ctx.btnG.classList.toggle('has-changes', ctx.hasUnsavedChanges);
        ctx.btnCancel.style.display = ctx.hasUnsavedChanges ? 'inline-block' : 'none';
      },
    };

    renderizarSegmentosEnEditor(ctx.editorArea, ctx.spansIniciales, ctx.estiloDefaultActual());
    actualizarContrasteEditorDOM(ctx.editorArea, ctx.inpColor.value);
    void inyectarFontFaceLocalEditor(metaInicial.familiaInicial);
    for (const sp of metaInicial.spansIniciales) {
      void inyectarFontFaceLocalEditor(sp.fuente);
    }
    void cargarCatalogoFuentesEditor(false).then(() => {
      if (!ctx.editor.isConnected) return;
      const actual = ctx.selFuente.value || ctx.spansIniciales[0]?.fuente || ctx.familiaInicial;
      poblarSelectFuentesEditor(ctx.selFuente, ctx.familiasEnBloque, actual);
      actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, bloquePdf.fuente_sugerida);
      actualizarTooltipEditorDOM(ctx);
    });

    popupController = new AbortController();
    vincularEventosBarra(ctx, popupController.signal);
    vincularEventosArea(ctx, popupController.signal);
    actualizarTooltipEditorDOM(ctx, ctx.spansIniciales[0] ?? null);
    ctx.editor.dataset.bloqueId = String(bloquePdf.id);
    capa.appendChild(ctx.editor);

    focusTimer = setTimeout(() => {
      focusTimer = null;
      if (!ctx.editorArea.isConnected) return;
      ctx.editorArea.focus();
      const range = document.createRange();
      range.selectNodeContents(ctx.editorArea);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      ctx.ultimoRangoSeleccion = range.cloneRange();
      sincronizarBarraConCursorEditor(ctx);
    }, 50);
  }

  function actualizarEscalaCanvas(
    calcRect: (bbox: PdfBBox) => RectVisualEditor | RectCanvasConClick,
    bloqueActual?: BloqueTextoPdf | null
  ): void {
    const editor = document.getElementById('lira-editor-popup');
    if (!editor || !bloqueActual) return;
    const area = editor.querySelector('#editor-contenteditable') as HTMLElement | null;
    if (!area) return;
    const nuevoRect = calcRect(bloqueActual.bbox);
    const nuevaEscala = calcularEscalaCanvasEditor(nuevoRect, bloqueActual.bbox);
    area.dataset.escalaCanvas = String(nuevaEscala);
    const spans = area.querySelectorAll('.editor-rich-span') as NodeListOf<HTMLElement>;
    for (const sp of spans) {
      const tam = Math.max(4, Number.parseFloat(sp.dataset.tamano || '') || 12);
      sp.style.fontSize = `${ptAPxVisualEditor(tam, nuevaEscala)}px`;
    }
  }

  return { abrirEditorTexto, cerrarEditorTexto, actualizarEscalaCanvas, destroy: cerrarEditorTexto };
}
