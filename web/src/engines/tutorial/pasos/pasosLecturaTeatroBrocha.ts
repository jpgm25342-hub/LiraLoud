import type { PasoTour } from '../types';
import { getTourText } from '../tutorialDatos';
import { getTutorialHostWindow, tutorialState } from '../tutorialState';
import { tutorialHooks } from '../tutorialHooks';
import { esPasoActivoTour, esperarFinNarracionYEjecutar, iniciarMonitorLecturaDemoTour } from './pasosLecturaHelpers';
import {
  aplicarMarcasBrochaADemoEnVisor,
  asegurarActorBrochaTutorial,
  cargarDemoTeatroBrocha,
  obtenerCfgDemoTeatroBrocha,
} from '../demosTeatroBrocha';
import { $modoCapturaTeatro } from '../../../components/teatro/teatroState';
import { abrirTeatro, cerrarTeatro } from '../../../components/teatro/teatroStore';
import {
  $inicioMarcajePendiente,
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
  iniciarModoMarcajeTeatro,
} from '../../../components/teatro/teatroMarcajeStore';

let subEtapaBrocha = 0;

function obtenerBboxPalabraEnVisor(textoBuscado: string): [number, number] | null {
  const palabras = getTutorialHostWindow()?.datosPagina?.palabras;
  if (!Array.isArray(palabras) || palabras.length === 0) return null;
  const pal = palabras.find((p) => p?.texto === textoBuscado)
    || palabras.find((p) => String(p?.texto || '').includes(textoBuscado));
  if (!pal?.bbox || pal.bbox.length < 4) return null;
  return [(pal.bbox[0] + pal.bbox[2]) / 2, (pal.bbox[1] + pal.bbox[3]) / 2];
}

function posicionarHintEnPalabraBrocha(texto: string, badge?: string): void {
  const coords = obtenerBboxPalabraEnVisor(texto);
  if (coords) tutorialHooks.posicionarMouseHintEnCoordenadas(coords[0], coords[1], badge ?? null, 'izquierdo');
}

function limpiarIntervaloBrocha(): void {
  if (tutorialState.intervalPaso6 !== null) {
    clearInterval(tutorialState.intervalPaso6);
    tutorialState.intervalPaso6 = null;
  }
}

function obtenerEtapaPintarBrocha(): 0 | 1 | 2 {
  if (($marcasTeatroBorrador.get()['0'] ?? []).length > 0) return 2;
  return $inicioMarcajePendiente.get() !== null ? 1 : 0;
}

function sincronizarHintEtapaPintar(etapa: 0 | 1 | 2): void {
  const cfg = obtenerCfgDemoTeatroBrocha();
  if (etapa === 0) posicionarHintEnPalabraBrocha(cfg.primeraPalabra, getTourText('tour-paso-m4-brocha-badge-inicio', 'Clic para marcar inicio'));
  else if (etapa === 1) posicionarHintEnPalabraBrocha(cfg.ultimaPalabra, getTourText('tour-paso-m4-brocha-badge-fin', 'Clic para marcar fin'));
  else tutorialHooks.removerMouseHintPaso3();
}

