import {
  cerrarEditorTextoLegacy, compilarLibroTeatroPaginaLegacy, cargarPaginaSoloLecturaRapidaLegacy,
  cargarYRenderizarElementosMoverLegacy, detenerLecturaLegacy, dibujarPdfLegacy, iniciarLecturaLegacy,
  leerAutoLayoutActivoLegacy, leerAutoOcrActivoLegacy, leerAutoContinuarLecturaLegacy,
  leerModoEditorTextoLegacy, leerModoMoverElementosLegacy, leerModoSoloLecturaLegacy,
  leerPreservarResaltadoLegacy, leerResaltadoPaginaLegacy, leerZoomPdfLegacy,
  limpiarCapaMoverElementosLegacy, limpiarResaltadoBusquedaLegacy, ocultarHUDScannerOCRLegacy,
  obtenerDiccionarioConsolidadoLegacy, renderizarBloquesEditorLegacy,
} from '../../core/runtime/pdfRuntime';
import { asegurarGuardadoEditorAntesDeCambiarPagina } from '../comic/editorVinietasEngine';
import type { DiccionarioData } from '../../types/bridge';
import {
  leerValorDomPdf, programarPreRenderizadoYPreTraduccion,
} from './pdfCargaPreRender';
import {
  clonarCortesV, clonarLayoutIA, clonarLimitesH, clonarZonasExcluidas,
  normalizarLimitesHConAltoPagina, resolverCortesVDesdeMemoria, resolverLimitesHDesdeMemoria,
} from './pdfLayoutPure';
import type { PdfEngineState } from './pdfState';
import type {
  ContextoCargaPagina, DatosPaginaPdf, DiccionarioPdfActivo, LayoutAutoDetectadoResponse, LayoutClonado,
} from './types';

export { _obtenerConfigTraduccionPreRender } from './pdfCargaPreRender';

interface EstadoHerramientasPagina { editorEstabaActivo: boolean; moverEstabaActivo: boolean; }
export interface PdfCargaEngine { bloquearControlesNavegacion: (bloqueado: boolean) => void; cargarPagina: (num: number) => Promise<void>; }

function animarFadeInLayout(miToken: number, state: PdfEngineState): void {
  state.cancelarFadeRaf();
  if (typeof requestAnimationFrame !== 'function') return;
  const tInicio = performance.now();
  const step = (ahora: number) => {
    if (miToken !== state.getTokenCargaActual() || state.estaDestruido()) { state.setFadeRafId(null); return; }
    const prog = Math.min(1, (ahora - tInicio) / 180);
    if (prog < 1) {
      state.setEstado({ _alphaLayoutIA: prog });
      dibujarPdfLegacy();
      state.setFadeRafId(requestAnimationFrame(step));
    } else {
      state.setEstado({ _alphaLayoutIA: null });
      state.setFadeRafId(null);
      dibujarPdfLegacy();
    }
  };
  state.setFadeRafId(requestAnimationFrame(step));
}

function sincronizarLayoutPendiente(canvas: HTMLCanvasElement, ctxCarga: ContextoCargaPagina, state: PdfEngineState): void {
  if (ctxCarga.layoutPendiente) {
    state.setEstado({
      cortesV: ctxCarga.layoutPendiente.cortesV,
      limitesH: ctxCarga.layoutPendiente.limitesH,
      zonasExcluidas: ctxCarga.layoutPendiente.zonasExcluidas,
    });
    ctxCarga.layoutPendiente = null;
    canvas.classList.remove('canvas-procesando-layout');
  } else if (ctxCarga.esperaAutoLayout) {
    canvas.classList.add('canvas-procesando-layout');
  }
}

function aplicarImagenVistaRapida(
  vistaRapida: DatosPaginaPdf, miToken: number, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): void {
  const imgRapida = new Image();
  imgRapida.onload = () => {
    if (miToken !== state.getTokenCargaActual() || state.estaDestruido()) return;
    const canvas = state.obtenerCanvas();
    if (!canvas) return;
    const ancho = vistaRapida.ancho_img ?? canvas.width;
    const alto = vistaRapida.alto_img ?? canvas.height;
    const zoom = leerZoomPdfLegacy();
    if (canvas.width !== ancho) canvas.width = ancho;
    if (canvas.height !== alto) canvas.height = alto;
    canvas.style.width = `${ancho * zoom}px`;
    canvas.style.height = `${alto * zoom}px`;
    state.setEstado({ imagenCacheadaCanvas: imgRapida, imagenCacheadaSrc: vistaRapida.imagen ?? null });
    ctxCarga.imagenNuevaLista = true;
    canvas.classList.remove('canvas-sin-imagen');
    sincronizarLayoutPendiente(canvas, ctxCarga, state);
    canvas.getContext('2d')?.drawImage(imgRapida, 0, 0);
    dibujarPdfLegacy();
  };
  if (vistaRapida.imagen) imgRapida.src = vistaRapida.imagen;
}

