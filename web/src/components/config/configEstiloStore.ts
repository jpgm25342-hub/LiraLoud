import {
  actualizarFiltrosSnapshotLegacy,
  cargarPaginaLegacy,
  dibujarLegacy,
  estaBloqueadoCambioPaginaLegacy,
  leerDimensionesDatosPaginaLegacy,
  leerPaginaActualLegacy,
  leerRutaPDFActualLegacy,
  liraConfirmLegacy,
  toggleEtiquetasZenLegacy,
  toggleModoZenLegacy,
  toggleUnirSoloLecturaZenLegacy,
} from '../../core/runtime/configRuntime';
import { sincronizarNivelZoomPDFLegacy } from '../../core/runtime/uiRuntimeOps';
import { guardarAjustesParciales } from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { $estadoEstilo, asegurarAjustesHidratadosConfig } from './configState';
import type { EstadoEstiloConfig, LimitesVisiblesRecorte } from './types';

const SELECTOR_A_CAMPO_HIDE: Readonly<Record<string, keyof EstadoEstiloConfig>> = {
  '.fila-filtros': 'hideFiltros', '#btn-dicc': 'hideDicc',
  '#btn-teatro': 'hideTeatro', '#btn-abrir-descarga': 'hideMp3',
};
const CAMPO_ESTILO_A_AJUSTE: Readonly<Record<keyof EstadoEstiloConfig, keyof AjustesLectura>> = {
  temaOscuro: 'tema_oscuro',
  paletaColor: 'paleta_color',
  colorResaltado: 'color',
  padKaraoke: 'padKaraoke',
  colorGuia: 'colorGuia',
  padGuia: 'padGuia',
  llenadoFluido: 'llenado',
  recortePDF: 'recortePDF',
  zoomPDF: 'zoomPDF',
  margenPDF: 'margenPDF',
  mostrarKofi: 'mostrarKofi',
  hideFiltros: 'hide_filtros',
  hideDicc: 'hide_dicc',
  hideTeatro: 'hide_teatro',
  hideMp3: 'hide_mp3',
  modoZen: 'modo_zen',
  etiquetasZen: 'etiquetas_zen',
  unirSoloLecturaZen: 'unir_solo_lectura_zen',
};
let timerDebounceRecorte: ReturnType<typeof setTimeout> | null = null;
function leerStrO(val: unknown, def: string): string { return typeof val === 'string' && val ? val : def; }
function leerBoolO(val: unknown, def: boolean): boolean { return typeof val === 'boolean' ? val : def; }
function actualizarEstadoEstilo(parcial: Partial<EstadoEstiloConfig>): void { $estadoEstilo.set({ ...$estadoEstilo.get(), ...parcial }); }

function setInputVal(id: string, val: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement && el.value !== val) el.value = val;
}

function setCheckVal(id: string, checked: boolean): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) el.checked = checked;
}

function setText(id: string, text: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el && !el.closest('[data-v3-tab]')) el.textContent = text;
}

function clampearEntero(valor: number | string, min: number, max: number, def: number): number {
  const num = Number(valor);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, Math.round(num))) : def;
}

function programarRecargaTrasRecorte(): void {
  if (timerDebounceRecorte !== null) { clearTimeout(timerDebounceRecorte); timerDebounceRecorte = null; }
  if (!leerRutaPDFActualLegacy()) return;
  timerDebounceRecorte = setTimeout(() => {
    timerDebounceRecorte = null;
    const pag = leerPaginaActualLegacy();
    if (pag >= 0 && !estaBloqueadoCambioPaginaLegacy() && leerRutaPDFActualLegacy()) cargarPaginaLegacy(pag);
  }, 400);
}

export function aplicarTemaUI(tema: string): void {
  if (typeof document === 'undefined') return;
  const nombreLimpio = tema.trim() || 'cafe';
  document.documentElement.dataset.theme = nombreLimpio;
}

export function toggleDarkMode(forzarActivo: boolean | null = null, guardar = true): boolean {
  let activo = Boolean(forzarActivo);
  if (typeof document !== 'undefined') {
    activo = forzarActivo !== null ? Boolean(forzarActivo) : !document.body.classList.contains('ui-dark-mode');
    document.body.classList.toggle('ui-dark-mode', activo);
    aplicarTemaUI(activo ? 'oscuro' : ($estadoEstilo.get().paletaColor || 'cafe'));
    const canvas = document.getElementById('lienzo-pdf');
    if (canvas) canvas.classList.toggle('canvas-dark-mode', activo);
    setCheckVal('btn-tema-config', activo);
  }
  actualizarEstadoEstilo({ temaOscuro: activo });
  if (guardar) {
    void (async () => {
      await asegurarAjustesHidratadosConfig();
      await guardarAjustesParciales({ tema_oscuro: activo });
    })();
  }
  return activo;
}

