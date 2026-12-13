import {
  cargarApiKeysJsonEel, cargarAtajosEel, cargarDiccionarioEel,
  cargarDiccionarioTeatroEel, cargarEstadoTutorialEel, guardarDiccionarioEel,
  invocarServicioBootstrap, leerEstadoBootstrapRuntime, obtenerVocesDisponiblesEel,
  safeCheck, safeUI,
} from '../runtime/bootstrapRuntime';
import { sincronizarEstadoBootstrapRuntime } from '../runtime/bootstrapRuntime';
import type { AjustesLectura, DiccionarioTeatroData, VozDisponible } from '../../types/bridge';
import {
  calcularNuevoTamanoLetra, calcularNuevoZoomRueda, normalizarDiccionarioLegacy,
} from './bootstrapPure';
import type { TimerTrackerBootstrap } from './types';

function boolIA(val: boolean | undefined, def: boolean): boolean { return typeof val === 'boolean' ? val : def; }
function strIA(val: string | undefined, def: string): string { return typeof val === 'string' && val.length > 0 ? val : def; }

function intentarEnlazarVoces(voces: VozDisponible[] | null, intentos: number): boolean {
  if (!voces || voces.length === 0) return false;
  const tieneEdge = voces.some((v) => !v.id.startsWith('Local-'));
  if (!tieneEdge && intentos < 15) return false;
  sincronizarEstadoBootstrapRuntime({ vocesPython: voces });
  try {
    invocarServicioBootstrap('llenarTodosLosSelectores');
    invocarServicioBootstrap('actualizarListaVocesUI');
  } catch { /* Ajuste visual menor ignorado */ }
  console.log('✅ Motor de voces enlazado (Edge + Piper).');
  return true;
}

export async function forzarCargaPiper(timers: TimerTrackerBootstrap): Promise<void> {
  return new Promise((resolve) => {
    let intentos = 0;
    const intentarConexion = async (): Promise<void> => {
      if (timers.estaDestruido()) return resolve();
      const actuales = leerEstadoBootstrapRuntime().vocesPython;
      if (actuales && actuales.length > 0) return resolve();
      intentos += 1;
      console.log(`📡 Buscando motor Piper (Intento ${intentos}/10)...`);
      const voces = await obtenerVocesDisponiblesEel();
      if (timers.estaDestruido()) return resolve();
      if (intentarEnlazarVoces(voces, intentos)) return resolve();
      if (intentos >= 20) {
        console.error('⚠️ Timeout absoluto. Liberando interfaz para Edge TTS.');
        return resolve();
      }
      timers.programarTimeout(() => { void intentarConexion(); }, 600);
    };
    void intentarConexion();
  });
}

export async function cargarEstadoTutorialInicial(): Promise<void> {
  const estTut = await cargarEstadoTutorialEel();
  const completado = Boolean(estTut && estTut.completado === true);
  sincronizarEstadoBootstrapRuntime({ tutorialCompletado: completado });
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem('liraloud_tutorial_completado', completado ? 'true' : 'false'); }
    catch { /* storage no disponible */ }
  }
}

function resolverTeatroInicial(raw: DiccionarioTeatroData | null): { dbTeatro: DiccionarioTeatroData; obraActualTeatro: string } {
  if (raw && Object.keys(raw).length > 0) {
    return { dbTeatro: raw, obraActualTeatro: Object.keys(raw)[0] };
  }
  const clave = raw ? 'Cuento KJFñÑGDOLAP' : 'Cuento General';
  return { dbTeatro: { [clave]: { active: true, actors: {} } }, obraActualTeatro: clave };
}

export async function cargarDatosBaseInicial(logCarga: (msg: string) => void): Promise<void> {
  logCarga('Cargando Abreviaturas (abreviaturas.json)...');
  const dbRaw = await cargarDiccionarioEel();
  const { normalizado, huboCambios } = normalizarDiccionarioLegacy(dbRaw);
  if (dbRaw && Object.keys(dbRaw).length > 0 && huboCambios) {
    await guardarDiccionarioEel(normalizado);
  }
  const seccionActual = Object.keys(normalizado)[0] ?? 'General';
  logCarga('Cargando Reparto de Actores (teatro.json)...');
  const teatroRaw = await cargarDiccionarioTeatroEel();
  const { dbTeatro, obraActualTeatro } = resolverTeatroInicial(teatroRaw);
  logCarga('Cargando Atajos (atajos.json)...');
  const misAtajos = await cargarAtajosEel();
  sincronizarEstadoBootstrapRuntime({
    dbDiccionario: normalizado, seccionActual, dbTeatro, obraActualTeatro, misAtajos,
  });
  invocarServicioBootstrap('aplicarAtajosAlNavegador');
}

