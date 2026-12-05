import { atom } from 'nanostores';
import {
  leerEstadoVisorPdfLegacy,
  leerNombreLibroActivoLegacy,
} from '../../compat/liraAILegacyHelpers';
import {
  guardarTodosAjustesLegacy,
  leerRutaNotasPersonalizadaLegacy,
} from '../../compat/tutorialBridge';
import type { ColorSubrayadoIA, ConfigFuentesIA } from './types';

export interface ConfigFuentesCalculada {
  pdf: boolean;
  subrayados: boolean;
  notas: boolean;
  subAlcance: 'libro_actual' | 'todos_libros';
  notasAlcance: 'libro_actual' | 'todos_libros';
  coloresSubrayados: Record<ColorSubrayadoIA, boolean>;
  paginasSubrayados: Set<number> | null;
  paginasNotas: Set<number> | null;
  clasifNotas: string;
}

const CLAVES_COLOR_SUBRAYADO: readonly ColorSubrayadoIA[] = [
  'amarillo',
  'verde',
  'cian',
  'magenta',
  'dorado',
  'rojo',
];

const MAPA_COLORES_EXACTOS: Record<string, ColorSubrayadoIA> = {
  '#ffff00': 'amarillo',
  '#ffff33': 'amarillo',
  '#ffeaa7': 'amarillo',
  '#ffd32a': 'amarillo',
  '#00ff00': 'verde',
  '#55efc4': 'verde',
  '#2ed573': 'verde',
  '#27ae60': 'verde',
  '#00ffff': 'cian',
  '#74b9ff': 'cian',
  '#1e90ff': 'cian',
  '#0984e3': 'cian',
  '#00ced1': 'cian',
  '#ff00ff': 'magenta',
  '#fd79a8': 'magenta',
  '#e84393': 'magenta',
  '#ff69b4': 'magenta',
  '#f1c40f': 'dorado',
  '#f39c12': 'dorado',
  '#e67e22': 'dorado',
  '#d4ac0d': 'dorado',
  '#e74c3c': 'rojo',
  '#ff0000': 'rojo',
  '#ff7675': 'rojo',
  '#ff4757': 'rojo',
  '#c0392b': 'rojo',
};

const PALETA_MARCATEXTOS: ReadonlyArray<{
  name: ColorSubrayadoIA;
  r: number;
  g: number;
  b: number;
}> = [
  { name: 'amarillo', r: 255, g: 255, b: 0 },
  { name: 'verde', r: 0, g: 255, b: 0 },
  { name: 'cian', r: 0, g: 255, b: 255 },
  { name: 'magenta', r: 255, g: 0, b: 255 },
  { name: 'dorado', r: 241, g: 196, b: 15 },
  { name: 'rojo', r: 231, g: 76, b: 60 },
];

export const $configFuentesIA = atom<ConfigFuentesIA>({
  pdf: true,
  subrayados: false,
  notas: false,
  subAlcance: 'libro_actual',
  notasAlcance: 'libro_actual',
  coloresSubrayados: {
    amarillo: true,
    verde: true,
    cian: true,
    magenta: true,
    dorado: true,
    rojo: true,
  },
  paginasSubrayadosTexto: '',
  paginasNotasTexto: '',
  clasifNotas: '',
});

export function toggleOpcionesSubrayadosUI(mostrar: boolean): void {
  const box = document.getElementById('ia-sub-opciones-subrayados');
  if (box) box.style.display = mostrar ? 'block' : 'none';
}

export function toggleOpcionesNotasUI(mostrar: boolean): void {
  const box = document.getElementById('ia-sub-opciones-notas');
  if (box) box.style.display = mostrar ? 'block' : 'none';
}

export function seleccionarTodosColoresSubrayados(seleccionar = true): void {
  for (const color of CLAVES_COLOR_SUBRAYADO) {
    const chk = document.getElementById(`chk-ia-sub-${color}`);
    if (chk instanceof HTMLInputElement) chk.checked = seleccionar;
  }
  actualizarEstadoFuentesUI();
  guardarTodosAjustesLegacy();
}

