export interface ItemSbomCredito {
  nombre: string;
  descKey: string;
  licencia: string;
  proyectos?: string[];
  modelos?: string[];
}

export interface CategoriaSbomCredito {
  tituloKey: string;
  items: ItemSbomCredito[];
}

export interface ItemIconoCredito {
  coleccion: string;
  autor: string;
  url: string;
}

export interface CategoriaIconosCredito {
  tituloKey: string;
  items: ItemIconoCredito[];
}

export interface ItemDisclaimerCredito {
  tituloKey: string;
  textoKey: string;
}

export const CREDITOS_AUTOR = 'José Pablo González Macías';
export const CREDITOS_IA = 'Gemini / Antigravity / Gentle Pi';
export const CREDITOS_COPYRIGHT = 'Copyright (C) 2026 José Pablo González Macías';

export const CATEGORIAS_SBOM_CREDITOS: CategoriaSbomCredito[] = [
  {
    tituloKey: 'creditos-cat-desktop',
    items: [
      {
        nombre: 'pywebview',
        descKey: 'creditos-desc-pywebview',
        licencia: 'BSD 3-Clause License',
        proyectos: ['https://github.com/r0x0r/pywebview'],
      },
      {
        nombre: 'ONNX Runtime',
        descKey: 'creditos-desc-onnx',
        licencia: 'MIT License',
        proyectos: ['https://github.com/microsoft/onnxruntime'],
      },
      {
        nombre: 'OpenCV & NumPy',
        descKey: 'creditos-desc-opencv',
        licencia: 'Apache 2.0 / BSD 3-Clause',
        proyectos: ['https://opencv.org', 'https://numpy.org'],
      },
      {
        nombre: 'Preact & Nano Stores',
        descKey: 'creditos-desc-preact',
        licencia: 'MIT License',
        proyectos: ['https://preactjs.com', 'https://github.com/nanostores/nanostores'],
      },
      {
        nombre: 'TypeScript & Vite',
        descKey: 'creditos-desc-ts-vite',
        licencia: 'Apache 2.0 / MIT',
        proyectos: ['https://www.typescriptlang.org', 'https://vite.dev'],
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-doc',
    items: [
      {
        nombre: 'PyMuPDF',
        descKey: 'creditos-desc-pymupdf',
        licencia: 'GNU AGPL v3 (retains AGPL v3 terms)',
        proyectos: ['https://github.com/pymupdf/PyMuPDF'],
      },
      {
        nombre: 'RapidOCR & PaddleOCR ONNX Models',
        descKey: 'creditos-desc-rapidocr',
        licencia: 'Apache License 2.0',
        proyectos: ['https://github.com/RapidAI/RapidOCR'],
        modelos: ['https://huggingface.co/monkt/paddleocr-onnx'],
      },
      {
        nombre: 'DocLayout-YOLO',
        descKey: 'creditos-desc-doclayout',
        licencia: 'GNU AGPL v3 (ONNX model weights; separate artifact)',
        proyectos: ['https://github.com/opendatalab/DocLayout-YOLO'],
      },
      {
        nombre: 'koharu-yolo26s-seg',
        descKey: 'creditos-desc-koharu',
        licencia: 'GNU AGPL v3 (YOLO-derived ONNX weights; separate artifact)',
        modelos: ['https://huggingface.co/ShiniShiho/koharu-yolo26s-onnx'],
      },
      {
        nombre: 'python-docx & docx2pdf',
        descKey: 'creditos-desc-docx',
        licencia: 'MIT License',
        proyectos: ['https://github.com/python-openxml/python-docx'],
      },
      {
        nombre: 'Pillow (PIL)',
        descKey: 'creditos-desc-pillow',
        licencia: 'MIT-CMU License',
        proyectos: ['https://python-pillow.org'],
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-tts',
    items: [
      {
        nombre: 'Piper TTS (piper1-gpl)',
        descKey: 'creditos-desc-piper',
        licencia: 'GNU GPL v3 (OHF-Voice/piper1-gpl)',
        proyectos: ['https://github.com/OHF-Voice/piper1-gpl'],
      },
      {
        nombre: 'Kokoro-82M / inno-kokoro',
        descKey: 'creditos-desc-kokoro',
        licencia: 'Apache License 2.0',
        proyectos: ['https://huggingface.co/hexgrad/Kokoro-82M'],
      },
      {
        nombre: 'Pocket TTS',
        descKey: 'creditos-desc-pocket',
        licencia: 'CC-BY-4.0 / MIT (Kyutai Labs)',
        proyectos: ['https://github.com/kyutai-labs/pocket-tts'],
      },
      {
        nombre: 'Kitten TTS 2',
        descKey: 'creditos-desc-kitten',
        licencia: 'Apache License 2.0',
        proyectos: ['https://github.com/KittenML/KittenTTS'],
      },
      {
        nombre: 'Supertonic',
        descKey: 'creditos-desc-supertonic',
        licencia: 'Code: Apache 2.0 / Model weights: OpenRAIL-M (Supertone — excluded from LiraLoud GPL v3)',
        modelos: ['https://huggingface.co/Supertone/supertonic-3'],
      },
      {
        nombre: 'Coqui VITS ONNX Models',
        descKey: 'creditos-desc-coqui',
        licencia: 'MPL 2.0 / Model-specific open licenses (downloaded separately on demand)',
        modelos: ['https://huggingface.co/csukuangfj'],
      },
      {
        nombre: 'Meta MMS-TTS',
        descKey: 'creditos-desc-mms',
        licencia: 'CC-BY-NC 4.0 (Meta AI — downloaded separately on demand, excluded from GPL v3 distribution)',
        modelos: ['https://huggingface.co/facebook/mms-tts'],
      },
      {
        nombre: 'faster-whisper',
        descKey: 'creditos-desc-whisper',
        licencia: 'MIT License',
        proyectos: ['https://github.com/SYSTRAN/faster-whisper'],
      },
      {
        nombre: 'Edge-TTS',
        descKey: 'creditos-desc-edge',
        licencia: 'GNU LGPL v3 / MIT',
        proyectos: ['https://github.com/rany2/edge-tts'],
      },
      {
        nombre: 'FFmpeg',
        descKey: 'creditos-desc-ffmpeg',
        licencia: 'GNU LGPL v2.1+ or GNU GPL v2+/v3 (according to packaged build)',
        proyectos: ['https://ffmpeg.org'],
      },
      {
        nombre: 'SoundFile, PyAudio & Pygame',
        descKey: 'creditos-desc-audio',
        licencia: 'BSD 3-Clause / MIT / LGPL',
      },
      {
        nombre: 'Web Audio API',
        descKey: 'creditos-desc-webaudio',
        licencia: 'W3C Standard (WebView2 / Chromium)',
      },
      {
        nombre: 'pycaw',
        descKey: 'creditos-desc-pycaw',
        licencia: 'MIT License',
        proyectos: ['https://github.com/AndreMiras/pycaw'],
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-trad',
    items: [
      {
        nombre: 'Argos Translate & CTranslate2',
        descKey: 'creditos-desc-argos',
        licencia: 'MIT License',
        proyectos: ['https://github.com/argosopentech/argos-translate'],
      },
      {
        nombre: 'ChromaDB & Ollama',
        descKey: 'creditos-desc-chroma',
        licencia: 'Apache License 2.0 / MIT',
        proyectos: ['https://github.com/chroma-core/chroma', 'https://ollama.com'],
      },
      {
        nombre: 'SQLite FTS5',
        descKey: 'creditos-desc-sqlite',
        licencia: 'Public Domain',
        proyectos: ['https://www.sqlite.org'],
      },
      {
        nombre: 'Playwright',
        descKey: 'creditos-desc-playwright',
        licencia: 'Apache License 2.0',
        proyectos: ['https://playwright.dev'],
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-apis',
    items: [
      {
        nombre: 'Gutendex, Open Library & Internet Archive',
        descKey: 'creditos-desc-api-libros',
        licencia: 'Third-Party Public APIs',
        proyectos: ['https://gutendex.com', 'https://openlibrary.org', 'https://archive.org'],
      },
      {
        nombre: 'MangaDex, Standard Ebooks, arXiv, Europe PMC, OpenAlex & Wikisource',
        descKey: 'creditos-desc-api-catalogos',
        licencia: 'Third-Party Public APIs',
        proyectos: [
          'https://api.mangadex.org',
          'https://standardebooks.org',
          'https://arxiv.org',
          'https://europepmc.org',
          'https://openalex.org',
          'https://wikisource.org',
        ],
      },
      {
        nombre: 'Google Translate & MyMemory',
        descKey: 'creditos-desc-api-trad',
        licencia: 'Unofficial / Third-Party Online Endpoints (subject to provider terms/changes)',
        proyectos: ['https://translate.googleapis.com', 'https://mymemory.translated.net'],
      },
      {
        nombre: 'Hugging Face Hub API',
        descKey: 'creditos-desc-api-hf',
        licencia: 'Third-Party Model Registry API',
        proyectos: ['https://huggingface.co'],
      },
      {
        nombre: 'OpenAI, Google Gemini, DeepSeek, Groq & OpenRouter',
        descKey: 'creditos-desc-api-llms',
        licencia: 'Optional Third-Party Cloud LLM APIs (BYOK)',
        proyectos: [
          'https://openai.com',
          'https://ai.google.dev',
          'https://deepseek.com',
          'https://groq.com',
          'https://openrouter.ai',
        ],
      },
    ],
  },
];

export const CATEGORIAS_ICONOS_CREDITOS: CategoriaIconosCredito[] = [
  {
    tituloKey: 'creditos-cat-ccby',
    items: [
      {
        coleccion: 'Responsive Bordered Tiny Icons',
        autor: 'Pixelbazaar',
        url: 'https://www.pixelbazaar.com/goodie/responsive-icons',
      },
      {
        coleccion: 'Solar Broken Line Icons',
        autor: 'Solar Icons',
        url: 'https://www.figma.com/community/file/1166831539721848736',
      },
      {
        coleccion: 'Iconship Interface Icons',
        autor: 'Giovana',
        url: 'https://www.figma.com/@d12da0b9_b193_4',
      },
      {
        coleccion: 'Frexy Glyph Icons',
        autor: 'Frexy',
        url: 'https://github.com/frexy/glyph-iconset',
      },
      {
        coleccion: 'Font Awesome Solid Icons (SVG — CC BY 4.0)',
        autor: 'Fortawesome',
        url: 'https://github.com/FortAwesome/Font-Awesome',
      },
      {
        coleccion: 'Generica Tiny Interface Icons',
        autor: 'Vlad Cristea',
        url: 'https://www.figma.com/@thevladc',
      },
      {
        coleccion: 'Subway Sharp Interface Icons',
        autor: 'Mariusz Ostrowski',
        url: 'https://github.com/mariuszostrowski/subway',
      },
      {
        coleccion: 'Dazzle Line Icons',
        autor: 'Dazzle UI',
        url: 'https://dazzleui.gumroad.com/l/dazzleiconsfree',
      },
      {
        coleccion: 'Interface Vectors',
        autor: 'Leonid Tsvetkov',
        url: 'https://www.figma.com/@leonid',
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-mit',
    items: [
      {
        coleccion: 'Framework7 Line Icons',
        autor: 'Framework7io',
        url: 'https://github.com/framework7io/framework7-icons',
      },
      {
        coleccion: 'Ionicons Filled Interface Icons',
        autor: 'Ionicons',
        url: 'https://github.com/ionic-team/ionicons',
      },
      {
        coleccion: 'Meteor Line & Solid Tiny Icons',
        autor: 'Shopware',
        url: 'https://github.com/shopware/meteor-icon-kit',
      },
      {
        coleccion: 'Scarlab Duotone Line Vectors',
        autor: 'Scarlab',
        url: 'https://github.com/la-moore/scarlab-icons',
      },
      {
        coleccion: 'Fluent UI System Icons',
        autor: 'Microsoft',
        url: 'https://github.com/microsoft/fluentui-system-icons',
      },
      {
        coleccion: 'Ant Design Outlined Icons',
        autor: 'Ant Design',
        url: 'https://github.com/ant-design/ant-design-icons',
      },
      {
        coleccion: 'Majesticons Solid Interface Icons',
        autor: 'halfmage',
        url: 'https://www.svgrepo.com/collection/majesticons-solid-interface-icons/',
      },
    ],
  },
  {
    tituloKey: 'creditos-cat-cc0',
    items: [
      {
        coleccion: 'Variety Tritone Bordered Icons',
        autor: 'Jack Liu',
        url: 'https://dribbble.com/strayguy',
      },
      {
        coleccion: 'Icona Moon Bold UI Icons',
        autor: 'Dariush Habibpour',
        url: 'https://redl.ink/dariush/links',
      },
      {
        coleccion: 'Colored Object Line Icons',
        autor: 'Juan Sarmiento',
        url: 'https://tympanus.net/codrops/2015/12/23/freebie-colored-line-icons-svg-ai-png/',
      },
      {
        coleccion: 'Sensa Emoji Vectors',
        autor: 'Sensa',
        url: 'https://sensa.co/emoji/',
      },
      {
        coleccion: 'Elementary School Vectors',
        autor: 'SVG Repo',
        url: 'https://www.svgrepo.com/',
      },
    ],
  },
];

export const DISCLAIMERS_CREDITOS: ItemDisclaimerCredito[] = [
  { tituloKey: 'creditos-disc-garantia-titulo', textoKey: 'creditos-disc-garantia-texto' },
  { tituloKey: 'creditos-disc-educativo-titulo', textoKey: 'creditos-disc-educativo-texto' },
  { tituloKey: 'creditos-disc-precision-titulo', textoKey: 'creditos-disc-precision-texto' },
  { tituloKey: 'creditos-disc-clonacion-titulo', textoKey: 'creditos-disc-clonacion-texto' },
  { tituloKey: 'creditos-disc-modelos-titulo', textoKey: 'creditos-disc-modelos-texto' },
  { tituloKey: 'creditos-disc-catalogo-titulo', textoKey: 'creditos-disc-catalogo-texto' },
  { tituloKey: 'creditos-disc-apis-titulo', textoKey: 'creditos-disc-apis-texto' },
  { tituloKey: 'creditos-disc-usuario-titulo', textoKey: 'creditos-disc-usuario-texto' },
];
