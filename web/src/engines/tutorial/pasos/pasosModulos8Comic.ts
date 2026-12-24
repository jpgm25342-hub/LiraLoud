/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import {
  $editorVinietas,
  abrirEditorVinietas,
  cerrarEditorVinietas,
  establecerHerramientaEditor,
  obtenerLayoutDemoComicTutorial,
  registrarOnCambioEditorComicTutorial,
  seleccionarElementoEditorTutorial,
} from '../../comic/editorVinietasEngine';
import {
  leerAudioCtxLegacy,
  leerNextScheduleTimeAudioLegacy,
} from '../../../core/runtime/audioRuntime';
import {
  $secuenciaVinietas,
  cerrarSecuenciaVinietas,
  iniciarSecuenciaVinietas,
} from '../../audio/secuenciaVinietasEngine';
import {
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
} from '../../../components/teatro/teatroMarcajeStore';
import { abrirTeatro, cerrarTeatro } from '../../../components/teatro/teatroStore';
import {
  asegurarActoresComicTutorial,
  cargarDemoComicTutorial,
  evaluarEjercicioComicPure,
  type EscenarioDemoComic,
} from '../demosComic';
import { getTourText } from '../tutorialDatos';
import { getTutorialHostWindow } from '../tutorialState';
import {
  posicionarDragHintEnCoordenadas,
  posicionarMouseHintEnCoordenadas,
  posicionarMouseHintEnElemento,
  removerDragHint,
  removerMouseHintPaso3,
} from '../tutorialHints';
import { tutorialHooks } from '../tutorialHooks';
import { avanzarPasoTutorial } from '../tutorialNavegacion';
import type { PasoTour } from '../types';
import { esperarFinNarracionYEjecutar } from './pasosLecturaHelpers';

function limpiarHintsAlPointerDown(): void {
  const visor = document.getElementById('visor-container') || document;
  visor.addEventListener('pointerdown', () => {
    removerDragHint();
    removerMouseHintPaso3();
  }, { once: true });
}

function vincularPracticaEditorComic(
  escenario: EscenarioDemoComic,
  herramienta: 'seleccionar' | 'globo' | 'renumerar',
  btnFallbackId: string,
  aplicarFallback: () => void,
  onEditorListo?: () => void,
): void {
  const layoutInicial = cargarDemoComicTutorial(escenario);
  let completado = false;
  const marcarCompletado = (inmediato = false) => {
    if (completado) return;
    completado = true;
    removerDragHint();
    removerMouseHintPaso3();
    registrarOnCambioEditorComicTutorial(null);
    if (inmediato) {
      tutorialHooks.detenerAudioTutorial();
      avanzarPasoTutorial();
      return;
    }
    esperarFinNarracionYEjecutar(() => true, () => avanzarPasoTutorial());
  };

  registrarOnCambioEditorComicTutorial((layoutActual) => {
    if (evaluarEjercicioComicPure(escenario, layoutInicial, layoutActual)) {
      marcarCompletado(false);
    }
  });

  void abrirEditorVinietas().then(() => {
    establecerHerramientaEditor(herramienta);
    onEditorListo?.();
    const current = obtenerLayoutDemoComicTutorial();
    if (current && evaluarEjercicioComicPure(escenario, layoutInicial, current)) {
      marcarCompletado(false);
    }
  });

  const btn = document.getElementById(btnFallbackId);
  if (btn) {
    btn.addEventListener('click', () => {
      aplicarFallback();
      marcarCompletado(true);
    }, { once: true });
  }
}

function contarMarcasLuna(mapa: Record<string, Array<{ personaje?: string }>>): number {
  let total = 0;
  for (const arr of Object.values(mapa || {})) {
    if (!Array.isArray(arr)) continue;
    total += arr.filter((m) => m.personaje === 'Luna').length;
  }
  return total;
}

function guardarMarcasLunaDemoEnRam(): void {
  $marcasTeatroGuardadas.set({
    '1': [
      { id: 'm_luna_1', inicio: 6, fin: 12, personaje: 'Luna' },
      { id: 'm_luna_2', inicio: 13, fin: 18, personaje: 'Luna' },
    ],
  });
}

