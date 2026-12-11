import { crearVistaRuntime } from './runtimeProxy';
import type { AtajosMapa, EelBridge } from '../../types/bridge';
import type { ArrastreHerramientasLegacy, DatosPaginaOracionesLegacy, HerramientasLegacyWindowView, OpcionesAbrirDocHerramientas } from './herramientasTypes';

const runtimeView = crearVistaRuntime<HerramientasLegacyWindowView>();
function getWin(): HerramientasLegacyWindowView | null {
  return runtimeView;
}

export function leerMisAtajosHerramientasLegacy(): AtajosMapa { const m = getWin()?.misAtajos; return m && typeof m === 'object' ? m : {}; }
export function leerBloqueoCambioPaginaLegacy(): boolean { return Boolean(getWin()?.bloqueoCambioPagina); }
export function leerDatosPaginaLegacy(): DatosPaginaOracionesLegacy | null { const d = getWin()?.datosPagina; return d && typeof d === 'object' ? d : null; }
export function leerIndiceOracionLegacy(): number { const i = getWin()?.indiceOracion; return typeof i === 'number' && Number.isFinite(i) ? i : -1; }
export function leerLeyendoLegacy(): boolean { return Boolean(getWin()?.leyendo); }
export function leerRutaPDFActualLegacy(): string { const r = getWin()?.rutaPDFActual; return typeof r === 'string' ? r : ''; }
export function leerTextoEditandoActivoLegacy(): boolean { return Boolean(getWin()?.textoEditandoActivo); }
export function leerTutorialBloquearEspacioLegacy(): boolean { return Boolean(getWin()?.tutorialBloquearEspacio); }
export function leerArrastreLegacy(): ArrastreHerramientasLegacy | null { const a = getWin()?.arrastre; return a && typeof a === 'object' ? a : null; }
export function leerCorteVSeleccionadoHerramientasLegacy(): number { const i = getWin()?.corteVSeleccionado; return typeof i === 'number' && Number.isFinite(i) ? i : -1; }
export function obtenerEelHerramientasLegacy(): EelBridge | null { const e = getWin()?.eel; return e && typeof e === 'object' ? e : null; }

export function dibujarHerramientasLegacy(): void { const fn = getWin()?.dibujar; if (typeof fn === 'function') fn(); }
export function detenerLecturaHerramientasLegacy(resetUI?: boolean): void { const fn = getWin()?.detenerLectura; if (typeof fn === 'function') fn(resetUI); }
export function reproducirSecuenciaHerramientasLegacy(idx: number): void { const fn = getWin()?.reproducirSecuencia; if (typeof fn === 'function') fn(idx); }
export function toggleLecturaHerramientasLegacy(): void { const fn = getWin()?.toggleLectura; if (typeof fn === 'function') fn(); }
export function agregarCorteVHerramientasLegacy(): void { const fn = getWin()?.agregarCorteV; if (typeof fn === 'function') fn(); }
export function tieneEliminarCorteVPorIndiceLegacy(): boolean { return typeof getWin()?.eliminarCorteVPorIndice === 'function'; }
export function eliminarCorteVPorIndiceHerramientasLegacy(index: number): boolean {
  const fn = getWin()?.eliminarCorteVPorIndice;
  return typeof fn === 'function' ? Boolean(fn(index)) : false;
}
export async function abrirBuscadorHerramientasLegacy(): Promise<boolean> {
  const fn = getWin()?.abrirBuscador;
  return typeof fn === 'function' ? Boolean(await fn()) : false;
}
export function cambiarValorInputHerramientasLegacy(id: string, delta: number): void { const fn = getWin()?.cambiarValorInput; if (typeof fn === 'function') fn(id, delta); }
export function cambiarPaginaHerramientasLegacy(delta: number): void { const fn = getWin()?.cambiarPagina; if (typeof fn === 'function') fn(delta); }
export function cambiarVozLiveHerramientasLegacy(): void { const fn = getWin()?.cambiarVozLive; if (typeof fn === 'function') fn(); }
export function toggleModoSubrayadorHerramientasLegacy(): void { const fn = getWin()?.toggleModoSubrayador; if (typeof fn === 'function') fn(); }
export function toggleModoBorradorHerramientasLegacy(): void { const fn = getWin()?.toggleModoBorrador; if (typeof fn === 'function') fn(); }
export function guardarTodosAjustesHerramientasLegacy(): void { const fn = getWin()?.guardarTodosAjustes; if (typeof fn === 'function') void fn(); }
export function togglePanelNotaRapidaHerramientasLegacy(): void { const fn = getWin()?.togglePanelNotaRapida; if (typeof fn === 'function') fn(); }
export function toggleModalNotasHerramientasLegacy(): void { const fn = getWin()?.toggleModalNotas; if (typeof fn === 'function') fn(); }
export function toggleModoRecorteExtraccionHerramientasLegacy(): void { const fn = getWin()?.toggleModoRecorteExtraccion; if (typeof fn === 'function') fn(); }
export function cerrarBuscadorPDFHerramientasLegacy(): void { const fn = getWin()?.cerrarBuscadorPDF; if (typeof fn === 'function') fn(); }
export function cerrarModalesAbiertosHerramientasLegacy(): void { const fn = getWin()?.cerrarModalesAbiertos; if (typeof fn === 'function') fn(); }
export function abrirDiccionarioHerramientasLegacy(): void { const fn = getWin()?.abrirDiccionario; if (typeof fn === 'function') void fn(); }
export function cerrarDiccionarioHerramientasLegacy(): void { const fn = getWin()?.cerrarDiccionario; if (typeof fn === 'function') fn(); }
export function guardarEstadoPaginaActualHerramientasLegacy(): void { const fn = getWin()?.guardarEstadoPaginaActual; if (typeof fn === 'function') fn(); }
export async function abrirDocumentoDesdeRutaHerramientasLegacy(
  ruta: string,
  esTemporal?: boolean,
  esCaptura?: boolean,
  opciones?: OpcionesAbrirDocHerramientas
): Promise<void> {
  const fn = getWin()?.abrirDocumentoDesdeRuta;
  if (typeof fn === 'function') await fn(ruta, esTemporal, esCaptura, opciones);
}
export function mostrarToastHerramientasLegacy(msg: string, tipo?: string): void {
  const win = getWin();
  const fn = typeof win?.mostrarToast === 'function' ? win.mostrarToast : win?.mostrarToastLira;
  if (typeof fn === 'function') fn(msg, tipo);
}
export function liraAlertHerramientasLegacy(msg: string, icono?: string): void { const fn = getWin()?.liraAlert; if (typeof fn === 'function') void fn(msg, icono); }
export function abrirLegalExternoLegacy(nombreArchivo: string, forzarExterno: boolean): void {
  const fn = getWin()?.abrirLegalExterno;
  if (typeof fn === 'function') fn(nombreArchivo, forzarExterno);
}