export function toggleVisibilidadElemento(selector: string, isHidden: boolean): void {
  const oculto = Boolean(isHidden);
  const campo = SELECTOR_A_CAMPO_HIDE[selector];
  if (campo) actualizarEstadoEstilo({ [campo]: oculto } as Partial<EstadoEstiloConfig>);
  if (typeof document === 'undefined') return;
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) return;
  if (oculto) {
    if (!el.dataset.displayOriginal) el.dataset.displayOriginal = el.style.display || getComputedStyle(el).display;
    el.style.setProperty('display', 'none', 'important');
  } else {
    el.style.display = el.dataset.displayOriginal || '';
  }
}

export function toggleBotonKofi(mostrar?: boolean): boolean {
  let activo = mostrar;
  if (activo === undefined && typeof document !== 'undefined') {
    const chk = document.getElementById('chk-kofi');
    activo = chk instanceof HTMLInputElement ? chk.checked : true;
  }
  const visible = activo !== false;
  if (typeof document !== 'undefined') {
    setCheckVal('chk-kofi', visible);
    const btnKofi = document.getElementById('btn-kofi-global');
    if (btnKofi instanceof HTMLElement) {
      btnKofi.classList.toggle('hidden-kofi', !visible);
      btnKofi.style.setProperty('display', visible ? 'inline-flex' : 'none', 'important');
    }
  }
  actualizarEstadoEstilo({ mostrarKofi: visible });
  return visible;
}

export function aplicarZoomDinamico(valor: number | string): number {
  const num = Number(valor);
  const z = Number.isFinite(num) && num > 0 ? Math.max(50, Math.min(250, Math.round(num))) : 100;
  setText('val-zoom-pdf', `${z}%`);
  setText('btn-zen-zoom-reset', `${z}%`);
  setInputVal('rng-zoom-pdf', String(z));
  sincronizarNivelZoomPDFLegacy(z / 100);
  actualizarEstadoEstilo({ zoomPDF: z });
  dibujarLegacy();
  return z;
}

export function aplicarMargenDinamico(valor: number | string): number {
  const m = clampearEntero(valor, 0, 150, 20);
  setText('val-margen-pdf', `${m}px`);
  setInputVal('rng-margen-pdf', String(m));
  if (typeof document !== 'undefined') {
    const visor = document.getElementById('visor-container');
    if (visor instanceof HTMLElement) {
      visor.style.paddingLeft = `${m}px`;
      visor.style.paddingRight = `${m}px`;
    }
  }
  actualizarEstadoEstilo({ margenPDF: m });
  return m;
}

function leerRecorteActualDOM(): number {
  if (typeof document === 'undefined') return $estadoEstilo.get().recortePDF;
  const el = document.getElementById('rng-recorte-pdf');
  if (el instanceof HTMLInputElement && !el.closest('[data-v3-tab]')) {
    return Number.parseInt(el.value, 10) || 0;
  }
  return $estadoEstilo.get().recortePDF;
}

export function obtenerLimitesVisiblesRecorte(): LimitesVisiblesRecorte {
  const recorteActual = leerRecorteActualDOM();
  const canvasEl = typeof document !== 'undefined' ? document.getElementById('lienzo-pdf') : null;
  const canvas = canvasEl instanceof HTMLCanvasElement ? canvasEl : null;
  const dims = leerDimensionesDatosPaginaLegacy();
  const w = canvas ? canvas.width : dims?.anchoImg || 9999;
  const h = canvas ? canvas.height : dims?.altoImg || 9999;
  if (!canvas || recorteActual <= 0) {
    return { minY: 0, maxY: h, minX: 0, maxX: w, cropH: 0, cropV: 0, activo: false };
  }
  const cropH = Math.round((recorteActual / 100) * w * 0.2);
  const cropV = Math.round((recorteActual / 100) * h * 0.12);
  return { minY: cropV, maxY: h - cropV, minX: cropH, maxX: w - cropH, cropH, cropV, activo: true };
}