function actualizarHintsMarcajeLuna(borrador: Record<string, unknown>): void {
  const count = contarMarcasLuna(borrador as Record<string, { personaje?: string }[]>);
  if (count === 1) {
    posicionarMouseHintEnCoordenadas(
      800 * 0.27,
      1100 * 0.53,
      getTourText('tour-paso-m8-hint-luna-2', '3. Ahora marca el globo de Luna en el parque (2.1)'),
      'izquierdo',
    );
    return;
  }
  if (count >= 2) {
    const btnGuardar = document.querySelector('#teatro-marcaje-bar .btn-teatro-guardar-marcas') as HTMLElement | null;
    const textoGuardar = getTourText('tour-paso-m8-hint-luna-guardar', '¡Listo! Pulsa la palomita ✓ para guardar las marcas de Luna y no perderlas');
    if (btnGuardar) {
      btnGuardar.classList.add('tour-spotlight-active');
      posicionarMouseHintEnElemento(btnGuardar, textoGuardar, 'izquierdo');
    }
  }
}

function vincularTeatroComicLuna(): void {
  let completado = false;
  let unsubModo: (() => void) | null = null;
  let unsubBorrador: (() => void) | null = null;
  let unsubGuardadas: (() => void) | null = null;

  const limpiar = () => {
    unsubModo?.();
    unsubBorrador?.();
    unsubGuardadas?.();
    removerMouseHintPaso3();
    document.body.classList.remove('tour-teatro-abierto', 'tour-paso-lectura');
  };

  const finalizar = (inmediato: boolean) => {
    if (completado) return;
    completado = true;
    limpiar();
    if (inmediato) {
      tutorialHooks.detenerAudioTutorial();
      avanzarPasoTutorial();
      return;
    }
    esperarFinNarracionYEjecutar(() => true, () => avanzarPasoTutorial());
  };

  const resaltarGloboLuna = (): void => {
    if (completado || $modoMarcajeTeatroActivo.get()) return;
    const btnPincel = document.querySelector(
      '[data-testid="btn-globo-teatro-Luna"], [data-testid="btn-pincel-teatro-Luna"]',
    ) as HTMLElement | null;
    if (btnPincel) {
      btnPincel.classList.add('tour-spotlight-active');
      posicionarMouseHintEnElemento(
        btnPincel,
        getTourText('tour-paso-m8-hint-pincel-luna', '1. Haz clic en el icono de globo de Luna para empezar a marcar sus diálogos'),
        'izquierdo',
      );
    }
  };
  resaltarGloboLuna();
  requestAnimationFrame(() => requestAnimationFrame(resaltarGloboLuna));

  unsubModo = $modoMarcajeTeatroActivo.subscribe((activo) => {
    if (completado || !activo) return;
    unsubModo?.();
    document.body.classList.remove('tour-teatro-abierto');
    document.body.classList.add('tour-paso-lectura');
    getTutorialHostWindow()?.dibujar?.();
    posicionarMouseHintEnCoordenadas(
      800 * 0.72,
      1100 * 0.18,
      getTourText('tour-paso-m8-hint-luna-1', '2. Haz clic en este globo de Luna (1.2) para pintarlo con su color'),
      'izquierdo',
    );
  });

  unsubBorrador = $marcasTeatroBorrador.subscribe((borrador) => {
    if (completado) return;
    getTutorialHostWindow()?.dibujar?.();
    actualizarHintsMarcajeLuna(borrador);
  });

  unsubGuardadas = $marcasTeatroGuardadas.subscribe((guardadas) => {
    if (!completado && contarMarcasLuna(guardadas) >= 2) {
      finalizar(false);
    }
  });

  const btn = document.getElementById('btn-tour-comic-teatro');
  if (btn) {
    btn.addEventListener('click', () => {
      unsubModo?.();
      unsubBorrador?.();
      unsubGuardadas?.();
      cerrarTeatro();
      guardarMarcasLunaDemoEnRam();
      finalizar(true);
    }, { once: true });
  }
}

