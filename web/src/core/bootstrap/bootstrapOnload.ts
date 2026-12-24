import {
  cargarAjustesLecturaEel,
  cargarListaFavoritosEel,
  cargarVozDefaultEel,
  gestionarRamFavoritosEel,
  invocarServicioBootstrap,
  leerEstadoBootstrapRuntime,
  obtenerArchivoInicialEel,
  registrarVoicesChangedRuntime,
  safeUI,
} from '../runtime/bootstrapRuntime';
import { sincronizarEstadoBootstrapRuntime } from '../runtime/bootstrapRuntime';
import {
  aplicarAjustesLecturaAUI,
  restaurarNotasYRendimientoOllama,
} from './bootstrapAjustesUI';
import {
  cargarDatosBaseInicial,
  cargarEstadoTutorialInicial,
  forzarCargaPiper,
  programarTutorialInicial,
  registrarZoomRuedaInicial,
  restaurarBloqueIAInicial,
  restaurarIdiomaVocesInicial,
} from './bootstrapInicio';
import { verificarActualizacionApp } from '../../components/actualizador/actualizadorStore';
import {
  notificarLimiteRamPrecarga,
  type ResultadoPrecargaRam,
} from './bootstrapRamNotice';
import type { PantallaCargaController, TimerTrackerBootstrap } from './types';

function esperarAnimacionFrame(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted || typeof requestAnimationFrame !== 'function') {
      resolve();
      return;
    }
    requestAnimationFrame(() => {
      if (signal.aborted) {
        resolve();
        return;
      }
      requestAnimationFrame(() => resolve());
    });
  });
}

function esperarTimeoutCancelable(
  ms: number,
  timers: TimerTrackerBootstrap,
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted || timers.estaDestruido()) {
      resolve();
      return;
    }
    timers.programarTimeout(resolve, ms);
  });
}

async function esperarFirstPaintYield(
  timers: TimerTrackerBootstrap,
  signal: AbortSignal
): Promise<void> {
  await esperarAnimacionFrame(signal);
  await esperarTimeoutCancelable(120, timers, signal);
}

function programarWatchdogArranque(
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap
): ReturnType<typeof setTimeout> {
  return timers.programarTimeout(() => {
    if (typeof document === 'undefined') return;
    const pantalla = document.getElementById('pantalla-carga');
    if (!pantalla || pantalla.style.display === 'none') return;
    pantallaCtrl.logCarga('⚠️ Centinela: Deadlock detectado. Forzando apertura de UI.');
    pantalla.style.opacity = '0';
    timers.programarTimeout(() => {
      pantalla.style.display = 'none';
    }, 500);
  }, 8000);
}

function ocultarModalPorId(id: string): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function clonarOpcionesFiltroIdioma(): void {
  if (typeof document === 'undefined') return;
  const selIdiomaMain = document.getElementById('filtro-idioma');
  const selIdiomaModal = document.getElementById('modal-filtro-idioma');
  if (!selIdiomaMain || !selIdiomaModal) return;
  const clones = Array.from(selIdiomaMain.childNodes, (nodo) => nodo.cloneNode(true));
  selIdiomaModal.replaceChildren(...clones);
}

async function cargarPreferenciasVozYSelectores(
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap,
  signal: AbortSignal
): Promise<void> {
  pantallaCtrl.logCarga('Preparando modales de interfaz...');
  ocultarModalPorId('modal-descarga');
  ocultarModalPorId('modalConfig');
  ocultarModalPorId('modal-diccionario');

  pantallaCtrl.logCarga('Cargando voces del navegador...');
  invocarServicioBootstrap('cargarVocesSistema');
  registrarVoicesChangedRuntime(signal);

  await forzarCargaPiper(timers);
  if (signal.aborted || timers.estaDestruido()) return;

  pantallaCtrl.logCarga('Pidiendo voz predeterminada a Python...');
  const vozPredeterminada = await cargarVozDefaultEel();

  pantallaCtrl.logCarga('Pidiendo lista de favoritos a Python...');
  const vocesFavoritas = await cargarListaFavoritosEel();

  sincronizarEstadoBootstrapRuntime({ vozPredeterminada, vocesFavoritas });
  safeUI('busqueda-voz-live', vozPredeterminada);
  invocarServicioBootstrap('actualizarListaVocesUI');
  clonarOpcionesFiltroIdioma();
}

