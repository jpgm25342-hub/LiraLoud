import {
  actualizarBotonDescargaFuenteEditor,
  seleccionarFamiliaEnSelect,
} from './editorTextoFuentes';
import {
  actualizarContrasteBotonColorDOM,
  actualizarContrasteEditorDOM,
  actualizarTooltipEditorDOM,
} from './editorTextoPopupDOM';
import { dividirSegmentosPorSeleccion } from './editorTextoPure';
import {
  aplicarMetaASpanDOM,
  extraerSegmentosPlanos,
  leerMetaDeSpanDOM,
  obtenerOffsetsSeleccionEnEditor,
  obtenerSpanActivoDesdeRangoEditor,
  renderizarSegmentosEnEditor,
  restaurarSeleccionPorOffsets,
} from './editorTextoSegmentosDOM';
import type {
  EditorPopupContext,
  EstiloSegmentoEditor,
  SegmentoPartidoSeleccion,
} from './types';

export function obtenerRangoValidoEditor(ctx: EditorPopupContext): Range | null {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0) {
    const r = sel.getRangeAt(0);
    if (ctx.editorArea.contains(r.commonAncestorContainer)) {
      ctx.ultimoRangoSeleccion = r.cloneRange();
      return ctx.ultimoRangoSeleccion;
    }
  }
  if (ctx.ultimoRangoSeleccion && ctx.editorArea.contains(ctx.ultimoRangoSeleccion.commonAncestorContainer)) {
    return ctx.ultimoRangoSeleccion;
  }
  return null;
}

export function sincronizarBarraConCursorEditor(ctx: EditorPopupContext): void {
  if (ctx.sincronizandoToolbar) return;
  const r = obtenerRangoValidoEditor(ctx);
  if (!r) return;
  const sp = obtenerSpanActivoDesdeRangoEditor(ctx.editorArea, r);
  if (!sp) return;

  ctx.sincronizandoToolbar = true;
  try {
    const meta = leerMetaDeSpanDOM(sp, ctx.estiloDefaultActual());
    seleccionarFamiliaEnSelect(ctx.selFuente, meta.fuente);
    actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value, ctx.bloquePdf.fuente_sugerida);
    if (document.activeElement !== ctx.inpTamano) {
      ctx.inpTamano.value = Number(meta.tamano).toFixed(1);
    }
    ctx.inpColor.value = meta.color;
    actualizarContrasteBotonColorDOM(ctx.btnColorApply, meta.color);
    ctx.btnBold.classList.toggle('activo', Boolean(meta.negrita));
    ctx.btnItalic.classList.toggle('activo', Boolean(meta.cursiva));
    ctx.btnUnderline.classList.toggle('activo', Boolean(meta.subrayado));
    ctx.editorArea.dataset.fontFamily = meta.fuente;
    ctx.editorArea.dataset.fontSize = String(meta.tamano);
    ctx.editorArea.dataset.fontColor = meta.color;
    actualizarTooltipEditorDOM(ctx, meta);
  } finally {
    ctx.sincronizandoToolbar = false;
  }
}

function aplicarEstiloEnCursorOArea(
  ctx: EditorPopupContext,
  range: Range | null,
  offsets: { start: number; end: number } | null,
  fallback: EstiloSegmentoEditor,
  mutadorFn: (seleccionados: SegmentoPartidoSeleccion[]) => Partial<EstiloSegmentoEditor>
): void {
  const spActivo = obtenerSpanActivoDesdeRangoEditor(ctx.editorArea, range);
  if (spActivo) {
    const metaActual = leerMetaDeSpanDOM(spActivo, fallback);
    const partido: SegmentoPartidoSeleccion = { ...metaActual, texto: spActivo.textContent ?? '', enSeleccion: true };
    aplicarMetaASpanDOM(spActivo, { ...metaActual, ...mutadorFn([partido]) });
    if (offsets) {
      ctx.editorArea.focus();
      ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, offsets.start, offsets.start);
    }
    return;
  }
  const partidoFallback: SegmentoPartidoSeleccion = { ...fallback, texto: '', enSeleccion: true };
  const nuevoMeta = { ...fallback, ...mutadorFn([partidoFallback]), texto: '' };
  renderizarSegmentosEnEditor(ctx.editorArea, [nuevoMeta], nuevoMeta);
}

export function aplicarCambioDeEstiloEditor(
  ctx: EditorPopupContext,
  mutadorFn: (seleccionados: SegmentoPartidoSeleccion[]) => Partial<EstiloSegmentoEditor>
): void {
  const range = obtenerRangoValidoEditor(ctx);
  const fallback = ctx.estiloDefaultActual();
  const offsets = range ? obtenerOffsetsSeleccionEnEditor(ctx.editorArea, range) : null;
  const segmentos = extraerSegmentosPlanos(ctx.editorArea, fallback);

  if (offsets && offsets.end > offsets.start && segmentos.length > 0) {
    const partidos = dividirSegmentosPorSeleccion(segmentos, offsets.start, offsets.end);
    const cambios = mutadorFn(partidos.filter((p) => p.enSeleccion));
    const actualizados = partidos.map((p) => (p.enSeleccion ? { ...p, ...cambios } : p));
    renderizarSegmentosEnEditor(ctx.editorArea, actualizados, { ...fallback, ...cambios });
    ctx.editorArea.focus();
    ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, offsets.start, offsets.end);
  } else {
    aplicarEstiloEnCursorOArea(ctx, range, offsets, fallback, mutadorFn);
  }

  actualizarContrasteEditorDOM(ctx.editorArea, ctx.inpColor.value);
  sincronizarBarraConCursorEditor(ctx);
  ctx.evaluarCambiosPendientes();
}

export function manejarInputAreaEditor(ctx: EditorPopupContext): void {
  const tieneTextoSuelto = Array.from(ctx.editorArea.childNodes).some(
    (n) => n.nodeType === Node.TEXT_NODE && (n.nodeValue || '').length > 0
  );
  if (tieneTextoSuelto || ctx.editorArea.querySelectorAll('.editor-rich-span').length === 0) {
    const r = obtenerRangoValidoEditor(ctx);
    const off = r ? obtenerOffsetsSeleccionEnEditor(ctx.editorArea, r) : null;
    const segs = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
    renderizarSegmentosEnEditor(ctx.editorArea, segs, ctx.estiloDefaultActual());
    if (off) ctx.ultimoRangoSeleccion = restaurarSeleccionPorOffsets(ctx.editorArea, off.start, off.end);
  }
  actualizarContrasteEditorDOM(ctx.editorArea, ctx.inpColor.value);
  ctx.evaluarCambiosPendientes();
}

export function manejarAtajoCtrlEditor(e: KeyboardEvent, ctx: EditorPopupContext): void {
  if (!e.ctrlKey && !e.metaKey) return;
  const mapa: Record<string, HTMLButtonElement> = {
    b: ctx.btnBold,
    i: ctx.btnItalic,
    u: ctx.btnUnderline,
    s: ctx.btnG,
  };
  const targetBtn = mapa[e.key.toLowerCase()] ?? (e.key === 'Enter' ? ctx.btnG : null);
  if (targetBtn) {
    e.preventDefault();
    targetBtn.click();
  }
}
