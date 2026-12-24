import {
  establecerModoLecturaUI,
  obtenerModoLecturaPreferido,
} from '../audio/karaokeControles';
import {
  asegurarCambiosGuardadosAntesDeCambiarPdf,
  consumirUltimoDescartePdf,
} from '../../components/editor/guardadoSeguroStore';
import {
  abrirLanzadorLegacy, abrirModalOCRDecisionLegacy, cargarHistorialChatDocumentoLegacy,
  cerrarEditorTextoLegacy, cerrarLanzadorLegacy, destruirBienvenidaLegacy, detenerLecturaLegacy,
  iniciarBatchOCRLegacy, leerEstadoPdfLegacy, leerModoSoloLecturaLegacy,
  limpiarEstadoMoverElementosLegacy, limpiarResaltadoBusquedaLegacy, liraAlertPdfLegacy,
  mostrarBienvenidaLegacy, reiniciarLibroTeatroLegacy, sincronizarConfigTabsDesdeAjustesLegacy,
  toggleOpcionesSegmentacionPdfLegacy,
} from '../../core/runtime/pdfRuntime';
import {
  $ajustes, $ajustesHidratados, guardarAjustesParciales, hidratarAjustesDesdeBackend,
} from '../../store';
import {
  clonarCortesV, clonarLimitesH, clonarZonasExcluidas, tieneLimitesHActivos,
} from './pdfLayoutPure';
import type { PdfEngineState } from './pdfState';
import type {
  MemoriaLayoutLibro, OpcionesAbrirDocumento, ProgresoLibroPdf, SegmentacionLibro,
} from './types';

export interface PdfDocumentoEngine {
  abrirBuscador: () => Promise<boolean>;
  abrirDocumentoDesdeRuta: (
    ruta: string, esTemporal?: boolean, esCaptura?: boolean, opciones?: OpcionesAbrirDocumento
  ) => Promise<void>;
  guardarEstadoPaginaActual: () => void;
}

function leerCheckDom(id: string, fallback: boolean): boolean {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.checked : fallback;
}

