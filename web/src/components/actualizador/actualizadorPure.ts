export interface InfoActualizacionApp {
  ok: boolean;
  hay_actualizacion: boolean;
  version_actual: string;
  version_nueva: string;
  notas: string;
  fecha_publicacion: string;
  url_release: string;
  asset_url: string;
  asset_nombre: string;
  asset_tamano: number;
  sha256_url: string;
  motivo: string;
}

export function formatearTamanoBytesUpdate(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '';
  }
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${kb} KB`;
}

export function normalizarRespuestaActualizacion(raw: unknown): InfoActualizacionApp | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  return {
    ok: Boolean(obj.ok),
    hay_actualizacion: Boolean(obj.hay_actualizacion),
    version_actual: typeof obj.version_actual === 'string' ? obj.version_actual : '',
    version_nueva: typeof obj.version_nueva === 'string' ? obj.version_nueva : '',
    notas: typeof obj.notas === 'string' ? obj.notas : '',
    fecha_publicacion: typeof obj.fecha_publicacion === 'string' ? obj.fecha_publicacion : '',
    url_release: typeof obj.url_release === 'string' ? obj.url_release : '',
    asset_url: typeof obj.asset_url === 'string' ? obj.asset_url : '',
    asset_nombre: typeof obj.asset_nombre === 'string' ? obj.asset_nombre : '',
    asset_tamano:
      typeof obj.asset_tamano === 'number' && Number.isFinite(obj.asset_tamano)
        ? obj.asset_tamano
        : 0,
    sha256_url: typeof obj.sha256_url === 'string' ? obj.sha256_url : '',
    motivo: typeof obj.motivo === 'string' ? obj.motivo : '',
  };
}

export function debeMostrarModalActualizacion(
  info: Pick<InfoActualizacionApp, 'hay_actualizacion' | 'version_nueva'> | null | undefined,
  versionOmitida: string,
  esManual: boolean
): boolean {
  if (!info || !info.hay_actualizacion) {
    return false;
  }
  if (!esManual && versionOmitida && versionOmitida === info.version_nueva) {
    return false;
  }
  return true;
}

export function parsearLineasNotasRelease(body: string | null | undefined): string[] {
  if (typeof body !== 'string' || !body.trim()) {
    return [];
  }
  const resultado: string[] = [];
  const lineas = body.split(/\r?\n/);
  for (const rawLine of lineas) {
    let limpia = rawLine.trim();
    if (!limpia) continue;
    limpia = limpia.replace(/^#{1,6}\s+/, '');
    limpia = limpia.replace(/^[-*•]\s+/, '');
    limpia = limpia.trim();
    if (!limpia) continue;
    resultado.push(limpia);
    if (resultado.length >= 12) break;
  }
  return resultado;
}
