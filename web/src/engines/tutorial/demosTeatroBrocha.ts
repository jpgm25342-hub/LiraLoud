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
  subtitulo: string;
  narradorLinea: string;
  dialogoLinea: string;
  primeraPalabra: string;
  ultimaPalabra: string;
}

export const DEMO_TEATRO_BROCHA_POR_IDIOMA: Record<string, ConfigDemoTeatroBrocha> = {
  es: {
    actorBrocha: 'Sofía',
    titulo: 'Novela interactiva: diálogos con guiones',
    subtitulo: 'Modo Brocha · Marcaje',
    narradorLinea: 'La tormenta iluminó el puente antiguo mientras ambos buscaban refugio.',
    dialogoLinea: '—¡Mira allá arriba, la puerta secreta se abrió!—',
    primeraPalabra: '—¡Mira',
    ultimaPalabra: 'abrió!—',
  },
  en: {
    actorBrocha: 'Sofia',
    titulo: 'Interactive novel: dash dialogues',
    subtitulo: 'Brush Mode · Marking',
    narradorLinea: 'The storm lit up the old bridge as they both searched for shelter.',
    dialogoLinea: '—Look up there, the hidden door just opened!—',
    primeraPalabra: '—Look',
    ultimaPalabra: 'opened!—',
  },
  fr: {
    actorBrocha: 'Sofia',
    titulo: 'Roman interactif : dialogues avec tirets',
    subtitulo: 'Mode Pinceau · Marquage',
    narradorLinea: "L'orage éclaira le vieux pont pendant qu'ils cherchaient un abri.",
    dialogoLinea: '—Regarde là-haut, la porte secrète vient de s’ouvrir !—',
    primeraPalabra: '—Regarde',
    ultimaPalabra: '!—',
  },
  de: {
    actorBrocha: 'Sofia',
    titulo: 'Interaktiver Roman: Dialoge mit Gedankenstrichen',
    subtitulo: 'Pinselmodus · Markierung',
    narradorLinea: 'Das Gewitter erhellte die alte Brücke, während beide Schutz suchten.',
    dialogoLinea: '—Schau da oben, die geheime Tür hat sich geöffnet!—',
    primeraPalabra: '—Schau',
    ultimaPalabra: 'geöffnet!—',
  },
  pt: {
    actorBrocha: 'Sofia',
    titulo: 'Romance interativo: diálogos com travessões',
    subtitulo: 'Modo Pincel · Marcação',
    narradorLinea: 'A tempestade iluminou a ponte antiga enquanto ambos buscavam abrigo.',
    dialogoLinea: '—Olhe lá em cima, a porta secreta se abriu!—',
    primeraPalabra: '—Olhe',
    ultimaPalabra: 'abriu!—',
  },
  zh: {
    actorBrocha: '苏菲亚',
    titulo: '互动小说：破折号对话示例',
    subtitulo: '画笔模式 · 标记',
    narradorLinea: '雷雨 照亮了 古老的 石桥，两人 正在 寻找 避雨 之处。',
    dialogoLinea: '——快看 上面，秘密 之门 刚刚 打开了！——',
    primeraPalabra: '——快看',
    ultimaPalabra: '打开了！——',
  },
  ru: {
    actorBrocha: 'София',
    titulo: 'Интерактивный роман: диалоги с тире',
    subtitulo: 'Режим кисти · Разметка',
    narradorLinea: 'Гроза осветила старый мост, пока они искали укрытие.',
    dialogoLinea: '—Смотри наверх, тайная дверь только что открылась!—',
    primeraPalabra: '—Смотри',
    ultimaPalabra: 'открылась!—',
  },
  ar: {
    actorBrocha: 'صوفيا',
    titulo: 'رواية تفاعلية: حوارات بالشرطات',
    subtitulo: 'وضع الفرشاة · التحديد',
    narradorLinea: 'أضاءت العاصفة الجسر القديم بينما كانا يبحثان عن مأوى.',
    dialogoLinea: '—انظر هناك بالأعلى، لقد فُتح الباب السري!—',
    primeraPalabra: '—انظر',
    ultimaPalabra: 'السري!—',
  },
  hi: {
    actorBrocha: 'सोफ़िया',
    titulo: 'इंटरैक्टिव उपन्यास: डैश संवाद',
    subtitulo: 'ब्रश मोड · मार्किंग',
    narradorLinea: 'तूफ़ान ने पुराने पुल को रोशन किया जब दोनों आश्रय खोज रहे थे।',
    dialogoLinea: '—ऊपर देखो, गुप्त दरवाज़ा अभी खुला है!—',
    primeraPalabra: '—ऊपर',
    ultimaPalabra: 'है!—',
  },
  bn: {
    actorBrocha: 'সোফিয়া',
    titulo: 'ইন্টারেক্টিভ উপন্যাস: ড্যাশ সংলাপ',
    subtitulo: 'ব্রাশ মোড · চিহ্নিতকরণ',
    narradorLinea: 'ঝড় পুরোনো সেতুটিকে আলোকিত করল যখন তারা দুজন আশ্রয় খুঁজছিল।',
    dialogoLinea: '—ওপরে দেখো, গোপন দরজাটা এইমাত্র খুলে গেল!—',
    primeraPalabra: '—ওপরে',
    ultimaPalabra: 'গেল!—',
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
  const lang = detectarIdiomaTutorialActivo();
  return DEMO_TEATRO_BROCHA_POR_IDIOMA[lang] || DEMO_TEATRO_BROCHA_POR_IDIOMA.es;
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
    subtitulo: cfg.subtitulo,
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