function agregarRangoAPaginaSet(paginas: Set<number>, parte: string): void {
  if (!parte.includes('-')) {
    const num = Number.parseInt(parte.trim(), 10);
    if (!Number.isNaN(num)) paginas.add(num);
    return;
  }
  const [iniRaw, finRaw] = parte.split('-').map((n) => Number.parseInt(n.trim(), 10));
  if (Number.isNaN(iniRaw) || Number.isNaN(finRaw)) return;
  const min = Math.min(iniRaw, finRaw);
  const max = Math.max(iniRaw, finRaw);
  for (let i = min; i <= max; i++) paginas.add(i);
}

export function parsearRangoPaginas(strRango: string): Set<number> | null {
  if (!strRango || !strRango.trim()) return null;
  const paginas = new Set<number>();
  for (const parte of strRango.split(/[,;\s]+/)) {
    if (parte) agregarRangoAPaginaSet(paginas, parte);
  }
  return paginas.size > 0 ? paginas : null;
}

export function clasificarColorHex(hex: string): ColorSubrayadoIA {
  if (!hex) return 'amarillo';
  const norm = hex.toLowerCase().trim();
  if (MAPA_COLORES_EXACTOS[norm]) return MAPA_COLORES_EXACTOS[norm];
  if (!norm.startsWith('#') || norm.length !== 7) return 'amarillo';

  const r = Number.parseInt(norm.substring(1, 3), 16);
  const g = Number.parseInt(norm.substring(3, 5), 16);
  const b = Number.parseInt(norm.substring(5, 7), 16);

  let minD = Infinity;
  let mejor: ColorSubrayadoIA = 'amarillo';
  for (const p of PALETA_MARCATEXTOS) {
    const d = (r - p.r) ** 2 + (g - p.g) ** 2 + (b - p.b) ** 2;
    if (d < minD) {
      minD = d;
      mejor = p.name;
    }
  }
  return mejor;
}

function leerCheckDOM(id: string, defVal: boolean): boolean {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.checked : defVal;
}

function leerValorDOM(id: string, defVal: string): string {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) {
    return el.value;
  }
  if (el instanceof HTMLSelectElement) {
    return el.value || defVal;
  }
  return defVal;
}

export function obtenerConfigFuentesIA(): ConfigFuentesCalculada {
  const actual = $configFuentesIA.get();
  const coloresSubrayados = { ...actual.coloresSubrayados };
  for (const c of CLAVES_COLOR_SUBRAYADO) {
    coloresSubrayados[c] = leerCheckDOM(`chk-ia-sub-${c}`, coloresSubrayados[c]);
  }

  const subAlc = leerValorDOM('sel-ia-sub-alcance', actual.subAlcance);
  const notasAlc = leerValorDOM('sel-ia-notas-alcance', actual.notasAlcance);
  const pagSubTxt = leerValorDOM('txt-ia-sub-paginas', actual.paginasSubrayadosTexto);
  const pagNotasTxt = leerValorDOM('txt-ia-notas-paginas', actual.paginasNotasTexto);
  const clasifNotas = leerValorDOM('txt-ia-notas-clasif', actual.clasifNotas).trim();

  const nextState: ConfigFuentesIA = {
    pdf: leerCheckDOM('chk-ia-fuente-pdf', actual.pdf),
    subrayados: leerCheckDOM('chk-ia-fuente-subrayados', actual.subrayados),
    notas: leerCheckDOM('chk-ia-fuente-notas', actual.notas),
    subAlcance: subAlc === 'todos_libros' ? 'todos_libros' : 'libro_actual',
    notasAlcance: notasAlc === 'todos_libros' ? 'todos_libros' : 'libro_actual',
    coloresSubrayados,
    paginasSubrayadosTexto: pagSubTxt,
    paginasNotasTexto: pagNotasTxt,
    clasifNotas,
  };
  $configFuentesIA.set(nextState);

  return {
    pdf: nextState.pdf,
    subrayados: nextState.subrayados,
    notas: nextState.notas,
    subAlcance: nextState.subAlcance,
    notasAlcance: nextState.notasAlcance,
    coloresSubrayados: nextState.coloresSubrayados,
    paginasSubrayados: parsearRangoPaginas(pagSubTxt),
    paginasNotas: parsearRangoPaginas(pagNotasTxt),
    clasifNotas,
  };
}

