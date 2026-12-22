import { map } from 'nanostores';
import { getServicioApp } from '../../core/appServices';
import { getEelBridge } from '../../core/webviewBridge';
import { abrirComboSelect, filtrarComboSelect, seleccionarComboSelect } from '../../engines/audio/combosLiveEngine';
import { clonarOpcionesSelect, poblarSelectVocesSimples, recolectarVocesDisponibles } from '../../engines/audio/gestorVocesEngine';
import { $paginaActual, $totalPaginas, getRuntimeField } from '../../store';
import type { DiccionarioData, PaginaDataResponse, RpcStatusResponse } from '../../types/bridge';
import {
  construirOpcionesExportMp3, construirOpcionesExportPdf, esMensajeErrorExportMp3, esRangoPaginasValidoExport,
  normalizarModoCorteMp3, normalizarModoCortePdf, normalizarRangoPaginasExport,
  type EstadoExportadorMP3, type OpcionesExportMp3Payload,
} from './exportadorMP3Pure';

export const $exportadorMP3 = map<EstadoExportadorMP3>({
  abierto: false, tabActiva: 'mp3', exportandoMp3: false, exportandoPdf: false, avisoColumnas: false,
  velocidad: '1.0', corteModoMp3: 'unico', traduccionActiva: false, corteModoPdf: 'unico',
  estadoMp3: '', estadoMp3Color: 'var(--ui-success)', estadoPdf: '', estadoPdfColor: 'var(--ui-success)',
  previewMp3IniSrc: '', previewMp3FinSrc: '', previewPdfIniSrc: '', previewPdfFinSrc: '',
});

const getEl = (id: string): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById(id));
const getInput = (id: string): HTMLInputElement | null => { const el = getEl(id); return el instanceof HTMLInputElement ? el : null; };
const getSelect = (id: string): HTMLSelectElement | null => { const el = getEl(id); return el instanceof HTMLSelectElement ? el : null; };
const leerValExport = (id: string, def: string): string => {
  const el = getEl(id);
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement ? el.value || def : def;
};
const leerChkExport = (id: string, def: boolean): boolean => { const el = getInput(id); return el ? Boolean(el.checked) : def; };
const leerTotalPaginasExport = (): number => {
  const total = $totalPaginas.get();
  return typeof total === 'number' && total > 0 ? total : 0;
};
const obtenerMaxPaginasExport = (): number => { const total = leerTotalPaginasExport(); return total > 0 ? total : 1; };
export function traducirTextoExport(clave: string, fallback: string): string {
  const fn = getServicioApp<(k: string, f?: string) => string>('t');
  if (typeof fn === 'function') {
    const res = fn(clave, fallback);
    if (typeof res === 'string' && res.length > 0) return res;
  }
  return fallback;
}
async function mostrarAlertaExport(msg: string, tipo?: string): Promise<void> {
  const fn = getServicioApp<(m: string, t?: string) => Promise<unknown> | void>('liraAlert');
  if (typeof fn === 'function') await fn(msg, tipo);
}

function normalizarRangoPaginasInputs(iniId: string, finId: string, forzarTodo = false): void {
  const inpIni = getInput(iniId);
  const inpFin = getInput(finId);
  const { ini, fin } = normalizarRangoPaginasExport(inpIni?.value ?? '', inpFin?.value ?? '', obtenerMaxPaginasExport(), forzarTodo);
  if (inpIni) inpIni.value = String(ini); if (inpFin) inpFin.value = String(fin);
}

