import {
  crearLienzoPaginaDemoTutorial,
  publicarDatosPaginaDemo,
} from './demosCanvasVisor';
import { detectarIdiomaTutorialActivo } from './tutorialDatos';
import { tutorialHooks } from './tutorialHooks';
import { getTutorialHostWindow } from './tutorialState';
import {
  $dbTeatro,
  $modoCapturaTeatro,
  $obraActualTeatro,
  $teatroActivoGlobal,
  publicarEstadoTeatro,
} from '../../components/teatro/teatroState';
import {
  $inicioMarcajePendiente,
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
  $paginaInicioMarcaje,
} from '../../components/teatro/teatroMarcajeStore';
import { $paginaActual } from '../../store';

export interface ConfigDemoTeatroBrocha {
  actorBrocha: string;
  titulo: string;
  narradorLinea: string;
  dialogoLinea: string;
  primeraPalabra: string;
  ultimaPalabra: string;
}

export const DEMO_TEATRO_BROCHA_POR_IDIOMA: Record<'es' | 'en', ConfigDemoTeatroBrocha> = {
  es: {
    actorBrocha: 'Sofía',
    titulo: 'Novela interactiva: diálogos con guiones',
    narradorLinea: 'La tormenta iluminó el puente antiguo mientras ambos buscaban refugio.',
    dialogoLinea: '—¡Mira allá arriba, la puerta secreta se abrió!—',
    primeraPalabra: '—¡Mira',
    ultimaPalabra: 'abrió!—',
  },
  en: {
    actorBrocha: 'Sofia',
    titulo: 'Interactive novel: dash dialogues',
    narradorLinea: 'The storm lit up the old bridge as they both searched for shelter.',
    dialogoLinea: '—Look up there, the hidden door just opened!—',
    primeraPalabra: '—Look',
    ultimaPalabra: 'opened!—',
  },
};

export interface OracionBrochaLike {
  texto?: string;
  inicio?: number;
  fin?: number;
  palabras?: Array<{ texto?: string; bbox?: number[] }>;
  personaje_teatro?: string;
  voz_teatro?: string;
  [key: string]: unknown;
}

export interface MarcaBrochaLike {
  inicio: number;
  fin: number;
  personaje: string;
}

export function aplicarMarcasBrochaADemoPure<T extends OracionBrochaLike>(
  oraciones: T[],
  marcasPagina: MarcaBrochaLike[],
  actors: Record<string, { voz?: string } | undefined>
): T[] {
  if (!Array.isArray(oraciones) || !Array.isArray(marcasPagina) || marcasPagina.length === 0) {
    return oraciones;
  }
  let cursor = 0;
  return oraciones.map((ora) => {
    const count = Array.isArray(ora.palabras) ? ora.palabras.length : 0;
    const start = typeof ora.inicio === 'number' ? ora.inicio : cursor;
    const end = typeof ora.fin === 'number' ? ora.fin : start + Math.max(0, count - 1);
    cursor = end + 1;

    const match = marcasPagina.find(
      (m) => m && typeof m.inicio === 'number' && typeof m.fin === 'number' && m.inicio <= end && m.fin >= start
    );
    if (!match || !actors?.[match.personaje]) {
      return ora;
    }
    return {
      ...ora,
      personaje_teatro: match.personaje,
      voz_teatro: actors[match.personaje]?.voz ?? ora.voz_teatro,
    };
  });
}

export function obtenerCfgDemoTeatroBrocha(): ConfigDemoTeatroBrocha {
  const lang = detectarIdiomaTutorialActivo() === 'en' ? 'en' : 'es';
  return DEMO_TEATRO_BROCHA_POR_IDIOMA[lang];
}

function activarCheckboxTeatroGlobal(): void {
  $teatroActivoGlobal.set(true);
  const chk = document.getElementById('chk-teatro-global') as HTMLInputElement | null;
  if (chk) chk.checked = true;
}

