import { atom } from 'nanostores';
import {
  abrirDocumentoDesdeRutaOcrLegacy, cargarPaginaOcrLegacy, cerrarLanzadorOcrLegacy,
  destruirBienvenidaOcrLegacy, detenerLecturaOcrLegacy, eelCancelarBatchOcrLegacy,
  eelEjecutarBatchOcrLegacy, eelEstablecerIdiomaOcrLegacy, eelEstablecerModoOcrPrecisionLegacy,
  eelForzarOcrPaginaActualLegacy, eelObtenerMiniaturaPaginaLegacy, guardarAjustesOcrLegacy,
  guardarEstadoPaginaActualOcrLegacy, leerEstadoOcrLegacy, mostrarToastOcrLegacy,
  obtenerDiccionarioConsolidadoOcrLegacy, obtenerEelOcrLegacy,
} from '../../core/runtime/buscadorOcrRuntime';
import { sincronizarEstadoOcrLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  aplicarResultadoForzarOcr, cerrarMenuOCR, guardarPreferenciaOcrRecordada,
  leerRecortePdfOcrDom, poblarSelectoresIdiomaDom, setEstadoBtnForzarOcr,
  sincronizarAutoLayoutDom, sincronizarAutoOcrDom, sincronizarPrecisionDom, toggleMenuOCR,
} from './ocrDomHelpers';
import { destruirHudOcr, mostrarHUDScannerOCR, ocultarHUDScannerOCR } from './ocrHudEngine';
import {
  calcularPasoRangoOcr, normalizarIdiomaOcr, normalizarRangoOcr, resolverTipoDocExtension,
} from './ocrPure';

export interface EstadoOcrStore {
  modalDecisionAbierto: boolean; modalRangoAbierto: boolean; modalProgresoAbierto: boolean;
  idiomaOcr: string; altaPrecision: boolean; autoLayout: boolean; autoOcr: boolean; ocrBatchEnCurso: boolean;
  rangoDesde: number; rangoHasta: number; previewDesdeSrc: string; previewHastaSrc: string;
  previewDesdeCargando: boolean; previewHastaCargando: boolean;
  progresoContador: string; progresoPorcentaje: number; progresoTextoEstado: string;
  progresoTiempoTexto: string; totalPaginasRango: number;
}

const ESTADO_INICIAL: EstadoOcrStore = {
  modalDecisionAbierto: false, modalRangoAbierto: false, modalProgresoAbierto: false,
  idiomaOcr: 'latin', altaPrecision: false, autoLayout: true, autoOcr: true, ocrBatchEnCurso: false,
  rangoDesde: 1, rangoHasta: 1, previewDesdeSrc: '', previewHastaSrc: '',
  previewDesdeCargando: false, previewHastaCargando: false,
  progresoContador: 'Página 1 de 1', progresoPorcentaje: 0,
  progresoTextoEstado: 'Extrayendo texto y coordenadas para sincronización de lectura...',
  progresoTiempoTexto: 'Calculando tiempo estimado...', totalPaginasRango: 1,
};

export const $ocrState = atom<EstadoOcrStore>(ESTADO_INICIAL);
export { cerrarMenuOCR, toggleMenuOCR };

const timerDebouncePreview: Record<'desde' | 'hasta', ReturnType<typeof setTimeout> | null> = { desde: null, hasta: null };
let callbacksEelRegistrados = false;
let clickListenerDoc: ((e: MouseEvent) => void) | null = null;

function patchOcrState(parcial: Partial<EstadoOcrStore>): void { $ocrState.set({ ...$ocrState.get(), ...parcial }); }
export function poblarSelectoresIdiomaOCR(): void { poblarSelectoresIdiomaDom($ocrState.get().idiomaOcr); }
export function abrirModalOCRDecision(): void { poblarSelectoresIdiomaOCR(); patchOcrState({ modalDecisionAbierto: true }); }
export function cerrarModalOCRDecision(): void { patchOcrState({ modalDecisionAbierto: false }); }

export function cambiarIdiomaOCR(idioma: string, guardar = true): void {
  const valido = normalizarIdiomaOcr(idioma);
  patchOcrState({ idiomaOcr: valido });
  sincronizarEstadoOcrLegacy({ ocrIdiomaActual: valido });
  poblarSelectoresIdiomaOCR();
  eelEstablecerIdiomaOcrLegacy(valido);
  if (guardar) guardarAjustesOcrLegacy(true, false);
}