export function filtrarVocesPorIdiomaMp3(): void {
  const langFilter = getSelect('modal-filtro-idioma')?.value || 'es';
  const selVoz = getSelect('modal-voz');
  if (!selVoz) return;
  poblarSelectVocesSimples(selVoz, recolectarVocesDisponibles(langFilter), {
    piperColor: 'var(--ui-warning)', piperWeight: 'bold', inputBusquedaId: 'busqueda-voz-mp3',
  });
}
export function cargarVocesSistemaMp3(): void {
  const selIdioma = getSelect('modal-filtro-idioma');
  if (!selIdioma) return;
  const valorPrevio = selIdioma.value;
  selIdioma.replaceChildren();
  const poblarIdiomas = getServicioApp<(sel: HTMLSelectElement) => void>('poblarSelectIdiomas');
  if (typeof poblarIdiomas === 'function') poblarIdiomas(selIdioma);
  selIdioma.value = valorPrevio || 'es';
  filtrarVocesPorIdiomaMp3();
}
export const abrirComboMp3 = (tipo: string): void => { abrirComboSelect(tipo === 'idioma' ? 'modal-filtro-idioma' : 'modal-voz'); };
export const filtrarComboMp3 = (tipo: string): void => {
  filtrarComboSelect(tipo === 'idioma' ? 'modal-filtro-idioma' : 'modal-voz', `busqueda-${tipo}-mp3`);
};
export function seleccionarComboMp3(tipo: string): void {
  seleccionarComboSelect(tipo === 'idioma' ? 'modal-filtro-idioma' : 'modal-voz', `busqueda-${tipo}-mp3`, () => {
    if (tipo !== 'idioma') return;
    filtrarVocesPorIdiomaMp3();
    const inpVoz = getInput('busqueda-voz-mp3');
    if (inpVoz) inpVoz.value = '';
  });
}
export function actualizarUIControlesCorteMp3(modoOverride?: string): void {
  $exportadorMP3.setKey('corteModoMp3', normalizarModoCorteMp3(modoOverride ?? getSelect('mp3-corte-modo')?.value));
}
export function actualizarUIControlesTraduccionMp3(activoOverride?: boolean): void {
  const activo = typeof activoOverride === 'boolean' ? activoOverride : leerChkExport('chk-traduccion-export', false);
  $exportadorMP3.setKey('traduccionActiva', activo);
}
function poblarDestinoTraduccionMp3(): void {
  const selDest = getSelect('mp3-trad-destino');
  const selGlobalDest = getSelect('sel-traduccion-destino');
  if (!selDest) return;
  if (selDest.options.length === 0) {
    const poblarIdiomas = getServicioApp<(sel: HTMLSelectElement) => void>('poblarSelectIdiomas');
    if (typeof poblarIdiomas === 'function') poblarIdiomas(selDest);
    else if (selGlobalDest) clonarOpcionesSelect(selGlobalDest, selDest);
  }
  if (selGlobalDest?.value) selDest.value = selGlobalDest.value;
}
function sincronizarModoTraduccionMp3(): void {
  const selModo = getSelect('mp3-trad-modo');
  const selGlobalModo = getSelect('sel-traduccion-modo');
  if (selModo && selGlobalModo) selModo.value = selGlobalModo.value === 'aprendizaje' ? 'aprendizaje' : 'solo_traduccion';
}
export function inicializarOpcionesTraduccionMp3(): void {
  const chkExport = getInput('chk-traduccion-export');
  const chkGlobal = getInput('chk-traduccion-activa');
  if (chkExport && chkGlobal) chkExport.checked = Boolean(chkGlobal.checked);
  poblarDestinoTraduccionMp3();
  sincronizarModoTraduccionMp3();
  actualizarUIControlesTraduccionMp3();
}
export function actualizarUIControlesCortePdfExport(modoOverride?: string): void {
  $exportadorMP3.setKey('corteModoPdf', normalizarModoCortePdf(modoOverride ?? getSelect('pdf-corte-modo')?.value));
}

