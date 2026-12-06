import {
  compilarLibroTeatroPaginaLegacy, dibujarPdfLegacy, leerAutoOcrActivoLegacy,
  leerModoMoverElementosLegacy, leerModoSoloLecturaLegacy, leerTutorialActivoLegacy,
  mostrarToastPdfLegacy, obtenerDiccionarioConsolidadoLegacy, toggleModoMoverElementosLegacy,
} from '../../compat/pdfLegacyHelpers';
import type { DiccionarioData } from '../../types/bridge';
import {
  calcularLimitesHInicializados, clonarCortesV, clonarLayoutIA, clonarLimitesH, clonarZonasExcluidas,
} from './pdfLayoutPure';
import type { PdfEngineState } from './pdfState';
import type { DatosPaginaPdf, LayoutAutoDetectadoResponse } from './types';

export interface PdfLayoutCortesEngine {
  irAPaginaDirecta: () => void;
  cambiarPagina: (delta: number) => void;
  recalcularLayoutPaginaActual: () => Promise<void>;
  agregarCorteV: () => void;
  eliminarCorteVPorIndice: (index: number) => boolean;
  quitarCorteV: () => void;
  limpiarCortesV: () => void;
  inicializarLimitesH: () => void;
  restablecerLimitesHorizontales: () => void;
  limpiarZonasExcluidas: () => void;
  autoDetectarLayoutActual: () => Promise<void>;
}

function leerRecorteActualDom(): number {
  if (typeof document === 'undefined') return 0;
  const el = document.getElementById('rng-recorte-pdf');
  return el instanceof HTMLInputElement ? Number.parseInt(el.value || '0', 10) || 0 : 0;
}

function setBtnAutoLayoutEstado(deshabilitado: boolean): void {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-auto-layout');
  if (!(btn instanceof HTMLButtonElement)) return;
  btn.classList.toggle('rotando-icono', deshabilitado);
  btn.disabled = deshabilitado;
}

function actualizarInputPagina(valor: number): void {
  if (typeof document === 'undefined') return;
  const inp = document.getElementById('input-pagina-actual');
  if (inp instanceof HTMLInputElement) inp.value = String(valor);
}

async function solicitarRecalculoPaginaBackend(num: number, state: PdfEngineState): Promise<DatosPaginaPdf | null> {
  const fnObtener = typeof window !== 'undefined' ? window.eel?.obtener_pagina_data : undefined;
  if (typeof fnObtener !== 'function') return null;
  const cortesV = state.getCortesV();
  const autoOcr = state.getTipoDocumento() === 'texto_escrito' ? false : leerAutoOcrActivoLegacy();
  return (await fnObtener(
    num, cortesV.length > 0 ? (cortesV as unknown as number[]) : null, state.getLimitesH(),
    obtenerDiccionarioConsolidadoLegacy() as DiccionarioData | null, false, autoOcr,
    state.getZonasExcluidas() as unknown as Array<Record<string, unknown>>, leerRecorteActualDom(), false
  )()) as DatosPaginaPdf | null;
}

function puedeAutoDetectarLayout(state: PdfEngineState): boolean {
  if (!state.getDatosPagina() || !state.getRutaPDFActual()) {
    mostrarToastPdfLegacy('Abre un documento para auto-detectar el diseño');
    return false;
  }
  if (leerModoMoverElementosLegacy()) toggleModoMoverElementosLegacy(false);
  if (state.getTipoDocumento() === 'texto_escrito') {
    mostrarToastPdfLegacy('El modo texto libre no requiere detección de diseño');
    return false;
  }
  return true;
}

