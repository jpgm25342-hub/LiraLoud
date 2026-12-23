/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { abrirTiendaVoces } from '../../../components/tiendaVoces/tiendaVocesStore';
import { getTourText } from '../tutorialDatos';
import { tutorialHooks } from '../tutorialHooks';
import type { PasoTour } from '../types';
import { esMinimalistaDom } from './pasosLecturaHelpers';
import {
  obtenerInstruccionFiltrosPaso3,
  obtenerTargetsFiltrosPaso3,
} from './pasosLecturaReproduccion';
import { configurarSubEtapaFiltrosPaso3 } from './pasosLecturaReproduccionAcciones';

export const PASOS_MODULOS_NUEVOS: PasoTour[] = [
  {
    id: 'paso_1a_que_es_liraloud',
    animacionId: 'anim-que-es-liraloud',
    posicion: 'center',
    sinSpotlightAnim: true,
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'intro', palabraClave: 'LiraLoud', adelantoPct: 0.03, fallbackPct: 0 },
      { id: 'pdf', palabraClave: 'PDF', adelantoPct: 0.03, fallbackPct: 0.25 },
      { id: 'word', palabraClave: 'Word', adelantoPct: 0.03, fallbackPct: 0.38 },
      { id: 'epub', palabraClave: 'EPUB', adelantoPct: 0.03, fallbackPct: 0.5 },
      { id: 'txt', palabraClave: 'TXT', adelantoPct: 0.03, fallbackPct: 0.62 },
      { id: 'imagenes', palabraClave: 'imágenes', adelantoPct: 0.03, fallbackPct: 0.75 },
      { id: 'comics', palabraClave: 'cómics', adelantoPct: 0.03, fallbackPct: 0.88 },
    ],
    getTitulo: () => getTourText('tour-paso-que-es-titulo', '¿Qué es LiraLoud?'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-que-es-inst',
        '<b>LiraLoud</b> es tu lector en voz alta pensado para estudiar, trabajar o disfrutar libros sin cansar la vista. Podés abrir documentos en <b>PDF</b>, <b>Word</b>, <b>EPUB</b>, texto plano <b>TXT</b>, <b>imágenes</b> escaneadas y hasta <b>cómics</b> o manga.'
      ),
    getDetalleExtra: () =>
      getTourText(
        'tour-paso-que-es-extra',
        'Cada formato se adapta automáticamente para que solo te preocupes por escuchar y entender.'
      ),
  },
  {
    id: 'paso_3b_filtros_escenarios',
    animacionId: 'anim-filtros-escenarios',
    targetSelector: '#zen-details-filtros, .fila-filtros',
    posicion: 'below-offset',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'esc_parentesis', palabraClave: 'paréntesis', adelantoPct: 0.03, fallbackPct: 0.1 },
      { id: 'esc_enlaces', palabraClave: 'enlaces', adelantoPct: 0.03, fallbackPct: 0.38 },
      { id: 'esc_superindices', palabraClave: 'superíndices', adelantoPct: 0.03, fallbackPct: 0.65 },
      { id: 'esc_filtros', palabraClave: 'Filtros', adelantoPct: 0.03, fallbackPct: 0.85 },
    ],
    getTitulo: () => getTourText('tour-paso-filtros-esc-titulo', '¿Para qué sirven los Filtros de lectura?'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-filtros-esc-inst',
        '¿Qué pasa si tu libro está lleno de aclaraciones entre <b>paréntesis</b> o corchetes? ¿Y si aparece un <b>enlace</b> largo en medio de un párrafo, o numeritos en <b>superíndices</b> de citas? Para que la voz no te interrumpa leyendo ruido existen los <b>Filtros de Lectura</b>: los activás y LiraLoud salta todo eso automáticamente.'
      ),
    getDetalleExtra: () =>
      getTourText(
        'tour-paso-filtros-esc-extra',
        'Activá o desactivá cada filtro desde la barra lateral cuando leas artículos académicos o libros técnicos.'
      ),
  },
  {
    id: 'paso_3c_aplicar_filtros',
    targetSelector: '.fila-filtros, #zen-details-filtros',
    getTargets: obtenerTargetsFiltrosPaso3,
    posicion: 'adaptable-paso-1',
    autoAvanzarTrasLectura: () => {
      if (!esMinimalistaDom()) return true;
      return Boolean((document.getElementById('zen-details-filtros') as HTMLDetailsElement | null)?.open);
    },
    getTitulo: () =>
      getTourText('tour-paso3-sub3-titulo', 'Paso 3.3: Activar y Ajustar tus Filtros de Lectura'),
    getInstruccion: obtenerInstruccionFiltrosPaso3,
    getDetalleExtra: () =>
      getTourText(
        'tour-paso3-filtros-det',
        "💡 <i>Marca lo que quieras que la voz omita (por ejemplo, citas entre paréntesis o notas al pie) y pulsa <b>'Siguiente ➔'</b> cuando estés listo.</i>"
      ),
    accionCondicional: () => {
      configurarSubEtapaFiltrosPaso3();
    },
  },
  {
    id: 'paso_modos_escenarios',
    animacionId: 'anim-modos-escenarios',
    posicion: 'center',
    sinSpotlightAnim: true,
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'esc_ojear', palabraClave: 'ojeada', adelantoPct: 0.03, fallbackPct: 0.1 },
      { id: 'esc_comic', palabraClave: 'cómic', adelantoPct: 0.03, fallbackPct: 0.38 },
      { id: 'esc_libro', palabraClave: 'libro', adelantoPct: 0.03, fallbackPct: 0.65 },
      { id: 'esc_modos_solucion', palabraClave: 'modos', adelantoPct: 0.03, fallbackPct: 0.85 },
    ],
    getTitulo: () => getTourText('tour-paso-modos-esc-titulo', '¿Cuándo cambiar de modo de lectura?'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-modos-esc-inst',
        '¿Solo querés dar una <b>ojeada</b> o subrayar en silencio sin que nadie te hable? ¿O querés leer un <b>cómic</b> o manga viñeta por viñeta? ¿O preferís escuchar un <b>libro</b> de corrido sin tocar nada? Cada momento necesita herramientas distintas: para eso existen los 3 <b>modos</b> de LiraLoud.'
      ),
    getDetalleExtra: () =>
      getTourText(
        'tour-paso-modos-esc-extra',
        'En el siguiente paso te mostramos el botón para cambiar entre ellos al instante.'
      ),
  },
  {
    id: 'paso_modos_lectura',
    animacionId: 'anim-modos-lectura',
    targetSelector: '#btn-solo-lectura',
    posicion: 'below-offset',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'modo_libro', palabraClave: 'Libro', adelantoPct: 0.03, fallbackPct: 0.25 },
      { id: 'modo_sin_lectura', palabraClave: 'Sin lectura', adelantoPct: 0.03, fallbackPct: 0.55 },
      { id: 'modo_comic', palabraClave: 'Cómic', adelantoPct: 0.03, fallbackPct: 0.82 },
    ],
    getTitulo: () => getTourText('tour-paso-modos-lectura-titulo', 'Modos: Libro, Sin lectura y Cómic'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-modos-lectura-inst',
        'Para eso están los 3 Modos de Lectura en este botón: elegí <b>Libro</b> para escuchar de corrido, <b>Sin lectura</b> para leer y subrayar en silencio total, o <b>Cómic</b> para abrir mangas y historietas viñeta por viñeta.'
      ),
    getDetalleExtra: () =>
      getTourText(
        'tour-paso-modos-lectura-extra',
        'Usa este botón cuando quieras leer en silencio o abrir un manga/cómic sin perder tu progreso.'
      ),
  },
  {
    id: 'paso_modelos_voz_intro',
    animacionId: 'anim-modelos-nube-local',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_motores', palabraClave: 'motores', adelantoPct: 0.03 },
      { id: 'cue_nube', palabraClave: 'nube', adelantoPct: 0.03 },
      { id: 'cue_local', palabraClave: 'locales', adelantoPct: 0.03 },
    ],
    targetSelector: '#busqueda-voz-live, #btn-zen-voz, body',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-modelos-intro-titulo', 'Qué es un motor de voz: nube vs. local'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-modelos-intro-inst',
        'Antes de elegir una voz, conviene entender cómo hace LiraLoud para leer en voz alta. Para transformar texto en audio utiliza <b>motores de voz</b>. ¿Qué pasa si querés cientos de voces sin exigirle nada a tu PC? Para eso están los motores en la <b>nube</b>, como <b>Edge TTS</b>, el cual se ilustra con un globo; este corre en los servidores de Microsoft, así que casi no consume recursos de tu equipo pero necesita internet. ¿Y qué pasa si querés leer sin conexión o con privacidad total? Para eso existen los motores <b>locales</b>, identificados con una computadora: corren directamente en tu PC sin enviar nada afuera, aunque tu equipo se encarga de todo el trabajo.'
      ),
  },
  {
    id: 'paso_modelos_voz_anim',
    animacionId: 'anim-modelos-voz',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'bench_edge', palabraClave: 'Edge', adelantoPct: 0.03 },
      { id: 'bench_rapidos', palabraClave: 'rápidos', adelantoPct: 0.03 },
      { id: 'bench_pesados', palabraClave: 'Kokoro', adelantoPct: 0.03 },
      { id: 'bench_consejo', palabraClave: 'lenta', adelantoPct: 0.03 },
    ],
    targetSelector: '#busqueda-voz-live, #btn-zen-voz, body',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-modelos-voz-titulo', 'Velocidad y peso de cada motor'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-modelos-voz-inst',
        'Ahora bien, dentro de los motores locales que tenés disponibles en LiraLoud no todos pesan lo mismo, y por eso algunas voces responden al instante mientras otras tardan unos segundos en tu PC. Arriba de todo en rapidez está <b>Edge TTS</b> en la nube. En local, los más <b>rápidos</b> son <b>Kitten</b>, <b>Piper</b> —identificado con una flauta— y <b>Supertonic</b>, que corren fluidos incluso en equipos modestos. Más abajo están los motores neuronales <b>Kokoro</b>, marcado con un corazón, y <b>Pocket</b>, con un bolsillo: logran voces más naturales o clonadas, pero exigen más procesador. Si alguna vez una voz te va lenta, solo elegí un motor más arriba en esta escala.'
      ),
  },
  {
    id: 'paso_tienda_ubicacion',
    autoAvanzarTrasLectura: true,
    getTargets: () =>
      [
        document.getElementById('buscar-voz-tienda'),
        document.getElementById('filtro-motor-tienda'),
        document.getElementById('tab-tienda-descargadas-btn'),
      ].filter((el): el is HTMLElement => Boolean(el)),
    posicion: 'bottom-center',
    getTitulo: () => getTourText('tour-paso-tienda-ubicacion-titulo', 'Tienda de Voces en vivo'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-tienda-ubicacion-inst',
        "¿Qué pasa si querés más voces locales para leer sin internet? Para eso tenés la <b>Tienda de Voces</b> (accesible desde el botón 'Añadir más voces' del panel de voz). Te la abrimos acá en vivo: arriba podés <b>buscar</b> por idioma o nombre (ej. <b>es_MX</b> o <b>en_US</b>), filtrar por <b>motor</b> (Piper, MMS y más), pulsar <b>Descargar</b> en la voz que quieras y administrar todo desde la pestaña <b>Descargadas</b>."
      ),
    accionCondicional: () => {
      document.body.classList.add('tour-tienda-abierta');
      abrirTiendaVoces();
    },
  },
  {
    id: 'paso_audio_eq_ducking',
    animacionId: 'anim-eq-ducking',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_eq', palabraClave: 'Ecualizador', adelantoPct: 0.03 },
      { id: 'cue_ducking', palabraClave: 'Ducking', adelantoPct: 0.03 },
    ],
    getTargets: () => {
      const lista = [
        document.getElementById('sec-eq-piper'),
        document.getElementById('chk-ducking-volumen')?.closest('.grupo-calibracion') as HTMLElement | null,
      ].filter(Boolean) as HTMLElement[];
      if (lista.length > 0) return lista;
      return [document.getElementById('tab-karaoke') || document.getElementById('modalConfig')].filter(Boolean) as HTMLElement[];
    },
    posicion: 'right-panel',
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-karaoke');
      setTimeout(() => {
        document.getElementById('sec-eq-piper')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    },
    getTitulo: () => getTourText('tour-paso-eq-ducking-titulo', 'Ecualizador y Audio Ducking'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-eq-ducking-inst',
        'Una vez que tenés tus voces listas, también podés pulir cómo suenan desde <b>Configuración → Audio</b>. ¿Qué pasa si una voz te suena demasiado chillona, grave o cansada después de un rato? Para eso está el <b>Ecualizador</b>: ajustás graves, medios y agudos o elegís perfiles listos como Cristalino, Radio o Estudio. ¿Y qué pasa si estudiás con música de fondo y se mezcla con la lectura? Para eso sirve <b>Audio Ducking</b>: baja automáticamente el volumen de tu música o videos mientras LiraLoud habla y lo vuelve a subir en las pausas.'
      ),
  },
  {
    id: 'paso_tienda_voicelab',
    animacionId: 'anim-tienda-clonacion',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_voicelab', palabraClave: 'VoiceLab', adelantoPct: 0.03 },
      { id: 'cue_pocket', palabraClave: 'Pocket', adelantoPct: 0.03 },
      { id: 'cue_cpu_nota', palabraClave: 'pesados', adelantoPct: 0.03 },
    ],
    getTargets: () => {
      const lista = [
        document.getElementById('sec-kokoro-voice-lab'),
        document.getElementById('sec-pocket-voice-clone'),
      ].filter(Boolean) as HTMLElement[];
      if (lista.length > 0) return lista;
      return [document.getElementById('tab-karaoke') || document.getElementById('modalConfig')].filter(Boolean) as HTMLElement[];
    },
    posicion: 'right-panel',
    accionCondicional: () => {
      tutorialHooks.asegurarModalConfigAbiertoEnTab('tab-karaoke');
      setTimeout(() => {
        const el = document.getElementById('sec-pocket-voice-clone') || document.getElementById('sec-kokoro-voice-lab');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    },
    getTitulo: () => getTourText('tour-paso-tienda-titulo', 'VoiceLab y Clonación Pocket'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-tienda-inst',
        'Y si querés diseñar una voz única para tus libros, en esa misma pestaña de Audio tenés dos herramientas creativas. Con <b>VoiceLab</b> podés mezclar dos o tres voces del motor <b>Kokoro</b> regulando el porcentaje de cada una para crear un timbre propio. Y con <b>Clonación Pocket</b> podés grabar o cargar unos segundos de audio de referencia para clonar una voz y usarla sin internet. Recordá que ambos son modelos neuronales pesados y pueden tardar unos segundos extra en equipos modestos.'
      ),
  },
  {
    id: 'paso_estilo_zen',
    animacionId: 'anim-modo-zen',
    targetSelector: '#btn-zen-menu, #chk-modo-zen, #btn-config',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-zen-titulo', 'Estilo: Modo Zen y Dock flotante'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-zen-inst',
        'Cuando querés concentrarte solo en la lectura, los menús pueden distraer. Activá el <b>Modo Zen</b> para despejar la barra superior y dejar únicamente un pequeño dock flotante con los controles esenciales.'
      ),
    getDetalleExtra: () =>
      getTourText(
        'tour-paso-zen-extra',
        'Ideal para lectura inmersiva sin distracciones.'
      ),
  },
  {
    id: 'paso_estilo_temas_atajos',
    animacionId: 'anim-estilo-preferencias',
    targetSelector: '#btn-config, #modalConfig',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-temas-titulo', 'Temas, Atajos, Rendimiento e Idioma'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-temas-inst',
        'Cada persona lee más cómoda a su manera. Desde <b>Configuración</b> podés elegir entre tema <b>Claro, Oscuro o Sepia</b>, ajustar atajos de teclado, cambiar el idioma y adaptar el rendimiento a tu equipo.'
      ),
  },
  {
    id: 'paso_comic_vinietas',
    animacionId: 'anim-comic-vinietas',
    targetSelector: '#zen-comic-subdock, #btn-editar-vinietas, #editor-vinietas-bar, #btn-solo-lectura',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-comic-vinietas-titulo', 'Viñetas, globos y orden de lectura'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-comic-vinietas-inst',
        'Un cómic no se lee como un libro lineal. Por eso podés agregar o ajustar tus propias <b>viñetas y globos de texto</b> sobre la página y definir el orden exacto en que querés que se lean.'
      ),
  },
  {
    id: 'paso_comic_secuencia_teatro',
    animacionId: 'anim-comic-teatro',
    targetSelector: '#btn-reproducir-secuencia, #btn-teatro, #btn-zen-teatro',
    posicion: 'below-offset',
    getTitulo: () => getTourText('tour-paso-comic-teatro-titulo', 'Secuencia animada y Modo Teatro'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-comic-teatro-inst',
        'Podés reproducir las viñetas en <b>secuencia</b> o dejarlo en <b>solo lectura</b>. Además, si lo combinás con el <b>Modo Teatro</b>, cada personaje del cómic tendrá su propia voz.'
      ),
  },
];
