import type { Page } from '@playwright/test';
import type {
  AjustesLectura,
  ApiKeysConfig,
  AtajosMapa,
  DiccionarioData,
  DiccionarioTeatroData,
  EelBridge,
  EelInvocation,
  EelRpcSignatures,
  EstadoTutorial,
  VozDisponible,
} from '../../../web/src/types/bridge';

export type EelMockResponseMap = {
  [K in keyof EelRpcSignatures]?: ReturnType<NonNullable<EelRpcSignatures[K]>>;
} & {
  traducir_texto?: { ok?: boolean; texto_traducido?: string; traducido?: string };
};

export interface EelMockCallRecord {
  method: string;
  args: unknown[];
}

export const DEFAULT_MOCK_VOICES: VozDisponible[] = [
  {
    id: 'es-MX-DaliaNeural',
    nombre: 'Dalia (MX)',
    idioma: 'Español',
    genero: 'Femenino',
    motor: 'edge',
    local: false,
  },
  {
    id: 'Local-es_ES-davefx-medium',
    nombre: 'DaveFX (Local)',
    idioma: 'Español',
    genero: 'Masculino',
    motor: 'piper',
    local: true,
  },
];

export const DEFAULT_MOCK_AJUSTES: AjustesLectura = {
  velocidad: 1.0,
  tono: 1.0,
  pausa: 300,
  volumen: 100,
  idioma: 'Español',
  idioma_ui: 'es',
  color: '#ffff00',
  padKaraoke: 2,
  colorGuia: '#00b4ff',
  padGuia: 2,
  llenado: false,
  recortePDF: 0,
  zoomPDF: 100,
  margenPDF: 20,
  seguirTexto: true,
  omitirParen: true,
  omitirCorch: true,
  omitirLlaves: true,
  omitirUrls: true,
  omitirReferencias: true,
  omitirSuperindices: true,
  omitirSubindices: false,
  usarBloquesNativos: true,
  modo_subrayador: false,
  modo_borrador: false,
  modo_editor_texto: false,
  modo_mover_elementos: false,
  color_subrayador: '#FFFF00',
  sensibilidadSalto: 0.5,
  detectarSangria: true,
  modo_privacidad: false,
  alto_rendimiento: false,
  tema_oscuro: false,
  buffer_extendido: false,
  teatro_activo: false,
  precargaRAM: false,
  precarga_hojas: 2,
  ollama_auto_inicio: false,
  ollama_auto_solicitud: false,
  obra_actual: 'Cuento General',
  mostrarKofi: true,
  solo_lectura: false,
  auto_avance: true,
  pausa_sistema: false,
  ducking_volumen: false,
  ducking_nivel: 20,
  idioma_dictado: 'auto',
  modo_zen: true,
  etiquetas_zen: true,
  unir_solo_lectura_zen: false,
  ocr_alta_precision: false,
  ocr_idioma: 'latin',
  traduccion_activa: false,
  traduccion_origen: 'auto',
  traduccion_destino: 'es',
  traduccion_motor: 'online',
  traduccion_modo: 'solo_traduccion',
  pretraducir_paginas: true,
  ia_proveedor_activo: 'ollama',
  ia_modelo_chat: 'gemma4:12b',
  ia_modelo_embed: 'nomic-embed-text',
  ia_leer_bloque_clic: true,
  ia_modo_salida: 'trazabilidad',
  ia_fuente_pdf: true,
  ia_fuente_subrayados: false,
  ia_fuente_notas: false,
  sidebar_colapsado: false,
  auto_ocr: true,
  auto_layout: false,
  tutorial_completado: true,
};

export const DEFAULT_MOCK_ATAJOS: AtajosMapa = {
  play_pause: ' ',
  add_limit: 'control+ ',
  add_abbr: 'control+i',
  speed_up: 'arrowup',
  speed_down: 'arrowdown',
  prev_page: 'arrowleft',
  next_page: 'arrowright',
  open_pdf: 'control+o',
  prev_sentence: 'a',
  next_sentence: 'd',
  cycle_voice: 'v',
  toggle_dicc: 'tab',
};

export const DEFAULT_MOCK_DICCIONARIO: DiccionarioData = {
  General: { active: true, terms: {} },
};

export const DEFAULT_MOCK_TEATRO: DiccionarioTeatroData = {
  'Cuento General': { active: true, actors: {} },
};

export const DEFAULT_MOCK_API_KEYS: ApiKeysConfig = {
  proveedorActivo: 'ollama',
  keys: {},
  modelos: {},
};

