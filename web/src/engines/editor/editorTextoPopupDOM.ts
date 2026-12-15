import { esPrivacidadActivaEditorLegacy } from '../../core/runtime/editorRuntime';
import type { PdfBBox } from '../../types/bridge';
import {
  actualizarBotonDescargaFuenteEditor,
  buscarInfoFuenteCatalogo,
  poblarSelectFuentesEditor,
} from './editorTextoFuentes';
import {
  calcularContrasteBotonColor,
  calcularContrasteEditor,
  limpiarNombreFuenteJS,
  normalizarColorHex,
} from './editorTextoPure';
import { extraerSegmentosPlanos } from './editorTextoSegmentosDOM';
import type {
  BloqueTextoPdf,
  EditorPopupContext,
  EditorPopupDOMRefs,
  EstiloSegmentoEditor,
  RectVisualEditor,
  SegmentoTextoEditor,
} from './types';

export interface MetaInicialEditor {
  familiaInicial: string;
  tamanoInicial: number;
  colorInicial: string;
  spansIniciales: SegmentoTextoEditor[];
}

export function crearBotonFormatoEditor(
  texto: string,
  clase: string,
  titulo: string,
  activo: boolean
): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `editor-format-btn ${clase}${activo ? ' activo' : ''}`;
  btn.textContent = texto;
  btn.title = titulo;
  Object.assign(btn.style, {
    fontWeight: clase === 'bold' ? 'bold' : 'normal',
    fontStyle: clase === 'italic' ? 'italic' : 'normal',
    textDecoration: clase === 'underline' ? 'underline' : 'none',
    width: '28px',
    height: '24px',
    fontSize: '11px',
    padding: '0',
    background: 'var(--ui-elevated)',
    border: '1px solid var(--ui-border)',
    borderRadius: '3px',
    color: 'var(--ui-ink)',
    cursor: 'pointer',
  });
  return btn;
}

export function actualizarContrasteBotonColorDOM(
  btnColorApply: HTMLButtonElement,
  hexColor: string
): void {
  const estilo = calcularContrasteBotonColor(hexColor);
  btnColorApply.style.background = estilo.background;
  btnColorApply.style.color = estilo.color;
  btnColorApply.style.borderColor = estilo.borderColor;
  btnColorApply.style.textShadow = estilo.textShadow;
}

export function actualizarContrasteEditorDOM(
  editorArea: HTMLElement,
  colorFallback = '#000000'
): void {
  const spans = Array.from(editorArea.querySelectorAll('.editor-rich-span')) as HTMLElement[];
  const colores: string[] = [];
  for (const sp of spans) {
    if ((sp.textContent || '').replace(/\u200B/g, '').trim().length > 0) {
      colores.push(normalizarColorHex(sp.dataset.color || sp.style.color || colorFallback));
    }
  }
  const fallback = normalizarColorHex(editorArea.dataset.fontColor || colorFallback);
  const contraste = calcularContrasteEditor(colores, fallback);
  editorArea.style.background = contraste.background;
  editorArea.style.caretColor = contraste.caretColor;
}

function resolverEstadoFuenteTooltip(familia: string): string {
  const info = buscarInfoFuenteCatalogo(familia);
  if (!info || info.instalada) return '';
  return esPrivacidadActivaEditorLegacy() ? ' (No instalada)' : ' (Descargable)';
}

export function actualizarTooltipEditorDOM(
  ctx: EditorPopupContext,
  metaOverride: EstiloSegmentoEditor | null = null
): void {
  const m = metaOverride || ctx.estiloDefaultActual();
  const famLimpia = limpiarNombreFuenteJS(m.fuente || ctx.selFuente.value || ctx.familiaInicial);
  const estadoFuente = resolverEstadoFuenteTooltip(famLimpia);
  const flagsTxt = [m.negrita ? 'B' : '', m.cursiva ? 'I' : '', m.subrayado ? 'U' : '']
    .filter(Boolean)
    .join(' ');
  const sufFlags = flagsTxt ? ` | ${flagsTxt}` : '';
  ctx.tooltip.textContent = `Fuente: ${famLimpia}${estadoFuente} | Tamaño: ${Number(m.tamano).toFixed(1)}pt | Color: ${normalizarColorHex(m.color).toUpperCase()}${sufFlags}`;
}

