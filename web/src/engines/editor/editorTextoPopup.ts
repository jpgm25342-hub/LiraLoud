import {
  cargarPaginaEditorLegacy,
  editarTextoPdfEel,
  esPrivacidadActivaEditorLegacy,
  leerContextoDocumentoEditorLegacy,
  liraAlertEditorLegacy,
  liraConfirmEditorLegacy,
  notificarBloqueoPrivacidadEditorLegacy,
} from '../../compat/editorLegacyHelpers';
import type { PdfBBox } from '../../types/bridge';
import {
  actualizarBotonDescargaFuenteEditor,
  cargarCatalogoFuentesEditor,
  descargarFuenteDesdeEditor,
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
  construirSpansInicialesEditor,
  fusionarSegmentosContiguos,
  hexToRgbPdf,
  limpiarNombreFuenteJS,
  normalizarColorHex,
} from './editorTextoPure';
import {
  extraerSegmentosPlanos,
  renderizarSegmentosEnEditor,
} from './editorTextoSegmentosDOM';
import type { BloqueTextoPdf, EditorPopupContext, RectVisualEditor } from './types';

export interface ControladorPopupEditor {
  abrirEditorTexto: (bloquePdf: BloqueTextoPdf, rectVisual: RectVisualEditor) => void;
  cerrarEditorTexto: () => void;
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

export function crearControladorPopupEditor(deps: DepsPopupEditor): ControladorPopupEditor {
  let popupController: AbortController | null = null;
  let dragController: AbortController | null = null;
  let focusTimer: ReturnType<typeof setTimeout> | null = null;
  let colorApplyTimer: ReturnType<typeof setTimeout> | null = null;
  let dragInfo: DragPopupEstado | null = null;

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

  function cerrarEditorTexto(): void {
    cancelarTimers();
    detenerArrastre();
    popupController?.abort();
    popupController = null;
    document.getElementById('lira-editor-popup')?.remove();
  }

  async function guardarCambios(ctx: EditorPopupContext): Promise<void> {
    const { rutaPDFActual, paginaActual } = leerContextoDocumentoEditorLegacy();
    if (!rutaPDFActual) return;
    const datosEnvio = construirPayloadGuardarEditor(ctx, deps.pdfRectFromCanvas, hexToRgbPdf);
    const restaurarBotones = (): void => {
      ctx.btnG.textContent = ctx.hasUnsavedChanges ? 'Guardar cambios' : 'Guardar';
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
    await liraAlertEditorLegacy('Error guardando cambios.', 'advertencia');
    restaurarBotones();
  }

  function vincularEventosBarra(ctx: EditorPopupContext, signal: AbortSignal): void {
    ctx.btnDescargarFuente.addEventListener('click', (e) => {
      e.stopPropagation();
      if (esPrivacidadActivaEditorLegacy()) {
        actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value);
        notificarBloqueoPrivacidadEditorLegacy('descarga de tipografías');
        return;
      }
      void descargarFuenteDesdeEditor(ctx, () => {
        actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value);
        actualizarTooltipEditorDOM(ctx);
      });
    }, { signal });

    ctx.selFuente.addEventListener('change', () => {
      if (ctx.sincronizandoToolbar) return;
      const nuevaFam = limpiarNombreFuenteJS(ctx.selFuente.value);
      actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value);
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
      if (!ctx.hasUnsavedChanges || await liraConfirmEditorLegacy('Hay cambios sin guardar. ¿Descartar y cerrar?', 'advertencia')) {
        cerrarEditorTexto();
      }
    }, { signal });
    ctx.handle.addEventListener('mousedown', (e) => iniciarArrastre(ctx, e), { signal });
  }

  function abrirEditorTexto(bloquePdf: BloqueTextoPdf, rectVisual: RectVisualEditor): void {
    cerrarEditorTexto();
    const capa = deps.obtenerCapa();
    if (!capa) return;

    const metaInicial = construirSpansInicialesEditor(bloquePdf);
    const serializacionInicial = JSON.stringify(fusionarSegmentosContiguos(metaInicial.spansIniciales));
    const dom = crearDOMPopupEditorTexto(rectVisual, metaInicial);

    const ctx: EditorPopupContext = {
      ...metaInicial,
      ...dom,
      bloquePdf,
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
        ctx.hasUnsavedChanges = actualSerial !== serializacionInicial;
        ctx.btnG.textContent = ctx.hasUnsavedChanges ? 'Guardar cambios' : 'Guardar';
        ctx.btnG.style.background = ctx.hasUnsavedChanges ? '#238636' : '';
        ctx.btnCancel.style.display = ctx.hasUnsavedChanges ? 'inline-block' : 'none';
      },
    };

    renderizarSegmentosEnEditor(ctx.editorArea, ctx.spansIniciales, ctx.estiloDefaultActual());
    actualizarContrasteEditorDOM(ctx.editorArea, ctx.inpColor.value);
    void cargarCatalogoFuentesEditor(false).then(() => {
      if (!ctx.editor.isConnected) return;
      const actual = ctx.selFuente.value || ctx.spansIniciales[0]?.fuente || ctx.familiaInicial;
      poblarSelectFuentesEditor(ctx.selFuente, ctx.familiasEnBloque, actual);
      actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value);
      actualizarTooltipEditorDOM(ctx);
    });

    popupController = new AbortController();
    vincularEventosBarra(ctx, popupController.signal);
    vincularEventosArea(ctx, popupController.signal);
    actualizarTooltipEditorDOM(ctx, ctx.spansIniciales[0] ?? null);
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

  return { abrirEditorTexto, cerrarEditorTexto, destroy: cerrarEditorTexto };
}
