import { t } from '../../i18n';

export interface ResultadoPrecargaRam {
  ok?: boolean;
  cargadas?: number;
  total?: number;
  omitidas?: number;
  modelos_omitidos?: string[];
  colchon_mb?: number;
  motivo?: string;
}

const FALLBACK_AVISO_RAM =
  'Límite seguro de RAM: se precargaron {cargadas} de {total} voces favoritas para mantener 1.5 GB libres. Las {omitidas} restantes se cargarán bajo demanda.';

function leerNumeroFinito(obj: Record<string, unknown>, key: string): number | undefined {
  const val = obj[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : undefined;
}

export function estaPrecargaRamHabilitada(
  domChecked: boolean | null | undefined,
  ajustePrecargaRam: unknown
): boolean {
  if (typeof domChecked === 'boolean') return domChecked;
  return Boolean(ajustePrecargaRam);
}

export function normalizarResultadoPrecargaRam(raw: unknown): ResultadoPrecargaRam | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const res: ResultadoPrecargaRam = {};
  if (typeof obj.ok === 'boolean') res.ok = obj.ok;
  const cargadas = leerNumeroFinito(obj, 'cargadas');
  if (cargadas !== undefined) res.cargadas = cargadas;
  const total = leerNumeroFinito(obj, 'total');
  if (total !== undefined) res.total = total;
  const omitidas = leerNumeroFinito(obj, 'omitidas');
  if (omitidas !== undefined) res.omitidas = omitidas;
  if (Array.isArray(obj.modelos_omitidos)) {
    res.modelos_omitidos = obj.modelos_omitidos.filter((m): m is string => typeof m === 'string');
  }
  const colchon = leerNumeroFinito(obj, 'colchon_mb');
  if (colchon !== undefined) res.colchon_mb = colchon;
  if (typeof obj.motivo === 'string') res.motivo = obj.motivo;
  return res;
}

export function construirAvisoLimiteRamPrecarga(
  raw: unknown,
  traducir?: (clave: string, fallback: string, params?: Record<string, string | number>) => string
): string | null {
  const norm = normalizarResultadoPrecargaRam(raw);
  if (!norm || typeof norm.omitidas !== 'number' || norm.omitidas <= 0) {
    return null;
  }
  const cargadas = norm.cargadas ?? 0;
  const total = norm.total ?? cargadas + norm.omitidas;
  const omitidas = norm.omitidas;
  const params = { cargadas, total, omitidas };

  if (typeof traducir === 'function') {
    return traducir('ram-precarga-limite-aviso', FALLBACK_AVISO_RAM, params);
  }
  return FALLBACK_AVISO_RAM
    .replaceAll('{cargadas}', String(cargadas))
    .replaceAll('{total}', String(total))
    .replaceAll('{omitidas}', String(omitidas));
}

export function notificarLimiteRamPrecarga(raw: unknown): boolean {
  const msg = construirAvisoLimiteRamPrecarga(raw, (k, fb, p) => t(k, fb, p));
  if (!msg) return false;

  if (typeof window !== 'undefined') {
    const win = window as unknown as {
      mostrarToast?: (mensaje: string, tipo?: string, duracion?: number) => void;
      mostrarToastLira?: (mensaje: string, tipo?: string) => void;
    };
    if (typeof win.mostrarToast === 'function') {
      win.mostrarToast(msg, 'advertencia', 6500);
    } else if (typeof win.mostrarToastLira === 'function') {
      win.mostrarToastLira(msg, 'advertencia');
    }
  }
  return true;
}