export function toggleOcrAltaPrecision(activo?: boolean, guardar = true): void {
  const nuevo = activo === undefined ? !$ocrState.get().altaPrecision : Boolean(activo);
  patchOcrState({ altaPrecision: nuevo });
  sincronizarEstadoOcrLegacy({ ocrAltaPrecisionActivo: nuevo });
  sincronizarPrecisionDom(nuevo);
  eelEstablecerModoOcrPrecisionLegacy(nuevo);
  if (guardar) guardarAjustesOcrLegacy(true, false);
}
export function toggleOcrAltaPrecisionClic(): void { toggleOcrAltaPrecision(!$ocrState.get().altaPrecision, true); }

export function toggleAutoLayout(activo?: boolean): void {
  const nuevo = activo === undefined ? !$ocrState.get().autoLayout : Boolean(activo);
  patchOcrState({ autoLayout: nuevo });
  sincronizarEstadoOcrLegacy({ autoLayoutActivo: nuevo });
  sincronizarAutoLayoutDom(nuevo);
  guardarAjustesOcrLegacy(true, false);
}
export function toggleAutoLayoutClic(): void { toggleAutoLayout(!$ocrState.get().autoLayout); }

export function toggleAutoOCR(activo?: boolean): void {
  const nuevo = activo === undefined ? !$ocrState.get().autoOcr : Boolean(activo);
  patchOcrState({ autoOcr: nuevo });
  sincronizarEstadoOcrLegacy({ autoOCRActivo: nuevo });
  sincronizarAutoOcrDom(nuevo);
  guardarAjustesOcrLegacy(false, false);
  const leg = leerEstadoOcrLegacy();
  const sinPalabras = !leg.datosPagina?.palabras || leg.datosPagina.palabras.length === 0;
  if (nuevo && leg.rutaPDFActual && leg.datosPagina && sinPalabras) cargarPaginaOcrLegacy(leg.paginaActual);
}
export function toggleAutoOCRClic(): void { toggleAutoOCR(!$ocrState.get().autoOcr); }

export function ignorarYEntrarAlPDF(): void {
  guardarPreferenciaOcrRecordada('ignorar');
  toggleAutoOCR(false);
  guardarAjustesOcrLegacy(false, false);
  cerrarModalOCRDecision();
  cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual);
}

function leerValorRango(tipo: 'desde' | 'hasta'): number {
  const el = typeof document !== 'undefined' ? document.getElementById(`ocr-rango-input-${tipo}`) : null;
  if (el instanceof HTMLInputElement) {
    const n = Number.parseInt(el.value, 10);
    if (Number.isFinite(n)) return n;
  }
  return tipo === 'desde' ? $ocrState.get().rangoDesde : $ocrState.get().rangoHasta;
}

function cargarMiniaturaRangoDebounced(tipo: 'desde' | 'hasta', num: number): void {
  if (timerDebouncePreview[tipo]) clearTimeout(timerDebouncePreview[tipo]);
  const keyLoad = tipo === 'desde' ? 'previewDesdeCargando' : 'previewHastaCargando';
  const keySrc = tipo === 'desde' ? 'previewDesdeSrc' : 'previewHastaSrc';
  timerDebouncePreview[tipo] = setTimeout(async () => {
    try {
      patchOcrState({ [keyLoad]: true });
      const b64 = await eelObtenerMiniaturaPaginaLegacy(num - 1);
      if (b64) patchOcrState({ [keySrc]: b64 });
    } catch (e) { console.warn(`[OCR] Error cargando miniatura rango ${tipo}:`, e); }
    finally { patchOcrState({ [keyLoad]: false }); }
  }, 120);
}

export function actualizarPreviewRangoOCR(tipo: 'desde' | 'hasta', valor?: number): void {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  const num = calcularPasoRangoOcr(valor ?? leerValorRango(tipo), 0, maxPags);
  patchOcrState({ ...(tipo === 'desde' ? { rangoDesde: num } : { rangoHasta: num }), totalPaginasRango: maxPags });
  cargarMiniaturaRangoDebounced(tipo, num);
}