export const PASOS_LECTURA_TEATRO_BROCHA: PasoTour[] = [
  {
    id: 'paso_m4_brocha_activar',
    posicion: 'right-panel',
    getTargets: () => {
      if ($modoCapturaTeatro.get() !== 'marcaje') {
        const btn = document.getElementById('btn-teatro-modo-captura');
        return btn ? [btn] : [];
      }
      const cfg = obtenerCfgDemoTeatroBrocha();
      const btnPincel =
        document.querySelector(`[data-testid="btn-pincel-teatro-${cfg.actorBrocha}"]`) ||
        document.querySelector('.btn-pincel-teatro');
      return btnPincel ? [btnPincel as HTMLElement] : [];
    },
    getTitulo: () => getTourText('tour-paso-m4-brocha-activar-titulo', 'Activar Modo Brocha (Marcaje)'),
    getInstruccion: () => {
      const cfg = obtenerCfgDemoTeatroBrocha();
      return $modoCapturaTeatro.get() !== 'marcaje'
        ? getTourText('tour-paso-m4-brocha-activar-inst-0', 'Esta novela usa guiones de diálogo (<code>—</code>) en lugar de dos puntos. Cambia el selector de captura de <b>Nombre:</b> a <b>Marcaje</b>.', cfg as unknown as Record<string, unknown>)
        : getTourText('tour-paso-m4-brocha-activar-inst-1', `Ahora haz clic en el pincel de <b>${cfg.actorBrocha}</b> para pintar su diálogo directamente sobre la página.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () =>
      getTourText('tour-paso-m4-brocha-activar-detalle', 'El Modo Brocha funciona en cualquier libro o novela sin importar cómo estén formateados sus diálogos.'),
    accionCondicional: (siguiente) => {
      if ($modoMarcajeTeatroActivo.get()) {
        limpiarIntervaloBrocha();
        esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_m4_brocha_activar'), siguiente, 80);
        return;
      }
      abrirTeatro();
      if ($modoCapturaTeatro.get() !== 'marcaje') {
        subEtapaBrocha = 0;
        cargarDemoTeatroBrocha();
        asegurarActorBrochaTutorial();
      } else {
        subEtapaBrocha = 1;
      }
      limpiarIntervaloBrocha();
      let avanzado = false;
      tutorialState.intervalPaso6 = setInterval(() => {
        if (!esPasoActivoTour('paso_m4_brocha_activar')) {
          limpiarIntervaloBrocha();
          return;
        }
        if (avanzado) return;
        if ($modoMarcajeTeatroActivo.get()) {
          avanzado = true;
          limpiarIntervaloBrocha();
          esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_m4_brocha_activar'), siguiente, 80);
          return;
        }
        if (subEtapaBrocha === 0 && $modoCapturaTeatro.get() === 'marcaje') {
          subEtapaBrocha = 1;
          tutorialHooks.renderizarPasoTour();
        }
      }, 60);
    },
  },
  {
    id: 'paso_m4_brocha_pintar',
    posicion: 'bottom-center',
    targetSelector: '#visor-container',
    sinSpotlightAnim: () => ($marcasTeatroBorrador.get()['0'] ?? []).length === 0,
    getTargets: () => {
      const marcas = $marcasTeatroBorrador.get()['0'] ?? [];
      if (marcas.length > 0) {
        const btnGuardar = document.querySelector('[data-testid="btn-teatro-marcaje-guardar"]');
        return btnGuardar ? [btnGuardar as HTMLElement] : [];
      }
      const visor = document.getElementById('visor-container');
      return visor ? [visor] : [];
    },
    getTitulo: () => getTourText('tour-paso-m4-brocha-pintar-titulo', 'Pintar el diálogo con la brocha'),
    getInstruccion: () => {
      const cfg = obtenerCfgDemoTeatroBrocha();
      const marcas = $marcasTeatroBorrador.get()['0'] ?? [];
      if (marcas.length > 0) {
        return getTourText('tour-paso-m4-brocha-pintar-inst-2', 'El diálogo quedó pintado. Pulsa el botón de <b>confirmar (✓)</b> en la barra superior para guardar tu marca.', cfg as unknown as Record<string, unknown>);
      }
      if ($inicioMarcajePendiente.get() !== null) {
        return getTourText('tour-paso-m4-brocha-pintar-inst-1', `Ahora haz clic en la última palabra del diálogo (<code>${cfg.ultimaPalabra}</code>) para cerrar el rango.`, cfg as unknown as Record<string, unknown>);
      }
      return getTourText('tour-paso-m4-brocha-pintar-inst-0', `Haz clic en la primera palabra del diálogo (<code>${cfg.primeraPalabra}</code>) para marcar el inicio.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () =>
      getTourText('tour-paso-m4-brocha-pintar-detalle', 'Solo necesitas dos clics: inicio y fin del diálogo. LiraLoud pintará el bloque completo con el color del personaje.'),
    accionCondicional: (siguiente) => {
      document.body.classList.add('tour-paso-lectura');
      const cfg = obtenerCfgDemoTeatroBrocha();
      if (!$modoMarcajeTeatroActivo.get()) {
        void iniciarModoMarcajeTeatro(cfg.actorBrocha);
      }
      let etapaPrev = obtenerEtapaPintarBrocha();
      sincronizarHintEtapaPintar(etapaPrev);
      let avanzado = false;
      limpiarIntervaloBrocha();
      tutorialState.intervalPaso6 = setInterval(() => {
        if (!esPasoActivoTour('paso_m4_brocha_pintar')) {
          limpiarIntervaloBrocha();
          return;
        }
        if (avanzado) return;
        const guardadas = $marcasTeatroGuardadas.get()['0'] ?? [];
        if (guardadas.length > 0) {
          avanzado = true;
          limpiarIntervaloBrocha();
          tutorialHooks.removerMouseHintPaso3();
          aplicarMarcasBrochaADemoEnVisor();
          esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_m4_brocha_pintar'), siguiente, 80);
          return;
        }
        const etapa = obtenerEtapaPintarBrocha();
        if (etapa !== etapaPrev) {
          etapaPrev = etapa;
          sincronizarHintEtapaPintar(etapa);
          tutorialHooks.renderizarPasoTour();
        }
      }, 60);
    },
  },
  {
    id: 'paso_m4_brocha_probar',
    posicion: 'top-right',
    targetSelector: '#visor-container',
    sinSpotlightAnim: true,
    getTitulo: () => getTourText('tour-paso-m4-brocha-probar-titulo', 'Escuchar el cambio de voz'),
    getInstruccion: () => {
      const cfg = obtenerCfgDemoTeatroBrocha();
      return getTourText('tour-paso-m4-brocha-probar-inst', `Haz clic en la primera línea del texto para iniciar la lectura y escuchar cómo cambia automáticamente a la voz de <b>${cfg.actorBrocha}</b> al llegar al diálogo pintado.`, cfg as unknown as Record<string, unknown>);
    },
    getDetalleExtra: () =>
      getTourText('tour-paso-m4-brocha-probar-detalle', 'Con esto dominas tanto las abreviaturas como el Modo Teatro en sus dos variantes: dos puntos y Modo Brocha.'),
    accionCondicional: (siguiente) => {
      document.body.classList.add('tour-paso-lectura');
      cerrarTeatro();
      $modoMarcajeTeatroActivo.set(false);
      aplicarMarcasBrochaADemoEnVisor();
      const cfg = obtenerCfgDemoTeatroBrocha();
      const primeraPalNarrador = cfg.narradorLinea.split(/\s+/)[0] || '';
      posicionarHintEnPalabraBrocha(primeraPalNarrador);
      iniciarMonitorLecturaDemoTour({
        pasoId: 'paso_m4_brocha_probar',
        intervalKey: 'intervalPaso6',
        minTicksLeyendo: 3,
        getUmbralSilencio: () => 8,
        onRestaurarSiVacio: () => {},
        onPrimerTickLectura: () => {
          tutorialHooks.removerMouseHintPaso3();
        },
        onCompletado: () => {
          esperarFinNarracionYEjecutar(() => esPasoActivoTour('paso_m4_brocha_probar'), siguiente, 120);
        },
      });
    },
  },
];