function crearControlesFormatoBarra(
  primero: Partial<SegmentoTextoEditor>,
  metaInicial: MetaInicialEditor
): {
  selFuente: HTMLSelectElement;
  btnDescargarFuente: HTMLButtonElement;
  inpTamano: HTMLInputElement;
  inpColor: HTMLInputElement;
  btnColorApply: HTMLButtonElement;
  btnBold: HTMLButtonElement;
  btnItalic: HTMLButtonElement;
  btnUnderline: HTMLButtonElement;
  familiasEnBloque: string[];
} {
  const selFuente = document.createElement('select');
  selFuente.className = 'editor-font-family';
  selFuente.title = 'Familia tipográfica';
  selFuente.style.maxWidth = '175px';

  const btnDescargarFuente = document.createElement('button');
  btnDescargarFuente.type = 'button';
  btnDescargarFuente.className = 'editor-font-download-btn';
  btnDescargarFuente.title = 'Descargar e instalar esta familia tipográfica';
  btnDescargarFuente.textContent = '⬇ Instalar';
  btnDescargarFuente.onmousedown = (e) => e.preventDefault();

  const familiasEnBloque = [metaInicial.familiaInicial, ...metaInicial.spansIniciales.map((s) => s.fuente)];
  poblarSelectFuentesEditor(selFuente, familiasEnBloque, primero.fuente || metaInicial.familiaInicial);
  actualizarBotonDescargaFuenteEditor(btnDescargarFuente, selFuente.value);

  const inpTamano = document.createElement('input');
  inpTamano.type = 'number';
  inpTamano.className = 'editor-font-size';
  inpTamano.value = Number(primero.tamano || metaInicial.tamanoInicial).toFixed(1);
  inpTamano.min = '4';
  inpTamano.max = '72';
  inpTamano.step = '0.5';
  inpTamano.style.width = '55px';
  inpTamano.title = 'Tamaño (pt)';

  const inpColor = document.createElement('input');
  inpColor.type = 'color';
  inpColor.className = 'editor-font-color';
  inpColor.value = primero.color || metaInicial.colorInicial;
  inpColor.title = 'Color de fuente';

  const btnColorApply = document.createElement('button');
  btnColorApply.type = 'button';
  btnColorApply.className = 'editor-format-btn color-apply';
  btnColorApply.textContent = 'A';
  btnColorApply.title = 'Aplicar color a selección o span activo';
  Object.assign(btnColorApply.style, {
    fontSize: '11px', fontWeight: '700', width: '28px', height: '24px', borderRadius: '3px', cursor: 'pointer',
  });
  btnColorApply.onmousedown = (e) => e.preventDefault();
  actualizarContrasteBotonColorDOM(btnColorApply, inpColor.value);

  const btnBold = crearBotonFormatoEditor('B', 'bold', 'Negrita (Ctrl+B)', Boolean(primero.negrita));
  const btnItalic = crearBotonFormatoEditor('I', 'italic', 'Cursiva (Ctrl+I)', Boolean(primero.cursiva));
  const btnUnderline = crearBotonFormatoEditor('U', 'underline', 'Subrayado (Ctrl+U)', Boolean(primero.subrayado));
  for (const b of [btnBold, btnItalic, btnUnderline]) {
    b.onmousedown = (e) => e.preventDefault();
  }

  return {
    selFuente, btnDescargarFuente, inpTamano, inpColor, btnColorApply,
    btnBold, btnItalic, btnUnderline, familiasEnBloque,
  };
}

function crearBotonesAccionPopup(): { btnG: HTMLButtonElement; btnCancel: HTMLButtonElement } {
  const btnG = document.createElement('button');
  btnG.type = 'button';
  btnG.className = 'btn-guardar';
  btnG.textContent = 'Guardar';
  btnG.style.marginLeft = 'auto';

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn-cancelar';
  btnCancel.textContent = 'Cancelar';
  Object.assign(btnCancel.style, {
    marginLeft: '4px',
    background: 'var(--ui-danger)',
    border: '1px solid var(--ui-danger)',
    color: 'var(--ui-control-ink)',
    borderRadius: '4px',
    padding: '2px 10px',
    fontSize: '11px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'none',
  });
  return { btnG, btnCancel };
}

