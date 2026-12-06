import {
  descargarFuenteEditorEel,
  esPrivacidadActivaEditorLegacy,
  leerCatalogoFuentesEditorLegacy,
  liraAlertEditorLegacy,
  listarFuentesEditorEel,
  mostrarToastEditorLegacy,
  notificarBloqueoPrivacidadEditorLegacy,
} from '../../compat/editorLegacyHelpers';
import { sincronizarEstadoEditorLegacy } from '../../compat/tutorialBridge';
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
    sincronizarEstadoEditorLegacy({ catalogoFuentesEditor: lista });
    return lista;
  }

  if (actual.length === 0) {
    const copia = FUENTES_FALLBACK.map((f) => ({ ...f }));
    sincronizarEstadoEditorLegacy({ catalogoFuentesEditor: copia });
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
    grupos.push(crearOptGroup('Detectadas en PDF', extras.map((f) => ({ value: f, text: `${f} (En PDF)` }))));
  }
  const instaladas = catalogo.filter((f) => f.instalada);
  if (instaladas.length > 0) {
    grupos.push(crearOptGroup('Instaladas (Sistema / Local)', instaladas.map((f) => ({ value: f.familia, text: f.familia }))));
  }
  const descargables = catalogo.filter((f) => !f.instalada && f.descargable);
  if (descargables.length > 0) {
    grupos.push(crearOptGroup('Descargables (Catálogo)', descargables.map((f) => ({ value: f.familia, text: `⬇ ${f.familia}` }))));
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
    let grpPdf = selFuente.querySelector('optgroup[label="Detectadas en PDF"]') as HTMLOptGroupElement | null;
    if (!grpPdf) {
      grpPdf = crearOptGroup('Detectadas en PDF', []);
      selFuente.insertBefore(grpPdf, selFuente.firstChild);
    }
    const opt = document.createElement('option');
    opt.value = limpia;
    opt.textContent = `${limpia} (En PDF)`;
    grpPdf.appendChild(opt);
    match = opt;
  }
  if (match) {
    selFuente.value = match.value;
    return match.value;
  }
  return selFuente.value || 'Helvetica';
}

export function actualizarBotonDescargaFuenteEditor(
  btnDescargar: HTMLButtonElement,
  familiaSeleccionada: string
): void {
  const info = buscarInfoFuenteCatalogo(familiaSeleccionada);
  if (esPrivacidadActivaEditorLegacy()) {
    btnDescargar.style.display = 'none';
    btnDescargar.disabled = true;
    return;
  }
  if (info && !info.instalada && info.descargable) {
    btnDescargar.style.display = 'inline-flex';
    btnDescargar.disabled = false;
    btnDescargar.textContent = `⬇ Instalar ${info.familia}`;
  } else {
    btnDescargar.style.display = 'none';
    btnDescargar.disabled = true;
  }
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
  const fam = limpiarNombreFuenteJS(ctx.selFuente.value);
  if (!fam) return;

  ctx.btnDescargarFuente.disabled = true;
  ctx.btnDescargarFuente.textContent = '⏳ Descargando...';
  const res = await descargarFuenteEditorEel(fam);
  if (res?.success) {
    await cargarCatalogoFuentesEditor(true);
    const segs = extraerSegmentosPlanos(ctx.editorArea, ctx.estiloDefaultActual());
    const fams = [fam, ...ctx.familiasEnBloque, ...segs.map((s) => s.fuente)];
    poblarSelectFuentesEditor(ctx.selFuente, fams, res.familia || fam);
    onActualizado();
    mostrarToastEditorLegacy(`Tipografía "${res.familia || fam}" instalada.`);
    return;
  }
  const msg = res?.error || 'No se pudo descargar la tipografía.';
  await liraAlertEditorLegacy(msg, 'advertencia');
  onActualizado();
}