function leerNumeroDom(id: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id);
  const parsed = el instanceof HTMLInputElement ? Number.parseFloat(el.value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function limpiarAntesAbrirDocumento(state: PdfEngineState, tipoDoc: string): void {
  limpiarResaltadoBusquedaLegacy(false);
  state.setEstado({ tipoDocumento: tipoDoc, resaltadoBusqueda: null, resaltadoBBox: null, _liraSnippetsMap: {} });
  cerrarEditorTextoLegacy();
  state.obtenerCapaEditor()?.replaceChildren();
  limpiarEstadoMoverElementosLegacy();
}

function reiniciarEstadoVisualDocumento(state: PdfEngineState, ruta: string): void {
  state.setEstado({
    rutaPDFActual: ruta, paginaActual: 0, datosPagina: null, oracionActiva: null,
    memoriaLayout: {}, cortesV: [], limitesH: {}, zonasExcluidas: [],
  });
  const wrapper = state.obtenerCropWrapper();
  if (wrapper) { wrapper.style.width = ''; wrapper.style.height = ''; }
  const canvas = state.obtenerCanvas();
  if (canvas) { canvas.style.left = ''; canvas.style.top = ''; }
  reiniciarLibroTeatroLegacy(ruta);
}

function aplicarDomSegmentacionFueraTab(seg: Required<SegmentacionLibro>): void {
  if (typeof document === 'undefined') return;
  const chkMain = document.getElementById('chk-detectar-sangria-main');
  if (chkMain instanceof HTMLInputElement && !chkMain.closest('[data-v3-tab]')) chkMain.checked = seg.detectarSangria;
  const rngMain = document.getElementById('rng-sensibilidad-salto-main');
  if (rngMain instanceof HTMLInputElement && !rngMain.closest('[data-v3-tab]')) rngMain.value = String(seg.sensibilidadSalto);
  const lblMain = document.getElementById('lbl-sensibilidad-main');
  if (lblMain && !lblMain.closest('[data-v3-tab]')) lblMain.textContent = String(seg.sensibilidadSalto);
}

async function aplicarSegmentacionProgreso(segRaw: Record<string, unknown>): Promise<void> {
  if (!$ajustesHidratados.get()) await hidratarAjustesDesdeBackend();
  const actual = $ajustes.get();
  const seg: Required<SegmentacionLibro> = {
    usarBloquesNativos: typeof segRaw.usarBloquesNativos === 'boolean' ? segRaw.usarBloquesNativos : (actual.usarBloquesNativos ?? true),
    sensibilidadSalto: typeof segRaw.sensibilidadSalto === 'number' && Number.isFinite(segRaw.sensibilidadSalto) ? segRaw.sensibilidadSalto : (actual.sensibilidadSalto ?? 0.5),
    detectarSangria: typeof segRaw.detectarSangria === 'boolean' ? segRaw.detectarSangria : (actual.detectarSangria ?? true),
  };
  $ajustes.set({ ...actual, ...seg });
  sincronizarConfigTabsDesdeAjustesLegacy($ajustes.get());
  aplicarDomSegmentacionFueraTab(seg);
  toggleOpcionesSegmentacionPdfLegacy();
  await guardarAjustesParciales(seg);
}

async function restaurarProgresoDocumento(state: PdfEngineState, ruta: string): Promise<void> {
  const fnProgreso = typeof window !== 'undefined' ? window.eel?.cargar_progreso_libro : undefined;
  if (typeof fnProgreso !== 'function') return;
  const progreso = (await fnProgreso(ruta)()) as ProgresoLibroPdf | null;
  if (!progreso) return;
  const pagina = typeof progreso.ultima_pagina === 'number' ? progreso.ultima_pagina : (typeof progreso.pagina === 'number' ? progreso.pagina : 0);
  const layouts = (progreso.layouts ?? progreso.layout ?? {}) as MemoriaLayoutLibro;
  const layoutPag = layouts[pagina.toString()];
  state.setEstado({
    paginaActual: pagina, memoriaLayout: layouts,
    cortesV: clonarCortesV(layoutPag?.cortesV),
    limitesH: clonarLimitesH(layoutPag?.limitesH),
    zonasExcluidas: clonarZonasExcluidas(layoutPag?.zonasExcluidas),
  });
  if (progreso.segmentacion) await aplicarSegmentacionProgreso(progreso.segmentacion);
}

function restaurarSelectorVozSiExiste(): void {
  const voz = leerEstadoPdfLegacy().vozPredeterminada;
  if (!voz || typeof document === 'undefined') return;
  const sel = document.getElementById('selector-voz-live');
  if (sel instanceof HTMLSelectElement && Array.from(sel.options).some((o) => o.value === voz)) sel.value = voz;
}

function actualizarTotalPaginasDoc(state: PdfEngineState, totalPag?: number): void {
  if (typeof totalPag !== 'number' || totalPag <= 0) return;
  state.setEstado({ totalPaginas: totalPag });
  const totEl = typeof document !== 'undefined' ? document.getElementById('total-paginas-texto') : null;
  if (totEl) totEl.textContent = `/ ${totalPag}`;
}

async function despacharOcrEscaneado(
  state: PdfEngineState, esCaptura: boolean, onCargarPagina: (num: number) => Promise<void>
): Promise<boolean> {
  if (esCaptura) { await onCargarPagina(state.getPaginaActual()); return true; }
  const pref = typeof localStorage !== 'undefined' ? localStorage.getItem('lira_preferencia_ocr') : null;
  if (pref === 'batch') { iniciarBatchOCRLegacy(0, state.getTotalPaginas() || null); return true; }
  if (pref === 'demanda' || pref === 'ignorar') { await onCargarPagina(state.getPaginaActual()); return true; }
  abrirModalOCRDecisionLegacy();
  return true;
}

async function evaluarDocumentoEscaneado(
  state: PdfEngineState, tipoDoc: string, esCaptura: boolean, onCargarPagina: (num: number) => Promise<void>
): Promise<boolean> {
  const fnDetectar = typeof window !== 'undefined' ? window.eel?.detectar_si_documento_es_escaneado : undefined;
  if (tipoDoc === 'texto_escrito' || typeof fnDetectar !== 'function') return false;
  try {
    const docInfo = (await fnDetectar()()) as { total_paginas?: number; es_escaneado?: boolean; completamente_cacheado?: boolean } | boolean;
    if (!docInfo || typeof docInfo !== 'object') return false;
    actualizarTotalPaginasDoc(state, docInfo.total_paginas);
    if (!docInfo.es_escaneado || docInfo.completamente_cacheado) return false;
    return await despacharOcrEscaneado(state, esCaptura, onCargarPagina);
  } catch (e) {
    console.warn('[PDF] Error comprobando si es documento escaneado:', e);
    return false;
  }
}

function construirSegmentacionActual(): SegmentacionLibro {
  const aj = $ajustes.get();
  return {
    usarBloquesNativos: leerCheckDom('chk-usar-bloques', aj.usarBloquesNativos ?? true),
    sensibilidadSalto: leerNumeroDom('rng-sensibilidad-salto-main', aj.sensibilidadSalto ?? 0.5),
    detectarSangria: leerCheckDom('chk-detectar-sangria-main', aj.detectarSangria ?? true),
  };
}

export function crearPdfDocumentoEngine(
  state: PdfEngineState, onCargarPagina: (num: number) => Promise<void>
): PdfDocumentoEngine {
  const guardarEstadoPaginaActual = (): void => {
    state.sincronizarDesdeLegacy();
    const ruta = state.getRutaPDFActual();
    const datos = state.getDatosPagina();
    if (!ruta || !datos || leerModoSoloLecturaLegacy() || datos._esSoloLectura) return;
    const pag = state.getPaginaActual();
    const pagKey = pag.toString();
    const memoria = state.getMemoriaLayout();
    const cortesV = state.getCortesV();
    const limitesH = state.getLimitesH();
    const prevManual = memoria[pagKey]?.limitesHManual;
    memoria[pagKey] = {
      ...(memoria[pagKey] || {}),
      cortesV: clonarCortesV(cortesV), limitesH: clonarLimitesH(limitesH),
      zonasExcluidas: clonarZonasExcluidas(state.getZonasExcluidas()),
      width: datos.ancho_pagina_pdf, height: datos.alto_pagina_pdf, escala: datos.factor_zoom,
      canvasWidth: datos.ancho_img, canvasHeight: datos.alto_img,
      limitesHManual: prevManual !== undefined ? prevManual : tieneLimitesHActivos(limitesH, datos.alto_pagina_pdf),
    };
    state.setEstado({ memoriaLayout: memoria });
    const fnGuardar = typeof window !== 'undefined' ? window.eel?.guardar_progreso_libro : undefined;
    if (typeof fnGuardar === 'function') {
      void fnGuardar(ruta, pag, memoria as unknown as Record<string, unknown>, construirSegmentacionActual() as unknown as Record<string, unknown>)();
    }
  };

async function sincronizarModoLecturaAlAbrirDocumento(): Promise<void> {
  const fnEstado = typeof window !== 'undefined' ? window.eel?.obtener_estado_modo_lectura : undefined;
  if (typeof fnEstado !== 'function') return;
  try {
    const estado = await fnEstado()();
    if (estado?.es_documento_comic) {
      establecerModoLecturaUI('comic', {
        silencioso: true,
        persistirPreferencia: false,
        direccionComic: estado.direccion_sugerida === 'rtl' ? 'rtl' : 'ltr',
      });
      return;
    }
    establecerModoLecturaUI(obtenerModoLecturaPreferido(), {
      silencioso: true,
      persistirPreferencia: false,
    });
  } catch {
    // Mantener modo actual si el bridge aún no expone el método
  }
}

  const abrirDocumentoDesdeRuta = async (
    ruta: string, esTemporal = false, esCaptura = false, opciones: OpcionesAbrirDocumento = {}
  ): Promise<void> => {
    const puedeContinuar = await asegurarCambiosGuardadosAntesDeCambiarPdf(ruta);
    if (!puedeContinuar) return;
    const tipoDoc = opciones.tipoDocumento || (esCaptura ? 'captura' : 'pdf');
    limpiarAntesAbrirDocumento(state, tipoDoc);
    const fnCargarDoc = typeof window !== 'undefined' ? window.eel?.cargar_documento : undefined;
    if (typeof fnCargarDoc === 'function' && !(await fnCargarDoc(ruta, tipoDoc)())) {
      console.error('[PDF] Error cargando documento en Python:', ruta);
      liraAlertPdfLegacy('No se pudo cargar el documento.', 'error');
      return;
    }
    reiniciarEstadoVisualDocumento(state, ruta);
    await sincronizarModoLecturaAlAbrirDocumento();
    if (!esTemporal) await restaurarProgresoDocumento(state, ruta);
    restaurarSelectorVozSiExiste();
    cargarHistorialChatDocumentoLegacy();
    if (await evaluarDocumentoEscaneado(state, tipoDoc, esCaptura, onCargarPagina)) return;
    await onCargarPagina(state.getPaginaActual());
  };

  const mostrarBienvenidaOLanzadorSiVacio = (): void => {
    if (state.getRutaPDFActual()) return;
    const bienvenida = typeof document !== 'undefined' ? document.getElementById('lira-bienvenida') : null;
    if (bienvenida) mostrarBienvenidaLegacy();
    else abrirLanzadorLegacy();
  };

  const abrirBuscador = async (): Promise<boolean> => {
    const puedeContinuar = await asegurarCambiosGuardadosAntesDeCambiarPdf();
    if (!puedeContinuar) return false;
    detenerLecturaLegacy();
    if (state.getRutaPDFActual()) guardarEstadoPaginaActual();
    const fnSel = typeof window !== 'undefined' ? window.eel?.seleccionar_archivo : undefined;
    const ruta = typeof fnSel === 'function' ? await fnSel()() : null;
    if (ruta && typeof ruta === 'string') {
      consumirUltimoDescartePdf();
      destruirBienvenidaLegacy();
      cerrarLanzadorLegacy();
      await abrirDocumentoDesdeRuta(ruta);
      return true;
    }
    if (consumirUltimoDescartePdf() && state.getRutaPDFActual()) {
      await onCargarPagina(state.getPaginaActual());
    }
    mostrarBienvenidaOLanzadorSiVacio();
    return false;
  };

  return { abrirBuscador, abrirDocumentoDesdeRuta, guardarEstadoPaginaActual };
}