function sincronizarComboPorTexto(id: string, texto: string): void {
  if (typeof document === 'undefined') return;
  const select = document.getElementById(id);
  if (!(select instanceof HTMLSelectElement) || select.options.length === 0) return;
  const opt = Array.from(select.options).find((o) => o.text === texto);
  if (opt) select.value = opt.value;
}

function seleccionarVozPredeterminadaLive(): void {
  if (typeof document === 'undefined') return;
  const voz = leerEstadoBootstrapRuntime().vozPredeterminada;
  if (!voz) return;
  const selVoz = document.getElementById('selector-voz-live');
  if (!(selVoz instanceof HTMLSelectElement)) return;
  if (!Array.from(selVoz.options).some((o) => o.value === voz)) return;
  selVoz.value = voz;
  safeUI('busqueda-voz-live', voz);
}

export function restaurarIdiomaVocesInicial(ajustes: AjustesLectura, timers: TimerTrackerBootstrap): void {
  const idiomaGuardado = ajustes.idioma || 'Español';
  safeUI('busqueda-idioma-live', idiomaGuardado);
  safeUI('busqueda-idioma-mp3', idiomaGuardado);
  timers.programarTimeout(() => {
    sincronizarComboPorTexto('filtro-idioma', idiomaGuardado);
    sincronizarComboPorTexto('modal-filtro-idioma', idiomaGuardado);
    if (typeof leerEstadoBootstrapRuntime().filtrarVocesPorIdiomaLive === 'function') {
      invocarServicioBootstrap('filtrarVocesPorIdiomaLive');
      seleccionarVozPredeterminadaLive();
    }
  }, 1300);
}

async function restaurarProveedoresCloudIA(ajustes: AjustesLectura): Promise<void> {
  const actual = leerEstadoBootstrapRuntime().configProveedores;
  if (!actual) return;
  const apiData = await cargarApiKeysJsonEel();
  const proveedorActivo = apiData?.proveedorActivo || ajustes.ia_proveedor_activo || actual.proveedorActivo;
  const keys = { ...actual.keys, ...(ajustes.ia_cloud_keys ?? {}), ...(apiData?.keys ?? {}) };
  const modelos = { ...actual.modelos, ...(ajustes.ia_cloud_modelos ?? {}), ...(apiData?.modelos ?? {}) };
  sincronizarEstadoBootstrapRuntime({ configProveedores: { proveedorActivo, keys, modelos } });
}

function restaurarFuentesIA(ajustes: AjustesLectura): void {
  const fuentePdf = boolIA(ajustes.ia_fuente_pdf, true);
  const fuenteSubs = boolIA(ajustes.ia_fuente_subrayados, false);
  const fuenteNotas = boolIA(ajustes.ia_fuente_notas, false);
  safeCheck('chk-ia-fuente-pdf', fuentePdf);
  safeCheck('chk-ia-fuente-subrayados', fuenteSubs);
  safeCheck('chk-ia-fuente-notas', fuenteNotas);
  safeUI('sel-ia-sub-alcance', strIA(ajustes.ia_sub_alcance, 'libro_actual'));
  safeUI('sel-ia-notas-alcance', strIA(ajustes.ia_notas_alcance, 'libro_actual'));
  safeCheck('chk-ia-sub-amarillo', boolIA(ajustes.ia_sub_amarillo, true));
  safeCheck('chk-ia-sub-verde', boolIA(ajustes.ia_sub_verde, true));
  safeCheck('chk-ia-sub-cian', boolIA(ajustes.ia_sub_cian, true));
  safeCheck('chk-ia-sub-magenta', boolIA(ajustes.ia_sub_magenta, true));
  safeCheck('chk-ia-sub-dorado', boolIA(ajustes.ia_sub_dorado, true));
  safeCheck('chk-ia-sub-rojo', boolIA(ajustes.ia_sub_rojo, true));
  safeUI('txt-ia-sub-paginas', strIA(ajustes.ia_sub_paginas, ''));
  safeUI('txt-ia-notas-paginas', strIA(ajustes.ia_notas_paginas, ''));
  safeUI('txt-ia-notas-clasif', strIA(ajustes.ia_notas_clasif, ''));
  invocarServicioBootstrap('toggleOpcionesSubrayadosUI', fuenteSubs);
  invocarServicioBootstrap('toggleOpcionesNotasUI', fuenteNotas);
  invocarServicioBootstrap('actualizarEstadoFuentesUI');
}