export function crearPdfLayoutCortesEngine(
  state: PdfEngineState, onCargarPagina: (num: number) => Promise<void>, onGuardarEstado: () => void
): PdfLayoutCortesEngine {
  const irAPaginaDirecta = (): void => {
    state.sincronizarDesdeLegacy();
    if (state.getBloqueoCambioPagina()) { console.warn('[PDF] La página actual se está procesando. Por favor espera...'); return; }
    const inp = typeof document !== 'undefined' ? document.getElementById('input-pagina-actual') : null;
    const valor = inp instanceof HTMLInputElement ? Number.parseInt(inp.value, 10) : NaN;
    if (valor >= 1 && valor <= state.getTotalPaginas()) void onCargarPagina(valor - 1);
    else actualizarInputPagina(state.getPaginaActual() + 1);
  };

  const cambiarPagina = (delta: number): void => {
    state.sincronizarDesdeLegacy();
    if (state.getBloqueoCambioPagina()) { console.warn('[PDF] La página actual se está procesando. Por favor espera...'); return; }
    const nuevaPag = state.getPaginaActual() + delta;
    if (nuevaPag >= 0 && nuevaPag < state.getTotalPaginas()) void onCargarPagina(nuevaPag);
  };

  const aplicarResultadoRecalculo = (num: number, data: DatosPaginaPdf, imagenPrevia?: string): void => {
    if (!data.imagen && imagenPrevia) data.imagen = imagenPrevia;
    state.setEstado({ datosPagina: data });
    onGuardarEstado();
    if (data.oraciones) compilarLibroTeatroPaginaLegacy(num, data.oraciones);
    dibujarPdfLegacy();
  };

  const recalcularLayoutPaginaActual = async (): Promise<void> => {
    state.sincronizarDesdeLegacy();
    const datos = state.getDatosPagina();
    if (!datos) return;
    dibujarPdfLegacy();
    const num = state.getPaginaActual();
    const pagKey = num.toString();
    const memoria = state.getMemoriaLayout();
    memoria[pagKey] = { ...(memoria[pagKey] || {}), cortesV: clonarCortesV(state.getCortesV()), limitesH: clonarLimitesH(state.getLimitesH()) };
    state.setEstado({ memoriaLayout: memoria });
    onGuardarEstado();
    if (leerTutorialActivoLegacy() || leerModoSoloLecturaLegacy()) return;
    const miToken = state.incrementarTokenCarga();
    try {
      const data = await solicitarRecalculoPaginaBackend(num, state);
      if (miToken === state.getTokenCargaActual() && data) aplicarResultadoRecalculo(num, data, datos.imagen);
    } catch (e) {
      console.warn('[PDF] Error recalculando layout de página actual:', e);
    }
  };

  const inicializarLimitesH = (): void => {
    state.sincronizarDesdeLegacy();
    const datos = state.getDatosPagina();
    if (!datos) { state.setEstado({ limitesH: {} }); return; }
    state.setEstado({ limitesH: calcularLimitesHInicializados(state.getLimitesH(), state.getCortesV(), datos.alto_pagina_pdf ?? 0) });
  };

  const aplicarMutacionCortesV = (): void => {
    if (leerModoMoverElementosLegacy()) toggleModoMoverElementosLegacy(false);
    const pagKey = state.getPaginaActual().toString();
    const memoria = state.getMemoriaLayout();
    memoria[pagKey] = { ...(memoria[pagKey] || {}), configuradaManualmente: true };
    state.setEstado({ memoriaLayout: memoria });
    inicializarLimitesH();
    void recalcularLayoutPaginaActual();
  };

  const agregarCorteV = (): void => {
    state.sincronizarDesdeLegacy();
    const datos = state.getDatosPagina();
    if (!datos) return;
    const cortes = clonarCortesV(state.getCortesV());
    cortes.push({ x: ((datos.ancho_pagina_pdf ?? 0) / 2) + (cortes.length * 20), yMin: 0, yMax: datos.alto_pagina_pdf ?? 0 });
    state.setEstado({ cortesV: cortes, corteVSeleccionado: cortes.length - 1 });
    aplicarMutacionCortesV();
  };

  const eliminarCorteVPorIndice = (index: number): boolean => {
    state.sincronizarDesdeLegacy();
    const cortes = clonarCortesV(state.getCortesV());
    if (typeof index !== 'number' || index < 0 || index >= cortes.length) return false;
    cortes.splice(index, 1);
    state.setEstado({ cortesV: cortes, corteVSeleccionado: -1 });
    aplicarMutacionCortesV();
    return true;
  };

  const quitarCorteV = (): void => {
    state.sincronizarDesdeLegacy();
    const cortes = state.getCortesV();
    if (cortes.length > 0) eliminarCorteVPorIndice(cortes.length - 1);
  };

  const limpiarCortesV = (): void => {
    state.setEstado({ cortesV: [], corteVSeleccionado: -1 });
    aplicarMutacionCortesV();
  };

  const restablecerLimitesHorizontales = (): void => {
    state.sincronizarDesdeLegacy();
    const datos = state.getDatosPagina();
    if (!datos) return;
    if (leerModoMoverElementosLegacy()) toggleModoMoverElementosLegacy(false);
    const nuevos = calcularLimitesHInicializados(null, state.getCortesV(), datos.alto_pagina_pdf ?? 0);
    state.setEstado({ limitesH: nuevos });
    if (leerTutorialActivoLegacy()) { dibujarPdfLegacy(); return; }
    const pag = state.getPaginaActual();
    const memoria = state.getMemoriaLayout();
    memoria[pag.toString()] = { ...(memoria[pag.toString()] || {}), limitesHManual: true, limitesH: clonarLimitesH(nuevos) };
    state.setEstado({ memoriaLayout: memoria });
    onGuardarEstado();
    void onCargarPagina(pag);
    mostrarToastPdfLegacy('Límites horizontales restablecidos', 'reiniciar');
  };

  const limpiarZonasExcluidas = (): void => {
    state.sincronizarDesdeLegacy();
    if (!state.getDatosPagina()) return;
    state.setEstado({ zonasExcluidas: [] });
    if (leerTutorialActivoLegacy()) { dibujarPdfLegacy(); return; }
    onGuardarEstado();
    void onCargarPagina(state.getPaginaActual());
    mostrarToastPdfLegacy('Zonas de exclusión eliminadas', 'borrar');
  };

  const aplicarLayoutAutodetectadoManual = async (res: LayoutAutoDetectadoResponse): Promise<void> => {
    const clon = clonarLayoutIA(res);
    const limFinal = res.limitesH && typeof res.limitesH === 'object' ? clon.limitesH : state.getLimitesH();
    const pag = state.getPaginaActual();
    const memoria = state.getMemoriaLayout();
    memoria[pag.toString()] = {
      ...(memoria[pag.toString()] || {}),
      cortesV: clonarCortesV(clon.cortesV), limitesH: clonarLimitesH(limFinal),
      zonasExcluidas: clonarZonasExcluidas(clon.zonasExcluidas), _autoDetectado: true,
    };
    state.setEstado({ cortesV: clon.cortesV, limitesH: limFinal, zonasExcluidas: clon.zonasExcluidas, memoriaLayout: memoria });
    onGuardarEstado();
    dibujarPdfLegacy();
    await onCargarPagina(pag);
    const colsTxt = clon.cortesV.length > 0 ? `${clon.cortesV.length + 1} columnas` : '1 columna';
    const zonasTxt = clon.zonasExcluidas.length > 0 ? ` (${clon.zonasExcluidas.length} zonas excluidas)` : '';
    mostrarToastPdfLegacy(`Diseño detectado: ${colsTxt}${zonasTxt}`);
  };

  const autoDetectarLayoutActual = async (): Promise<void> => {
    state.sincronizarDesdeLegacy();
    if (!puedeAutoDetectarLayout(state)) return;
    setBtnAutoLayoutEstado(true);
    mostrarToastPdfLegacy('Analizando diseño y columnas con IA...');
    try {
      const fnAuto = typeof window !== 'undefined' ? window.eel?.autodetectar_layout_pagina : undefined;
      const res = typeof fnAuto === 'function' ? ((await fnAuto(state.getPaginaActual())()) as LayoutAutoDetectadoResponse | null) : null;
      if (res?.exito) await aplicarLayoutAutodetectadoManual(res);
      else mostrarToastPdfLegacy(`No se pudo detectar el diseño: ${res?.error || 'Error desconocido'}`);
    } catch (err) {
      console.error('Error auto-detectando layout:', err);
      mostrarToastPdfLegacy('Error en auto-detección de diseño');
    } finally {
      setBtnAutoLayoutEstado(false);
    }
  };

  return {
    irAPaginaDirecta, cambiarPagina, recalcularLayoutPaginaActual,
    agregarCorteV, eliminarCorteVPorIndice, quitarCorteV, limpiarCortesV,
    inicializarLimitesH, restablecerLimitesHorizontales, limpiarZonasExcluidas, autoDetectarLayoutActual,
  };
}