export const PASOS_MODULOS_8_COMIC: PasoTour[] = [
  {
    id: 'paso_m8_comic_porque',
    posicion: 'below-offset',
    animacionId: 'anim-m8-comic-porque',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'libro-roto', palabraClave: 'libro', adelantoPct: 0.03 },
      { id: 'comic-detecta', palabraClave: 'Modo Cómic', adelantoPct: 0.03 },
      { id: 'comic-controles', palabraClave: 'controles', adelantoPct: 0.03 },
    ],
    accionCondicional: () => {
      cargarDemoComicTutorial('base');
    },
    getTitulo: () => getTourText('tour-paso-m8-porque-titulo', '¿Por qué existe el Modo Cómic?'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-porque-inst',
      'En una página de cómic el texto vive dentro de viñetas y globos, no en líneas continuas. Si la lees en modo libro, la voz salta de un cuadro a otro sin orden. Al activar Modo Cómic, LiraLoud detecta cada viñeta y cada globo para leer la historia en su secuencia real y mostrar sus controles propios.'
    ),
  },
  {
    id: 'paso_m8_comic_direccion',
    targetSelector: '#btn-direccion-comic',
    posicion: 'below-offset',
    animacionId: 'anim-m8-comic-direccion',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'dir-ltr', palabraClave: 'izquierda a derecha', adelantoPct: 0.03 },
      { id: 'dir-rtl', palabraClave: 'Manga', adelantoPct: 0.03 },
      { id: 'dir-toggle', palabraClave: 'botón de dirección', adelantoPct: 0.03 },
    ],
    getTitulo: () => getTourText('tour-paso-m8-dir-titulo', 'Dirección de lectura: Cómic o Manga'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-dir-inst',
      'No todos los cómics se leen igual. El formato occidental avanza de izquierda a derecha, mientras que el Manga se lee de derecha a izquierda. Con el botón de dirección puedes cambiar entre ambos en cualquier momento.'
    ),
  },
  {
    id: 'paso_comic_vinietas',
    posicion: 'below-offset',
    animacionId: 'anim-comic-vinietas',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'vin-recorte', palabraClave: 'margen', adelantoPct: 0.03 },
      { id: 'vin-barra', palabraClave: 'editor de viñetas', adelantoPct: 0.03 },
      { id: 'vin-ajuste', palabraClave: 'practicar', adelantoPct: 0.03 },
    ],
    getTitulo: () => getTourText('tour-paso-m8-vinietas-titulo', 'El editor de viñetas y globos'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-vinietas-inst',
      'En los casos en que la detección automática deje corto un margen o se salte un globo, tienes el editor de viñetas con herramientas para seleccionar, crear globos o cambiar el orden. Vamos a practicar cada una sobre este cómic de prueba.'
    ),
  },
  {
    id: 'paso_m8_practica_margen_vinieta',
    getTargets: () => [],
    sinSpotlightAnim: true,
    posicion: 'top-left',
    accionCondicional: () => {
      vincularPracticaEditorComic('margen_recortado', 'seleccionar', 'btn-tour-comic-ajustar', () => {
        const st = $editorVinietas.get();
        const vinietas = st.layout.vinietas.map((v, idx) => (
          idx === 0 ? { ...v, bbox_norm: [0.06, 0.10, 0.94, 0.40] as [number, number, number, number] } : v
        ));
        $editorVinietas.set({ ...st, layout: { ...st.layout, vinietas } });
      });
      posicionarDragHintEnCoordenadas(
        496,
        120,
        752,
        430,
        getTourText('tour-paso-m8-hint-margen', 'Arrastra este borde hacia la derecha para completar la viñeta'),
      );
      limpiarHintsAlPointerDown();
    },
    getTitulo: () => getTourText('tour-paso-m8-margen-titulo', 'Práctica: Ajustar el margen de una viñeta'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-margen-inst',
      'La Viñeta 1 quedó recortada en su borde derecho. Arrastra su tirador hacia la derecha para cubrir todo el cuadro, o pulsa <button id="btn-tour-comic-ajustar" class="tour-btn-inline">Ajustar margen</button> para completar el ejercicio.'
    ),
  },
  {
    id: 'paso_m8_practica_borrar_globo',
    targetSelector: '#btn-ed-eliminar',
    posicion: 'top-left',
    accionCondicional: () => {
      vincularPracticaEditorComic(
        'globo_sobrante',
        'seleccionar',
        'btn-tour-comic-borrar-globo',
        () => {
          const st = $editorVinietas.get();
          $editorVinietas.set({
            ...st,
            layout: { ...st.layout, globos: st.layout.globos.filter((g) => g.id !== 'g_extra') },
          });
        },
        () => {
          seleccionarElementoEditorTutorial({ tipo: 'globo', id: 'g_extra' });
        },
      );
      posicionarMouseHintEnCoordenadas(
        800 * 0.845,
        1100 * 0.36,
        getTourText('tour-paso-m8-hint-borrar', 'Globo extra detectado sobre RUIDO · BZZ'),
        'izquierdo',
      );
    },
    getTitulo: () => getTourText('tour-paso-m8-borrar-titulo', 'Práctica: Borrar un globo sobrante'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-borrar-inst',
      'Si un sonido decorativo o una palabra suelta se detecta por error como globo de diálogo, para esta situación basta con seleccionar el globo extra sobre RUIDO y pulsar el botón <b>Eliminar</b> resaltado (o la tecla Supr), o usar <button id="btn-tour-comic-borrar-globo" class="tour-btn-inline">Eliminar globo extra</button>.'
    ),
  },
  {
    id: 'paso_m8_practica_crear_globo',
    targetSelector: '#btn-ed-tool-globo',
    posicion: 'top-left',
    accionCondicional: () => {
      vincularPracticaEditorComic('falta_globo', 'seleccionar', 'btn-tour-comic-crear-globo', () => {
        const st = $editorVinietas.get();
        $editorVinietas.set({
          ...st,
          layout: {
            ...st.layout,
            globos: [
              ...st.layout.globos,
              { id: 'g3', vinieta_id: 'v2', orden: 0, bbox_norm: [0.09, 0.47, 0.45, 0.59] },
            ],
          },
        });
      });
      const btnGlobo = document.getElementById('btn-ed-tool-globo');
      if (btnGlobo) {
        posicionarMouseHintEnElemento(
          btnGlobo,
          getTourText('tour-paso-m8-hint-tool-globo', '1. Haz clic aquí para activar la herramienta Globo'),
          'izquierdo',
        );
      }
      let pasoStage2 = false;
      const unsubTool = $editorVinietas.subscribe((st) => {
        if (!st.activo) {
          unsubTool();
          return;
        }
        if (!pasoStage2 && st.herramienta === 'globo') {
          pasoStage2 = true;
          unsubTool();
          btnGlobo?.classList.remove('tour-spotlight-active');
          removerMouseHintPaso3();
          posicionarDragHintEnCoordenadas(
            72,
            517,
            360,
            649,
            getTourText('tour-paso-m8-hint-crear', '2. Mantén clic y arrastra sobre el diálogo de Luna en el parque'),
          );
          limpiarHintsAlPointerDown();
        }
      });
    },
    getTitulo: () => getTourText('tour-paso-m8-crear-titulo', 'Práctica: Crear un globo de texto'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-crear-inst',
      'Ahora falta el globo de Luna en la Viñeta 2. Primero haz clic en la herramienta <b>Globo</b> resaltada y luego arrastra en diagonal sobre su diálogo, o pulsa <button id="btn-tour-comic-crear-globo" class="tour-btn-inline">Crear globo</button>.'
    ),
  },
  {
    id: 'paso_m8_practica_orden',
    targetSelector: '#btn-ed-tool-renumerar',
    posicion: 'top-left',
    accionCondicional: () => {
      vincularPracticaEditorComic('orden_invertido', 'renumerar', 'btn-tour-comic-ordenar', () => {
        const st = $editorVinietas.get();
        const globos = st.layout.globos.map((g) => (
          g.id === 'g1' ? { ...g, orden: 1 } : g.id === 'g2' ? { ...g, orden: 2 } : g
        ));
        $editorVinietas.set({ ...st, layout: { ...st.layout, globos } });
      });
      posicionarMouseHintEnCoordenadas(
        800 * 0.56,
        1100 * 0.14,
        getTourText('tour-paso-m8-hint-orden', 'Haz clic en 1.1 o arrástralo sobre 1.2 para corregir el orden'),
        'izquierdo',
      );
    },
    getTitulo: () => getTourText('tour-paso-m8-orden-titulo', 'Práctica: Cambiar el orden de lectura'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-orden-inst',
      'A veces el detector marca viñetas o globos en orden equivocado. Mira la Viñeta 1: la respuesta de Luna quedó como <b>1.1</b> antes del saludo de Kai (<b>1.2</b>). El orden de los globos se corrige <b>dentro de cada viñeta</b>: con la herramienta <b>Orden</b> activa, haz clic en el número <b>1.1</b> o arrástralo sobre el <b>1.2</b> para poner primero el saludo de Kai, o pulsa <button id="btn-tour-comic-ordenar" class="tour-btn-inline">Corregir orden</button>.'
    ),
  },
  {
    id: 'paso_m8_practica_teatro_comic',
    targetSelector: '[data-testid="btn-globo-teatro-Luna"], [data-testid="btn-pincel-teatro-Luna"]',
    sinSpotlightAnim: true,
    posicion: 'top-left',
    accionCondicional: () => {
      removerDragHint();
      removerMouseHintPaso3();
      cerrarEditorVinietas();
      cargarDemoComicTutorial('base');
      abrirTeatro();
      document.body.classList.add('tour-teatro-abierto');
      asegurarActoresComicTutorial();
      vincularTeatroComicLuna();
    },
    getTitulo: () => getTourText('tour-paso-m8-teatro-titulo', 'Práctica: Modo Teatro en Cómic'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-teatro-inst',
      'Aquí en el reparto ya está lista <b>Luna</b> con su voz asignada. Haz clic en su <b>icono de globo de teatro</b> resaltado para activar el marcaje sobre el cómic; luego toca sus dos globos de diálogo y guarda con la palomita <b>✓</b>, o pulsa <button id="btn-tour-comic-teatro" class="tour-btn-inline">Asignar voz a Luna</button>.'
    ),
  },
  {
    id: 'paso_m8_practica_secuencia',
    targetSelector: '#btn-reproducir-secuencia',
    posicion: 'bottom-center',
    accionCondicional: () => {
      removerDragHint();
      removerMouseHintPaso3();
      let vioActivo = false;
      let completado = false;
      const unsub = $secuenciaVinietas.subscribe((st) => {
        if (st.activo) vioActivo = true;
        if (vioActivo && st.estado === 'fin' && !completado) {
          completado = true;
          unsub();
          const ctx = leerAudioCtxLegacy();
          const next = leerNextScheduleTimeAudioLegacy();
          const restanteMs = ctx && Number.isFinite(next) && next > ctx.currentTime
            ? Math.ceil((next - ctx.currentTime) * 1000) + 180
            : 0;
          const finalizar = () => {
            cerrarSecuenciaVinietas();
            avanzarPasoTutorial();
          };
          if (restanteMs > 0) setTimeout(finalizar, restanteMs);
          else finalizar();
          return;
        }
        if (vioActivo && !st.activo && !completado) {
          completado = true;
          unsub();
          avanzarPasoTutorial();
        }
      });
      const btn = document.getElementById('btn-tour-comic-secuencia');
      if (btn) {
        btn.addEventListener('click', () => {
          void iniciarSecuenciaVinietas();
        }, { once: true });
      }
      const btnReal = document.getElementById('btn-reproducir-secuencia');
      if (btnReal) {
        btnReal.addEventListener('click', () => {
          void iniciarSecuenciaVinietas();
        }, { once: true });
      }
    },
    getTitulo: () => getTourText('tour-paso-m8-secuencia-titulo', 'Práctica: Reproducir en secuencia'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-secuencia-inst',
      'Ahora pulsa <b>Secuencia</b> (o el botón de abajo) para ver tu cómic terminado en Modo Secuencia: recorrerá cada viñeta cambiando automáticamente a la voz de Luna. Al terminar o cerrar la secuencia, habrás completado el Módulo 8: <button id="btn-tour-comic-secuencia" class="tour-btn-inline">Reproducir en secuencia</button>.'
    ),
  },
  {
    id: 'paso_comic_secuencia_teatro',
    posicion: 'below-offset',
    animacionId: 'anim-comic-teatro',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'tea-secuencia', palabraClave: 'secuencia', adelantoPct: 0.03 },
      { id: 'tea-sfx', palabraClave: 'efectos de sonido', adelantoPct: 0.03 },
      { id: 'tea-guardar', palabraClave: 'Guardar', adelantoPct: 0.03 },
    ],
    accionCondicional: () => {
      removerDragHint();
      removerMouseHintPaso3();
      cerrarEditorVinietas();
    },
    getTitulo: () => getTourText('tour-paso-m8-cierre-titulo', 'Secuencia, efectos de sonido y guardado'),
    getInstruccion: () => getTourText(
      'tour-paso-m8-cierre-inst',
      'Por último, puedes reproducir el cómic en secuencia viñeta por viñeta o leerlo directo en la página, añadir efectos de sonido por cuadro, restaurar la detección automática si algo no te convence y pulsar Guardar cuando quede listo.'
    ),
  },
];