async function iniciarVistaRapidaPagina(
  num: number, miToken: number, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): Promise<DatosPaginaPdf | null> {
  const fn = typeof window !== 'undefined' ? window.eel?.obtener_vista_rapida_pagina : undefined;
  if (typeof fn !== 'function') return null;
  try {
    const vista = (await fn(num)()) as DatosPaginaPdf | null;
    if (miToken !== state.getTokenCargaActual()) return null;
    if (vista?.imagen) {
      ctxCarga.imagenVistaRapida = vista.imagen;
      aplicarImagenVistaRapida(vista, miToken, ctxCarga, state);
    }
    return vista;
  } catch (e) {
    console.warn('[PDF] No se pudo cargar vista previa rápida:', e);
    return null;
  }
}

function aplicarLayoutIAPostDeteccion(
  clon: LayoutClonado, desdeCache: boolean, miToken: number, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): void {
  if (!ctxCarga.imagenNuevaLista) { ctxCarga.layoutPendiente = clon; return; }
  state.setEstado({ cortesV: clon.cortesV, limitesH: clon.limitesH, zonasExcluidas: clon.zonasExcluidas });
  state.obtenerCanvas()?.classList.remove('canvas-procesando-layout');
  if (desdeCache) dibujarPdfLegacy();
  else animarFadeInLayout(miToken, state);
}

async function iniciarLayoutIAPagina(
  num: number, clave: string, miToken: number, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): Promise<LayoutAutoDetectadoResponse | null> {
  const fn = typeof window !== 'undefined' ? window.eel?.autodetectar_layout_pagina : undefined;
  if (!ctxCarga.esperaAutoLayout || typeof fn !== 'function') return null;
  try {
    const layoutIA = (await fn(num)()) as LayoutAutoDetectadoResponse | null;
    if (miToken !== state.getTokenCargaActual() || !layoutIA?.exito) return layoutIA ?? null;
    const clon = clonarLayoutIA(layoutIA);
    const memoria = state.getMemoriaLayout();
    memoria[clave] = { ...(memoria[clave] || {}), ...clonarLayoutIA(layoutIA), _autoDetectado: true };
    state.setEstado({ memoriaLayout: memoria });
    aplicarLayoutIAPostDeteccion(clon, Boolean(layoutIA.desde_cache), miToken, ctxCarga, state);
    return layoutIA;
  } catch (errLayout) {
    console.warn('[PDF] No se pudo auto-detectar layout en navegación:', errLayout);
    return null;
  }
}

function resolverLayoutEfectivoPagina(
  num: number, clave: string, layoutIA: LayoutAutoDetectadoResponse | null, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): void {
  if (ctxCarga.esTextoEscrito) { state.setEstado({ cortesV: [], limitesH: {}, zonasExcluidas: [] }); return; }
  const memoria = state.getMemoriaLayout();
  if (layoutIA?.exito) {
    const clon = clonarLayoutIA(layoutIA);
    memoria[clave] = { ...(memoria[clave] || {}), ...clonarLayoutIA(layoutIA), _autoDetectado: true };
    state.setEstado({ cortesV: clon.cortesV, limitesH: clon.limitesH, zonasExcluidas: clon.zonasExcluidas, memoriaLayout: memoria });
    return;
  }
  const cortesV = resolverCortesVDesdeMemoria(num, clave, memoria, ctxCarga.yaConfigurado, ctxCarga.usarAutoLayout);
  const altoDatos = state.getDatosPagina()?.alto_pagina_pdf ?? 0;
  const limitesH = resolverLimitesHDesdeMemoria(num, clave, memoria, cortesV, altoDatos, ctxCarga.usarAutoLayout);
  state.setEstado({ cortesV, limitesH, zonasExcluidas: clonarZonasExcluidas(memoria[clave]?.zonasExcluidas) });
}

function crearContextoCargaPagina(clave: string, state: PdfEngineState): ContextoCargaPagina {
  const tipoDoc = state.getTipoDocumento();
  const esTextoEscrito = tipoDoc === 'texto_escrito';
  const esCapturaDoc = tipoDoc === 'captura';
  const usarAutoLayout = Boolean(leerAutoLayoutActivoLegacy() && !esTextoEscrito && !esCapturaDoc);
  const mem = state.getMemoriaLayout()[clave];
  const yaConfigurado = !esTextoEscrito && Boolean(mem && (mem.configuradaManualmente || mem.limitesHManual || mem._autoDetectado));
  return {
    esTextoEscrito, esCapturaDoc, usarAutoLayout, yaConfigurado,
    esperaAutoLayout: usarAutoLayout && !yaConfigurado,
    imagenVistaRapida: null, imagenNuevaLista: false, layoutPendiente: null,
  };
}