function etiquetaAlcanceResumen(
  baseNombre: string,
  alcance: 'libro_actual' | 'todos_libros'
): string {
  return alcance === 'todos_libros' ? `${baseNombre} (Todos libros)` : baseNombre;
}

export function construirTextoResumenFuentesIA(
  config: ConfigFuentesCalculada
): string {
  const partes: string[] = [];
  if (config.pdf) partes.push('PDF');
  if (config.subrayados) partes.push(etiquetaAlcanceResumen('Subrayados', config.subAlcance));
  if (config.notas) partes.push(etiquetaAlcanceResumen('Apuntes', config.notasAlcance));

  const base = partes.length > 0 ? partes.join(' + ') : 'Ninguna (Se usará PDF)';
  const soloAuxiliares = !config.pdf && (config.subrayados || config.notas);
  return soloAuxiliares ? `${base} (Sin PDF)` : base;
}

export function actualizarEstadoFuentesUI(): void {
  const config = obtenerConfigFuentesIA();
  const textoResumen = construirTextoResumenFuentesIA(config);
  const bannerTexto = document.getElementById('ia-fuentes-resumen-texto');
  const badgeChat = document.getElementById('ia-badge-fuentes-activas');

  if (bannerTexto) bannerTexto.innerText = textoResumen;
  if (!badgeChat) return;

  const esc = textoResumen.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  badgeChat.innerHTML = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:middle; margin-right:2px;"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg> Fuentes: ${esc}`;
  badgeChat.style.background = !config.pdf ? '#fef3c7' : '#e0e7ff';
  badgeChat.style.color = !config.pdf ? '#92400e' : '#3730a3';
  badgeChat.style.borderColor = !config.pdf ? '#fde68a' : '#c7d2fe';
}

function formatearSubrayadosParaContexto(
  lista: Array<Record<string, unknown>>,
  subAlcance: 'libro_actual' | 'todos_libros'
): string {
  const textoSubs = lista
    .map((s, idx) => {
      const pagNum = (typeof s.pagina === 'number' ? s.pagina : 0) + 1;
      const infoLibro = typeof s.libro === 'string' && s.libro ? ` | Libro: ${s.libro}` : '';
      return `[Subrayado ${idx + 1}${infoLibro} | Pág. ${pagNum}]: "${String(s.texto || '')}"`;
    })
    .join('\n\n');
  const etiqueta = subAlcance === 'todos_libros' ? 'TODOS LOS LIBROS' : 'ESTE LIBRO';
  return `=== 🖍️ TEXTOS SUBRAYADOS POR EL USUARIO (${etiqueta}: ${lista.length} resaltados) ===\n${textoSubs}`;
}

async function consultarSubrayadosBackend(
  subAlcance: 'libro_actual' | 'todos_libros'
): Promise<Record<string, unknown> | null> {
  if (typeof window === 'undefined' || !window.eel) return null;
  if (
    subAlcance === 'todos_libros' &&
    typeof window.eel.obtener_todos_subrayados_biblioteca === 'function'
  ) {
    const raw = await window.eel.obtener_todos_subrayados_biblioteca()();
    return Array.isArray(raw) ? { success: true, subrayados: raw } : (raw as Record<string, unknown>);
  }
  const { rutaPDFActual } = leerEstadoVisorPdfLegacy();
  if (rutaPDFActual && typeof window.eel.obtener_todos_subrayados === 'function') {
    const raw = await window.eel.obtener_todos_subrayados(rutaPDFActual)();
    return Array.isArray(raw) ? { success: true, subrayados: raw } : (raw as Record<string, unknown>);
  }
  return null;
}