export function crearDOMPopupEditorTexto(
  rectVisual: RectVisualEditor,
  metaInicial: MetaInicialEditor
): EditorPopupDOMRefs {
  const primero: Partial<SegmentoTextoEditor> = metaInicial.spansIniciales[0] ?? {};
  const containerRect = document.getElementById('visor-container')?.getBoundingClientRect()
    ?? { width: 900, height: 600 };

  const editor = document.createElement('div');
  editor.id = 'lira-editor-popup';
  editor.className = 'editor-wrapper';
  Object.assign(editor.style, {
    left: `${Math.min(rectVisual.x, containerRect.width - 620)}px`,
    top: `${Math.max(10, rectVisual.y - 36)}px`,
    width: `${Math.max(620, rectVisual.w + 24)}px`,
    height: `${Math.max(200, rectVisual.h + 64)}px`,
    maxWidth: `${containerRect.width - 20}px`,
    maxHeight: `${containerRect.height - 20}px`,
  });

  const barra = document.createElement('div');
  barra.className = 'barra-superior';
  const handle = document.createElement('div');
  handle.className = 'drag-handle';
  handle.title = 'Arrastrar para mover';

  const toolbar = document.createElement('div');
  toolbar.className = 'editor-toolbar';
  Object.assign(toolbar.style, {
    display: 'flex', gap: '4px', flexWrap: 'wrap', padding: '4px 6px',
    background: 'var(--ui-card)', borderBottom: '1px solid var(--ui-divider)', flexShrink: '0',
  });

  const controles = crearControlesFormatoBarra(primero, metaInicial);
  const { btnG, btnCancel } = crearBotonesAccionPopup();

  toolbar.replaceChildren(
    controles.selFuente,
    controles.btnDescargarFuente,
    controles.inpTamano,
    controles.inpColor,
    controles.btnColorApply,
    controles.btnBold,
    controles.btnItalic,
    controles.btnUnderline
  );
  barra.replaceChildren(handle, toolbar, btnG, btnCancel);

  const editorArea = document.createElement('div');
  editorArea.id = 'editor-contenteditable';
  editorArea.className = 'editor-contenteditable';
  editorArea.contentEditable = 'true';
  editorArea.spellcheck = false;
  Object.assign(editorArea.style, {
    flex: '1', padding: '10px', lineHeight: '1.5', overflow: 'auto',
    outline: 'none', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
  });
  editorArea.dataset.fontFamily = controles.selFuente.value;
  editorArea.dataset.fontSize = controles.inpTamano.value;
  editorArea.dataset.fontColor = controles.inpColor.value;

  const tooltip = document.createElement('div');
  tooltip.className = 'editor-tooltip';

  editor.replaceChildren(barra, editorArea, tooltip);

  return {
    editor,
    handle,
    ...controles,
    btnG,
    btnCancel,
    editorArea,
    tooltip,
  };
}

function leerPxEstilo(valor: string, fallback: number): number {
  return Number.parseFloat(valor) || fallback;
}

function serializarSpanGuardar(
  seg: SegmentoTextoEditor,
  fallbackTamano: number
): Record<string, unknown> {
  return {
    texto: seg.texto,
    fuente: seg.fuente,
    fuente_limpia: seg.fuente,
    tamano: Number(seg.tamano) || fallbackTamano,
    color: normalizarColorHex(seg.color),
    negrita: Boolean(seg.negrita),
    cursiva: Boolean(seg.cursiva),
    subrayado: Boolean(seg.subrayado),
  };
}

export function construirPayloadGuardarEditor(
  ctx: EditorPopupContext,
  pdfRectFromCanvas: (rectVisual: RectVisualEditor) => PdfBBox,
  hexToRgbPdf: (hex: string) => [number, number, number]
): Record<string, unknown> {
  const rectNewVisual: RectVisualEditor = {
    x: leerPxEstilo(ctx.editor.style.left, 0),
    y: leerPxEstilo(ctx.editor.style.top, 0) + 32,
    w: leerPxEstilo(ctx.editor.style.width, 0),
    h: leerPxEstilo(ctx.editor.style.height, 32) - 32,
  };
  const fallback = ctx.estiloDefaultActual();
  const planos = extraerSegmentosPlanos(ctx.editorArea, fallback);
  const spansSerializados = planos.map((seg) => serializarSpanGuardar(seg, fallback.tamano));
  const spanDom = planos.find((s) => s.texto.trim().length > 0) ?? fallback;
  const flags = (spanDom.negrita ? 16 : 0) | (spanDom.cursiva ? 2 : 0);
  const bloque: BloqueTextoPdf = ctx.bloquePdf;

  return {
    id: bloque.id,
    bbox: pdfRectFromCanvas(rectNewVisual),
    bbox_original: bloque.bbox,
    texto: planos.map((s) => s.texto).join(''),
    fuente: spanDom.fuente || ctx.selFuente.value,
    flags,
    tamano: Number(spanDom.tamano) || leerPxEstilo(ctx.inpTamano.value, 12),
    color: hexToRgbPdf(spanDom.color || ctx.inpColor.value),
    spans: spansSerializados,
  };
}
