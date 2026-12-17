export interface RangoTraduccionNormalizado {
  desde: number;
  hasta: number;
  cantidad: number;
}

export type CodigoErrorTraduccionDoc =
  | 'sin_pdf'
  | 'mismo_idioma'
  | 'en_curso'
  | 'destino_invalido';

export interface ParametrosValidacionTraduccionDoc {
  tienePdf: boolean;
  origen: string;
  destino: string;
  enCurso: boolean;
}

export interface ResultadoValidacionTraduccionDoc {
  valido: boolean;
  codigoError?: CodigoErrorTraduccionDoc;
}

function acotarPagina(valor: number, maxPaginas: number): number {
  const tope = Math.max(1, Number.isFinite(maxPaginas) ? Math.floor(maxPaginas) : 1);
  if (!Number.isFinite(valor)) return 1;
  return Math.max(1, Math.min(tope, Math.floor(valor)));
}

export function normalizarRangoTraduccion(
  desde: number,
  hasta: number,
  totalPaginas: number
): RangoTraduccionNormalizado {
  const maxPags = Math.max(1, Number.isFinite(totalPaginas) ? Math.floor(totalPaginas) : 1);
  const d = acotarPagina(desde, maxPags);
  const hRaw = acotarPagina(hasta, maxPags);
  const h = hRaw < d ? d : hRaw;
  return {
    desde: d,
    hasta: h,
    cantidad: h - d + 1,
  };
}

function normalizarCodigoIdioma(valor: string): string {
  return (valor || '').trim().toLowerCase();
}

export function validarParametrosTraduccionDoc(
  params: ParametrosValidacionTraduccionDoc
): ResultadoValidacionTraduccionDoc {
  if (!params.tienePdf) return { valido: false, codigoError: 'sin_pdf' };
  if (params.enCurso) return { valido: false, codigoError: 'en_curso' };
  const dest = normalizarCodigoIdioma(params.destino);
  if (!dest || dest === 'auto') return { valido: false, codigoError: 'destino_invalido' };
  const orig = normalizarCodigoIdioma(params.origen);
  if (orig && orig !== 'auto' && orig === dest) {
    return { valido: false, codigoError: 'mismo_idioma' };
  }
  return { valido: true };
}

export function calcularPorcentajeTraduccion(actual: number, total: number): number {
  if (!Number.isFinite(actual) || !Number.isFinite(total) || total <= 0) return 0;
  const pct = Math.round((actual / total) * 100);
  return Math.max(0, Math.min(100, pct));
}

export function formatearResumenRangoTraduccion(
  desde: number,
  hasta: number,
  plantilla?: string
): string {
  const cantidad = Math.max(1, hasta - desde + 1);
  if (plantilla) {
    return plantilla
      .replace('{cantidad}', String(cantidad))
      .replace('{desde}', String(desde))
      .replace('{hasta}', String(hasta));
  }
  const unidad = cantidad === 1 ? 'página' : 'páginas';
  return `Total a traducir: ${cantidad} ${unidad} (Págs. ${desde} a ${hasta})`;
}

export interface ParametrosNavegacionTraduccionDoc {
  activa: boolean;
  enCurso: boolean;
  rutaPdf: string;
  pagina1Based: number;
  paginasYaTraducidas: ReadonlySet<number>;
}

export function debeTraducirPaginaEnNavegacion(
  params: ParametrosNavegacionTraduccionDoc
): boolean {
  if (!params.activa || params.enCurso) return false;
  if (!params.rutaPdf || params.pagina1Based < 1) return false;
  return !params.paginasYaTraducidas.has(params.pagina1Based);
}

export function claveCacheMemoriaTraduccion(rutaPdf: string, destino: string): string {
  const rutaNorm = (rutaPdf || '').trim();
  const destNorm = normalizarCodigoIdioma(destino);
  return `${rutaNorm}::${destNorm}`;
}

export function combinarMemoriaPaginas(
  local: ReadonlySet<number>,
  remota: ReadonlyArray<number>
): Set<number> {
  const resultado = new Set<number>();
  for (const p of local) {
    if (Number.isInteger(p) && p >= 1) resultado.add(p);
  }
  for (const p of remota) {
    if (Number.isInteger(p) && p >= 1) resultado.add(p);
  }
  return resultado;
}
