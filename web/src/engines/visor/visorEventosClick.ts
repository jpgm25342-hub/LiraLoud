import {
  abrirDiccionarioConPalabraVisorLegacy,
  buscarOracionPorGeometriaVisorLegacy,
  detenerAudioGuillotinaVisorLegacy,
  empezarDesdePalabraVisorLegacy,
  leerArrastreVisor,
  leerDatosPaginaVisor,
  leerFlagsVisor,
  leerPalabraHoverVisor,
  leerZonasExcluidasVisor,
  reproducirSecuenciaVisorLegacy,
  restaurarOracionesRecortadasVisorLegacy,
  } from '../../core/runtime/visorRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import type { PalabraPdf } from '../../core/runtime/visorRuntimeTypes';
import { $leyendo } from '../../store';
import { eliminarZonaExcluidaEnIndice, obtenerCoordsCanvasEvento } from './visorEventosDrag';
import { buscarIndiceZonaExcluidaEnPunto } from './visorGeometriaPure';
import { manejarClickEditorVinietas } from '../comic/editorVinietasEngine';
import { manejarClickMarcajeTeatroEnCanvas } from '../../components/teatro/teatroMarcajeRenderer';

export interface VisorMenuContextualState {
  controller: AbortController | null;
  abortMenu: () => void;
}

export function crearMenuContextualState(): VisorMenuContextualState {
  const state: VisorMenuContextualState = {
    controller: null,
    abortMenu: () => {
      state.controller?.abort();
      state.controller = null;
    },
  };
  return state;
}

function estaPanelFlexAbierto(id: string): boolean {
  const el = document.getElementById(id);
  return Boolean(el && el.style.display === 'flex');
}

function capturarEnDiccionario(texto: string): void {
  const inpS = document.getElementById('input-significado') as HTMLInputElement | null;
  const inpK = document.getElementById('input-sigla') as HTMLInputElement | null;
  if (inpK && inpK.value === '') {
    inpK.value = texto;
    inpK.focus();
    return;
  }
  if (inpS) {
    inpS.value = inpS.value ? `${inpS.value} ${texto}` : texto;
    inpS.focus();
  }
}

function capturarEnTeatro(texto: string): void {
  const inpP = document.getElementById('input-personaje') as HTMLInputElement | null;
  if (!inpP) return;
  inpP.value = `${texto.replace(/[:.,;]/g, '').trim()}:`;
  inpP.focus();
}

function iniciarLecturaEnPalabra(palabra: PalabraPdf): void {
  const idx = buscarOracionPorGeometriaVisorLegacy(palabra);
  if (idx === -1) return;
  detenerAudioGuillotinaVisorLegacy();
  restaurarOracionesRecortadasVisorLegacy();
  sincronizarEstadoEngine({ leyendo: true });
  $leyendo.set(true);
  reproducirSecuenciaVisorLegacy(idx);
}

function estaEnZonaExcluidaClick(canvas: HTMLCanvasElement, e: MouseEvent): boolean {
  const datos = leerDatosPaginaVisor();
  if (!datos) return false;
  const { pdfX, pdfY } = obtenerCoordsCanvasEvento(canvas, datos, e);
  return buscarIndiceZonaExcluidaEnPunto(pdfX, pdfY, leerZonasExcluidasVisor()) !== -1;
}

function manejarClickEnPalabra(palabraHover: PalabraPdf, soloLectura: boolean): void {
  if (estaPanelFlexAbierto('modal-notas') || estaPanelFlexAbierto('panel-nota-rapida')) return;
  if (estaPanelFlexAbierto('modal-diccionario')) { capturarEnDiccionario(palabraHover.texto); return; }
  if (estaPanelFlexAbierto('modal-teatro')) { capturarEnTeatro(palabraHover.texto); return; }
  if (!soloLectura) iniciarLecturaEnPalabra(palabraHover);
}

export function manejarClickCanvas(canvas: HTMLCanvasElement, e: MouseEvent): void {
  if (manejarClickEditorVinietas(canvas, e, false)) return;
  const datosClick = leerDatosPaginaVisor();
  const coordsClick = datosClick ? obtenerCoordsCanvasEvento(canvas, datosClick, e) : null;
  if (manejarClickMarcajeTeatroEnCanvas(datosClick, leerPalabraHoverVisor(), coordsClick)) return;
  const menuCtx = document.getElementById('menu-contextual');
  if (menuCtx?.style.display === 'block') menuCtx.style.display = 'none';
  const flags = leerFlagsVisor();
  if (flags.modoSubrayadorActivo || flags.modoBorradorActivo) return;
  if (leerArrastreVisor().tipo || flags.handleJustClicked) return;
  if (estaEnZonaExcluidaClick(canvas, e)) return;
  const palabraHover = leerPalabraHoverVisor();
  if (palabraHover) manejarClickEnPalabra(palabraHover, flags.modoSoloLecturaActivo);
}

function detenerPropagacionMenu(evt: Event): void {
  evt.stopPropagation();
  evt.stopImmediatePropagation();
}

function adjuntarAccionesMenuContextual(
  menu: HTMLElement,
  palabraSeleccionada: PalabraPdf,
  menuState: VisorMenuContextualState
): void {
  menuState.abortMenu();
  const ctrl = new AbortController();
  menuState.controller = ctrl;

  const btnLeer = document.getElementById('opcion-leer');
  btnLeer?.addEventListener('click', (evt) => {
    detenerPropagacionMenu(evt);
    menu.style.display = 'none';
    const objetivo = palabraSeleccionada || leerPalabraHoverVisor();
    if (objetivo) empezarDesdePalabraVisorLegacy(objetivo);
  }, { signal: ctrl.signal });

  const btnDic = document.getElementById('opcion-agregar-dicc');
  btnDic?.addEventListener('click', (evt) => {
    detenerPropagacionMenu(evt);
    menu.style.display = 'none';
    const objetivo = palabraSeleccionada || leerPalabraHoverVisor();
    if (objetivo?.texto) abrirDiccionarioConPalabraVisorLegacy(objetivo.texto);
  }, { signal: ctrl.signal });
}

export function manejarContextMenuCanvas(
  canvas: HTMLCanvasElement,
  e: MouseEvent,
  menuState: VisorMenuContextualState
): void {
  if (manejarClickEditorVinietas(canvas, e, true)) return;
  const datos = leerDatosPaginaVisor();
  if (datos) {
    const { pdfX, pdfY } = obtenerCoordsCanvasEvento(canvas, datos, e);
    const idxZona = buscarIndiceZonaExcluidaEnPunto(pdfX, pdfY, leerZonasExcluidasVisor());
    if (idxZona !== -1) {
      e.preventDefault();
      e.stopPropagation();
      eliminarZonaExcluidaEnIndice(idxZona);
      return;
    }
  }

  e.preventDefault();
  const flags = leerFlagsVisor();
  if (flags.modoSubrayadorActivo || flags.modoBorradorActivo) return;

  const palabraHover = leerPalabraHoverVisor();
  if (!palabraHover || leerArrastreVisor().tipo) return;

  const palabraSeleccionada: PalabraPdf = { ...palabraHover };
  sincronizarEstadoEngine({ palabraContextual: palabraSeleccionada });

  const menu = document.getElementById('menu-contextual');
  if (!menu) return;
  menu.style.display = 'block';
  menu.style.left = `${e.pageX}px`;
  menu.style.top = `${e.pageY}px`;
  adjuntarAccionesMenuContextual(menu, palabraSeleccionada, menuState);
}
