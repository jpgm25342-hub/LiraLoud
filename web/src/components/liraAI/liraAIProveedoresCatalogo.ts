import type {
  ConfigProveedoresIA,
  EstadoLiraIA,
  ModoSalidaIA,
  ProveedorCloudId,
  ProveedorCloudInfo,
  ProveedorIAId,
  StatsTokensIA,
} from './types';

export const PROVEEDORES_CLOUD_IDS: readonly ProveedorCloudId[] = [
  'gemini',
  'groq',
  'openrouter',
  'openai',
  'deepseek',
];

export const PROVEEDORES_CLOUD: Record<ProveedorCloudId, ProveedorCloudInfo> = {
  gemini: {
    nombre: 'Gemini',
    cardTitulo: '✨ Conexión Gemini',
    linkKey: 'https://aistudio.google.com/app/apikey',
    linkTexto: '🔑 Obtener Gemini API Key gratis ↗',
    placeholder: 'Pega tu clave AIzaSy... aquí',
    modelos: [
      { id: 'gemini-1.5-flash', nombre: 'Gemini 1.5 Flash (Ultrarrápido, Recomendado)' },
      { id: 'gemini-2.0-flash', nombre: 'Gemini 2.0 Flash (Última generación)' },
      { id: 'gemini-1.5-pro', nombre: 'Gemini 1.5 Pro (Máximo razonamiento)' },
    ],
    defaultModelo: 'gemini-1.5-flash',
  },
  groq: {
    nombre: 'Groq',
    cardTitulo: '∅ Conexión Groq',
    linkKey: 'https://console.groq.com/keys',
    linkTexto: '🔑 Obtener Groq API Key gratis ↗',
    placeholder: 'Pega tu clave gsk_... aquí',
    modelos: [
      { id: 'llama-3.3-70b-versatile', nombre: 'Llama 3.3 70B Versatile (Recomendado)' },
      { id: 'llama-3.1-8b-instant', nombre: 'Llama 3.1 8B Instant (Ultra veloz)' },
      { id: 'deepseek-r1-distill-llama-70b', nombre: 'DeepSeek R1 Distill Llama 70B' },
      { id: 'mixtral-8x7b-32768', nombre: 'Mixtral 8x7B (Contexto 32k)' },
    ],
    defaultModelo: 'llama-3.3-70b-versatile',
  },
  openrouter: {
    nombre: 'OpenRouter',
    cardTitulo: '⭕ Conexión OpenRouter',
    linkKey: 'https://openrouter.ai/keys',
    linkTexto: '🔑 Obtener OpenRouter API Key ↗',
    placeholder: 'Pega tu clave sk-or-... aquí',
    modelos: [
      { id: 'meta-llama/llama-3.3-70b-instruct:free', nombre: 'Llama 3.3 70B Instruct (Gratis :free)' },
      { id: 'deepseek/deepseek-r1:free', nombre: 'DeepSeek R1 (Gratis :free)' },
      { id: 'google/gemini-2.0-flash-exp:free', nombre: 'Gemini 2.0 Flash (Gratis :free)' },
      { id: 'qwen/qwen-2.5-72b-instruct:free', nombre: 'Qwen 2.5 72B Instruct (Gratis :free)' },
      { id: 'meta-llama/llama-3.1-8b-instruct:free', nombre: 'Llama 3.1 8B Instruct (Gratis :free)' },
      { id: 'mistralai/mistral-7b-instruct:free', nombre: 'Mistral 7B Instruct (Gratis :free)' },
    ],
    defaultModelo: 'meta-llama/llama-3.3-70b-instruct:free',
  },
  openai: {
    nombre: 'ChatGPT',
    cardTitulo: '֎ Conexión ChatGPT',
    linkKey: 'https://platform.openai.com/api-keys',
    linkTexto: '🔑 Obtener OpenAI API Key ↗',
    placeholder: 'Pega tu clave sk-... aquí',
    modelos: [
      { id: 'gpt-4o-mini', nombre: 'GPT-4o Mini (Rápido y económico)' },
      { id: 'gpt-4o', nombre: 'GPT-4o (Modelo insignia)' },
      { id: 'gpt-3.5-turbo', nombre: 'GPT-3.5 Turbo' },
    ],
    defaultModelo: 'gpt-4o-mini',
  },
  deepseek: {
    nombre: 'DeepSeek',
    cardTitulo: '🐋 Conexión DeepSeek',
    linkKey: 'https://platform.deepseek.com/api_keys',
    linkTexto: '🔑 Obtener DeepSeek API Key ↗',
    placeholder: 'Pega tu clave sk-... aquí',
    modelos: [
      { id: 'deepseek-chat', nombre: 'DeepSeek-V3 (deepseek-chat)' },
      { id: 'deepseek-reasoner', nombre: 'DeepSeek-R1 (Razonamiento profundo)' },
    ],
    defaultModelo: 'deepseek-chat',
  },
};

export const SUGERENCIAS_MODELO_CLOUD: Record<ProveedorCloudId, string> = {
  gemini: 'gemini-2.0-flash',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
  openai: 'gpt-4o-mini',
  deepseek: 'deepseek-reasoner',
};

export const COLORES_BADGE_PROVEEDOR: Record<
  ProveedorCloudId,
  { color: string; etiqueta: string }
> = {
  gemini: { color: '#4285F4', etiqueta: 'Gemini' },
  groq: { color: '#F55036', etiqueta: 'Groq' },
  openrouter: { color: '#6366F1', etiqueta: 'OpenRouter' },
  openai: { color: '#10A37F', etiqueta: 'ChatGPT' },
  deepseek: { color: '#4D6BFE', etiqueta: 'DeepSeek' },
};

export function esProveedorCloud(prov: string | null | undefined): prov is ProveedorCloudId {
  return Boolean(prov && PROVEEDORES_CLOUD_IDS.includes(prov as ProveedorCloudId));
}

export function normalizarProveedorIA(prov: string | null | undefined): ProveedorIAId {
  return esProveedorCloud(prov) ? prov : 'ollama';
}

export function normalizarModoSalidaIA(modo: string | null | undefined): ModoSalidaIA {
  return modo === 'prosa' ? 'prosa' : 'trazabilidad';
}

export function obtenerColorGaugePorPorcentaje(pct: number): string {
  if (pct <= 20) return '#ff4757';
  if (pct <= 50) return '#ffa502';
  if (pct <= 80) return '#1e90ff';
  return '#2ed573';
}

export function crearConfigProveedoresInicial(): ConfigProveedoresIA {
  return {
    proveedorActivo: 'ollama',
    keys: {
      gemini: '',
      groq: '',
      openrouter: '',
      openai: '',
      deepseek: '',
    },
    modelos: {
      gemini: 'gemini-1.5-flash',
      groq: 'llama-3.3-70b-versatile',
      openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
      openai: 'gpt-4o-mini',
      deepseek: 'deepseek-chat',
    },
  };
}

export function crearEstadoIAInicial(): EstadoLiraIA {
  return {
    ollamaOnline: false,
    modelosChat: [],
    modelosEmbed: [],
    modeloChatSeleccionado: 'llama3.2',
    modeloEmbedSeleccionado: 'nomic-embed-text',
    documentoIndexado: false,
    totalChunks: 0,
    enProceso: false,
  };
}

export function crearStatsTokensInicial(): StatsTokensIA {
  return {
    porcentajeRestante: 100,
    tokensRestantes: 0,
    limiteTokens: 0,
    tokensUsadosSesion: 0,
    ultimoPromptTokens: 0,
    ultimoCompletionTokens: 0,
    detalleApi: 'Información de cuota sincronizada',
  };
}
