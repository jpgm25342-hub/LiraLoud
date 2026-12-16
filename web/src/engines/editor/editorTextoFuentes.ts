import {
  descargarFuenteEditorEel,
  esPrivacidadActivaEditorLegacy,
  leerCatalogoFuentesEditorLegacy,
  liraAlertEditorLegacy,
  listarFuentesEditorEel,
  mostrarToastEditorLegacy,
  notificarBloqueoPrivacidadEditorLegacy,
  obtenerFuenteLocalCssEel,
  sugerirEquivalenteDescargableEditorEel,
} from '../../core/runtime/editorRuntime';
import {
  sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { t } from '../../i18n';
import {
  abrirModalBuscadorFuentes,
  type ResultadoFuenteModal,
} from './editorTextoBuscadorModal';
import {
  limpiarNombreFuenteJS,
  normalizarClaveFamiliaJS,
} from './editorTextoPure';
import { extraerSegmentosPlanos } from './editorTextoSegmentosDOM';
import type { EditorPopupContext, InfoFuenteCatalogo } from './types';

export {
  aplicarEstilosSpanDOM,
  aplicarMetaASpanDOM,
  crearSpanDOM,
  extraerSegmentosPlanos,
  leerMetaDeSpanDOM,
  obtenerOffsetsSeleccionEnEditor,
  obtenerSpanActivoDesdeRangoEditor,
  renderizarSegmentosEnEditor,
  restaurarSeleccionPorOffsets,
} from './editorTextoSegmentosDOM';

const FUENTES_FALLBACK: ReadonlyArray<InfoFuenteCatalogo> = [
  { familia: 'Arial', clave: 'arial', instalada: true, descargable: false },
  { familia: 'Helvetica', clave: 'helvetica', instalada: true, descargable: false },
  { familia: 'Times New Roman', clave: 'timesnewroman', instalada: true, descargable: false },
  { familia: 'Courier New', clave: 'couriernew', instalada: true, descargable: false },
  { familia: 'Georgia', clave: 'georgia', instalada: true, descargable: false },
  { familia: 'Verdana', clave: 'verdana', instalada: true, descargable: false },
];

const fuentesCssInyectadas = new Set<string>();

function obtenerOrearStyleTagFuentes(): HTMLStyleElement {
  const styleId = 'lira-editor-local-fonts';
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  return styleEl;
}

function formatearReglaFontFace(
  fam: string,
  v: { data_url: string; mime?: string; format?: string; weight?: number | string; style?: string }
): string {
  const hint = `${v.format ?? ''} ${v.mime ?? ''} ${v.data_url ?? ''}`.toLowerCase();
  const fmt = hint.includes('opentype') || hint.includes('font/otf') ? 'opentype' : 'truetype';
  const w = v.weight || 400;
  const s = v.style || 'normal';
  return `@font-face { font-family: '${fam}'; src: url('${v.data_url}') format('${fmt}'); font-weight: ${w}; font-style: ${s}; font-display: swap; }`;
}

export async function inyectarFontFaceLocalEditor(nombreFamilia: string): Promise<void> {
  const clave = normalizarClaveFamiliaJS(nombreFamilia);
  if (!clave || fuentesCssInyectadas.has(clave)) return;

  const res = await obtenerFuenteLocalCssEel(nombreFamilia);
  const vars = res?.variantes;
  if (!res?.success || !Array.isArray(vars) || vars.length === 0) return;

  const famLimpia = limpiarNombreFuenteJS(res.familia || nombreFamilia);
  const reglas = vars.filter((v) => Boolean(v.data_url)).map((v) => formatearReglaFontFace(famLimpia, v));
  if (reglas.length === 0) return;

  const styleEl = obtenerOrearStyleTagFuentes();
  styleEl.textContent = (styleEl.textContent || '') + '\n' + reglas.join('\n');
  fuentesCssInyectadas.add(clave);
}

function normalizarInfoFuente(raw: Record<string, unknown>): InfoFuenteCatalogo {
  const familia = String(raw.familia ?? 'Helvetica');
  return {
    familia,
    clave: String(raw.clave || normalizarClaveFamiliaJS(familia)),
    instalada: Boolean(raw.instalada),
    descargable: Boolean(raw.descargable),
  };
}

export async function cargarCatalogoFuentesEditor(forzar = false): Promise<InfoFuenteCatalogo[]> {
  const actual = leerCatalogoFuentesEditorLegacy();
  if (!forzar && actual.length > 0) return actual;

  const res = await listarFuentesEditorEel();
  if (res?.success && Array.isArray(res.fuentes)) {
    const lista = res.fuentes.map(normalizarInfoFuente);
    sincronizarEstadoEngine({ catalogoFuentesEditor: lista });
    return lista;
  }

  if (actual.length === 0) {
    const copia = FUENTES_FALLBACK.map((f) => ({ ...f }));
    sincronizarEstadoEngine({ catalogoFuentesEditor: copia });
    return copia;
  }
  return actual;
}

export function buscarInfoFuenteCatalogo(nombreFamilia: string): InfoFuenteCatalogo | null {
  const clave = normalizarClaveFamiliaJS(nombreFamilia);
  if (!clave) return null;
  const lista = leerCatalogoFuentesEditorLegacy();
  return lista.find((f) => f.clave === clave || normalizarClaveFamiliaJS(f.familia) === clave) ?? null;
}

function crearOptGroup(label: string, items: Array<{ value: string; text: string }>): HTMLOptGroupElement {
  const grp = document.createElement('optgroup');
  grp.label = label;
  for (const item of items) {
    const opt = document.createElement('option');
    opt.value = item.value;
    opt.textContent = item.text;
    grp.appendChild(opt);
  }
  return grp;
}

function recolectarFamiliasExtra(
  familiasExtra: ReadonlyArray<string>,
  clavesCatalogo: Set<string>
): string[] {
  const unicas: string[] = [];
  const vistas = new Set<string>();
  for (const fam of familiasExtra) {
    const limpia = limpiarNombreFuenteJS(fam);
    const clave = normalizarClaveFamiliaJS(limpia);
    if (limpia && clave && !clavesCatalogo.has(clave) && !vistas.has(clave)) {
      vistas.add(clave);
      unicas.push(limpia);
    }
  }
  return unicas;
}

export function poblarSelectFuentesEditor(
  selFuente: HTMLSelectElement,
  familiasExtra: ReadonlyArray<string> = [],
  seleccionActual = ''
): string {
  const catalogo = leerCatalogoFuentesEditorLegacy();
  const claves = new Set(catalogo.map((f) => f.clave || normalizarClaveFamiliaJS(f.familia)));
  const extras = recolectarFamiliasExtra(familiasExtra, claves);
  const grupos: HTMLOptGroupElement[] = [];

  if (extras.length > 0) {
    grupos.push(crearOptGroup(t('editor-pdf-optgroup-pdf', 'Detectadas en PDF'), extras.map((f) => ({ value: f, text: `${f} (${t('editor-pdf-fuente-en-pdf', 'En PDF')})` }))));
  }
  const instaladas = catalogo.filter((f) => f.instalada);
  if (instaladas.length > 0) {
    grupos.push(crearOptGroup(t('editor-pdf-optgroup-instaladas', 'Instaladas (Sistema / Local)'), instaladas.map((f) => ({ value: f.familia, text: f.familia }))));
  }
  const descargables = catalogo.filter((f) => !f.instalada && f.descargable);
  if (descargables.length > 0) {
    grupos.push(crearOptGroup(t('editor-pdf-optgroup-descargables', 'Descargables (Catálogo)'), descargables.map((f) => ({ value: f.familia, text: `${f.familia} (${t('editor-pdf-fuente-google-fonts', 'Google Fonts')})` }))));
  }
  selFuente.replaceChildren(...grupos);
  return seleccionarFamiliaEnSelect(selFuente, seleccionActual);
}

export function seleccionarFamiliaEnSelect(selFuente: HTMLSelectElement, nombreFamilia: string): string {
  const limpia = limpiarNombreFuenteJS(nombreFamilia || 'Helvetica');
  const claveBuscada = normalizarClaveFamiliaJS(limpia);
  const opciones = Array.from(selFuente.options);
  let match = opciones.find((o) => o.value === limpia)
    ?? opciones.find((o) => normalizarClaveFamiliaJS(o.value) === claveBuscada);

  if (!match && limpia) {
    const labelPdf = t('editor-pdf-optgroup-pdf', 'Detectadas en PDF');
    let grpPdf = selFuente.querySelector(`optgroup[label="${labelPdf}"]`) as HTMLOptGroupElement | null
      ?? selFuente.querySelector('optgroup[label="Detectadas en PDF"]') as HTMLOptGroupElement | null;
    if (!grpPdf) {
      grpPdf = crearOptGroup(labelPdf, []);
      selFuente.insertBefore(grpPdf, selFuente.firstChild);
    }
    const opt = document.createElement('option');
    opt.value = limpia;
    opt.textContent = `${limpia} (${t('editor-pdf-fuente-en-pdf', 'En PDF')})`;
    grpPdf.appendChild(opt);
    match = opt;
  }
  if (match) {
    selFuente.value = match.value;
    return match.value;
  }
  return selFuente.value || 'Helvetica';
}

function crearSvgIconoDescarga(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('editor-btn-icon');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3');
  svg.appendChild(path);
  return svg;
}

export function armarContenidoBotonDescarga(btn: HTMLButtonElement, texto: string, cargando = false): void {
  btn.replaceChildren();
  if (cargando) {
    const spinner = document.createElement('span');
    spinner.className = 'editor-btn-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = texto;
    btn.appendChild(spinner);
    btn.appendChild(label);
    return;
  }
  btn.appendChild(crearSvgIconoDescarga());
  const label = document.createElement('span');
  label.textContent = texto;
  btn.appendChild(label);
}

function mostrarBotonDescarga(btn: HTMLButtonElement, familiaObjetivo: string, texto: string): void {
  btn.style.display = 'inline-flex';
  btn.disabled = false;
  btn.dataset.familiaObjetivo = familiaObjetivo;
  armarContenidoBotonDescarga(btn, texto, false);
}

function resolverDescargaSugerida(
  btnDescargar: HTMLButtonElement,
  familiaSeleccionada: string,
  fuenteSugerida?: string | null
): boolean {
  if (fuenteSugerida) {
    const infoSug = buscarInfoFuenteCatalogo(fuenteSugerida);
    if (infoSug?.instalada) {
      return false;
    }
    const txtSug = t('editor-pdf-instalar-similar', 'Instalar {familia} (similar)', { familia: fuenteSugerida });
    mostrarBotonDescarga(btnDescargar, fuenteSugerida, txtSug);
    return true;
  }
  const fam = limpiarNombreFuenteJS(familiaSeleccionada);
  if (fam && fam !== 'Helvetica' && fam !== 'Arial') {
    const txtBuscar = t('editor-pdf-buscar-instalar-fuente', 'Buscar/Instalar {familia}', { familia: fam });
    mostrarBotonDescarga(btnDescargar, fam, txtBuscar);
    void sugerirEquivalenteDescargableEditorEel(fam).then((res) => {
      if (res?.success && res.sugerencia && !res.instalada) {
        const infoSug = buscarInfoFuenteCatalogo(res.sugerencia.familia);
        if (!infoSug?.instalada) {
          const txtSim = t('editor-pdf-instalar-similar', 'Instalar {familia} (similar)', { familia: res.sugerencia.familia });
          mostrarBotonDescarga(btnDescargar, res.sugerencia.familia, txtSim);
        }
      }
    });
    return true;
  }
  return false;
}

export function actualizarBotonDescargaFuenteEditor(
  btnDescargar: HTMLButtonElement,
  familiaSeleccionada: string,
  fuenteSugerida?: string | null
): void {
  if (esPrivacidadActivaEditorLegacy()) {
    btnDescargar.style.display = 'none';
    btnDescargar.disabled = true;
    return;
  }
  const info = buscarInfoFuenteCatalogo(familiaSeleccionada);
  if (info && !info.instalada && info.descargable) {
    const txtInstalar = t('editor-pdf-instalar-fuente', 'Instalar {familia}', { familia: info.familia });
    mostrarBotonDescarga(btnDescargar, info.familia, txtInstalar);
    return;
  }
  if ((!info || !info.instalada) && resolverDescargaSugerida(btnDescargar, familiaSeleccionada, fuenteSugerida)) {
    return;
  }
  btnDescargar.style.display = 'none';
  btnDescargar.disabled = true;
  delete btnDescargar.dataset.familiaObjetivo;
}

export async function descargarFuenteDesdeEditor(
  ctx: EditorPopupContext,
  onActualizado: () => void
): Promise<void> {
  if (esPrivacidadActivaEditorLegacy()) {
    actualizarBotonDescargaFuenteEditor(ctx.btnDescargarFuente, ctx.selFuente.value);
    notificarBloqueoPrivacidadEditorLegacy('descarga de tipografías');
    return;
  }
  const objetivo = ctx.btnDescargarFuente.dataset.familiaObjetivo || ctx.selFuente.value;
  const fam = limpiarNombreFuenteJS(objetivo);
  if (!fam) return;

  ctx.btnDescargarFuente.disabled = true;
  armarContenidoBotonDescarga(ctx.btnDescargarFuente, t('editor-pdf-descargando', 'Descargando...'), true);
  const res = await descargarFuenteEditorEel(fam);
  if (res?.success) {
    const famInstalada = res.familia || fam;
    await inyectarFontFaceLocalEditor(famInstalada);
    await cargarCatalogoFuentesEditor(true);
    if (ctx.bloquePdf.fuente_sugerida && normalizarClaveFamiliaJS(ctx.bloquePdf.fuente_sugerida) === normalizarClaveFamiliaJS(famInstalada)) {
      ctx.bloquePdf.fuente_sugerida = null;
    }
    const segs = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
    const fams = [famInstalada, ...ctx.familiasEnBloque, ...segs.map((s) => s.fuente)];
    poblarSelectFuentesEditor(ctx.selFuente, fams, famInstalada);
    ctx.selFuente.value = famInstalada;
    ctx.selFuente.dispatchEvent(new Event('change'));
    onActualizado();
    mostrarToastEditorLegacy(t('editor-pdf-fuente-instalada-toast', 'Tipografía "{familia}" instalada.', { familia: famInstalada }));
    return;
  }
  const msg = res?.error || t('editor-pdf-error-descarga', 'No se pudo descargar la tipografía.');
  await liraAlertEditorLegacy(msg, 'advertencia');
  onActualizado();
}

async function aplicarFuenteBuscada(
  ctx: EditorPopupContext,
  elegida: ResultadoFuenteModal,
  onActualizado: () => void
): Promise<void> {
  if (elegida.instalada) {
    await inyectarFontFaceLocalEditor(elegida.familia);
    const segs = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
    const fams = [elegida.familia, ...ctx.familiasEnBloque, ...segs.map((s) => s.fuente)];
    poblarSelectFuentesEditor(ctx.selFuente, fams, elegida.familia);
    ctx.selFuente.value = elegida.familia;
    ctx.selFuente.dispatchEvent(new Event('change'));
    onActualizado();
    return;
  }
  ctx.btnDescargarFuente.dataset.familiaObjetivo = elegida.familia;
  await descargarFuenteDesdeEditor(ctx, () => {
    ctx.selFuente.value = elegida.familia;
    ctx.selFuente.dispatchEvent(new Event('change'));
    onActualizado();
  });
}

export async function abrirBuscadorFuentesEditor(
  ctx: EditorPopupContext,
  onActualizado: () => void
): Promise<void> {
  abrirModalBuscadorFuentes(ctx, async (elegida) => {
    await aplicarFuenteBuscada(ctx, elegida, onActualizado);
  });
}