export function actualizarResumenRangoOCR(): void {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  const { desde, hasta } = normalizarRangoOcr(leerValorRango('desde'), leerValorRango('hasta'), maxPags);
  patchOcrState({ rangoDesde: desde, rangoHasta: hasta, totalPaginasRango: maxPags });
}

export function abrirModalRangoOCR(): void {
  cerrarModalOCRDecision();
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  patchOcrState({ modalRangoAbierto: true, totalPaginasRango: maxPags, rangoDesde: 1, rangoHasta: maxPags });
  actualizarPreviewRangoOCR('desde', 1);
  actualizarPreviewRangoOCR('hasta', maxPags);
}
export function volverADecisionOCR(): void { cerrarModalRangoOCR(); abrirModalOCRDecision(); }
export function cerrarModalRangoOCR(): void { patchOcrState({ modalRangoAbierto: false }); }
export function cambiarPasoRangoOCR(tipo: 'desde' | 'hasta', delta: number): void {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  actualizarPreviewRangoOCR(tipo, calcularPasoRangoOcr(leerValorRango(tipo), delta, maxPags));
}
export async function iniciarRangoOCRConfirmado(): Promise<void> {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  const { desde, hasta } = normalizarRangoOcr(leerValorRango('desde'), leerValorRango('hasta'), maxPags);
  cerrarModalRangoOCR();
  await iniciarBatchOCR(desde - 1, hasta);
}
export async function seleccionarOpcionOCR(modo: 'batch' | 'demanda'): Promise<void> {
  guardarPreferenciaOcrRecordada(modo);
  toggleAutoOCR(true);
  guardarAjustesOcrLegacy(false, false);
  cerrarModalOCRDecision();
  const leg = leerEstadoOcrLegacy();
  if (modo === 'batch') await iniciarBatchOCR(0, leg.totalPaginas > 0 ? leg.totalPaginas : null);
  else cargarPaginaOcrLegacy(leg.paginaActual);
}
export function cerrarModalOCRProgreso(): void { patchOcrState({ ocrBatchEnCurso: false, modalProgresoAbierto: false }); }

export async function iniciarBatchOCR(inicio = 0, fin: number | null = null): Promise<void> {
  const tot = leerEstadoOcrLegacy().totalPaginas;
  const totalValido = tot > 0 ? tot : null;
  const finVal = fin && fin > 0 ? fin : totalValido;
  patchOcrState({
    ocrBatchEnCurso: true, modalProgresoAbierto: true, progresoPorcentaje: 0,
    progresoContador: `Página ${inicio + 1} de ${finVal ?? '...'}`,
    progresoTextoEstado: 'Iniciando RapidOCR...', progresoTiempoTexto: 'Calculando tiempo estimado...',
  });
  try { await eelEjecutarBatchOcrLegacy(inicio, finVal); }
  catch (e) { console.error('Error iniciando Batch OCR:', e); cerrarModalOCRProgreso(); cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual); }
}

export function cancelarBatchOCRYLeer(): void {
  eelCancelarBatchOcrLegacy();
  cerrarModalOCRProgreso();
  cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual);
}

export function notificar_inicio_ocr_pagina(num: number): void { mostrarHUDScannerOCR(null, num); }
export function notificar_fin_ocr_pagina(_num?: number): void { ocultarHUDScannerOCR(); }

export function actualizar_progreso_ocr_batch(
  actual: number, total: number, porcentaje: number, tiempoEstimado = ''
): void {
  const patch: Partial<EstadoOcrStore> = {
    progresoPorcentaje: porcentaje,
    progresoContador: `Página ${actual} de ${total}`,
    progresoTextoEstado: `Reconociendo página ${actual} de ${total}...`,
  };
  if (tiempoEstimado) patch.progresoTiempoTexto = `Tiempo estimado: ${tiempoEstimado}`;
  patchOcrState(patch);
}

export function finalizar_batch_ocr(completado: boolean): void {
  cerrarModalOCRProgreso();
  mostrarToastOcrLegacy(completado ? 'Reconocimiento OCR de todo el documento completado' : 'Procesamiento OCR pausado.', completado ? 'exito' : 'detener');
  cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual);
}

