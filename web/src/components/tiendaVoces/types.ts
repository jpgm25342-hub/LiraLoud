export type TabTiendaVoces = 'buscar' | 'descargadas';

export type EstadoEliminacionVoz = 'eliminando' | 'eliminada';

export type NivelCompatibilidadTTS = 'optimal' | 'cable_recommended' | 'not_recommended';

export interface OpcionFiltroMotorTienda {
  valor: string;
  etiqueta: string;
}

export const OPCIONES_FILTRO_MOTOR_TIENDA: ReadonlyArray<OpcionFiltroMotorTienda> = [
  { valor: 'todos', etiqueta: 'Todos los motores' },
  { valor: 'piper', etiqueta: 'Piper (ONNX)' },
  { valor: 'kokoro', etiqueta: 'Kokoro-82M' },
  { valor: 'pocket', etiqueta: 'Pocket (Clonación)' },
  { valor: 'kitten-pico', etiqueta: 'Kitten 2 Pico' },
  { valor: 'kitten-mini', etiqueta: 'Kitten 2 Mini' },
  { valor: 'supertonic', etiqueta: 'Supertonic 3' },
  { valor: 'coqui', etiqueta: 'Coqui VITS' },
  { valor: 'mms', etiqueta: 'MMS-TTS' },
];

export interface CompatibilidadVozItem {
  nivel: NivelCompatibilidadTTS;
  viable: boolean;
  hilosRecomendados: number;
  hilosMaximos: number;
  avisos: string[];
  soportaClonacion?: boolean;
}

export interface CompatibilidadTTSPayload {
  tier: number;
  power_mode: string;
  on_battery: boolean;
  physical_cores: number;
  logical_threads: number;
  ram_total_gb: number;
  models: Record<string, CompatibilidadVozItem>;
}

export interface VozTiendaItem {
  id: string;
  motor: string;
  nombre: string;
  idioma: string;
  peso: string;
  instalada: boolean;
  descargas?: number;
  gated?: boolean;
  repo_url?: string;
  compatibilidad?: CompatibilidadVozItem;
}

export interface EstadoDescargaVoz {
  estado: 'descargando' | 'pausada';
  pct: number;
}

export interface TokenHFEstado {
  hasToken: boolean;
  usuario: string;
}

export interface ResultadoDescargaVoz {
  ok: boolean;
  cancelada: boolean;
  error: string;
}

export const CATALOGO_TIENDA_FALLBACK: ReadonlyArray<VozTiendaItem> = [
  { id: 'es_ES-davefx-medium', motor: 'piper', nombre: 'DaveFX (España - Media)', idioma: 'es_ES', peso: '~63 MB', instalada: false },
  { id: 'es_ES-sharvard-medium', motor: 'piper', nombre: 'Sharvard (España - Media)', idioma: 'es_ES', peso: '~63 MB', instalada: false },
  { id: 'es_ES-carlfm-x_low', motor: 'piper', nombre: 'CarlFM (España - Ligera)', idioma: 'es_ES', peso: '~28 MB', instalada: false },
  { id: 'es_MX-ald-medium', motor: 'piper', nombre: 'Ald (México - Media)', idioma: 'es_MX', peso: '~63 MB', instalada: false },
  { id: 'es_MX-claude-high', motor: 'piper', nombre: 'Claude (México - Alta)', idioma: 'es_MX', peso: '~110 MB', instalada: false },
  { id: 'es_AR-daniela-high', motor: 'piper', nombre: 'Daniela (Argentina - Alta)', idioma: 'es_AR', peso: '~110 MB', instalada: false },
  { id: 'en_US-lessac-medium', motor: 'piper', nombre: 'Lessac (EE.UU. - Media)', idioma: 'en_US', peso: '~63 MB', instalada: false },
  { id: 'en_US-amy-medium', motor: 'piper', nombre: 'Amy (EE.UU. - Media)', idioma: 'en_US', peso: '~63 MB', instalada: false },
  { id: 'en_GB-alba-medium', motor: 'piper', nombre: 'Alba (Reino Unido - Media)', idioma: 'en_GB', peso: '~63 MB', instalada: false },
  // Extended local engines fallback representations
  { id: 'kokoro:ef_dora', motor: 'kokoro', nombre: 'Kokoro Dora (España)', idioma: 'es_ES', peso: '~82 MB', instalada: false },
  { id: 'pocket:pocket_base', motor: 'pocket', nombre: 'Pocket TTS (Clonador base)', idioma: 'es_ES, en_US', peso: '~100 MB', instalada: false },
  { id: 'kitten-pico:Paul', motor: 'kitten-pico', nombre: 'Kitten 2 Pico (Multilingüe ultra-rápido)', idioma: 'es_ES, en_US', peso: '~25 MB', instalada: false },
  { id: 'kitten-mini:Javier', motor: 'kitten-mini', nombre: 'Kitten 2 Mini (Alta fidelidad ES/EN)', idioma: 'es_ES, en_US', peso: '~40 MB', instalada: false },
  { id: 'supertonic:M1', motor: 'supertonic', nombre: 'Supertonic 3 (Español Neutro)', idioma: 'es_ES, en_US', peso: '~60 MB', instalada: false },
  { id: 'coqui:es_css10', motor: 'coqui', nombre: 'Coqui VITS CSS10 (Español clásico)', idioma: 'es_ES', peso: '~150 MB', instalada: false },
  { id: 'mms:spa', motor: 'mms', nombre: 'MMS-TTS Español (Meta 4000+)', idioma: 'es_ES', peso: '~140 MB', instalada: false },
];

