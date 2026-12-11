import { crearVistaRuntime } from './runtimeProxy';
import type { DiccionarioData, EelBridge } from '../../types/bridge';
import type { DatosPaginaExportLegacy, ExportadorLegacyWindowView } from './exportadorTypes';

const _rt_getWin = crearVistaRuntime<ExportadorLegacyWindowView>();
function getWin(): ExportadorLegacyWindowView | null {
  return _rt_getWin;
}

export function leerTotalPaginasExportLegacy(): number {
  const total = getWin()?.totalPaginas;
  return typeof total === 'number' && total > 0 ? total : 0;
}

export function leerTieneCortesVExportLegacy(): boolean {
  const cortes = getWin()?.cortesV;
  return Array.isArray(cortes) && cortes.length > 0;
}

export function leerContextoTeatroExportLegacy(): {
  paginaActual: number;
  datosPagina: DatosPaginaExportLegacy | null;
  obraActualTeatro: string;
} {
  const w = getWin();
  const pag = typeof w?.paginaActual === 'number' ? w.paginaActual : 1;
  const obra = typeof w?.obraActualTeatro === 'string' && w.obraActualTeatro ? w.obraActualTeatro : 'General';
  return { paginaActual: pag, datosPagina: w?.datosPagina ?? null, obraActualTeatro: obra };
}

export function leerDbDiccionarioExportLegacy(): DiccionarioData | null {
  return getWin()?.dbDiccionario ?? null;
}

export function cerrarOtrasFuncionesExportLegacy(excepcion: string): void {
  const fn = getWin()?.cerrarOtrasFuncionesPrincipales;
  if (typeof fn === 'function') fn(excepcion);
}

export function compilarLibroTeatroExportLegacy(pag: number, oraciones: unknown): void {
  const fn = getWin()?.compilarLibroTeatroPagina;
  if (typeof fn === 'function') fn(pag, oraciones);
}

export function obtenerIntervencionesTeatroExportLegacy(ini: number, fin: number): unknown[] {
  const fn = getWin()?.obtenerIntervencionesLibroTeatro;
  if (typeof fn !== 'function') return [];
  const res = fn(ini, fin);
  return Array.isArray(res) ? res : [];
}

export async function mostrarAlertaExportLegacy(msg: string, tipo?: string): Promise<void> {
  const fn = getWin()?.liraAlert;
  if (typeof fn === 'function') await fn(msg, tipo);
}

export function traducirTextoExportLegacy(clave: string, fallback: string): string {
  const fn = getWin()?.t;
  if (typeof fn === 'function') {
    const res = fn(clave, fallback);
    if (typeof res === 'string' && res.length > 0) return res;
  }
  return fallback;
}

export function obtenerEelExportLegacy(): Partial<EelBridge> | null {
  return getWin()?.eel ?? null;
}

export function tienePoblarSelectIdiomasExportLegacy(): boolean {
  return typeof getWin()?.poblarSelectIdiomas === 'function';
}

export function poblarSelectIdiomasExportLegacy(sel: HTMLSelectElement): void {
  const fn = getWin()?.poblarSelectIdiomas;
  if (typeof fn === 'function') fn(sel);
}
