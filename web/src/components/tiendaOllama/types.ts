export type TipoModeloOllama = 'chat' | 'embed';

export type EstadoDescargaLocal = 'descargando' | 'pausado' | 'cancelado';

export interface EspecificacionHardwareOllama {
  modo: string;
  peso_max_gb: number;
  rango_parametros_q4: [number, number];
  params_q8_max: number;
  num_thread: number;
  mensaje_usuario?: string;
  filtro_api_max_bytes?: number;
  cuantizacion_principal?: string;
  cuantizacion_alta_precision?: string;
}

export interface HardwareInfoOllama {
  ram_gb: number;
  vram_gb: number;
  gpu_nombre: string;
  nucleos_fisicos: number;
  hilos: number;
  recomendado: string;
  especificacion: EspecificacionHardwareOllama;
  instalados: string[];
  ollama_activo: boolean;
}

export interface IniciarOllamaResponse {
  exito: boolean;
  instalado: boolean;
  mensaje: string;
}

export interface ModeloHF {
  id: string;
  hf_tag: string;
  downloads: number;
  likes: number;
  pipeline: string;
  peso: string;
}

export interface CatalogoHFResponse {
  exito: boolean;
  modelos: ModeloHF[];
  error?: string;
}

export interface DescargaActivaOllama {
  pct: number;
  estado: string;
  pausado: boolean;
  esError: boolean;
}

export interface ProgresoTarjetaOllama {
  texto: string;
  color: string;
  visible: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function readBoolean(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
}

export function safeIdOllama(nombre: string): string {
  return String(nombre || '').replace(/[^a-zA-Z0-9]/g, '_');
}

function normalizarEspecificacion(
  raw: unknown,
  nucleosFallback: number
): EspecificacionHardwareOllama {
  const rec = isRecord(raw) ? raw : {};
  const rawRango = rec.rango_parametros_q4;
  let rango: [number, number] = [2, 4];
  if (Array.isArray(rawRango) && rawRango.length >= 2) {
    rango = [
      readNumber(rawRango[0], 2),
      readNumber(rawRango[1], 4),
    ];
  }

  const esp: EspecificacionHardwareOllama = {
    modo: readString(rec.modo, 'Híbrido'),
    peso_max_gb: readNumber(rec.peso_max_gb, 4.0),
    rango_parametros_q4: rango,
    params_q8_max: readNumber(rec.params_q8_max, 3),
    num_thread: readNumber(rec.num_thread, nucleosFallback),
  };

  if (typeof rec.mensaje_usuario === 'string') {
    esp.mensaje_usuario = rec.mensaje_usuario;
  }
  if (typeof rec.filtro_api_max_bytes === 'number' && Number.isFinite(rec.filtro_api_max_bytes)) {
    esp.filtro_api_max_bytes = rec.filtro_api_max_bytes;
  }
  if (typeof rec.cuantizacion_principal === 'string') {
    esp.cuantizacion_principal = rec.cuantizacion_principal;
  }
  if (typeof rec.cuantizacion_alta_precision === 'string') {
    esp.cuantizacion_alta_precision = rec.cuantizacion_alta_precision;
  }

  return esp;
}

export function normalizarHardwareInfo(raw: unknown): HardwareInfoOllama {
  const rec = isRecord(raw) ? raw : {};
  const nucleosFisicos = readNumber(rec.nucleos_fisicos, 4);
  return {
    ram_gb: readNumber(rec.ram_gb, 8),
    vram_gb: readNumber(rec.vram_gb, 0),
    gpu_nombre: readString(rec.gpu_nombre, ''),
    nucleos_fisicos: nucleosFisicos,
    hilos: readNumber(rec.hilos, nucleosFisicos),
    recomendado: readString(rec.recomendado, 'qwen2.5:3b'),
    especificacion: normalizarEspecificacion(rec.especificacion, nucleosFisicos),
    instalados: readStringArray(rec.instalados),
    ollama_activo: readBoolean(rec.ollama_activo, false),
  };
}

export function normalizarIniciarOllama(raw: unknown): IniciarOllamaResponse {
  if (!isRecord(raw)) {
    return { exito: false, instalado: true, mensaje: '' };
  }
  return {
    exito: readBoolean(raw.exito, false),
    instalado: typeof raw.instalado === 'boolean' ? raw.instalado : true,
    mensaje: readString(raw.mensaje, ''),
  };
}

function normalizarModeloHF(raw: unknown): ModeloHF | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw.id, readString(raw.modelId, ''));
  if (!id) return null;
  const hfTag = readString(raw.hf_tag, `hf.co/${id}`);
  return {
    id,
    hf_tag: hfTag,
    downloads: readNumber(raw.downloads, 0),
    likes: readNumber(raw.likes, 0),
    pipeline: readString(raw.pipeline, readString(raw.pipeline_tag, 'text-generation')),
    peso: readString(raw.peso, 'N/D') || 'N/D',
  };
}

export function normalizarCatalogoHF(raw: unknown): CatalogoHFResponse {
  if (Array.isArray(raw)) {
    const modelos = raw
      .map(normalizarModeloHF)
      .filter((item): item is ModeloHF => item !== null);
    return {
      exito: modelos.length > 0,
      modelos,
    };
  }

  if (!isRecord(raw)) {
    return { exito: false, modelos: [] };
  }

  const rawModelos = Array.isArray(raw.modelos) ? raw.modelos : [];
  const modelos = rawModelos
    .map(normalizarModeloHF)
    .filter((item): item is ModeloHF => item !== null);

  const exito =
    typeof raw.exito === 'boolean' ? raw.exito : modelos.length > 0;
  const error = typeof raw.error === 'string' && raw.error.length > 0 ? raw.error : undefined;

  return error !== undefined
    ? { exito, modelos, error }
    : { exito, modelos };
}
