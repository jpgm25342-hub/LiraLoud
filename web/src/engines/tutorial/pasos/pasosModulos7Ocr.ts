/**
 * Pasos modulares introductorios para Módulo 7 · OCR y Exportación (Audio y PDF).
 */
import type { PasoTour } from '../types';
import { getTourText } from '../tutorialDatos';
import { esMinimalistaDom } from './pasosLecturaHelpers';

function targetDesktopVisible(id: string): HTMLElement[] {
  if (esMinimalistaDom()) return [];
  const el = document.getElementById(id);
  if (!el) return [];
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return [];
  return [el];
}

function abrirMenuOcrEnVivo(): void {
  if (esMinimalistaDom()) {
    const zenPanel = document.getElementById('zen-panel-menu');
    if (zenPanel) {
      zenPanel.classList.add('zen-active');
      zenPanel.style.display = 'flex';
    }
    document.body.classList.add('tour-activo-zen-menu');
    const det = document.getElementById('zen-details-ocr') as HTMLDetailsElement | null;
    if (det) det.open = true;
    return;
  }
  const menu = document.getElementById('dropdown-ocr-menu');
  if (menu) menu.classList.add('activo', 'show');
}

function resaltarOpcionesMenuOcrPorCue(cueId: string): void {
  const contenedores = [
    document.getElementById('zen-details-ocr'),
    document.getElementById('dropdown-ocr-menu'),
  ].filter((c): c is HTMLElement => c !== null);

  for (const cont of contenedores) {
    cont.querySelectorAll('.tour-spotlight-active').forEach((el) => {
      el.classList.remove('tour-spotlight-active');
    });
  }

  const esZen = esMinimalistaDom();
  const raiz = esZen
    ? document.getElementById('zen-details-ocr')
    : document.getElementById('dropdown-ocr-menu');
  if (!raiz) return;

  const botones = Array.from(raiz.querySelectorAll<HTMLElement>('button'));
  if (cueId === 'cue_m7_ocr_forzar') {
    const btnForzar = botones.find((b) => /forzar/i.test(b.textContent || '')) ?? botones[0];
    btnForzar?.classList.add('tour-spotlight-active');
    return;
  }
  if (cueId === 'cue_m7_ocr_rango') {
    botones
      .filter((b) => /rango|todo|all|range/i.test(b.textContent || ''))
      .forEach((b) => b.classList.add('tour-spotlight-active'));
    return;
  }
  if (cueId === 'cue_m7_ocr_precision') {
    const ids = esZen
      ? ['zen-btn-toggle-ocr-precision', 'zen-sel-ocr-idioma', 'zen-btn-toggle-auto-ocr']
      : ['btn-toggle-ocr-precision', 'sel-ocr-idioma', 'btn-toggle-auto-ocr'];
    ids.forEach((id) => document.getElementById(id)?.classList.add('tour-spotlight-active'));
  }
}

export const PASOS_MODULOS_7_OCR: PasoTour[] = [
  {
    id: 'paso_m7_ocr_imagen_intro',
    animacionId: 'anim-m7-ocr-escaneo',
    autoAvanzarTrasLectura: true,
    posicion: 'below-offset',
    getTargets: () => targetDesktopVisible('btn-menu-ocr'),
    storyboardCues: [
      {
        id: 'cue_m7_ocr_problema',
        palabraClave: 'escaneado',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_ocr_rayo',
        palabraClave: 'interactivo',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_ocr_auto',
        palabraClave: 'Auto-OCR',
        adelantoPct: 0.03,
      },
    ],
    getTitulo: () =>
      getTourText('tour-paso-m7-ocr-intro-titulo', '🔍 De imagen a texto seleccionable'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m7-ocr-intro-inst',
        'En los casos en que abras un documento escaneado, una fotocopia o una imagen donde no puedes seleccionar el texto ni escucharlo, LiraLoud analiza la página con RapidOCR y la convierte en texto interactivo al instante. Además, con Auto-OCR activo, cada página escaneada se procesa automáticamente mientras navegas. Ahora abramos el menú de OCR para ver dónde está cada opción y cuándo conviene usarla.',
      ),
  },
  {
    id: 'paso_m7_ocr_modos',
    animacionId: 'anim-m7-ocr-modos',
    autoAvanzarTrasLectura: true,
    posicion: () => (esMinimalistaDom() ? 'left-panel' : 'right-panel'),
    getTargets: () => targetDesktopVisible('btn-menu-ocr'),
    accionCondicional: () => {
      abrirMenuOcrEnVivo();
    },
    onCueChange: (cueId) => {
      resaltarOpcionesMenuOcrPorCue(cueId);
    },
    storyboardCues: [
      {
        id: 'cue_m7_ocr_forzar',
        palabraClave: 'Forzar',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_ocr_rango',
        palabraClave: 'rango',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_ocr_precision',
        palabraClave: 'precisión',
        adelantoPct: 0.03,
      },
    ],
    getTitulo: () =>
      getTourText('tour-paso-m7-ocr-modos-titulo', '⚙️ Modos de escaneo y precisión'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m7-ocr-modos-inst',
        'Si una página quedó incompleta, usa Forzar OCR sobre la hoja actual. Si prefieres dejar varias páginas listas de una vez, escanea por rango o todo el documento. Y cuando el texto sea muy pequeño o denso, activa Alta precisión y elige el idioma adecuado. Todo esto vive en un solo menú listo para cualquier página escaneada.',
      ),
  },
  {
    id: 'paso_m7_exportar_intro',
    animacionId: 'anim-m7-exportar-audio-pdf',
    autoAvanzarTrasLectura: true,
    posicion: 'below-offset',
    getTargets: () => targetDesktopVisible('btn-abrir-descarga'),
    storyboardCues: [
      {
        id: 'cue_m7_exp_problema',
        palabraClave: 'pantalla',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_exp_ubicacion',
        palabraClave: 'Menú',
        adelantoPct: 0.03,
      },
      {
        id: 'cue_m7_exp_dos_pestanas',
        palabraClave: 'pestaña',
        adelantoPct: 0.03,
      },
    ],
    getTitulo: () =>
      getTourText('tour-paso-m7-exportar-intro-titulo', '📦 Exportar Audio y Documentos PDF'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m7-exportar-intro-inst',
        'Cuando quieras escuchar un documento en tu teléfono sin pantalla, o descargar tu PDF con tus subrayados y cambios, solo ve al Menú Principal y elige Descargar o Exportar. Desde esa misma ventana podrás trabajar tanto con Audio en MP3 o WAV como con Documentos en PDF. Abrámoslo ahora para recorrer cada pestaña.',
      ),
  },
];
