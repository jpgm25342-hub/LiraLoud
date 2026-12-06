import {
  actualizarBotonEstrellaUiLegacy, aplicarMascaraParentesisUiLegacy, aplicarRecorteDinamicoUiLegacy,
  detenerLecturaUiLegacy, dibujarUiLegacy, eelDetenerStreamingBackendUiLegacy,
  eelGuardarAjustesLecturaUiLegacy, eelGuardarVozDefaultUiLegacy, eelLimpiarPasteleriaUiLegacy,
  eelObtenerTodasVocesDescargaUiLegacy, eelReaplicarFiltrosSnapshotUiLegacy, hablarTextoUiLegacy,
  leerDatosPaginaUiLegacy, leerDictSeccionActualUiLegacy, leerEstadoLecturaUiLegacy,
  leerSynthUiLegacy, leerVozPredeterminadaUiLegacy, obtenerDiccionarioConsolidadoUiLegacy,
  reproducirSecuenciaUiLegacy, toggleBotonKofiUiLegacy,
} from '../../compat/uiControlesLegacyHelpers';
import {
  detenerFuentesAudioActivasUiLegacy, prepararLecturaDesdePalabraUiLegacy, sincronizarUiControlesLegacy,
} from '../../compat/tutorialBridge';
import { $leyendo } from '../../store';
import type { AjustesLectura, VozDisponible } from '../../types/bridge';
import { actualizarFiltrosSnapshot } from './filtrosLecturaEngine';
import {
  acotarValorInput, buscarIndicePalabraEnOracionPure, buscarOracionPorGeometriaPure,
  calcularDeltaValorInput, obtenerPalabrasDeOracionPure,
} from './lecturaManualPure';
import type { OracionKaraoke, PalabraKaraokeVisual } from './types';

let timerReanudacionVoz: ReturnType<typeof setTimeout> | null = null;
let timerReanudacionFiltros: ReturnType<typeof setTimeout> | null = null;

function crearOpcionCatalogoMp3(v: VozDisponible): HTMLOptionElement {
  const opt = document.createElement('option');
  opt.value = v.id;
  opt.textContent = v.nombre;
  if (v.tipo === 'local') { opt.style.color = '#d35400'; opt.style.fontWeight = 'bold'; }
  return opt;
}

export async function llenarTodosLosSelectores(): Promise<void> {
  try {
    const vocesNav = leerSynthUiLegacy()?.getVoices() ?? [];
    const datos: VozDisponible[] = vocesNav.map((v) => ({ id: v.name, nombre: v.name, name: v.name }));
    const catalogo = await eelObtenerTodasVocesDescargaUiLegacy(datos);
    const selModal = typeof document !== 'undefined' ? document.getElementById('modal-voz') : null;
    if (selModal instanceof HTMLSelectElement) selModal.replaceChildren(...catalogo.map(crearOpcionCatalogoMp3));
  } catch (e) { console.error('Error en Handshake de voces:', e); }
}

async function sincronizarVozSeleccionadaLive(): Promise<void> {
  const sel = typeof document !== 'undefined' ? document.getElementById('selector-voz-live') : null;
  if (!(sel instanceof HTMLSelectElement) || sel.selectedIndex < 0) return;
  const voz = sel.value;
  sincronizarUiControlesLegacy({ vozPredeterminada: voz });
  await eelGuardarVozDefaultUiLegacy(voz);
  const inp = document.getElementById('busqueda-voz-live');
  if (inp instanceof HTMLInputElement) inp.value = voz;
}

function programarReanudacionTrasVozLive(): void {
  const { leyendo, indiceOracion, currentReadingSession } = leerEstadoLecturaUiLegacy();
  if (!leyendo || indiceOracion === -1) return;
  sincronizarUiControlesLegacy({ currentReadingSession: currentReadingSession + 10 });
  if (timerReanudacionVoz) clearTimeout(timerReanudacionVoz);
  timerReanudacionVoz = setTimeout(() => {
    timerReanudacionVoz = null;
    const est = leerEstadoLecturaUiLegacy();
    if (est.leyendo) reproducirSecuenciaUiLegacy(est.indiceOracion);
  }, 150);
}