export function abrir_desde_extension(ruta: string, tipo = 'pdf'): boolean {
  if (!ruta) return false;
  setTimeout(async () => {
    try {
      detenerLecturaOcrLegacy();
      if (leerEstadoOcrLegacy().rutaPDFActual) guardarEstadoPaginaActualOcrLegacy();
      destruirBienvenidaOcrLegacy();
      cerrarLanzadorOcrLegacy();
      const { esTemporal, tipoDoc } = resolverTipoDocExtension(tipo);
      await abrirDocumentoDesdeRutaOcrLegacy(ruta, esTemporal, false, { tipoDocumento: tipoDoc });
      mostrarToastOcrLegacy('Documento cargado desde el navegador', 'archivo');
    } catch (e) { console.error('Error al abrir documento desde extensión:', e); }
  }, 20);
  return true;
}

export function registrarBridgeEelOcr(): void {
  if (callbacksEelRegistrados) return;
  const eelObj = obtenerEelOcrLegacy();
  if (typeof eelObj?.expose === 'function') {
    callbacksEelRegistrados = true;
    eelObj.expose(notificar_inicio_ocr_pagina, 'notificar_inicio_ocr_pagina');
    eelObj.expose(notificar_fin_ocr_pagina, 'notificar_fin_ocr_pagina');
    eelObj.expose(actualizar_progreso_ocr_batch, 'actualizar_progreso_ocr_batch');
    eelObj.expose(finalizar_batch_ocr, 'finalizar_batch_ocr');
    eelObj.expose(abrir_desde_extension, 'abrir_desde_extension');
    return;
  }
  if (typeof window !== 'undefined') window.addEventListener('lira:bridge-listo', registrarBridgeEelOcr, { once: true });
}

export function ejecutarOpcionOCRMenu(tipo: 'forzar' | 'rango' | 'todo'): void {
  cerrarMenuOCR();
  if (tipo === 'forzar') { void forzarOCRPaginaActual(); return; }
  const leg = leerEstadoOcrLegacy();
  if (!leg.rutaPDFActual) { mostrarToastOcrLegacy('No hay ningún documento abierto', 'advertencia'); return; }
  if (tipo === 'rango') abrirModalRangoOCR();
  else if (tipo === 'todo') void iniciarBatchOCR(0, leg.totalPaginas);
}

export async function forzarOCRPaginaActual(): Promise<void> {
  const leg = leerEstadoOcrLegacy();
  if (!leg.rutaPDFActual) { mostrarToastOcrLegacy('No hay ningún documento abierto', 'advertencia'); return; }
  setEstadoBtnForzarOcr(true);
  mostrarHUDScannerOCR('Forzando re-análisis con RapidOCR...', leg.paginaActual);
  mostrarToastOcrLegacy('Ejecutando RapidOCR en página actual...', 'buscar');
  try {
    const res = await eelForzarOcrPaginaActualLegacy(
      leg.paginaActual, leg.cortesV.length > 0 ? leg.cortesV : null, leg.limitesH,
      obtenerDiccionarioConsolidadoOcrLegacy(), leg.zonasExcluidas, leerRecortePdfOcrDom()
    );
    aplicarResultadoForzarOcr(res);
  } catch (e) { mostrarToastOcrLegacy(`Error en OCR: ${e instanceof Error ? e.message : String(e)}`, 'error'); }
  finally { ocultarHUDScannerOCR(); setEstadoBtnForzarOcr(false); }
}

export function inicializarOcrListeners(): void {
  poblarSelectoresIdiomaOCR();
  if (typeof document === 'undefined' || clickListenerDoc) return;
  clickListenerDoc = (e: MouseEvent) => {
    const cont = document.getElementById('dropdown-ocr-container');
    if (cont && e.target instanceof Node && !cont.contains(e.target)) cerrarMenuOCR();
  };
  document.addEventListener('click', clickListenerDoc);
}

export function destruirOcrListeners(): void {
  if (typeof document !== 'undefined' && clickListenerDoc) { document.removeEventListener('click', clickListenerDoc); clickListenerDoc = null; }
  if (timerDebouncePreview.desde) { clearTimeout(timerDebouncePreview.desde); timerDebouncePreview.desde = null; }
  if (timerDebouncePreview.hasta) { clearTimeout(timerDebouncePreview.hasta); timerDebouncePreview.hasta = null; }
  destruirHudOcr();
}