function aplicarEstilosRecorteCanvasDOM(canvas: HTMLElement, wrapper: HTMLElement, v: number): void {
  const wProp = canvas instanceof HTMLCanvasElement ? canvas.width : 0;
  const hProp = canvas instanceof HTMLCanvasElement ? canvas.height : 0;
  const canvasW = Number.parseFloat(canvas.style.width) || canvas.offsetWidth || wProp;
  const canvasH = Number.parseFloat(canvas.style.height) || canvas.offsetHeight || hProp;
  const cropH = Math.round((v / 100) * canvasW * 0.2);
  const cropV = Math.round((v / 100) * canvasH * 0.12);
  canvas.style.position = 'relative';
  canvas.style.left = `-${cropH}px`;
  canvas.style.top = `-${cropV}px`;
  canvas.style.margin = '0';
  wrapper.style.width = `${Math.max(100, canvasW - cropH * 2)}px`;
  wrapper.style.height = `${Math.max(100, canvasH - cropV * 2)}px`;
  wrapper.style.overflow = 'hidden';
}

export function aplicarRecorteDinamico(valor: number | string): number {
  const parsed = Number.parseInt(String(valor), 10);
  const v = Number.isFinite(parsed) ? Math.max(0, Math.min(80, parsed)) : 0;
  setText('val-recorte-pdf', `${v}%`);
  setInputVal('rng-recorte-pdf', String(v));
  actualizarEstadoEstilo({ recortePDF: v });
  if (typeof document === 'undefined') return v;
  const wrapper = document.getElementById('pdf-crop-wrapper');
  const canvas = document.getElementById('lienzo-pdf');
  if (!(wrapper instanceof HTMLElement) || !(canvas instanceof HTMLElement)) return v;
  aplicarEstilosRecorteCanvasDOM(canvas, wrapper, v);
  if (leerDimensionesDatosPaginaLegacy() !== null) dibujarLegacy();
  programarRecargaTrasRecorte();
  return v;
}

export async function restablecerEstiloBase(): Promise<boolean> {
  const confirmado = await liraConfirmLegacy('¿Restablecer solo Colores, Márgenes y Resaltado?', 'estilo');
  if (!confirmado) return false;
  await asegurarAjustesHidratadosConfig();
  await guardarAjustesParciales({
    color: '#ffff00', padKaraoke: 2, colorGuia: '#00b4ff', padGuia: 2,
    llenado: false, margenPDF: 20, recortePDF: 0, zoomPDF: 100,
  });
  setInputVal('color-resaltado', '#ffff00');
  setInputVal('rng-pad-karaoke', '2');
  setText('val-pad-karaoke', '2px');
  setInputVal('color-guia-oracion', '#00b4ff');
  setInputVal('rng-pad-guia', '2');
  setText('val-pad-guia', '2px');
  setCheckVal('chk-llenado-fluido', false);
  actualizarEstadoEstilo({
    colorResaltado: '#ffff00', padKaraoke: 2, colorGuia: '#00b4ff', padGuia: 2, llenadoFluido: false,
  });
  aplicarMargenDinamico(20);
  aplicarRecorteDinamico(0);
  aplicarZoomDinamico(100);
  dibujarLegacy();
  return true;
}

function aplicarVisibilidadBotonesDesdeAjustes(ajustes: AjustesLectura): void {
  const pares: Array<[string, string, boolean]> = [
    ['chk-hide-filtros', '.fila-filtros', Boolean(ajustes.hide_filtros)],
    ['chk-hide-dicc', '#btn-dicc', Boolean(ajustes.hide_dicc)],
    ['chk-hide-teatro', '#btn-teatro', Boolean(ajustes.hide_teatro)],
    ['chk-hide-mp3', '#btn-abrir-descarga', Boolean(ajustes.hide_mp3)],
  ];
  for (const [chkId, selector, oculto] of pares) {
    setCheckVal(chkId, oculto);
    toggleVisibilidadElemento(selector, oculto);
  }
}

export function sincronizarEstiloDesdeAjustes(ajustes: AjustesLectura): void {
  const colorResaltado = leerStrO(ajustes.color, '#ffff00');
  const padKaraoke = clampearEntero(ajustes.padKaraoke ?? 2, 0, 10, 2);
  const colorGuia = leerStrO(ajustes.colorGuia, '#00b4ff');
  const padGuia = clampearEntero(ajustes.padGuia ?? 2, 0, 10, 2);
  const llenadoFluido = Boolean(ajustes.llenado);

  setInputVal('color-resaltado', colorResaltado);
  setInputVal('rng-pad-karaoke', String(padKaraoke));
  setText('val-pad-karaoke', `${padKaraoke}px`);
  setInputVal('color-guia-oracion', colorGuia);
  setInputVal('rng-pad-guia', String(padGuia));
  setText('val-pad-guia', `${padGuia}px`);
  setCheckVal('chk-llenado-fluido', llenadoFluido);

  const paletaColor = leerStrO(ajustes.paleta_color, 'cafe');
  actualizarEstadoEstilo({
    paletaColor,
    colorResaltado, padKaraoke, colorGuia, padGuia, llenadoFluido,
    modoZen: leerBoolO(ajustes.modo_zen, true),
    etiquetasZen: leerBoolO(ajustes.etiquetas_zen, true),
    unirSoloLecturaZen: Boolean(ajustes.unir_solo_lectura_zen),
  });

  toggleDarkMode(Boolean(ajustes.tema_oscuro), false);
  toggleBotonKofi(leerBoolO(ajustes.mostrarKofi, true));
  aplicarVisibilidadBotonesDesdeAjustes(ajustes);
  aplicarMargenDinamico(ajustes.margenPDF ?? 20);
  aplicarRecorteDinamico(ajustes.recortePDF ?? 0);
  aplicarZoomDinamico(ajustes.zoomPDF ?? 100);
}

