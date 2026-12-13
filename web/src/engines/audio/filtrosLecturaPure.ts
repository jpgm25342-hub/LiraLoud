export interface FlagsMascaraParentesis {
  saltarUrls?: boolean;
  saltarParen?: boolean;
  saltarCorch?: boolean;
  saltarLlaves?: boolean;
  saltarBarras?: boolean;
  saltarSup?: boolean;
  saltarSub?: boolean;
}

export interface PalabraMascaraInput {
  texto: string;
  yaLeida?: boolean;
  bbox?: [number, number, number, number];
  _cjkSlice?: { startFrac: number; endFrac: number };
}

export interface ResultadoMascaraParentesis {
  listaVisual: PalabraMascaraInput[];
  textoClean: string;
}

export interface ReglaModalEsc {
  id: string;
  fn: string;
  modo: 'visible' | 'flex';
  fallbackOcultar?: boolean;
  log?: string;
}

interface NivelesBloqueMascara {
  paren: number;
  corch: number;
  llaves: number;
}

const REGEX_URL = /https?:\/\/\S+|www\.\S+|\b\w+\.(?:com|org|net|edu|gov|mx)\b/i;
const REGEX_CONTENIDO = /[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ⁰¹²³⁴⁵⁶⁷⁸⁹]/;

export const MODALES_CIERRE_ESC: ReadonlyArray<ReglaModalEsc> = [
  { id: 'modal-creditos', fn: 'cerrarModalCreditos', modo: 'visible' },
  { id: 'modal-ver-captura', fn: 'cerrarModalVerCaptura', modo: 'visible' },
  { id: 'modal-guardar-captura', fn: 'cerrarModalGuardarCaptura', modo: 'visible' },
  { id: 'modal-ocr-rango', fn: 'cerrarModalRangoOCR', modo: 'visible' },
  { id: 'modal-ocr-decision', fn: 'cerrarModalOCRDecision', modo: 'visible' },
  { id: 'modal-ocr-progreso', fn: 'cancelarBatchOCRYLeer', modo: 'visible' },
  { id: 'modal-tienda-ollama', fn: 'cerrarTiendaOllama', modo: 'visible', fallbackOcultar: true },
  { id: 'modal-tienda-voces', fn: 'cerrarTiendaVoces', modo: 'visible', fallbackOcultar: true },
  { id: 'modal-subrayados', fn: 'cerrarPanelSubrayados', modo: 'visible' },
  { id: 'panel-busqueda', fn: 'cerrarBuscadorPDF', modo: 'visible' },
  { id: 'modal-teatro', fn: 'cerrarTeatro', modo: 'flex', log: '[UI] Modo Teatro cerrado vía ESC' },
  { id: 'modal-diccionario', fn: 'cerrarDiccionario', modo: 'flex', log: '[UI] Diccionario cerrado vía ESC' },
  { id: 'modalConfig', fn: 'cerrarConfiguracion', modo: 'flex', log: '[UI] Configuración cerrada vía ESC' },
  { id: 'modal-descarga', fn: 'cerrarModalDescarga', modo: 'flex', log: '[UI] Descarga cerrada vía ESC' },
  { id: 'modal-ia', fn: 'cerrarModalIA', modo: 'flex', log: '[UI] LiraAI cerrado vía ESC' },
  { id: 'panel-nota-rapida', fn: 'cerrarPanelNotaRapida', modo: 'flex' },
  { id: 'modal-notas', fn: 'cerrarModalNotas', modo: 'flex' },
];

export function normalizarVolumenPorcentaje(val: number | string): { porcentaje: number; ganancia: number } {
  const parsed = Number.parseInt(String(val), 10);
  const porcentaje = Number.isNaN(parsed) ? 100 : parsed;
  return { porcentaje, ganancia: porcentaje / 100 };
}

function contarCoincidencias(texto: string, regex: RegExp): number {
  return (texto.match(regex) || []).length;
}

function abrirBloquesEnTexto(niveles: NivelesBloqueMascara, txtRaw: string, flags: FlagsMascaraParentesis): void {
  if (flags.saltarParen) niveles.paren += contarCoincidencias(txtRaw, /\(/g);
  if (flags.saltarCorch) niveles.corch += contarCoincidencias(txtRaw, /\[/g);
  if (flags.saltarLlaves) niveles.llaves += contarCoincidencias(txtRaw, /\{/g);
}

function cerrarBloquesEnTexto(niveles: NivelesBloqueMascara, txtRaw: string, flags: FlagsMascaraParentesis): void {
  if (flags.saltarParen) niveles.paren = Math.max(0, niveles.paren - contarCoincidencias(txtRaw, /\)/g));
  if (flags.saltarCorch) niveles.corch = Math.max(0, niveles.corch - contarCoincidencias(txtRaw, /\]/g));
  if (flags.saltarLlaves) niveles.llaves = Math.max(0, niveles.llaves - contarCoincidencias(txtRaw, /\}/g));
}

function limpiarPalabraMascaraAudio(txtRaw: string, flags: FlagsMascaraParentesis): string {
  let pAudio = txtRaw;
  if (flags.saltarSup) pAudio = pAudio.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, '').replace(/\[\d{1,3}\]/g, '');
  if (flags.saltarSub) pAudio = pAudio.replace(/[₀₁₂₃₄₅₆₇₈₉]+/g, '');
  if (flags.saltarBarras) pAudio = pAudio.split('/').join(' ').split('\\').join(' ');
  return pAudio;
}

function debeIgnorarPalabra(txtRaw: string, niveles: NivelesBloqueMascara, flags: FlagsMascaraParentesis): boolean {
  const enBloque = niveles.paren > 0 || niveles.corch > 0 || niveles.llaves > 0;
  const esLink = Boolean(flags.saltarUrls) && REGEX_URL.test(txtRaw);
  return enBloque || esLink;
}

function tieneContenidoAudible(pAudio: string): boolean {
  return REGEX_CONTENIDO.test(pAudio) || pAudio.includes('punto');
}

function procesarPalabraMascara(
  p: PalabraMascaraInput,
  niveles: NivelesBloqueMascara,
  flags: FlagsMascaraParentesis
): string | null {
  const txtRaw = p.texto.trim();
  if (!txtRaw) return null;

  abrirBloquesEnTexto(niveles, txtRaw, flags);
  const pAudio = debeIgnorarPalabra(txtRaw, niveles, flags) ? null : limpiarPalabraMascaraAudio(txtRaw, flags);
  cerrarBloquesEnTexto(niveles, txtRaw, flags);

  if (pAudio !== null && tieneContenidoAudible(pAudio)) return pAudio;
  p.yaLeida = true;
  return null;
}

export function aplicarMascaraParentesisPure(
  listaOriginalPalabras: PalabraMascaraInput[] | null | undefined,
  flags: FlagsMascaraParentesis
): ResultadoMascaraParentesis {
  if (!listaOriginalPalabras) return { listaVisual: [], textoClean: '' };

  const niveles: NivelesBloqueMascara = { paren: 0, corch: 0, llaves: 0 };
  const listaFiltrada: PalabraMascaraInput[] = [];
  let textoParaAudio = '';

  for (const p of listaOriginalPalabras) {
    const pAudio = procesarPalabraMascara(p, niveles, flags);
    if (pAudio !== null) {
      listaFiltrada.push(p);
      textoParaAudio += `${pAudio} `;
    }
  }

  return { listaVisual: listaFiltrada, textoClean: textoParaAudio.trim() };
}