async function obtenerBloqueSubrayados(
  config: ConfigFuentesCalculada
): Promise<string | null> {
  if (!config.subrayados || typeof window === 'undefined') return null;
  try {
    const res = await consultarSubrayadosBackend(config.subAlcance);
    if (!res || !res.success || !Array.isArray(res.subrayados)) return null;

    let lista = res.subrayados as Array<Record<string, unknown>>;
    if (config.paginasSubrayados) {
      const paginasSet = config.paginasSubrayados;
      lista = lista.filter((s) =>
        paginasSet.has((typeof s.pagina === 'number' ? s.pagina : 0) + 1)
      );
    }
    lista = lista.filter((s) => {
      const hex = typeof s.color === 'string' ? s.color : '';
      return config.coloresSubrayados[clasificarColorHex(hex)] !== false;
    });
    return lista.length > 0 ? formatearSubrayadosParaContexto(lista, config.subAlcance) : null;
  } catch (err) {
    console.warn('⚠️ [LiraAI Fuentes] Error obteniendo subrayados:', err);
    return null;
  }
}

function filtrarNotasParaContexto(
  notas: Array<Record<string, unknown>>,
  config: ConfigFuentesCalculada
): Array<Record<string, unknown>> {
  let lista = notas;
  if (config.paginasNotas) {
    const setNotas = config.paginasNotas;
    lista = lista.filter((n) => setNotas.has(Number.parseInt(String(n.pagina || 1), 10)));
  }
  if (config.clasifNotas && config.clasifNotas.toLowerCase() !== 'todas') {
    const q = config.clasifNotas.toLowerCase().trim();
    lista = lista.filter((n) =>
      String(n.clasificacion || '').toLowerCase().includes(q)
    );
  }
  return lista;
}

function formatearNotasParaContexto(
  lista: Array<Record<string, unknown>>,
  notasAlcance: 'libro_actual' | 'todos_libros'
): string {
  const textoNotas = lista
    .map((n, idx) => {
      const pagNum = Number(n.pagina || 1);
      const titulo = String(n.titulo || `Nota ${idx + 1}`);
      const area = n.clasificacion ? ` | Área: ${String(n.clasificacion)}` : '';
      const infoLibro = n.libro ? ` | Libro: ${String(n.libro)}` : '';
      return `--- NOTA: "${titulo}" (Pág. ${pagNum}${infoLibro}${area}) ---\n${String(n.contenido || '')}`;
    })
    .join('\n\n');
  const etiqueta = notasAlcance === 'todos_libros' ? 'TODOS LOS LIBROS' : 'ESTE LIBRO';
  return `=== 📝 APUNTES Y NOTAS DEL USUARIO (${etiqueta}: ${lista.length} notas) ===\n${textoNotas}`;
}

function extraerListaNotasRespuesta(
  res: unknown
): Array<Record<string, unknown>> | null {
  if (Array.isArray(res) || typeof res !== 'object' || res === null) return null;
  const obj = res as Record<string, unknown>;
  if (!obj.exito || !Array.isArray(obj.notas)) return null;
  return obj.notas as Array<Record<string, unknown>>;
}

async function obtenerBloqueNotas(
  config: ConfigFuentesCalculada
): Promise<string | null> {
  if (!config.notas || typeof window === 'undefined') return null;
  const rpc = window.eel?.notas_listar;
  if (typeof rpc !== 'function') return null;

  try {
    const libroFiltro =
      config.notasAlcance === 'todos_libros' ? null : leerNombreLibroActivoLegacy();
    const raw = await rpc(leerRutaNotasPersonalizadaLegacy(), libroFiltro)();
    const notas = extraerListaNotasRespuesta(raw);
    if (!notas) return null;

    const lista = filtrarNotasParaContexto(notas, config);
    return lista.length > 0 ? formatearNotasParaContexto(lista, config.notasAlcance) : null;
  } catch (err) {
    console.warn('⚠️ [LiraAI Fuentes] Error obteniendo notas:', err);
    return null;
  }
}

export async function construirContextoFuentesParaIA(): Promise<{
  contextoExtra: string;
  ignorarPdf: boolean;
}> {
  const config = obtenerConfigFuentesIA();
  const ignorarPdf = !config.pdf && (config.subrayados || config.notas);
  const bloques = [
    await obtenerBloqueSubrayados(config),
    await obtenerBloqueNotas(config),
  ].filter((b): b is string => Boolean(b));
  return { contextoExtra: bloques.join('\n\n'), ignorarPdf };
}
