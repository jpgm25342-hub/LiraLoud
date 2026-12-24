export interface IdiomaOcrCatalogoItem {
  id: string;
  nombre: string;
  i18nKey: string;
}

export const MENSAJES_ROTATIVOS_OCR: readonly string[] = [
  'Analizando imagen de la página...',
  'Reconociendo caracteres con RapidOCR...',
  'Descifrando maquetación y tipografía...',
  'Detectando orientación y párrafos...',
  '¡Ya casi está listo!...',
  'Alineando cajas de texto y palabras...',
  'Preparando el documento para lectura fluida...',
];

export const IDIOMAS_OCR_CATALOGO: readonly IdiomaOcrCatalogoItem[] = [
  { id: 'latin', nombre: 'Latino (ES, EN, FR, DE, PT...)', i18nKey: 'ocr-lang-latin' },
  { id: 'english', nombre: 'Inglés (EN)', i18nKey: 'ocr-lang-english' },
  { id: 'chinese', nombre: 'Chino / Integrado (ZH)', i18nKey: 'ocr-lang-chinese' },
  { id: 'eslav', nombre: 'Cirílico (RU, UK, BG...)', i18nKey: 'ocr-lang-eslav' },
  { id: 'arabic', nombre: 'Árabe (AR, FA, UR)', i18nKey: 'ocr-lang-arabic' },
  { id: 'hindi', nombre: 'Devanagari (HI, MR, NE)', i18nKey: 'ocr-lang-hindi' },
  { id: 'korean', nombre: 'Coreano (KO)', i18nKey: 'ocr-lang-korean' },
  { id: 'greek', nombre: 'Griego (EL)', i18nKey: 'ocr-lang-greek' },
  { id: 'thai', nombre: 'Tailandés (TH)', i18nKey: 'ocr-lang-thai' },
];

export function etiquetaIdiomaOcr(
  item: IdiomaOcrCatalogoItem,
  traducir: (key: string, fallback: string) => string = (_k, fb) => fb
): string {
  return traducir(item.i18nKey, item.nombre);
}

export function normalizarIdiomaOcr(idioma: string | null | undefined): string {
  if (typeof idioma !== 'string' || !idioma) return 'latin';
  return IDIOMAS_OCR_CATALOGO.some((item) => item.id === idioma) ? idioma : 'latin';
}

function enteroPositivoODefault(valor: number, fallback: number): number {
  if (!Number.isFinite(valor)) return fallback;
  const entero = Math.trunc(valor);
  return entero > 0 ? entero : fallback;
}

function acotarEntero(valor: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, valor));
}

export function calcularPasoRangoOcr(
  valorActual: number,
  delta: number,
  totalPaginas: number
): number {
  const maxPags = enteroPositivoODefault(totalPaginas, 1);
  const base = enteroPositivoODefault(valorActual, 1);
  const paso = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return acotarEntero(base + paso, 1, maxPags);
}

export function normalizarRangoOcr(
  desdeRaw: number,
  hastaRaw: number,
  totalPaginas: number
): { desde: number; hasta: number } {
  const maxPags = enteroPositivoODefault(totalPaginas, 1);
  const desde = acotarEntero(enteroPositivoODefault(desdeRaw, 1), 1, maxPags);
  const hasta = acotarEntero(enteroPositivoODefault(hastaRaw, desde), desde, maxPags);
  return { desde, hasta };
}

export function formatearResumenRangoOcr(desde: number, hasta: number): string {
  const total = Math.max(1, hasta - desde + 1);
  const sufijo = total > 1 ? 's' : '';
  return `Total a procesar: ${total} página${sufijo} (Págs. ${desde} a ${hasta})`;
}

export function resolverTipoDocExtension(tipo?: string): {
  esTemporal: boolean;
  tipoDoc: 'web' | 'texto_escrito' | 'pdf';
} {
  if (tipo === 'web') return { esTemporal: true, tipoDoc: 'web' };
  if (tipo === 'texto_escrito') return { esTemporal: true, tipoDoc: 'texto_escrito' };
  return { esTemporal: false, tipoDoc: 'pdf' };
}
