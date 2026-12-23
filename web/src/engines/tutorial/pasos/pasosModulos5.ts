import type { PasoTour } from '../types';
import { getTourText } from '../tutorialDatos';

export const PASOS_MODULOS_5: PasoTour[] = [
  {
    id: 'paso_m5_ia_intro',
    animacionId: 'anim-m5-ia-motores',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_ia_problema', palabraClave: 'cientos', fallbackPct: 0.06, adelantoPct: 0.03 },
      { id: 'cue_ia_rag', palabraClave: 'Lira AI', fallbackPct: 0.20, adelantoPct: 0.03 },
      { id: 'cue_ia_ollama', palabraClave: 'Ollama', fallbackPct: 0.42, adelantoPct: 0.03 },
      { id: 'cue_ia_descargar', palabraClave: 'descargar', fallbackPct: 0.56, adelantoPct: 0.03 },
      { id: 'cue_ia_nube', palabraClave: 'nube', fallbackPct: 0.76, adelantoPct: 0.03 },
    ],
    getTitulo: () => getTourText('tour-paso-m5-ia-intro-titulo', 'Lira AI: Motores locales y en la nube'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m5-ia-intro-instruccion',
        '¿Qué pasa si lees un libro de cientos de páginas y necesitas ubicar un dato exacto sin perder tiempo? Lira AI analiza tu documento y responde con citas de página verificables. Para lograrlo puedes usar <b>Ollama</b>, un motor local que corre sin internet en tu PC, pero recuerda que requiere descargar e instalar Ollama junto con un modelo en tu equipo. Si prefieres rapidez sin cargar tu computadora, puedes conectar APIs en la nube como <b>Gemini</b>, <b>Groq</b>, <b>OpenRouter</b>, <b>OpenAI</b> o <b>DeepSeek</b> usando tu propia API key. Ahora abramos Lira AI para conocer sus cuatro herramientas paso a paso.',
      ),
    getTargets: () => {
      if (document.body.classList.contains('modo-zen')) {
        const z = document.getElementById('btn-zen-ia');
        return z && z.offsetParent !== null ? [z] : [document.getElementById('btn-zen-menu')];
      }
      return [document.getElementById('btn-ia')];
    },
    posicion: 'below-offset',
  },
  {
    id: 'paso_m5_trad_motores',
    animacionId: 'anim-m5-trad-motores',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_trad_google', palabraClave: 'Google Translate', fallbackPct: 0.10, adelantoPct: 0.03 },
      { id: 'cue_trad_argos', palabraClave: 'Argos Translate', fallbackPct: 0.36, adelantoPct: 0.03 },
      { id: 'cue_trad_descarga', palabraClave: 'descargar', fallbackPct: 0.54, adelantoPct: 0.03 },
      { id: 'cue_trad_modos_motor', palabraClave: 'Híbrido', fallbackPct: 0.74, adelantoPct: 0.03 },
    ],
    getTitulo: () => getTourText('tour-paso-m5-trad-motores-titulo', 'Traductor: Motores y modos'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m5-trad-motores-instruccion',
        'Ya conoces cómo consultar tus libros con Lira AI; pero ¿qué pasa si necesitas leer un libro o artículo en otro idioma? LiraLoud incluye dos motores: <b>Google Translate</b>, que funciona en línea con más de ciento treinta idiomas usando internet, y <b>Argos Translate</b>, un motor local offline que traduce sin conexión pero requiere descargar los paquetes de idioma una sola vez en tu PC. En Configuración puedes elegir entre tres modos: <b>Híbrido</b>, <b>Solo Google en línea</b> o <b>Solo motor local</b>. Ahora abramos el Traductor para configurarlo en vivo.',
      ),
    getTargets: () => {
      if (document.body.classList.contains('modo-zen')) {
        const z = document.getElementById('zen-details-traduccion');
        return z && z.offsetParent !== null ? [z] : [document.getElementById('btn-zen-menu')];
      }
      return [document.getElementById('details-traduccion-main')];
    },
    posicion: 'below-offset',
  },
  {
    id: 'paso_m5_trad_documento',
    animacionId: 'anim-m5-trad-documento',
    autoAvanzarTrasLectura: true,
    storyboardCues: [
      { id: 'cue_doc_escenario', palabraClave: 'página completa', fallbackPct: 0.10, adelantoPct: 0.03 },
      { id: 'cue_doc_alcance', palabraClave: 'rango', fallbackPct: 0.44, adelantoPct: 0.03 },
      { id: 'cue_doc_motores', palabraClave: 'Híbrido', fallbackPct: 0.74, adelantoPct: 0.03 },
    ],
    getTitulo: () => getTourText('tour-paso-m5-trad-doc-titulo', 'Traducción de documentos'),
    getInstruccion: () =>
      getTourText(
        'tour-paso-m5-trad-doc-instruccion',
        'Ya probaste la traducción en vivo mientras escuchas; pero ¿qué pasa si prefieres traducir una página completa o un libro entero para leerlo directamente en tu idioma? Desde el panel de Traducción puedes traducir la <b>Página actual</b>, hacerlo por <b>rango</b> de páginas o procesar <b>Todas las páginas</b>, e incluso usar <b>Forzar retraducción</b> si cambias de motor. Todo funciona con el motor que elegiste: Google en línea, Argos local con sus paquetes descargados o el modo <b>Híbrido</b>. Con esto terminamos el Módulo 5.',
      ),
    getTargets: () => {
      if (document.body.classList.contains('modo-zen')) {
        const btn = document.getElementById('zen-btn-trad-doc-pagina');
        if (btn && btn.offsetParent !== null) return [btn];
        const det = document.getElementById('zen-details-traduccion');
        return det && det.offsetParent !== null ? [det] : [document.getElementById('btn-zen-menu')];
      }
      const mainBtn = document.getElementById('main-btn-trad-doc-pagina');
      return mainBtn && mainBtn.offsetParent !== null
        ? [mainBtn]
        : [document.getElementById('details-traduccion-main')];
    },
    posicion: 'below-offset',
  },
];
