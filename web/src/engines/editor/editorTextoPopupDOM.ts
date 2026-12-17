import { esPrivacidadActivaEditorLegacy } from '../../core/runtime/editorRuntime';
import { t } from '../../i18n';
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
  ptAPxVisualEditor,
} from './editorTextoPure';
import { extraerSegmentosPlanos } from './editorTextoSegmentosDOM';
import type {
  AlineacionTextoPdf,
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
  alineacion?: AlineacionTextoPdf;
  sangria_primera_linea?: number;
  sangria_francesa?: number;
  escalaCanvas?: number;
  fuente_sugerida?: string | null;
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
  return esPrivacidadActivaEditorLegacy()
    ? ` (${t('editor-pdf-no-instalada', 'No instalada')})`
    : ` (${t('editor-pdf-descargable', 'Descargable')})`;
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
  const txtFuente = t('editor-pdf-tooltip-fuente', 'Fuente');
  const txtTamano = t('editor-pdf-tooltip-tamano', 'Tamaño');
  const txtColor = t('editor-pdf-tooltip-color', 'Color');
  ctx.tooltip.textContent = `${txtFuente}: ${famLimpia}${estadoFuente} | ${txtTamano}: ${Number(m.tamano).toFixed(1)}pt | ${txtColor}: ${normalizarColorHex(m.color).toUpperCase()}${sufFlags}`;
}

function crearSvgIconoLupa(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circle.setAttribute('cx', '11');
  circle.setAttribute('cy', '11');
  circle.setAttribute('r', '8');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', '21');
  line.setAttribute('y1', '21');
  line.setAttribute('x2', '16.65');
  line.setAttribute('y2', '16.65');
  svg.appendChild(circle);
  svg.appendChild(line);
  return svg;
}

function crearControlesFormatoBarra(
  primero: Partial<SegmentoTextoEditor>,
  metaInicial: MetaInicialEditor
): {
  selFuente: HTMLSelectElement;
  btnBuscarFuente: HTMLButtonElement;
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
  selFuente.title = t('editor-pdf-familia-tipografica', 'Familia tipográfica');
  selFuente.style.maxWidth = '175px';

  const btnBuscarFuente = document.createElement('button');
  btnBuscarFuente.type = 'button';
  btnBuscarFuente.className = 'editor-font-search-btn';
  const tituloBuscar = t('editor-pdf-buscar-tipografias-title', 'Buscar tipografías en Google Fonts');
  btnBuscarFuente.title = tituloBuscar;
  btnBuscarFuente.setAttribute('aria-label', tituloBuscar);
  btnBuscarFuente.appendChild(crearSvgIconoLupa());
  btnBuscarFuente.onmousedown = (e) => e.preventDefault();

  const btnDescargarFuente = document.createElement('button');
  btnDescargarFuente.type = 'button';
  btnDescargarFuente.className = 'editor-font-download-btn';
  btnDescargarFuente.title = t('editor-pdf-descargar-instalar-title', 'Descargar e instalar esta familia tipográfica');
  btnDescargarFuente.onmousedown = (e) => e.preventDefault();

  const familiasEnBloque = [metaInicial.familiaInicial, ...metaInicial.spansIniciales.map((s) => s.fuente)];
  poblarSelectFuentesEditor(selFuente, familiasEnBloque, primero.fuente || metaInicial.familiaInicial);
  actualizarBotonDescargaFuenteEditor(btnDescargarFuente, selFuente.value, metaInicial.fuente_sugerida);

  const inpTamano = document.createElement('input');
  inpTamano.type = 'number';
  inpTamano.className = 'editor-font-size';
  inpTamano.value = Number(primero.tamano || metaInicial.tamanoInicial).toFixed(1);
  inpTamano.min = '4';
  inpTamano.max = '72';
  inpTamano.step = '0.5';
  inpTamano.style.width = '55px';
  inpTamano.title = t('editor-pdf-tamano-pt', 'Tamaño (pt)');

  const inpColor = document.createElement('input');
  inpColor.type = 'color';
  inpColor.className = 'editor-font-color';
  inpColor.value = primero.color || metaInicial.colorInicial;
  inpColor.title = t('editor-pdf-color-fuente', 'Color de fuente');

  const btnColorApply = document.createElement('button');
  btnColorApply.type = 'button';
  btnColorApply.className = 'editor-format-btn color-apply';
  btnColorApply.textContent = 'A';
  btnColorApply.title = t('editor-pdf-aplicar-color-title', 'Aplicar color a selección o span activo');
  Object.assign(btnColorApply.style, {
    fontSize: '11px', fontWeight: '700', width: '28px', height: '24px', borderRadius: '3px', cursor: 'pointer',
  });
  btnColorApply.onmousedown = (e) => e.preventDefault();
  actualizarContrasteBotonColorDOM(btnColorApply, inpColor.value);

  const btnBold = crearBotonFormatoEditor('B', 'bold', t('editor-pdf-negrita-atajo', 'Negrita (Ctrl+B)'), Boolean(primero.negrita));
  const btnItalic = crearBotonFormatoEditor('I', 'italic', t('editor-pdf-cursiva-atajo', 'Cursiva (Ctrl+I)'), Boolean(primero.cursiva));
  const btnUnderline = crearBotonFormatoEditor('U', 'underline', t('editor-pdf-subrayado-atajo', 'Subrayado (Ctrl+U)'), Boolean(primero.subrayado));
  for (const b of [btnBold, btnItalic, btnUnderline]) {
    b.onmousedown = (e) => e.preventDefault();
  }

  return {
    selFuente, btnBuscarFuente, btnDescargarFuente, inpTamano, inpColor, btnColorApply,
    btnBold, btnItalic, btnUnderline, familiasEnBloque,
  };
}