export async function cambiarVozLive(): Promise<void> {
  detenerLecturaUiLegacy(false);
  detenerFuentesAudioActivasUiLegacy(false);
  leerSynthUiLegacy()?.cancel();
  await sincronizarVozSeleccionadaLive();
  await eelLimpiarPasteleriaUiLegacy();
  const nuevas = await eelReaplicarFiltrosSnapshotUiLegacy(obtenerDiccionarioConsolidadoUiLegacy());
  const datos = leerDatosPaginaUiLegacy();
  if (nuevas && datos) { datos.oraciones = nuevas; sincronizarUiControlesLegacy({ vozActivaSnapshot: leerVozPredeterminadaUiLegacy() }); }
  programarReanudacionTrasVozLive();
  actualizarBotonEstrellaUiLegacy();
}

function aplicarValorTipoEnEstado(tipo: string, valor: number, enteroPausa: boolean): void {
  if (tipo === 'velocidad') sincronizarUiControlesLegacy({ velocidadLectura: valor });
  else if (tipo === 'tono') sincronizarUiControlesLegacy({ pitchLectura: valor });
  else if (tipo === 'pausa') sincronizarUiControlesLegacy({ pausaPunto: enteroPausa ? Number.parseInt(String(valor), 10) : valor });
}

export function sincronizarSlider(tipo: string): void {
  const slider = document.getElementById(`rng-${tipo}`);
  const input = document.getElementById(`num-${tipo}`);
  if (!(slider instanceof HTMLInputElement) || !(input instanceof HTMLInputElement)) return;
  input.value = slider.value;
  aplicarValorTipoEnEstado(tipo, Number.parseFloat(slider.value), true);
}

export function sincronizarInput(tipo: string): void {
  const slider = document.getElementById(`rng-${tipo}`);
  const input = document.getElementById(`num-${tipo}`);
  if (!(slider instanceof HTMLInputElement) || !(input instanceof HTMLInputElement)) return;
  const val = acotarValorInput(Number.parseFloat(input.value), Number.parseFloat(input.min), Number.parseFloat(input.max));
  input.value = String(val); slider.value = String(val);
  aplicarValorTipoEnEstado(tipo, val, false);
  void actualizarFiltrosSnapshot();
}

