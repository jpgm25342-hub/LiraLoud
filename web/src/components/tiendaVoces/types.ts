export type TabTiendaVoces = 'buscar' | 'descargadas';

export type EstadoEliminacionVoz = 'eliminando' | 'eliminada';

export type NivelCompatibilidadTTS = 'optimal' | 'cable_recommended' | 'not_recommended';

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

function coincideBusquedaVoz(voz: VozTiendaItem, q: string): boolean {
  if (!q) return true;
  return (
    voz.nombre.toLowerCase().includes(q) ||
    voz.idioma.toLowerCase().includes(q) ||
    voz.id.toLowerCase().includes(q)
  );
}

export function filtrarListaVoces(
  catalogo: ReadonlyArray<VozTiendaItem>,
  tab: TabTiendaVoces,
  query: string
): VozTiendaItem[] {
  const q = query.trim().toLowerCase();
  const mostrarInstaladas = tab === 'descargadas';
  return catalogo.filter(
    (v) => v.instalada === mostrarInstaladas && coincideBusquedaVoz(v, q)
  );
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