import { normalizarCompatibilidadVoz } from './compatibilidadHelpers';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readStr(rec: Record<string, unknown>, key: string, fallback = ''): string {
  const val = rec[key];
  return typeof val === 'string' ? val : fallback;
}

export function normalizarVozItem(raw: unknown): VozTiendaItem | null {
  if (!isRecord(raw)) return null;
  const id = readStr(raw, 'id');
  if (!id) return null;

  const descargas = typeof raw.descargas === 'number' ? raw.descargas : undefined;
  const repoUrl = typeof raw.repo_url === 'string' ? raw.repo_url : undefined;
  const compatibilidad = normalizarCompatibilidadVoz(raw.compatibilidad);

  return {
    id,
    motor: readStr(raw, 'motor', 'piper'),
    nombre: readStr(raw, 'nombre', id),
    idioma: readStr(raw, 'idioma'),
    peso: readStr(raw, 'peso'),
    instalada: Boolean(raw.instalada),
    descargas,
    gated: Boolean(raw.gated),
    repo_url: repoUrl,
    compatibilidad,
  };
}

export function normalizarCatalogoVoces(raw: unknown): VozTiendaItem[] {
  if (!Array.isArray(raw)) return [];
  const items: VozTiendaItem[] = [];
  for (const entry of raw) {
    const item = normalizarVozItem(entry);
    if (item) items.push(item);
  }
  return items;
}

export function normalizarTokenHF(raw: unknown): TokenHFEstado {
  if (!isRecord(raw)) {
    return { hasToken: false, usuario: '' };
  }
  return {
    hasToken: Boolean(raw.has_token),
    usuario: readStr(raw, 'usuario'),
  };
}

export function normalizarResultadoDescarga(raw: unknown): ResultadoDescargaVoz {
  if (!isRecord(raw)) {
    return { ok: false, cancelada: false, error: '' };
  }
  return {
    ok: Boolean(raw.ok),
    cancelada: Boolean(raw.cancelada),
    error: readStr(raw, 'error'),
  };
}

export function normalizarTextoBusqueda(txt: string): string {
  return String(txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function coincideBusquedaVoz(voz: VozTiendaItem, qNorm: string): boolean {
  if (!qNorm) return true;
  const nomNorm = normalizarTextoBusqueda(voz.nombre);
  const idNorm = normalizarTextoBusqueda(voz.id);
  const langNorm = normalizarTextoBusqueda(voz.idioma);
  const motNorm = normalizarTextoBusqueda(voz.motor);

  return (
    nomNorm.includes(qNorm) ||
    idNorm.includes(qNorm) ||
    langNorm.includes(qNorm) ||
    motNorm.includes(qNorm)
  );
}

export function filtrarListaVoces(
  catalogo: ReadonlyArray<VozTiendaItem>,
  tab: TabTiendaVoces,
  query: string,
  motorFiltro = 'todos'
): VozTiendaItem[] {
  const qNorm = normalizarTextoBusqueda(query.trim());
  const motLower = (motorFiltro || 'todos').toLowerCase();
  const mostrarInstaladas = tab === 'descargadas';

  return catalogo.filter((v) => {
    if (v.instalada !== mostrarInstaladas) return false;
    if (motLower !== 'todos' && v.motor.toLowerCase() !== motLower) return false;
    return coincideBusquedaVoz(v, qNorm);
  });
}

export function construirMensajeErrorDescarga(
  errStr: string,
  traducir: (clave: string, fallback: string) => string
): string {
  const es401 = errStr.includes('401') || errStr.includes('403');
  if (es401) {
    return traducir(
      'msg-tienda-error-401',
      'Este modelo requiere autorización en Hugging Face. Abre su página en Hugging Face, acepta los términos (o espera aprobación del autor) y configura tu token en el icono de candado de la tienda.'
    );
  }
  return `Error al descargar: ${errStr || 'Desconocido'}`;
}