function aplicarEfectosTemaZen(parcial: Partial<EstadoEstiloConfig>): void {
  if (parcial.temaOscuro !== undefined) toggleDarkMode(parcial.temaOscuro, false);
  if (parcial.paletaColor !== undefined && !Boolean(parcial.temaOscuro ?? $estadoEstilo.get().temaOscuro)) {
    aplicarTemaUI(parcial.paletaColor);
  }
  if (parcial.modoZen !== undefined) toggleModoZenLegacy(parcial.modoZen);
  if (parcial.etiquetasZen !== undefined) toggleEtiquetasZenLegacy(parcial.etiquetasZen);
  if (parcial.unirSoloLecturaZen !== undefined) {
    toggleUnirSoloLecturaZenLegacy(parcial.unirSoloLecturaZen);
  }
}

function aplicarEfectosVisibilidadBotones(parcial: Partial<EstadoEstiloConfig>): void {
  if (parcial.mostrarKofi !== undefined) toggleBotonKofi(parcial.mostrarKofi);
  if (parcial.hideFiltros !== undefined) toggleVisibilidadElemento('.fila-filtros', parcial.hideFiltros);
  if (parcial.hideDicc !== undefined) toggleVisibilidadElemento('#btn-dicc', parcial.hideDicc);
  if (parcial.hideTeatro !== undefined) toggleVisibilidadElemento('#btn-teatro', parcial.hideTeatro);
  if (parcial.hideMp3 !== undefined) toggleVisibilidadElemento('#btn-abrir-descarga', parcial.hideMp3);
}

function hayCambioKaraokeEstilo(parcial: Partial<EstadoEstiloConfig>): boolean {
  return (
    parcial.colorResaltado !== undefined ||
    parcial.padKaraoke !== undefined ||
    parcial.colorGuia !== undefined ||
    parcial.padGuia !== undefined
  );
}

function aplicarEfectosVisorEstilo(
  parcial: Partial<EstadoEstiloConfig>,
  recargarSiRecorte: boolean
): void {
  if (parcial.zoomPDF !== undefined) aplicarZoomDinamico(parcial.zoomPDF);
  if (parcial.margenPDF !== undefined) aplicarMargenDinamico(parcial.margenPDF);
  if (parcial.recortePDF !== undefined) {
    aplicarRecorteDinamico(parcial.recortePDF);
    const pag = leerPaginaActualLegacy();
    if (recargarSiRecorte && pag >= 0 && leerRutaPDFActualLegacy()) {
      cargarPaginaLegacy(pag);
    }
  }
  if (parcial.llenadoFluido !== undefined) void actualizarFiltrosSnapshotLegacy(false);
  if (hayCambioKaraokeEstilo(parcial)) dibujarLegacy();
}

function construirPatchAjustesEstilo(parcial: Partial<EstadoEstiloConfig>): Partial<AjustesLectura> {
  const patch: Partial<AjustesLectura> = {};
  for (const [campo, val] of Object.entries(parcial) as Array<[keyof EstadoEstiloConfig, unknown]>) {
    if (val === undefined) continue;
    const claveAjuste = CAMPO_ESTILO_A_AJUSTE[campo];
    (patch as Record<string, unknown>)[claveAjuste] = val;
  }
  return patch;
}

export function actualizarEstiloParcial(
  parcial: Partial<EstadoEstiloConfig>,
  persistir = true,
  recargarSiRecorte = false
): void {
  actualizarEstadoEstilo(parcial);
  aplicarEfectosTemaZen(parcial);
  aplicarEfectosVisibilidadBotones(parcial);
  aplicarEfectosVisorEstilo(parcial, recargarSiRecorte);
  if (!persistir) return;
  const patch = construirPatchAjustesEstilo(parcial);
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales(patch);
  })();
}