async function ejecutarFase8PrecargaRam(
  precargaRAM: boolean,
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap,
  signal: AbortSignal,
  seguroDeVida: ReturnType<typeof setTimeout>
): Promise<ResultadoPrecargaRam | null> {
  const favs = leerEstadoBootstrapRuntime().vocesFavoritas;
  if (!precargaRAM || !Array.isArray(favs) || favs.length === 0) {
    console.log(`[⏱️ ${performance.now().toFixed(0)}ms] ⏭️ Fase 8 omitida. Precarga apagada o sin favoritos.`);
    return null;
  }

  pantallaCtrl.invocarPantallaCarga('Calentando RAM con modelos acústicos...');
  pantallaCtrl.logCarga('Calentando RAM con modelos acústicos...');
  console.log(`[⏱️ ${performance.now().toFixed(0)}ms] 🚀 Enviando orden a Python: gestionar_ram_favoritos`);
  timers.cancelarTimeout(seguroDeVida);

  let resultado: ResultadoPrecargaRam | null = null;
  try {
    resultado = await gestionarRamFavoritosEel(favs);
    console.log(`[⏱️ ${performance.now().toFixed(0)}ms] 🟢 Python devolvió el control a JavaScript.`);
  } catch (e) {
    console.error(`[⏱️ ${performance.now().toFixed(0)}ms] ❌ Falla en la promesa de Eel:`, e);
  }

  console.log(`[⏱️ ${performance.now().toFixed(0)}ms] ⏳ Aplicando retención visual forzada (3500ms)...`);
  await esperarTimeoutCancelable(3500, timers, signal);
  console.log(`[⏱️ ${performance.now().toFixed(0)}ms] ⏰ Retención visual terminada.`);
  return resultado;
}

async function abrirArchivoInicialSiExiste(): Promise<void> {
  try {
    const rutaInicial = await obtenerArchivoInicialEel();
    if (!rutaInicial) return;
    invocarServicioBootstrap('_destruirBienvenida');
    invocarServicioBootstrap('cerrarLanzador');
    const win = leerEstadoBootstrapRuntime();
    if (typeof win.abrirDocumentoDesdeRuta === 'function') {
      await win.abrirDocumentoDesdeRuta(rutaInicial, false);
    }
  } catch (eInitFile) {
    console.warn('⚠️ No se pudo abrir el archivo inicial:', eInitFile);
  }
}

function estaCancelado(signal: AbortSignal, timers: TimerTrackerBootstrap): boolean {
  return signal.aborted || timers.estaDestruido();
}

async function ejecutarFasesArranqueInterno(
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap,
  signal: AbortSignal,
  seguroDeVida: ReturnType<typeof setTimeout>
): Promise<ResultadoPrecargaRam | null> {
  await cargarEstadoTutorialInicial();
  if (estaCancelado(signal, timers)) return null;

  await cargarPreferenciasVozYSelectores(pantallaCtrl, timers, signal);
  if (estaCancelado(signal, timers)) return null;

  await cargarDatosBaseInicial(pantallaCtrl.logCarga);
  if (estaCancelado(signal, timers)) return null;

  pantallaCtrl.logCarga('Cargando Ajustes de Lectura...');
  const ajustes = await cargarAjustesLecturaEel();
  if (estaCancelado(signal, timers)) return null;

  restaurarIdiomaVocesInicial(ajustes, timers);
  pantallaCtrl.logCarga('Aplicando ajustes a la interfaz visual...');
  aplicarAjustesLecturaAUI(ajustes);
  sincronizarEstadoBootstrapRuntime({ ajustesInicialesCargados: true });

  restaurarNotasYRendimientoOllama(ajustes);
  await restaurarBloqueIAInicial(ajustes);
  if (estaCancelado(signal, timers)) return null;

  const vol = leerEstadoBootstrapRuntime().volumenPorcentaje ?? 100;
  invocarServicioBootstrap('sincronizarVolumen', vol);
  programarTutorialInicial(timers);
  registrarZoomRuedaInicial(signal);

  const resPrecargaRam = await ejecutarFase8PrecargaRam(
    Boolean(ajustes.precargaRAM),
    pantallaCtrl,
    timers,
    signal,
    seguroDeVida
  );
  pantallaCtrl.logCarga('¡Arranque exitoso! Liberando interfaz...');
  return resPrecargaRam;
}

export async function ejecutarArranqueBootstrap(
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap,
  signal: AbortSignal
): Promise<void> {
  await esperarFirstPaintYield(timers, signal);
  if (estaCancelado(signal, timers)) return;

  const seguroDeVida = programarWatchdogArranque(pantallaCtrl, timers);
  let resPrecargaRam: ResultadoPrecargaRam | null = null;
  try {
    resPrecargaRam = await ejecutarFasesArranqueInterno(pantallaCtrl, timers, signal, seguroDeVida);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    pantallaCtrl.logCarga(`❌ Error crítico: ${msg}`);
    console.error('🔥 Error detectado en flujo de arranque:', error);
  } finally {
    console.log(`[⏱️ ${performance.now().toFixed(0)}ms] 🪓 Ejecutando guillotina final (retirarPantallaCarga).`);
    timers.cancelarTimeout(seguroDeVida);
    pantallaCtrl.retirarPantallaCarga();
    if (!estaCancelado(signal, timers)) {
      if (resPrecargaRam) notificarLimiteRamPrecarga(resPrecargaRam);
      await abrirArchivoInicialSiExiste();
      timers.programarTimeout(() => {
        void verificarActualizacionApp({ manual: false });
      }, 4000);
    }
  }
}