function actualizarInputPaginaDOM(num: number): void {
  if (typeof document === 'undefined') return;
  const inp = document.getElementById('input-pagina-actual');
  if (inp instanceof HTMLInputElement) inp.value = String(num + 1);
}

function actualizarCanvasYTotalDOM(canvas: HTMLCanvasElement | null, data: DatosPaginaPdf, total: number): void {
  const totEl = typeof document !== 'undefined' ? document.getElementById('total-paginas-texto') : null;
  if (totEl) totEl.textContent = `/ ${total}`;
  if (!canvas || !data.ancho_img || !data.alto_img) return;
  if (canvas.width !== data.ancho_img) canvas.width = data.ancho_img;
  if (canvas.height !== data.alto_img) canvas.height = data.alto_img;
}

function restaurarHerramientasYLookaheadOCR(
  num: number, herramientas: EstadoHerramientasPagina, esTextoEscrito: boolean, totalPaginas: number
): void {
  if (herramientas.editorEstabaActivo) renderizarBloquesEditorLegacy();
  if (herramientas.moverEstabaActivo || leerModoMoverElementosLegacy()) cargarYRenderizarElementosMoverLegacy();
  const fnPreCache = typeof window !== 'undefined' ? window.eel?.pre_cache_ocr_pagina : undefined;
  if (!esTextoEscrito && num < totalPaginas - 1 && typeof fnPreCache === 'function') fnPreCache(num + 1)();
}

async function solicitarDatosPaginaBackend(
  num: number, dictActivo: DiccionarioPdfActivo, ctxCarga: ContextoCargaPagina, state: PdfEngineState
): Promise<DatosPaginaPdf | null> {
  const fnObtener = typeof window !== 'undefined' ? window.eel?.obtener_pagina_data : undefined;
  if (typeof fnObtener !== 'function') return null;
  const recorte = Number.parseInt(leerValorDomPdf('rng-recorte-pdf', '0'), 10) || 0;
  const autoOcr = ctxCarga.esTextoEscrito ? false : (ctxCarga.esCapturaDoc ? true : leerAutoOcrActivoLegacy());
  const cortesV = state.getCortesV();
  try {
    return (await fnObtener(
      num, cortesV.length > 0 ? (cortesV as unknown as number[]) : null, state.getLimitesH(),
      dictActivo as DiccionarioData | null, false, autoOcr,
      state.getZonasExcluidas() as unknown as Array<Record<string, unknown>>, recorte, !ctxCarga.imagenVistaRapida
    )()) as DatosPaginaPdf | null;
  } finally {
    ocultarHUDScannerOCRLegacy();
  }
}

function dispararLookaheadLayout(num: number, totalPaginas: number, usarAutoLayout: boolean): void {
  const fnLook = typeof window !== 'undefined' ? window.eel?.iniciar_lookahead_layout : undefined;
  if (usarAutoLayout && typeof fnLook === 'function') fnLook(num, totalPaginas, true)();
}

