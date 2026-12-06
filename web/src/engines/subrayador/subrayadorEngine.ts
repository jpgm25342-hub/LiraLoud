import {
  actualizarCapaSoloLecturaSubrayadoLegacy,
  agregarSubrayadosLoteEel,
  desactivarOtrosModosEdicionLegacy,
  eliminarSubrayadoPuntoEel,
  eliminarSubrayadosAreaEel,
  guardarColorSubrayadorLegacy,
  leerContextoDocumentoSubrayadoLegacy,
  leerEstadoSubrayadorLegacy,
  notificarColorSubrayadorCambiadoLegacy,
  notificarTrazoSubrayadoTutorialLegacy,
} from '../../compat/subrayadorLegacyHelpers';
import type { PalabraPdf } from '../../compat/visorLegacyTypes';
import { sincronizarEstadoSubrayadorLegacy } from '../../compat/tutorialBridge';
import { crearControladorOverlaysSubrayado } from './subrayadorOverlays';
import { crearControladorPanelSubrayado } from './subrayadorPanel';
import {
  ordenarPalabrasPorLectura,
  sanitizarColorHexSubrayado,
} from './subrayadorPure';
import type { SubrayadorEngineAPI, SubrayadorMountRefs } from './types';

function crearRefsVacias(): SubrayadorMountRefs {
  return { canvas: null, cropWrapper: null, visorContainer: null, modalSubrayados: null, panelSubrayados: null, extractedTexts: null, colorPalette: null, colorDropdownBtn: null };
}

function actualizarClasesBotonModo(esSubrayador: boolean, activo: boolean): void {
  if (typeof document === 'undefined') return;
  const groupId = esSubrayador ? 'group-highlight' : 'group-erase';
  const zenSelector = esSubrayador ? '.zen-item-subrayador' : '.zen-item-borrador';
  const btnGroup = document.getElementById(groupId);
  if (btnGroup) btnGroup.classList.toggle('active', activo);
  document.querySelectorAll(zenSelector).forEach((el) => {
    el.classList.toggle('tool-active-underline', activo);
  });
}

function resolverRef<T>(nuevo: T | undefined, actual: T): T {
  return nuevo !== undefined ? nuevo : actual;
}

function esPalabraPdf(item: unknown): item is PalabraPdf {
  if (typeof item !== 'object' || item === null) return false;
  const rec = item as Record<string, unknown>;
  return typeof rec.texto === 'string' && Array.isArray(rec.bbox) && rec.bbox.length >= 4;
}

function resolverNodoClickPalette(ref: HTMLElement | null, id: string): HTMLElement | null {
  if (ref) return ref;
  return typeof document !== 'undefined' ? document.getElementById(id) : null;
}