export const DEFAULT_MOCK_TUTORIAL: EstadoTutorial = {
  completado: true,
  modulos_completados: [],
  submodulos_completados: [],
};

export function buildDefaultEelResponses(
  overrides: EelMockResponseMap = {}
): EelMockResponseMap {
  return {
    cargar_estado_tutorial: DEFAULT_MOCK_TUTORIAL,
    obtener_voces_disponibles: DEFAULT_MOCK_VOICES,
    obtener_todas_las_voces_descarga: DEFAULT_MOCK_VOICES,
    escanear_voces_piper: DEFAULT_MOCK_VOICES.filter((v) => v.local),
    cargar_voz_default: 'es-MX-DaliaNeural',
    cargar_lista_favoritos: [],
    cargar_diccionario: DEFAULT_MOCK_DICCIONARIO,
    cargar_diccionario_teatro: DEFAULT_MOCK_TEATRO,
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_ajustes_lectura: DEFAULT_MOCK_AJUSTES,
    cargar_api_keys_json: DEFAULT_MOCK_API_KEYS,
    cargar_kokoro_blends: [],
    listar_clones_pocket: [],
    cargar_prompts_personalizados: [],
    cargar_reglas_libro: {},
    obtener_archivo_inicial: null,
    guardar_ajustes_lectura: { ok: true },
    guardar_api_keys_json: { ok: true },
    guardar_diccionario: { ok: true },
    guardar_diccionario_teatro: { ok: true },
    guardar_atajos_en_python: { ok: true },
    guardar_estado_tutorial: { ok: true },
    guardar_lista_favoritos: { ok: true },
    guardar_voz_default: { ok: true },
    gestionar_ram_favoritos: { ok: true },
    establecer_modo_privacidad: { ok: true },
    establecer_modo_ocr_precision: { ok: true },
    establecer_idioma_ocr_rpc: { ok: true },
    obtener_idiomas_ocr_rpc: [],
    obtener_catalogo_idiomas_traduccion: [],
    obtener_catalogo_tienda_voces: {},
    obtener_info_hardware_ollama: { ram_gb: 16, gpu: 'mock' },
    rag_verificar_estado: { disponible: false, modelos: [], modelos_ollama_embed: [] },
    rag_configurar_recuperacion: { exito: true },
    rag_obtener_historial_chat: [],
    rag_obtener_estadisticas_tokens: {},
    notas_listar: [],
    notas_obtener_clasificaciones_y_libros: { clasificaciones: [], libros: [] },
    system_media_status: { available: false, playing: false },
    ping_heartbeat: { ok: true },
    registrar_log_frontend: undefined,
    detener_streaming_backend: undefined,
    limpiar_pasteleria: undefined,
    iniciar_streaming_hibrido: { ok: true, id_sesion: 1 },
    obtener_chunk_audio: { t: 'fin' },
    obtener_escenas_vinietas_pagina: { ok: true, escenas: [], direccion: 'ltr' },
    obtener_imagen_vinieta_escalada: { ok: false, error: 'mock-fallback-canvas' },
    establecer_comic_solo_globos: { comic_solo_globos: true },
    obtener_layout_editable_comic: { ok: true, num_pagina: 0, direccion: 'ltr', solo_globos: true, tiene_override: false, vinietas: [], globos: [] },
    guardar_layout_editable_comic: { ok: true, num_pagina: 0, direccion: 'ltr', solo_globos: true, tiene_override: true, vinietas: [], globos: [] },
    restaurar_layout_editable_comic: { ok: true, num_pagina: 0, direccion: 'ltr', solo_globos: true, tiene_override: false, vinietas: [], globos: [] },
    seleccionar_pdfs_multiples: {
      ok: true,
      archivos: [
        { ruta: 'C:/mock/uno.pdf', nombre: 'uno.pdf', total_paginas: 2 },
        { ruta: 'C:/mock/dos.pdf', nombre: 'dos.pdf', total_paginas: 3 },
      ],
    },
    obtener_info_pdf_organizador: {
      ok: true,
      archivo: { ruta: 'C:/mock/abierto.pdf', nombre: 'abierto.pdf', total_paginas: 3 },
    },
    obtener_miniaturas_organizador: {
      ok: true,
      ruta: 'C:/mock/abierto.pdf',
      nombre: 'abierto.pdf',
      total_paginas: 3,
      inicio: 0,
      paginas: [
        { indice: 0, miniatura: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
        { indice: 1, miniatura: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
        { indice: 2, miniatura: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
      ],
    },
    juntar_pdfs_como_copia: { ok: true, ruta: 'C:/mock/unido.pdf', total_paginas: 5, archivos_unidos: 2 },
    aplicar_fusion_pdf_actual: { ok: true, ruta: 'C:/mock/abierto.pdf', total_paginas: 5, archivos_unidos: 2 },
    guardar_orden_paginas_como_copia: { ok: true, ruta: 'C:/mock/reordenado.pdf', total_paginas: 2 },
    aplicar_orden_paginas_pdf_actual: { ok: true, ruta: 'C:/mock/abierto.pdf', total_paginas: 2 },
    ...overrides,
  };
}

/**
 * Crea un objeto `window.eel` determinista en memoria (útil para pruebas unitarias
 * o entornos sin `webview_bridge.js`).
 */
export function createMockEel(overrides: EelMockResponseMap = {}): {
  eel: EelBridge;
  calls: EelMockCallRecord[];
} {
  const responses = buildDefaultEelResponses(overrides) as Record<string, unknown>;
  const calls: EelMockCallRecord[] = [];
  const exposedFunctions: Record<string, (...args: never[]) => unknown> = {};

  const base = {
    _exposed_functions: exposedFunctions,
    _websocket: { readyState: 1 },
    expose<TArgs extends readonly unknown[], TReturn>(
      fn: (...args: TArgs) => TReturn,
      name?: string
    ) {
      const fnName = name || fn.name;
      if (fnName) {
        exposedFunctions[fnName] = fn as (...args: never[]) => unknown;
      }
    },
    set_host(_host: string) {
      // no-op determinista
    },
  };

  const proxy = new Proxy(base, {
    get(target, prop) {
      if (prop in target) {
        return Reflect.get(target, prop);
      }
      if (
        typeof prop !== 'string' ||
        prop === 'then' ||
        prop === 'catch' ||
        prop === 'finally' ||
        prop.startsWith('_')
      ) {
        return undefined;
      }
      return (...args: unknown[]): EelInvocation<unknown> => {
        calls.push({ method: prop, args });
        const value = prop in responses ? responses[prop] : { ok: true };
        const promise = Promise.resolve(value);

        const invoker = ((cb?: (result: unknown) => void) => {
          if (typeof cb === 'function') {
            promise.then(cb);
          }
          return promise;
        }) as EelInvocation<unknown>;

        invoker.then = promise.then.bind(promise);
        invoker.catch = promise.catch.bind(promise);
        invoker.finally = promise.finally.bind(promise);

        return invoker;
      };
    },
  }) as unknown as EelBridge;

  return { eel: proxy, calls };
}

/**
 * Inyecta el mock determinista antes de que cargue la página en Playwright.
 * Al poblar `window.pywebview.api`, el puente real `web/src/core/webviewBridge.ts`
 * se enlaza de inmediato (<1ms) y enruta todas las llamadas `window.eel.*` al mock.
 */
export async function installEelMock(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  const responses = buildDefaultEelResponses(overrides);

  await page.addInitScript((mockResponses: Record<string, unknown>) => {
    const callLog: Array<{ method: string; args: unknown[] }> = [];

    const apiTarget: Record<string, (...args: unknown[]) => Promise<unknown>> = {};
    for (const key of Object.keys(mockResponses)) {
      apiTarget[key] = (...args: unknown[]) => {
        callLog.push({ method: key, args });
        return Promise.resolve(mockResponses[key]);
      };
    }

    const apiProxy = new Proxy(apiTarget, {
      get(target, prop) {
        if (
          typeof prop !== 'string' ||
          prop === 'then' ||
          prop === 'catch' ||
          prop === 'finally' ||
          prop.startsWith('_')
        ) {
          return undefined;
        }
        if (prop in target) {
          return target[prop];
        }
        return (...args: unknown[]) => {
          callLog.push({ method: prop, args });
          return Promise.resolve({ ok: true });
        };
      },
    });

    (window as unknown as Record<string, unknown>).__LIRA_E2E__ = true;
    (window as unknown as Record<string, unknown>).__eelMockCalls = callLog;
    (window as unknown as { pywebview: { api: typeof apiProxy } }).pywebview = {
      api: apiProxy,
    };
  }, responses as Record<string, unknown>);
}

export async function getEelMockCalls(page: Page): Promise<EelMockCallRecord[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __eelMockCalls?: EelMockCallRecord[] };
    return Array.isArray(w.__eelMockCalls) ? w.__eelMockCalls : [];
  });
}