function leerNumUI(id: string, def: number, esFloat = false): number {
  const raw = (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value;
  if (raw === undefined || raw === null || raw === '') return def;
  const n = esFloat ? Number.parseFloat(raw) : Number.parseInt(raw, 10);
  return Number.isNaN(n) ? def : n;
}
function leerChkUI(id: string, def: boolean): boolean { const el = document.getElementById(id); return el instanceof HTMLInputElement ? Boolean(el.checked) : def; }
function leerStrUI(id: string, def: string): string { return (document.getElementById(id) as HTMLInputElement | null)?.value || def; }

function capturarPackAjustesLectura(): AjustesLectura {
  const velocidad = leerNumUI('rng-velocidad', 1.0, true);
  const tono = leerNumUI('rng-tono', 1.0, true);
  const pausa = leerNumUI('rng-pausa', 300);
  const volumen = leerNumUI('rng-volumen-master', leerNumUI('num-volumen-master', 100));
  sincronizarUiControlesLegacy({ velocidadLectura: velocidad, pitchLectura: tono, pausaPunto: pausa, volumenPorcentaje: volumen });
  toggleBotonKofiUiLegacy(leerChkUI('chk-kofi', true));
  return {
    velocidad, tono, pausa, volumen, color: leerStrUI('color-resaltado', '#ffff00'), padKaraoke: leerNumUI('rng-pad-karaoke', 2),
    colorGuia: leerStrUI('color-guia-oracion', '#00b4ff'), padGuia: leerNumUI('rng-pad-guia', 2), llenado: leerChkUI('chk-llenado-fluido', false),
    margenPDF: leerNumUI('rng-margen-pdf', 20), seguirTexto: leerChkUI('chk-seguir-texto', true), omitirParen: leerChkUI('chk-paren', true),
    omitirCorch: leerChkUI('chk-corch', true), omitirLlaves: leerChkUI('chk-llaves', true), omitirUrls: leerChkUI('chk-urls', true),
  };
}

function detenerFuentesYColaLectura(detenerBackend: boolean): void {
  if (detenerBackend) {
    detenerFuentesAudioActivasUiLegacy(true);
    eelDetenerStreamingBackendUiLegacy();
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
    return;
  }
  detenerLecturaUiLegacy(false);
  detenerFuentesAudioActivasUiLegacy(false);
  leerSynthUiLegacy()?.cancel();
}

async function reaplicarSnapshotAjustes(packAjustes: AjustesLectura): Promise<void> {
  const datos = leerDatosPaginaUiLegacy();
  if (!datos?.oraciones) return;
  const filtros = { 'chk-urls': packAjustes.omitirUrls, 'chk-paren': packAjustes.omitirParen, 'chk-corch': packAjustes.omitirCorch, 'chk-llaves': packAjustes.omitirLlaves };
  const nuevas = await eelReaplicarFiltrosSnapshotUiLegacy(leerDictSeccionActualUiLegacy(), filtros);
  if (nuevas) datos.oraciones = nuevas;
}

function reanudarLecturaTrasAjustes(): void {
  const { leyendo, indiceOracion } = leerEstadoLecturaUiLegacy();
  if (!leyendo || indiceOracion === -1) { sincronizarUiControlesLegacy({ palabraKaraoke: null }); dibujarUiLegacy(); return; }
  if (timerReanudacionFiltros) clearTimeout(timerReanudacionFiltros);
  timerReanudacionFiltros = setTimeout(() => {
    timerReanudacionFiltros = null;
    const est = leerEstadoLecturaUiLegacy();
    if (!est.leyendo) return;
    sincronizarUiControlesLegacy({ palabraKaraoke: null });
    dibujarUiLegacy();
    reproducirSecuenciaUiLegacy(est.indiceOracion);
  }, 150);
}

export async function aplicarCambiosLectura(): Promise<void> {
  try {
    const pack = capturarPackAjustesLectura();
    detenerFuentesYColaLectura(false);
    const { currentReadingSession } = leerEstadoLecturaUiLegacy();
    sincronizarUiControlesLegacy({ currentReadingSession: currentReadingSession + 10, seguirTextoActivo: Boolean(pack.seguirTexto) });
    await eelLimpiarPasteleriaUiLegacy();
    await reaplicarSnapshotAjustes(pack);
    await eelGuardarAjustesLecturaUiLegacy(pack);
    aplicarRecorteDinamicoUiLegacy(leerNumUI('rng-recorte-pdf', 0));
    dibujarUiLegacy();
    reanudarLecturaTrasAjustes();
  } catch (e) { console.error('Error en el Hot Swap del Snapshot:', e); }
}

export function cambiarValorInput(idSlider: string, delta: number): void {
  const tipo = idSlider.split('-')[1] || '';
  const input = document.getElementById(`num-${tipo}`);
  const slider = document.getElementById(`rng-${tipo}`);
  if (!(input instanceof HTMLInputElement) || !(slider instanceof HTMLInputElement)) return;
  const nuevoVal = calcularDeltaValorInput(Number.parseFloat(input.value), delta, Number.parseFloat(input.min), Number.parseFloat(input.max));
  if (nuevoVal === null) return;
  input.value = String(nuevoVal); slider.value = String(nuevoVal);
  void aplicarCambiosLectura();
}

export function actConfig(): Promise<void> { return aplicarCambiosLectura(); }
export function buscarOracionPorGeometria(palabra: PalabraKaraokeVisual | null | undefined): number { return buscarOracionPorGeometriaPure(leerDatosPaginaUiLegacy()?.oraciones, palabra); }
export function obtenerPalabrasDeOracion(oracion: OracionKaraoke | null | undefined): PalabraKaraokeVisual[] { return obtenerPalabrasDeOracionPure(oracion, leerDatosPaginaUiLegacy()?.palabras); }

export function restaurarOracionesRecortadas(): void {
  const oraciones = leerDatosPaginaUiLegacy()?.oraciones;
  if (!Array.isArray(oraciones)) return;
  for (const orac of oraciones) {
    if (orac && orac._textoOriginal !== undefined) { orac.texto = orac._textoOriginal; delete orac._textoOriginal; }
    if (orac && orac._palabrasOriginales !== undefined) { orac.palabras = orac._palabrasOriginales; delete orac._palabrasOriginales; }
  }
}

function resolverFragmentoDesdePalabra(oracionActiva: OracionKaraoke, palabraObj: PalabraKaraokeVisual): { visualesFinales: PalabraKaraokeVisual[]; fragmentoTexto: string } {
  const todas = obtenerPalabrasDeOracion(oracionActiva);
  const filtrado = aplicarMascaraParentesisUiLegacy(todas.slice(buscarIndicePalabraEnOracionPure(todas, palabraObj)));
  if (filtrado.textoClean || !oracionActiva.texto) return { visualesFinales: filtrado.listaVisual, fragmentoTexto: filtrado.textoClean };
  return { visualesFinales: todas.length > 0 ? todas : (oracionActiva.palabras || []), fragmentoTexto: oracionActiva.texto };
}

function inyectarYLanzarFragmentoOracion(idx: number, fragmentoTexto: string, visualesFinales: PalabraKaraokeVisual[]): void {
  const orac = leerDatosPaginaUiLegacy()?.oraciones?.[idx];
  if (!orac) {
    hablarTextoUiLegacy(fragmentoTexto, () => { if (leerEstadoLecturaUiLegacy().leyendo) reproducirSecuenciaUiLegacy(idx + 1); }, visualesFinales, leerVozPredeterminadaUiLegacy());
    return;
  }
  if (orac._textoOriginal === undefined) orac._textoOriginal = orac.texto;
  if (orac._palabrasOriginales === undefined) orac._palabrasOriginales = orac.palabras;
  orac.texto = fragmentoTexto; orac.palabras = visualesFinales;
  sincronizarUiControlesLegacy({ _oracionRecortadaActivaIdx: idx });
  reproducirSecuenciaUiLegacy(idx);
}

export function empezarDesdePalabra(palabraObj: PalabraKaraokeVisual): void {
  restaurarOracionesRecortadas();
  sincronizarUiControlesLegacy({ palabraPausada: null });
  const idx = buscarOracionPorGeometria(palabraObj);
  const oracionActiva = idx === -1 ? null : (leerDatosPaginaUiLegacy()?.oraciones?.[idx] ?? null);
  if (idx === -1 || !oracionActiva) return;
  detenerFuentesYColaLectura(true);
  $leyendo.set(true);
  prepararLecturaDesdePalabraUiLegacy(idx, oracionActiva);
  const textoEl = typeof document !== 'undefined' ? document.getElementById('texto-lectura') : null;
  if (textoEl) textoEl.textContent = oracionActiva.texto || '';
  dibujarUiLegacy();
  const { visualesFinales, fragmentoTexto } = resolverFragmentoDesdePalabra(oracionActiva, palabraObj);
  sincronizarUiControlesLegacy({ listaPalabrasActuales: visualesFinales, lastProcessedSID: -1, duracionAudioAcumulada: 0, nextScheduleTime: 0 });
  inyectarYLanzarFragmentoOracion(idx, fragmentoTexto, visualesFinales);
}

export function destruirControlesLectura(): void {
  if (timerReanudacionVoz) { clearTimeout(timerReanudacionVoz); timerReanudacionVoz = null; }
  if (timerReanudacionFiltros) { clearTimeout(timerReanudacionFiltros); timerReanudacionFiltros = null; }
}