function crearBotonesAccionPopup(): { btnG: HTMLButtonElement; btnCancel: HTMLButtonElement } {
  const btnG = document.createElement('button');
  btnG.type = 'button';
  btnG.className = 'btn-guardar';
  btnG.textContent = t('editor-pdf-btn-guardar', 'Guardar');
  btnG.style.marginLeft = 'auto';

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn-cancelar';
  btnCancel.textContent = t('editor-pdf-btn-cancelar', 'Cancelar');
  btnCancel.style.marginLeft = '4px';
  btnCancel.style.display = 'none';
  return { btnG, btnCancel };
}

function crearResizeHandlePopup(): HTMLDivElement {
  const resizeHandle = document.createElement('div');
  resizeHandle.className = 'editor-resize-handle';
  resizeHandle.title = t('editor-pdf-resize-handle-title', 'Arrastrar para agrandar o minimizar el cuadro');
  Object.assign(resizeHandle.style, {
    position: 'absolute',
    right: '0',
    bottom: '0',
    width: '16px',
    height: '16px',
    cursor: 'nwse-resize',
    zIndex: '2',
    background: 'linear-gradient(135deg, transparent 50%, var(--ui-border-strong, #8b949e) 50%)',
  });
  return resizeHandle;
}

function aplicarEstilosLayoutAreaEditor(
  editorArea: HTMLDivElement,
  metaInicial: MetaInicialEditor
): void {
  if (metaInicial.alineacion) {
    editorArea.style.textAlign = metaInicial.alineacion;
  }
  const escala = metaInicial.escalaCanvas || 96 / 72;
  editorArea.dataset.escalaCanvas = String(escala);

  const sangria = metaInicial.sangria_primera_linea;
  const sangriaFrancesa = metaInicial.sangria_francesa;
  if (typeof sangriaFrancesa === 'number' && Number.isFinite(sangriaFrancesa) && sangriaFrancesa > 0) {
    const sangriaPx = ptAPxVisualEditor(sangriaFrancesa, escala);
    editorArea.style.paddingLeft = `${Math.round(10 + sangriaPx)}px`;
    editorArea.style.textIndent = `-${Math.round(sangriaPx)}px`;
  } else if (typeof sangria === 'number' && Number.isFinite(sangria) && sangria > 0) {
    const sangriaPx = ptAPxVisualEditor(sangria, escala);
    editorArea.style.textIndent = `${sangriaPx}px`;
  }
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
    minWidth: '220px',
    minHeight: '90px',
    maxWidth: `${containerRect.width - 20}px`,
    maxHeight: `${containerRect.height - 20}px`,
    resize: 'none',
  });

  const barra = document.createElement('div');
  barra.className = 'barra-superior';
  const handle = document.createElement('div');
  handle.className = 'drag-handle';
  handle.title = t('editor-pdf-drag-handle-title', 'Arrastrar para mover');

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
    controles.btnBuscarFuente,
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
    flex: '1', minHeight: '0px', padding: '10px', lineHeight: '1.5', overflow: 'auto',
    outline: 'none', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
  });
  aplicarEstilosLayoutAreaEditor(editorArea, metaInicial);
  editorArea.dataset.fontFamily = controles.selFuente.value;
  editorArea.dataset.fontSize = controles.inpTamano.value;
  editorArea.dataset.fontColor = controles.inpColor.value;

  const tooltip = document.createElement('div');
  tooltip.className = 'editor-tooltip';
  const resizeHandle = crearResizeHandlePopup();

  editor.replaceChildren(barra, editorArea, tooltip, resizeHandle);

  return {
    editor,
    handle,
    ...controles,
    btnG,
    btnCancel,
    editorArea,
    tooltip,
    resizeHandle,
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

function esNumeroFinito(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function esNumeroFinitoNoNegativo(val: unknown): val is number {
  return esNumeroFinito(val) && val >= 0;
}

function construirMetaParrafoGuardar(bloque: BloqueTextoPdf): Record<string, unknown> {
  const extra: Record<string, unknown> = {};
  if (bloque.es_parrafo !== undefined) extra.es_parrafo = Boolean(bloque.es_parrafo);
  if (esNumeroFinito(bloque.interlineado)) extra.interlineado = bloque.interlineado;
  if (esNumeroFinitoNoNegativo(bloque.sangria_primera_linea)) {
    extra.sangria_primera_linea = bloque.sangria_primera_linea;
  }
  if (esNumeroFinitoNoNegativo(bloque.sangria_francesa) && bloque.sangria_francesa > 0) {
    extra.sangria_francesa = bloque.sangria_francesa;
  }
  if (bloque.alineacion) extra.alineacion = bloque.alineacion;
  if (Array.isArray(bloque.lineas) && bloque.lineas.length > 0) {
    extra.lineas_originales = bloque.lineas.map((l) => ({ id: l.id, bbox: l.bbox }));
  }
  return extra;
}

function resolverBboxGuardar(
  bloque: BloqueTextoPdf,
  cajaRedimensionada: boolean,
  rectNewVisual: RectVisualEditor,
  pdfRectFromCanvas: (rectVisual: RectVisualEditor) => PdfBBox
): PdfBBox {
  if (bloque.es_parrafo && !cajaRedimensionada) return bloque.bbox;
  const pdfRect = pdfRectFromCanvas(rectNewVisual);
  if (bloque.es_parrafo) {
    const wPdf = Math.max(48, pdfRect[2] - pdfRect[0]);
    const hPdf = Math.max(12, pdfRect[3] - pdfRect[1]);
    return [bloque.bbox[0], bloque.bbox[1], bloque.bbox[0] + wPdf, bloque.bbox[1] + hPdf];
  }
  return pdfRect;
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
  const cajaRedimensionada = Boolean(ctx.cajaRedimensionada);

  return {
    id: bloque.id,
    bbox: resolverBboxGuardar(bloque, cajaRedimensionada, rectNewVisual, pdfRectFromCanvas),
    bbox_original: bloque.bbox,
    texto: planos.map((s) => s.texto).join(''),
    fuente: spanDom.fuente || ctx.selFuente.value,
    flags,
    negrita: Boolean(spanDom.negrita),
    cursiva: Boolean(spanDom.cursiva),
    tamano: Number(spanDom.tamano) || leerPxEstilo(ctx.inpTamano.value, 12),
    color: hexToRgbPdf(spanDom.color || ctx.inpColor.value),
    spans: spansSerializados,
    caja_redimensionada: cajaRedimensionada,
    ...construirMetaParrafoGuardar(bloque),
  };
}