async function obtenerImagenPaginaPreview(num: number): Promise<PaginaDataResponse | null> {
  const eel = getEelBridge();
  if (!eel) return null;
  if (typeof eel.obtener_vista_rapida_pagina === 'function') return await eel.obtener_vista_rapida_pagina(num)();
  if (typeof eel.obtener_pagina_data === 'function') return await eel.obtener_pagina_data(num, null, null, null)();
  return null;
}
function guardarPreviewEnStore(clavePrefix: 'previewMp3' | 'previewPdf', suf: 'ini' | 'fin', imagen: string): void {
  if (clavePrefix === 'previewMp3') $exportadorMP3.setKey(suf === 'fin' ? 'previewMp3FinSrc' : 'previewMp3IniSrc', imagen);
  else $exportadorMP3.setKey(suf === 'fin' ? 'previewPdfFinSrc' : 'previewPdfIniSrc', imagen);
}
async function previsualizarPaginaModal(tipo: string, inputPrefix: string, clavePrefix: 'previewMp3' | 'previewPdf', logErr: string): Promise<void> {
  const suf = tipo === 'fin' ? 'fin' : 'ini';
  const input = getInput(`${inputPrefix}-${suf}`);
  if (!input) return;
  const num = Number.parseInt(input.value, 10) - 1;
  const total = leerTotalPaginasExport();
  const maxP = total > 0 ? total : Infinity;
  if (Number.isNaN(num) || num < 0 || num >= maxP) return;
  try {
    const data = await obtenerImagenPaginaPreview(num);
    if (data?.imagen) guardarPreviewEnStore(clavePrefix, suf, data.imagen);
  } catch (e) { console.error(logErr, e); }
}
export const previsualizarPagina = (tipo: string): Promise<void> => previsualizarPaginaModal(tipo, 'modal-pag', 'previewMp3', 'Error en el Monitor Visual:');
export const previsualizarPaginaPdfExport = (tipo: string): Promise<void> => previsualizarPaginaModal(tipo, 'pdf-export-pag', 'previewPdf', 'Error en vista previa PDF export:');

