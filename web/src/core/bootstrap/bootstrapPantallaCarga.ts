import { sincronizarEstadoBootstrapRuntime } from '../runtime/bootstrapRuntime';
import {
  calcularProgresoVisualInterpolado,
  clasificarClaseLogCarga,
} from './bootstrapPure';
import type { PantallaCargaController, TimerTrackerBootstrap } from './types';

export function crearTimerTrackerBootstrap(): TimerTrackerBootstrap {
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  let destruido = false;

  const cancelarTimeout = (id: ReturnType<typeof setTimeout> | null): void => {
    if (id === null) return;
    clearTimeout(id);
    timeouts.delete(id);
  };

  const programarTimeout = (
    fn: () => void,
    delayMs: number
  ): ReturnType<typeof setTimeout> => {
    const id = setTimeout(() => {
      timeouts.delete(id);
      if (!destruido) fn();
    }, delayMs);
    timeouts.add(id);
    return id;
  };

  const limpiarTodos = (): void => {
    destruido = true;
    for (const id of timeouts) {
      clearTimeout(id);
    }
    timeouts.clear();
  };

  return {
    programarTimeout,
    cancelarTimeout,
    limpiarTodos,
    estaDestruido: () => destruido,
  };
}

export function crearControladorPantallaCarga(): PantallaCargaController {
  let timerFadeIn: ReturnType<typeof setTimeout> | null = null;
  let timerRetiro: ReturnType<typeof setTimeout> | null = null;
  let intervaloMicroAvance: ReturnType<typeof setInterval> | null = null;
  let progresoVisualActual = 0;

  const cancelarTimersPantalla = (): void => {
    if (timerFadeIn !== null) {
      clearTimeout(timerFadeIn);
      timerFadeIn = null;
    }
    if (timerRetiro !== null) {
      clearTimeout(timerRetiro);
      timerRetiro = null;
    }
  };

  const cancelarIntervaloProgreso = (): void => {
    if (intervaloMicroAvance !== null) {
      clearInterval(intervaloMicroAvance);
      intervaloMicroAvance = null;
      sincronizarEstadoBootstrapRuntime({ intervaloMicroAvance: null });
    }
  };

  const logCarga = (mensaje: string): void => {
    const texto = String(mensaje ?? '');
    console.log(`🛠️ [Telemetría] ${texto}`);
    if (typeof document === 'undefined') return;
    const el = document.getElementById('txt-paso-carga');
    if (el) el.textContent = ` ${texto}`;
  };

  const actualizar_log_carga = (mensaje: string): void => {
    if (typeof document === 'undefined') return;
    const hud = document.getElementById('txt-paso-carga');
    if (!hud) return;
    const texto = String(mensaje ?? '');
    hud.className = '';
    hud.classList.add(clasificarClaseLogCarga(texto));
    hud.textContent = texto;
  };

  const invocarPantallaCarga = (mensaje: string): void => {
    if (typeof document === 'undefined') return;
    cancelarTimersPantalla();
    const pantalla = document.getElementById('pantalla-carga');
    const hud = document.getElementById('txt-paso-carga');
    if (pantalla) {
      pantalla.style.display = 'flex';
      timerFadeIn = setTimeout(() => {
        timerFadeIn = null;
        pantalla.style.opacity = '1';
      }, 10);
    }
    if (hud) hud.textContent = String(mensaje ?? '');
  };

  const retirarPantallaCarga = (): void => {
    console.log('🪓 Ejecutando guillotina final...');
    if (typeof document === 'undefined') return;
    cancelarTimersPantalla();
    const pantalla = document.getElementById('pantalla-carga');
    if (!pantalla) return;
    pantalla.style.transition = 'opacity 0.5s ease-out';
    pantalla.style.opacity = '0';
    timerRetiro = setTimeout(() => {
      timerRetiro = null;
      pantalla.style.display = 'none';
      if (pantalla.parentNode) {
        pantalla.parentNode.removeChild(pantalla);
        console.log('✅ Pantalla de carga eliminada.');
        console.log('🏠 [INIT] Pantalla de bienvenida activa.');
      }
    }, 500);
  };

  const actualizar_progreso_modal = (paso: number, total: number): void => {
    if (typeof document === 'undefined') return;
    const barra = document.getElementById('barra-progreso');
    const texto = document.getElementById('txt-estado-descarga');
    if (!barra || !texto) return;
    const totalSeguro = total > 0 ? total : 1;
    const porcentajeReal = (paso / totalSeguro) * 100;
    cancelarIntervaloProgreso();

    const pasosTotales = 45;
    const incrementoPorPaso = (porcentajeReal - progresoVisualActual) / pasosTotales;
    let contadorTicks = 0;

    intervaloMicroAvance = setInterval(() => {
      if (contadorTicks < pasosTotales) {
        const res = calcularProgresoVisualInterpolado(
          progresoVisualActual,
          incrementoPorPaso,
          paso,
          totalSeguro,
          Math.random() * 0.15
        );
        progresoVisualActual = res.progresoSiguiente;
        barra.style.width = `${res.visualRealista}%`;
        texto.textContent = `Cocinando estudio: ${Math.floor(res.visualRealista)}% (Pág. ${paso}/${totalSeguro})`;
        contadorTicks += 1;
      } else {
        progresoVisualActual = porcentajeReal;
        barra.style.width = `${porcentajeReal}%`;
        cancelarIntervaloProgreso();
      }
      sincronizarEstadoBootstrapRuntime({ progresoVisualActual });
    }, 40);
    sincronizarEstadoBootstrapRuntime({ progresoVisualActual, intervaloMicroAvance });
  };

  const limpiarTimers = (): void => {
    cancelarTimersPantalla();
    cancelarIntervaloProgreso();
  };

  return {
    logCarga,
    actualizar_log_carga,
    invocarPantallaCarga,
    retirarPantallaCarga,
    actualizar_progreso_modal,
    limpiarTimers,
  };
}
