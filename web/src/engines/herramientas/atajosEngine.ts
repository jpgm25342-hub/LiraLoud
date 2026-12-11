import {
  abrirBuscadorHerramientasLegacy,
  abrirDiccionarioHerramientasLegacy,
  agregarCorteVHerramientasLegacy,
  cambiarPaginaHerramientasLegacy,
  cambiarValorInputHerramientasLegacy,
  cambiarVozLiveHerramientasLegacy,
  cerrarBuscadorPDFHerramientasLegacy,
  cerrarDiccionarioHerramientasLegacy,
  cerrarModalesAbiertosHerramientasLegacy,
  detenerLecturaHerramientasLegacy,
  dibujarHerramientasLegacy,
  eliminarCorteVPorIndiceHerramientasLegacy,
  guardarTodosAjustesHerramientasLegacy,
  leerArrastreLegacy,
  leerBloqueoCambioPaginaLegacy,
  leerCorteVSeleccionadoHerramientasLegacy,
  leerDatosPaginaLegacy,
  leerIndiceOracionLegacy,
  leerLeyendoLegacy,
  leerMisAtajosHerramientasLegacy,
  leerTextoEditandoActivoLegacy,
  leerTutorialBloquearEspacioLegacy,
  mostrarToastHerramientasLegacy,
  reproducirSecuenciaHerramientasLegacy,
  tieneEliminarCorteVPorIndiceLegacy,
  toggleLecturaHerramientasLegacy,
  toggleModalNotasHerramientasLegacy,
  toggleModoBorradorHerramientasLegacy,
  toggleModoRecorteExtraccionHerramientasLegacy,
  toggleModoSubrayadorHerramientasLegacy,
  togglePanelNotaRapidaHerramientasLegacy,
} from '../../core/runtime/herramientasRuntime';
import { sincronizarEstadoEngine } from '../../core/runtime/engineRuntimeOps';
import type { AtajosMapa } from '../../types/bridge';
import { construirComboTeclado, esAtajoBloqueadoEnCambioPagina, esElementoEditableTeclado } from './atajosPure';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TIPOS_ARRASTRE_CORTE_V = new Set(['V', 'V_TOP', 'V_BOTTOM']);

let keydownListenerRegistrado = false;
let timerCiclarVoz: ReturnType<typeof setTimeout> | null = null;
let timerAgregarTermino: ReturnType<typeof setTimeout> | null = null;
let textoPrevioCiclarVoz: string | null = null;

function manejarEscapeGlobal(e: KeyboardEvent): void {
  e.preventDefault();
  cerrarBuscadorPDFHerramientasLegacy();
  cerrarModalesAbiertosHerramientasLegacy();
  if (leerCorteVSeleccionadoHerramientasLegacy() >= 0) { sincronizarEstadoEngine({ corteVSeleccionado: -1 }); dibujarHerramientasLegacy(); }
}

function resolverIndiceCorteABorrar(): number {
  const arr = leerArrastreLegacy();
  if (arr?.tipo && TIPOS_ARRASTRE_CORTE_V.has(arr.tipo) && typeof arr.index === 'number') {
    sincronizarEstadoEngine({ arrastre: { tipo: null, index: -1 } });
    return arr.index;
  }
  const sel = leerCorteVSeleccionadoHerramientasLegacy();
  return sel >= 0 ? sel : -1;
}

function manejarBorradoCorteVertical(e: KeyboardEvent): boolean {
  if (!tieneEliminarCorteVPorIndiceLegacy()) return false;
  const idxBorrar = resolverIndiceCorteABorrar();
  if (idxBorrar < 0 || !eliminarCorteVPorIndiceHerramientasLegacy(idxBorrar)) return false;
  e.preventDefault();
  mostrarToastHerramientasLegacy('Columna vertical eliminada', 'borrar');
  return true;
}

function ejecutarPlayPauseAtajo(): void {
  if (!leerTutorialBloquearEspacioLegacy()) toggleLecturaHerramientasLegacy();
}

function despacharAtajoRegistrado(e: KeyboardEvent, pulsado: string, misAtajos: AtajosMapa): void {
  if (!pulsado) return;
  const acciones: Array<[string | undefined, () => void]> = [
    [misAtajos.play_pause, ejecutarPlayPauseAtajo],
    [misAtajos.add_limit, agregarCorteVHerramientasLegacy],
    [misAtajos.add_abbr, agregarTerminoRapido],
    [misAtajos.open_pdf, () => { void abrirBuscadorHerramientasLegacy(); }],
    [misAtajos.toggle_dicc, toggleDiccionarioModal],
    [misAtajos.speed_up, () => cambiarValorInputHerramientasLegacy('rng-velocidad', 0.1)],
    [misAtajos.speed_down, () => cambiarValorInputHerramientasLegacy('rng-velocidad', -0.1)],
    [misAtajos.prev_page, () => cambiarPaginaHerramientasLegacy(-1)],
    [misAtajos.next_page, () => cambiarPaginaHerramientasLegacy(1)],
    [misAtajos.prev_sentence, () => navegarOracion(-1)],
    [misAtajos.next_sentence, () => navegarOracion(1)],
    [misAtajos.cycle_voice, ciclarVoz],
    [misAtajos.toggle_highlighter, () => { toggleModoSubrayadorHerramientasLegacy(); guardarTodosAjustesHerramientasLegacy(); }],
    [misAtajos.toggle_eraser, () => { toggleModoBorradorHerramientasLegacy(); guardarTodosAjustesHerramientasLegacy(); }],
    [misAtajos.crear_nota, togglePanelNotaRapidaHerramientasLegacy],
    [misAtajos.toggle_notas, toggleModalNotasHerramientasLegacy],
    [misAtajos.capturar_recorte, toggleModoRecorteExtraccionHerramientasLegacy],
  ];
  for (const [tecla, fn] of acciones) {
    if (tecla && pulsado === tecla) { e.preventDefault(); fn(); }
  }
}