export function cambiarTabModalDescarga(modo = 'mp3'): void {
  const esPdf = modo === 'pdf';
  $exportadorMP3.setKey('tabActiva', esPdf ? 'pdf' : 'mp3');
  if (!esPdf) return;
  normalizarRangoPaginasInputs('pdf-export-pag-ini', 'pdf-export-pag-fin', false);
  actualizarUIControlesCortePdfExport();
  void previsualizarPaginaPdfExport('ini');
  void previsualizarPaginaPdfExport('fin');
}
export function aplicarTodoRangoPdfExport(): void {
  normalizarRangoPaginasInputs('pdf-export-pag-ini', 'pdf-export-pag-fin', true);
  void previsualizarPaginaPdfExport('ini');
  void previsualizarPaginaPdfExport('fin');
}
export function abrirModalDescarga(tabInicial = 'mp3'): void {
  const cerrarOtras = getServicioApp<(excepcion?: string) => void>('cerrarOtrasFuncionesPrincipales');
  if (typeof cerrarOtras === 'function') cerrarOtras('mp3');
  const modal = getEl('modal-descarga');
  if (!modal) { console.error("Error: No se encontró el elemento 'modal-descarga' en el HTML."); return; }
  modal.style.display = 'flex';
  $exportadorMP3.setKey('abierto', true);
  normalizarRangoPaginasInputs('modal-pag-ini', 'modal-pag-fin', false);
  normalizarRangoPaginasInputs('pdf-export-pag-ini', 'pdf-export-pag-fin', true);
  cambiarTabModalDescarga(tabInicial === 'pdf' ? 'pdf' : 'mp3');
  actualizarUIControlesCorteMp3();
  inicializarOpcionesTraduccionMp3();
  void previsualizarPagina('ini');
  void previsualizarPagina('fin');
  const cortes = getRuntimeField<unknown[]>('cortesV');
  const tieneColumnas = Array.isArray(cortes) && cortes.length > 0;
  $exportadorMP3.setKey('avisoColumnas', tieneColumnas);
  const aviso = getEl('aviso-columnas');
  if (aviso) aviso.style.display = tieneColumnas ? 'block' : 'none';
}
export async function cerrarModalDescarga(): Promise<void> {
  console.log('[EXPORTACIÓN] Cerrando modal y cancelando exportación si está activa...');
  $exportadorMP3.setKey('abierto', false);
  const modal = getEl('modal-descarga');
  if (modal) { modal.style.display = 'none'; modal.style.pointerEvents = 'auto'; }
  const barra = getEl('barra-contenedor'); if (barra) barra.style.display = 'none';
  $exportadorMP3.setKey('exportandoMp3', false); $exportadorMP3.setKey('estadoMp3', ''); $exportadorMP3.setKey('estadoMp3Color', 'var(--ui-success)');
  const eel = getEelBridge();
  if (typeof eel?.cancelar_exportacion_mp3 === 'function') {
    try { await eel.cancelar_exportacion_mp3()(); } catch (e) { console.warn('Aviso al cancelar:', e); }
  }
}
export function actModalVel(valor?: string): void {
  $exportadorMP3.setKey('velocidad', typeof valor === 'string' && valor ? valor : leerValExport('modal-rng-vel', '1.0'));
}
function obtenerLibroTeatroExport(ini: number, fin: number, usarTeatro: boolean): unknown[] {
  if (!usarTeatro) return [];
  const pag = $paginaActual.get();
  const paginaActual = typeof pag === 'number' ? pag : 1;
  const datosPagina = getRuntimeField<{ oraciones?: unknown } | null>('datosPagina');
  if (datosPagina?.oraciones) {
    const compilar = getServicioApp<(numPagina: number, oracionesPag?: unknown) => unknown>('compilarLibroTeatroPagina');
    if (typeof compilar === 'function') compilar(paginaActual, datosPagina.oraciones);
  }
  const obtenerIntervenciones = getServicioApp<(pagIni?: number | null, pagFin?: number | null) => unknown[]>('obtenerIntervencionesLibroTeatro');
  const res = typeof obtenerIntervenciones === 'function' ? obtenerIntervenciones(ini - 1, fin - 1) : [];
  return Array.isArray(res) ? res : [];
}
function recolectarOpcionesExportMp3(ini: number, fin: number, usarTeatro: boolean): OpcionesExportMp3Payload {
  return construirOpcionesExportMp3({
    corteModo: leerValExport('mp3-corte-modo', 'unico'),
    corteMinutos: leerValExport('mp3-corte-minutos', '15'),
    cortePaginas: leerValExport('mp3-corte-paginas', '1'),
    empaquetarZip: leerChkExport('mp3-chk-zip', true),
    usarLimites: leerChkExport('mp3-chk-limits', true),
    libroTeatro: obtenerLibroTeatroExport(ini, fin, usarTeatro),
    traduccionActiva: leerChkExport('chk-traduccion-export', false),
    traduccionOrigen: leerValExport('sel-traduccion-origen', 'auto'),
    traduccionDestino: leerValExport('mp3-trad-destino', leerValExport('sel-traduccion-destino', 'es')),
    traduccionMotor: leerValExport('sel-traduccion-motor', 'hibrido'),
    traduccionModo: leerValExport('mp3-trad-modo', 'solo_traduccion'),
  });
}
function manejarFinExportacionMp3(res: unknown): void {
  const esError = esMensajeErrorExportMp3(res);
  $exportadorMP3.setKey('estadoMp3', typeof res === 'string' ? res : String(res ?? ''));
  $exportadorMP3.setKey('estadoMp3Color', esError ? 'var(--ui-danger)' : 'var(--ui-success)');
  setTimeout(() => {
    if (typeof res === 'string' && res.trim()) void mostrarAlertaExport(res, esError ? 'error' : 'exito');
    void cerrarModalDescarga();
  }, 600);
}
function leerObraTeatroExport(): string {
  const obraRaw = getRuntimeField<string | null>('obraActualTeatro');
  return typeof obraRaw === 'string' && obraRaw ? obraRaw : 'General';
}
export async function iniciarDescargaFinal(): Promise<void> {
  try {
    const ini = Number.parseInt(leerValExport('modal-pag-ini', ''), 10);
    const fin = Number.parseInt(leerValExport('modal-pag-fin', ''), 10);
    const voz = leerValExport('modal-voz', '') || leerValExport('selector-voz-live', '');
    const vel = Number.parseFloat(leerValExport('modal-rng-vel', '1.0'));
    if (!voz || !esRangoPaginasValidoExport(ini, fin, leerTotalPaginasExport())) {
      await mostrarAlertaExport(traducirTextoExport('msg-mp3-config-pags', 'Por favor configure las páginas y la voz antes de exportar.'), 'advertencia');
      return;
    }
    const usarTeatro = leerChkExport('chk-teatro-export', false);
    const obraMP3 = leerObraTeatroExport();
    const dictActivo = leerChkExport('mp3-chk-abbr', true) ? (getRuntimeField<DiccionarioData | null>('dbDiccionario') ?? null) : {};
    const opcionesExport = recolectarOpcionesExportMp3(ini, fin, usarTeatro);
    $exportadorMP3.setKey('exportandoMp3', true);
    $exportadorMP3.setKey('estadoMp3', traducirTextoExport('msg-mp3-generando', 'Generando audio de estudio...'));
    $exportadorMP3.setKey('estadoMp3Color', 'var(--ui-warning)');
    const eel = getEelBridge();
    if (typeof eel?.descargar_audio_dedicado === 'function') {
      void eel.descargar_audio_dedicado(ini, fin, voz, vel, null, null, dictActivo, usarTeatro, obraMP3, opcionesExport as unknown as Record<string, unknown>)((res) => manejarFinExportacionMp3(res));
    }
  } catch (e) {
    console.error('Error crítico en exportación:', e);
    await mostrarAlertaExport(`Error al iniciar exportación: ${String(e)}`, 'error');
    $exportadorMP3.setKey('exportandoMp3', false);
  }
}
async function manejarResultadoExportPdf(res: RpcStatusResponse | null | undefined): Promise<void> {
  if (res && res.cancelado) { $exportadorMP3.setKey('estadoPdf', ''); return; }
  if (res && res.ok) {
    const msg = typeof res.mensaje === 'string' && res.mensaje ? res.mensaje : 'PDF guardado con éxito.';
    $exportadorMP3.setKey('estadoPdf', msg);
    $exportadorMP3.setKey('estadoPdfColor', 'var(--ui-success)');
    await mostrarAlertaExport(msg, 'exito');
    await cerrarModalDescarga();
    return;
  }
  const err = typeof res?.error === 'string' && res.error ? res.error : 'No se pudo guardar el PDF.';
  $exportadorMP3.setKey('estadoPdf', err);
  $exportadorMP3.setKey('estadoPdfColor', 'var(--ui-danger)');
  await mostrarAlertaExport(err, 'error');
}
export async function iniciarExportacionPdfConfigurado(): Promise<void> {
  try {
    const ini = Number.parseInt(leerValExport('pdf-export-pag-ini', '1'), 10);
    const fin = Number.parseInt(leerValExport('pdf-export-pag-fin', '1'), 10);
    if (!esRangoPaginasValidoExport(ini, fin, leerTotalPaginasExport())) {
      await mostrarAlertaExport(traducirTextoExport('msg-pdf-rango-invalido', 'Por favor verifica el rango de páginas antes de guardar el PDF.'), 'advertencia');
      return;
    }
    $exportadorMP3.setKey('exportandoPdf', true);
    $exportadorMP3.setKey('estadoPdf', traducirTextoExport('msg-pdf-exportando', 'Preparando documento PDF...'));
    $exportadorMP3.setKey('estadoPdfColor', 'var(--ui-warning)');
    const opciones = construirOpcionesExportPdf({
      ini, fin, incluirSubrayados: leerChkExport('pdf-chk-subrayados', true),
      aplanarAnotaciones: leerChkExport('pdf-chk-aplanar', false),
      optimizarPeso: leerChkExport('pdf-chk-optimizar', true),
      corteModo: leerValExport('pdf-corte-modo', 'unico'),
      cortePaginas: leerValExport('pdf-corte-paginas', '1'),
    });
    const eel = getEelBridge();
    const res = typeof eel?.exportar_pdf_configurado === 'function' ? await eel.exportar_pdf_configurado(opciones as unknown as Record<string, unknown>)() : null;
    $exportadorMP3.setKey('exportandoPdf', false);
    await manejarResultadoExportPdf(res);
  } catch (e) {
    $exportadorMP3.setKey('exportandoPdf', false);
    $exportadorMP3.setKey('estadoPdf', '');
    await mostrarAlertaExport(`Error al exportar PDF: ${String(e)}`, 'error');
  }
}