export function asegurarActorBrochaTutorial(): void {
  const cfg = obtenerCfgDemoTeatroBrocha();
  const par = tutorialHooks.obtenerParVocesTeatroTutorial(detectarIdiomaTutorialActivo());
  const dbActual = $dbTeatro.get();
  const obraKey = $obraActualTeatro.get() || Object.keys(dbActual)[0] || 'Cuento General';
  const obraPrev = dbActual[obraKey] ?? { actors: {}, active: true };
  const nuevaDb = {
    ...dbActual,
    [obraKey]: {
      ...obraPrev,
      active: true,
      actors: {
        ...(obraPrev.actors ?? {}),
        [cfg.actorBrocha]: { voz: par.vozPersonaje, on: true },
        Narrador: { voz: par.vozNarrador, on: true },
      },
    },
  };
  publicarEstadoTeatro(nuevaDb, obraKey);
  $marcasTeatroBorrador.set({});
  $marcasTeatroGuardadas.set({});
  $modoMarcajeTeatroActivo.set(false);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $modoCapturaTeatro.set('dos_puntos');
  activarCheckboxTeatroGlobal();
}

export function cargarDemoTeatroBrocha(): void {
  const cfg = obtenerCfgDemoTeatroBrocha();
  const { offCanvas, offCtx } = crearLienzoPaginaDemoTutorial({
    titulo: cfg.titulo,
    subtitulo: 'Modo Brocha · Marcaje',
  });

  offCtx.font = '18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const palabrasTodas: Array<{ texto: string; bbox: [number, number, number, number] }> = [];
  const oraciones: Array<{
    texto: string;
    rects: [number, number, number, number][];
    indice_global: number;
    palabras: Array<{ texto: string; bbox: [number, number, number, number] }>;
  }> = [];
  let curY = 185;

  [cfg.narradorLinea, cfg.dialogoLinea].forEach((linea, idx) => {
    let curX = 60;
    const startY = curY - 22;
    const linPalabras: Array<{ texto: string; bbox: [number, number, number, number] }> = [];
    for (const p of linea.split(/\s+/).filter(Boolean)) {
      const wordWidth = Math.max(20, Math.round(offCtx.measureText(p).width));
      const spaceWidth = Math.round(offCtx.measureText(' ').width);
      if (curX + wordWidth > 720) {
        curX = 60;
        curY += 38;
      }
      offCtx.fillText(p, curX, curY);
      const objPal: { texto: string; bbox: [number, number, number, number] } = {
        texto: p,
        bbox: [curX, curY - 19, curX + wordWidth, curY + 5],
      };
      palabrasTodas.push(objPal);
      linPalabras.push(objPal);
      curX += wordWidth + spaceWidth;
    }
    oraciones.push({
      texto: linea,
      rects: [[56, startY, 740, curY + 10]],
      indice_global: idx,
      palabras: linPalabras,
    });
    curY += 72;
  });

  $paginaActual.set(0);
  publicarDatosPaginaDemo({
    ancho_img: 800,
    alto_img: 1100,
    ancho_pagina_pdf: 800,
    alto_pagina_pdf: 1100,
    factor_zoom: 1.0,
    palabras: palabrasTodas,
    lineas: [{ palabras: palabrasTodas }],
    oraciones,
    imagen: offCanvas.toDataURL('image/png'),
  });
}

export function aplicarMarcasBrochaADemoEnVisor(): void {
  const win = getTutorialHostWindow();
  const datos = win?.datosPagina as { oraciones?: OracionBrochaLike[] } | null | undefined;
  if (!datos?.oraciones) return;
  const db = $dbTeatro.get();
  const obraKey = $obraActualTeatro.get() || Object.keys(db)[0] || 'Cuento General';
  const actors = db[obraKey]?.actors ?? {};
  const marcas = $marcasTeatroGuardadas.get()['0'] ?? [];
  datos.oraciones = aplicarMarcasBrochaADemoPure(datos.oraciones, marcas, actors);
  if (marcas.length > 0) {
    $modoCapturaTeatro.set('marcaje');
    activarCheckboxTeatroGlobal();
  }
  win?.dibujar?.();
}