export async function restaurarBloqueIAInicial(ajustes: AjustesLectura): Promise<void> {
  const estadoActual = leerEstadoBootstrapRuntime().estadoIA;
  if (estadoActual) {
    sincronizarEstadoBootstrapRuntime({
      estadoIA: {
        ...estadoActual,
        modeloChatSeleccionado: ajustes.ia_modelo_chat || estadoActual.modeloChatSeleccionado,
        modeloEmbedSeleccionado: ajustes.ia_modelo_embed || estadoActual.modeloEmbedSeleccionado,
      },
    });
  }
  await restaurarProveedoresCloudIA(ajustes);
  invocarServicioBootstrap('cambiarProveedorIA', ajustes.ia_proveedor_activo || 'ollama');
  const iaLeerBloque = boolIA(ajustes.ia_leer_bloque_clic, true);
  safeCheck('chk-ia-leer-bloque', iaLeerBloque);
  safeCheck('chk-ia-leer-bloque-config', iaLeerBloque);
  const modoSalida = strIA(ajustes.ia_modo_salida, 'trazabilidad');
  safeUI('sel-ia-modo-salida', modoSalida);
  safeUI('sel-ia-modo-salida-config', modoSalida);
  invocarServicioBootstrap('cambiarModoSalidaIA', modoSalida);
  restaurarFuentesIA(ajustes);
}

export function programarTutorialInicial(timers: TimerTrackerBootstrap): void {
  if (leerEstadoBootstrapRuntime().tutorialCompletado) return;
  timers.programarTimeout(() => {
    const win = leerEstadoBootstrapRuntime();
    if (win.tutorialCompletado) return;
    if (typeof win.mostrarSelectorIdiomaInicial === 'function') {
      invocarServicioBootstrap('mostrarSelectorIdiomaInicial');
    } else {
      invocarServicioBootstrap('abrirTutorial', 0, { auto: true });
    }
  }, 1200);
}

function aplicarZoomVisorRueda(deltaY: number): void {
  const win = leerEstadoBootstrapRuntime();
  const zoomActual = typeof win.nivelZoomPDF === 'number' ? win.nivelZoomPDF : 1;
  const nuevoZoomPct = calcularNuevoZoomRueda(zoomActual, deltaY);
  if (typeof win.aplicarZoomDinamico === 'function') {
    invocarServicioBootstrap('aplicarZoomDinamico', nuevoZoomPct);
  } else {
    const nuevoZoom = nuevoZoomPct / 100;
    sincronizarEstadoBootstrapRuntime({ nivelZoomPDF: nuevoZoom });
    const canvas = document.getElementById('lienzo-pdf');
    if (canvas && win.datosPagina?.ancho_img && win.datosPagina?.alto_img) {
      canvas.style.width = `${win.datosPagina.ancho_img * nuevoZoom}px`;
      canvas.style.height = `${win.datosPagina.alto_img * nuevoZoom}px`;
    }
  }
  invocarServicioBootstrap('sincronizarCapaTextoSoloLectura');
}

function registrarZoomTextoRueda(signal: AbortSignal): void {
  const boxTexto = document.getElementById('texto-lectura');
  if (!boxTexto) return;
  boxTexto.style.fontSize = `${leerEstadoBootstrapRuntime().tamanoLetraActual ?? 14}px`;
  boxTexto.addEventListener('wheel', (e: WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const nuevo = calcularNuevoTamanoLetra(leerEstadoBootstrapRuntime().tamanoLetraActual ?? 14, e.deltaY);
    sincronizarEstadoBootstrapRuntime({ tamanoLetraActual: nuevo });
    boxTexto.style.fontSize = `${nuevo}px`;
  }, { passive: false, signal });
}

function registrarZoomVisorRueda(signal: AbortSignal): void {
  const visor = document.getElementById('visor-container');
  if (!visor) return;
  visor.addEventListener('wheel', (e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
      aplicarZoomVisorRueda(e.deltaY);
    } else if (e.altKey) {
      e.preventDefault();
      visor.scrollLeft += e.deltaY;
    }
  }, { passive: false, signal });
}

export function registrarZoomRuedaInicial(signal: AbortSignal): void {
  if (typeof document === 'undefined') return;
  registrarZoomTextoRueda(signal);
  registrarZoomVisorRueda(signal);
}