export function crearPdfCargaEngine(state: PdfEngineState, onGuardarEstado: () => void): PdfCargaEngine {
  const bloquearControlesNavegacion = (bloqueado: boolean): void => {
    state.setEstado({ bloqueoCambioPagina: bloqueado });
    if (typeof document === 'undefined') return;
    const sels = '.btn-nav, #btn-prev, #btn-next, .zen-btn-nav, #btn-pagina-ant, #btn-pagina-sig, #input-pagina-actual';
    document.querySelectorAll(sels).forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      el.classList.toggle('nav-bloqueado-cargando', bloqueado);
      el.style.pointerEvents = bloqueado ? 'none' : '';
      el.style.opacity = bloqueado ? '0.5' : '';
    });
  };

  const prepararTransicionPagina = (num: number): EstadoHerramientasPagina => {
    state.limpiarTimerAutoContinuar();
    detenerLecturaLegacy();
    if (leerPreservarResaltadoLegacy() && leerResaltadoPaginaLegacy() === num) state.setEstado({ _preservarResaltadoEnSalto: false });
    else limpiarResaltadoBusquedaLegacy(false);
    if (state.getDatosPagina()) onGuardarEstado();
    bloquearControlesNavegacion(true);
    const herramientas = { editorEstabaActivo: leerModoEditorTextoLegacy(), moverEstabaActivo: leerModoMoverElementosLegacy() };
    cerrarEditorTextoLegacy();
    state.obtenerCapaEditor()?.replaceChildren();
    limpiarCapaMoverElementosLegacy();
    state.setEstado({ indiceOracion: -1, corteVSeleccionado: -1, paginaActual: num });
    actualizarInputPaginaDOM(num);
    return herramientas;
  };

  const aplicarDatosPaginaRenderizados = (
    num: number, clave: string, data: DatosPaginaPdf, herramientas: EstadoHerramientasPagina, esTextoEscrito: boolean
  ): void => {
    const total = data.total_paginas ?? state.getTotalPaginas();
    const limNorm = normalizarLimitesHConAltoPagina(state.getLimitesH(), state.getCortesV(), data.alto_pagina_pdf ?? 0);
    const memoria = state.getMemoriaLayout();
    memoria[clave] = {
      ...(memoria[clave] || {}), width: data.ancho_pagina_pdf, height: data.alto_pagina_pdf, escala: data.factor_zoom,
      canvasWidth: data.ancho_img, canvasHeight: data.alto_img,
      cortesV: clonarCortesV(state.getCortesV()), limitesH: clonarLimitesH(limNorm),
      limitesHManual: memoria[clave]?.limitesHManual || false,
    };
    state.setEstado({ datosPagina: data, totalPaginas: total, limitesH: limNorm, memoriaLayout: memoria });
    onGuardarEstado();
    if (data.oraciones) compilarLibroTeatroPaginaLegacy(num, data.oraciones);
    actualizarInputPaginaDOM(num);
    actualizarCanvasYTotalDOM(state.obtenerCanvas(), data, total);
    dibujarPdfLegacy();
    restaurarHerramientasYLookaheadOCR(num, herramientas, esTextoEscrito, total);
  };

  const finalizarCargaPagina = (miToken: number, resolveCarga: () => void): void => {
    resolveCarga();
    if (miToken !== state.getTokenCargaActual() || state.estaDestruido()) return;
    state.obtenerCanvas()?.classList.remove('canvas-procesando-layout');
    ocultarHUDScannerOCRLegacy();
    bloquearControlesNavegacion(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lira:pagina-cargada', {
          detail: { pagina: state.getPaginaActual(), ruta: state.getRutaPDFActual() || '' },
        })
      );
    }
    if (leerAutoContinuarLecturaLegacy()) {
      state.setEstado({ autoContinuarLectura: false });
      state.setTimerAutoContinuar(setTimeout(() => {
        state.limpiarTimerAutoContinuar();
        if (miToken === state.getTokenCargaActual() && !state.estaDestruido()) {
          iniciarLecturaLegacy();
        }
      }, 100));
    }
  };

  const ejecutarFlujoCarga = async (num: number, miToken: number, herramientas: EstadoHerramientasPagina): Promise<void> => {
    const clave = num.toString();
    const ctxCarga = crearContextoCargaPagina(clave, state);
    const [, layoutIA] = await Promise.all([
      iniciarVistaRapidaPagina(num, miToken, ctxCarga, state),
      iniciarLayoutIAPagina(num, clave, miToken, ctxCarga, state),
    ]);
    if (miToken !== state.getTokenCargaActual()) return;
    resolverLayoutEfectivoPagina(num, clave, layoutIA, ctxCarga, state);
    dispararLookaheadLayout(num, state.getTotalPaginas(), ctxCarga.usarAutoLayout);
    const dictActivo = obtenerDiccionarioConsolidadoLegacy();
    const data = await solicitarDatosPaginaBackend(num, dictActivo, ctxCarga, state);
    if (miToken !== state.getTokenCargaActual() || !data) return;
    if (!data.imagen && ctxCarga.imagenVistaRapida) data.imagen = ctxCarga.imagenVistaRapida;
    aplicarDatosPaginaRenderizados(num, clave, data, herramientas, ctxCarga.esTextoEscrito);
    programarPreRenderizadoYPreTraduccion(num, data, ctxCarga.esTextoEscrito, ctxCarga.usarAutoLayout, dictActivo, state);
  };

  const cargarPagina = async (num: number): Promise<void> => {
    state.sincronizarDesdeLegacy();
    if (!state.getRutaPDFActual()) return;
    await asegurarGuardadoEditorAntesDeCambiarPagina(num);
    if (leerModoSoloLecturaLegacy()) {
      state.setEstado({ paginaActual: num });
      actualizarInputPaginaDOM(num);
      if (await cargarPaginaSoloLecturaRapidaLegacy(num)) return;
    }
    const herramientas = prepararTransicionPagina(num);
    const { token: miToken, resolve } = state.iniciarPromesaCargaActual();
    try {
      await ejecutarFlujoCarga(num, miToken, herramientas);
    } catch (err) {
      console.error('[PDF] Error en cargarPagina:', err);
    } finally {
      finalizarCargaPagina(miToken, resolve);
    }
  };

  return { bloquearControlesNavegacion, cargarPagina };
}