function manejarEditableTeclado(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  cerrarModalesAbiertosHerramientasLegacy();
  const target = e.target as { blur?: () => void } | null;
  if (target && typeof target.blur === 'function') target.blur();
}

function manejarKeydownAtajos(e: KeyboardEvent): void {
  if (leerTextoEditandoActivoLegacy()) return;
  if (esElementoEditableTeclado(e.target)) { manejarEditableTeclado(e); return; }
  if (e.key === 'Escape') { manejarEscapeGlobal(e); return; }
  if ((e.key === 'Backspace' || e.key === 'Delete') && manejarBorradoCorteVertical(e)) return;
  const misAtajos = leerMisAtajosHerramientasLegacy();
  const pulsado = construirComboTeclado(e);
  if (esAtajoBloqueadoEnCambioPagina(pulsado, misAtajos, leerBloqueoCambioPaginaLegacy())) { e.preventDefault(); return; }
  despacharAtajoRegistrado(e, pulsado, misAtajos);
}

export function aplicarAtajosAlNavegador(): void {
  if (typeof document === 'undefined' || keydownListenerRegistrado) return;
  document.addEventListener('keydown', manejarKeydownAtajos);
  keydownListenerRegistrado = true;
}

export function destruirAtajos(): void {
  if (typeof document !== 'undefined' && keydownListenerRegistrado) {
    document.removeEventListener('keydown', manejarKeydownAtajos);
    keydownListenerRegistrado = false;
  }
  if (timerCiclarVoz !== null) { clearTimeout(timerCiclarVoz); timerCiclarVoz = null; }
  if (timerAgregarTermino !== null) { clearTimeout(timerAgregarTermino); timerAgregarTermino = null; }
  textoPrevioCiclarVoz = null;
}

function cancelarSpeechSynthesis(): void {
  if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
}

export function navegarOracion(delta: number): void {
  const oraciones = leerDatosPaginaLegacy()?.oraciones;
  if (!Array.isArray(oraciones) || oraciones.length === 0) return;
  const indiceActual = leerIndiceOracionLegacy();
  if (indiceActual === -1) {
    reproducirSecuenciaHerramientasLegacy(delta > 0 ? 0 : oraciones.length - 1);
    return;
  }
  const nuevoIndice = indiceActual + delta;
  if (nuevoIndice < 0 || nuevoIndice >= oraciones.length) return;
  sincronizarEstadoEngine({ leyendo: false });
  detenerLecturaHerramientasLegacy(false);
  cancelarSpeechSynthesis();
  sincronizarEstadoEngine({ leyendo: true });
  reproducirSecuenciaHerramientasLegacy(nuevoIndice);
}

function crearIconoMicrofonoSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '16'); svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'currentColor');
  svg.style.display = 'inline-block'; svg.style.verticalAlign = 'middle'; svg.style.marginRight = '4px';
  const paths = [
    'M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z',
    'M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z',
  ];
  for (const d of paths) { const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); }
  return svg;
}

function siguienteIndiceVozHabilitada(sel: HTMLSelectElement): number {
  let nuevoIndex = sel.selectedIndex + 1;
  if (nuevoIndex >= sel.options.length) nuevoIndex = 0;
  if (sel.options[nuevoIndex]?.disabled) {
    nuevoIndex = nuevoIndex + 1 >= sel.options.length ? 0 : nuevoIndex + 1;
  }
  return nuevoIndex;
}

function mostrarBadgeVozTemporal(nombreVoz: string): void {
  const btn = document.getElementById('texto-lectura');
  if (!btn) return;
  if (timerCiclarVoz !== null) { clearTimeout(timerCiclarVoz); timerCiclarVoz = null; }
  else textoPrevioCiclarVoz = btn.textContent ?? '';
  const restaurar = textoPrevioCiclarVoz ?? '';
  btn.replaceChildren(crearIconoMicrofonoSvg(), document.createTextNode(` ${nombreVoz}`));
  timerCiclarVoz = setTimeout(() => {
    timerCiclarVoz = null;
    textoPrevioCiclarVoz = null;
    if (!leerLeyendoLegacy()) btn.textContent = restaurar;
  }, 1500);
}

export function ciclarVoz(): void {
  if (typeof document === 'undefined') return;
  const sel = document.getElementById('selector-voz-live');
  if (!(sel instanceof HTMLSelectElement) || sel.options.length < 2) return;
  sel.selectedIndex = siguienteIndiceVozHabilitada(sel);
  cambiarVozLiveHerramientasLegacy();
  mostrarBadgeVozTemporal(sel.options[sel.selectedIndex]?.text || '');
}

export function toggleDiccionarioModal(): void {
  if (typeof document === 'undefined') return;
  const panel = document.getElementById('modal-diccionario');
  if (panel?.style.display === 'flex') cerrarDiccionarioHerramientasLegacy();
  else abrirDiccionarioHerramientasLegacy();
}

export function agregarTerminoRapido(): void {
  abrirDiccionarioHerramientasLegacy();
  if (typeof document === 'undefined') return;
  if (timerAgregarTermino !== null) clearTimeout(timerAgregarTermino);
  timerAgregarTermino = setTimeout(() => {
    timerAgregarTermino = null;
    const input = document.getElementById('input-sigla');
    if (input instanceof HTMLElement) input.focus();
  }, 100);
}