export function crearMotorSubrayador(): SubrayadorEngineAPI {
  let refs: SubrayadorMountRefs = crearRefsVacias();
  let palabrasEnTrazo: PalabraPdf[] = [];
  let paletteController: AbortController | null = null;

  const overlays = crearControladorOverlaysSubrayado(() => refs);
  const panel = crearControladorPanelSubrayado(() => refs);

  function aplicarToggleModo(esSubrayador: boolean, activo?: boolean): void {
    const estado = leerEstadoSubrayadorLegacy();
    const actual = esSubrayador ? estado.modoSubrayadorActivo : estado.modoBorradorActivo;
    const nuevoEstado = typeof activo === 'boolean' ? activo : !actual;
    sincronizarEstadoSubrayadorLegacy(
      esSubrayador ? { modoSubrayadorActivo: nuevoEstado } : { modoBorradorActivo: nuevoEstado }
    );
    actualizarClasesBotonModo(esSubrayador, nuevoEstado);

    if (nuevoEstado) {
      if (esSubrayador) toggleModoBorrador(false);
      else toggleModoSubrayador(false);
      desactivarOtrosModosEdicionLegacy();
      overlays.actualizarCursorSubrayador();
    } else {
      overlays.restaurarCursorCanvas();
    }
    actualizarCapaSoloLecturaSubrayadoLegacy();
  }

  function toggleModoSubrayador(activo?: boolean): void {
    aplicarToggleModo(true, activo);
  }

  function toggleModoBorrador(activo?: boolean): void {
    aplicarToggleModo(false, activo);
  }

  function setSubrayadoColor(colorHex: string, activar = true): void {
    const colorSeguro = sanitizarColorHexSubrayado(colorHex);
    sincronizarEstadoSubrayadorLegacy({ colorSubrayadorActual: colorSeguro });

    if (typeof document !== 'undefined') {
      document.querySelectorAll('.dynamic-ink').forEach((el) => {
        el.setAttribute('fill', colorSeguro);
      });
      const palette = resolverNodoClickPalette(refs.colorPalette, 'color-palette');
      if (palette) palette.style.display = 'none';
    }

    const { modoSubrayadorActivo } = leerEstadoSubrayadorLegacy();
    if (modoSubrayadorActivo) overlays.actualizarCursorSubrayador();
    else if (activar) toggleModoSubrayador(true);

    actualizarCapaSoloLecturaSubrayadoLegacy();
    if (activar) guardarColorSubrayadorLegacy(colorSeguro);
    notificarColorSubrayadorCambiadoLegacy(colorSeguro);
  }

  function iniciarTrazoSubrayado(): void {
    palabrasEnTrazo = [];
  }

  function procesarPalabraSubrayado(): void {
    const estado = leerEstadoSubrayadorLegacy();
    const { datosPagina } = leerContextoDocumentoSubrayadoLegacy();
    if (estado.startIndexSubrayado === -1 || estado.currentIndexSubrayado === -1 || !datosPagina) return;

    const minIdx = Math.min(estado.startIndexSubrayado, estado.currentIndexSubrayado);
    const maxIdx = Math.max(estado.startIndexSubrayado, estado.currentIndexSubrayado);
    const rawLista: ReadonlyArray<unknown> = Array.isArray(datosPagina.palabras) ? datosPagina.palabras : [];
    palabrasEnTrazo = rawLista.slice(minIdx, maxIdx + 1).filter(esPalabraPdf);

    overlays.limpiarOverlaysSubrayado();
    for (const palabra of palabrasEnTrazo) {
      overlays.dibujarSubrayadoVisual(
        palabra.bbox[0], palabra.bbox[1], palabra.bbox[2], palabra.bbox[3], estado.colorSubrayadorActual
      );
    }
  }

  async function persistirTrazoAsync(rutaPdf: string, pagina: number, palabras: PalabraPdf[], colorSeguro: string): Promise<void> {
    const ordenadas = ordenarPalabrasPorLectura(palabras);
    const coordList = ordenadas.map((p) => ({ x0: p.bbox[0], y0: p.bbox[1], x1: p.bbox[2], y1: p.bbox[3] }));
    const fullText = ordenadas.map((p) => p.texto).join(' ');
    const uniqueId = `rag_${Date.now()}`;

    const res = await agregarSubrayadosLoteEel(rutaPdf, pagina, coordList, colorSeguro, uniqueId, fullText);
    overlays.limpiarOverlaysSubrayado();
    if (res?.success) {
      panel.appendExtractedText(fullText, colorSeguro, uniqueId, pagina);
      await overlays.refrescarLienzoSinRecarga();
    }
  }

  function finalizarTrazoSubrayado(): void {
    const captura = palabrasEnTrazo;
    palabrasEnTrazo = [];
    if (captura.length === 0) return;

    const estado = leerEstadoSubrayadorLegacy();
    const colorSeguro = sanitizarColorHexSubrayado(estado.colorSubrayadorActual);
    if (estado.tutorialActivo) {
      const fullText = captura.map((p) => p.texto).join(' ');
      const coords = captura.map((p) => ({ x0: p.bbox[0], y0: p.bbox[1], x1: p.bbox[2], y1: p.bbox[3] }));
      if (notificarTrazoSubrayadoTutorialLegacy(fullText, colorSeguro, coords)) {
        overlays.limpiarOverlaysSubrayado();
        return;
      }
    }

    const { paginaActual, rutaPDFActual } = leerContextoDocumentoSubrayadoLegacy();
    if (paginaActual !== undefined && rutaPDFActual) {
      void persistirTrazoAsync(rutaPDFActual, paginaActual, captura, colorSeguro);
    }
  }

  function borrarSubrayadoPuntual(x: number, y: number): void {
    const { paginaActual, rutaPDFActual } = leerContextoDocumentoSubrayadoLegacy();
    if (paginaActual === undefined || !rutaPDFActual) return;
    void eliminarSubrayadoPuntoEel(rutaPDFActual, paginaActual, x, y).then((res) => {
      if (!res?.success || !res.id_borrado) return;
      if (typeof document !== 'undefined') {
        document.getElementById(String(res.id_borrado))?.remove();
      }
      void overlays.refrescarLienzoSinRecarga();
    });
  }

  async function eliminarSubrayadosEnArea(x0: number, y0: number, x1: number, y1: number): Promise<boolean> {
    const { paginaActual, rutaPDFActual } = leerContextoDocumentoSubrayadoLegacy();
    if (paginaActual === undefined || !rutaPDFActual) return false;
    const res = await eliminarSubrayadosAreaEel(rutaPDFActual, paginaActual, x0, y0, x1, y1);
    if (!res?.success) return false;
    await overlays.refrescarLienzoSinRecarga();
    return true;
  }

  function limpiarSubrayadosTemporales(): void {
    palabrasEnTrazo = [];
    overlays.limpiarOverlaysSubrayado();
  }

  function vincularPaletteListener(): void {
    paletteController?.abort();
    if (typeof document === 'undefined') return;
    const ctrl = new AbortController();
    paletteController = ctrl;
    document.addEventListener('click', (e: MouseEvent) => {
      const palette = resolverNodoClickPalette(refs.colorPalette, 'color-palette');
      const btn = resolverNodoClickPalette(refs.colorDropdownBtn, 'color-dropdown-btn');
      const target = e.target as Node | null;
      if (!palette || !btn || !target) return;
      if (!palette.contains(target) && !btn.contains(target)) {
        palette.style.display = 'none';
      }
    }, { signal: ctrl.signal });
  }

  function mount(nuevasRefs: Partial<SubrayadorMountRefs> = {}): void {
    refs = {
      canvas: resolverRef(nuevasRefs.canvas, refs.canvas),
      cropWrapper: resolverRef(nuevasRefs.cropWrapper, refs.cropWrapper),
      visorContainer: resolverRef(nuevasRefs.visorContainer, refs.visorContainer),
      modalSubrayados: resolverRef(nuevasRefs.modalSubrayados, refs.modalSubrayados),
      panelSubrayados: resolverRef(nuevasRefs.panelSubrayados, refs.panelSubrayados),
      extractedTexts: resolverRef(nuevasRefs.extractedTexts, refs.extractedTexts),
      colorPalette: resolverRef(nuevasRefs.colorPalette, refs.colorPalette),
      colorDropdownBtn: resolverRef(nuevasRefs.colorDropdownBtn, refs.colorDropdownBtn),
    };
    vincularPaletteListener();
  }

  function update(nuevasRefs: Partial<SubrayadorMountRefs> = {}): void {
    mount(nuevasRefs);
  }

  function destroy(): void {
    paletteController?.abort();
    paletteController = null;
    panel.limpiarTimersPanel();
    overlays.limpiarOverlaysSubrayado();
    palabrasEnTrazo = [];
    refs = crearRefsVacias();
  }

  return {
    mount,
    update,
    destroy,
    dispose: destroy,
    callbacks: {
      toggleModoSubrayador, toggleModoBorrador, setSubrayadoColor,
      actualizarCursorSubrayador: overlays.actualizarCursorSubrayador,
      obtenerCursorSubrayador: overlays.obtenerCursorSubrayador,
      iniciarTrazoSubrayado, procesarPalabraSubrayado, finalizarTrazoSubrayado,
      finalizarTrazoBorrado: () => { /* borrado puntual en mousedown; sin trazo diferido */ },
      borrarSubrayadoPuntual, eliminarSubrayadosEnArea, limpiarSubrayadosTemporales,
      dibujarSubrayadoVisual: overlays.dibujarSubrayadoVisual,
      appendExtractedText: panel.appendExtractedText,
      aplicarFiltrosSubrayados: panel.aplicarFiltrosSubrayados,
      limpiarFiltrosSubrayados: panel.limpiarFiltrosSubrayados,
      mostrarPanelSubrayados: panel.mostrarPanelSubrayados,
      cerrarPanelSubrayados: panel.cerrarPanelSubrayados,
    },
  };
}
