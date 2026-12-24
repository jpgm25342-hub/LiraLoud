export type ProveedorCloudId =
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'openai'
  | 'deepseek';

export type ProveedorIAId = 'ollama' | ProveedorCloudId;
export type ModoSalidaIA = 'trazabilidad' | 'prosa';
export type TabIAId = 'chat' | 'solicitudes' | 'fuentes' | 'config';
export type EmbedMotorIA = 'onnx_e5_small' | 'bm25_only' | 'ollama';

export interface ModeloCloudItem {
  id: string;
  nombre: string;
}

export interface ProveedorCloudInfo {
  nombre: string;
  cardTitulo: string;
  linkKey: string;
  linkTexto: string;
  placeholder: string;
  modelos: ModeloCloudItem[];
  defaultModelo: string;
}

export interface ConfigProveedoresIA {
  proveedorActivo: ProveedorIAId;
  keys: Record<ProveedorCloudId, string>;
  modelos: Record<ProveedorCloudId, string>;
}

export interface EstadoLiraIA {
  ollamaOnline: boolean;
  modelosChat: string[];
  modelosEmbed: string[];
  modeloChatSeleccionado: string;
  modeloEmbedSeleccionado: string;
  documentoIndexado: boolean;
  totalChunks: number;
  enProceso: boolean;
}

export interface StatsTokensIA {
  porcentajeRestante: number;
  tokensRestantes: number;
  limiteTokens: number;
  tokensUsadosSesion: number;
  ultimoPromptTokens: number;
  ultimoCompletionTokens: number;
  detalleApi: string;
}

export interface EstadoMensajeUIIA {
  tono: 'info' | 'exito' | 'advertencia' | 'error' | 'neutral';
  texto: string;
}

export interface EstadoOllamaUIIA {
  estado: 'verificando' | 'online' | 'offline';
  detalle: string;
}

export interface EstadoProgresoIndexacionIA {
  visible: boolean;
  porcentaje: number;
  textoHtml: string;
  enCurso: boolean;
  tono?: 'info' | 'exito' | 'error';
  titulo?: string;
  detalle?: string;
}

export type ColorSubrayadoIA =
  | 'amarillo'
  | 'verde'
  | 'cian'
  | 'magenta'
  | 'dorado'
  | 'rojo';

export interface ConfigFuentesIA {
  pdf: boolean;
  subrayados: boolean;
  notas: boolean;
  subAlcance: 'libro_actual' | 'todos_libros';
  notasAlcance: 'libro_actual' | 'todos_libros';
  coloresSubrayados: Record<ColorSubrayadoIA, boolean>;
  paginasSubrayadosTexto: string;
  paginasNotasTexto: string;
  clasifNotas: string;
}

export interface FuenteCitaIA {
  pagina?: number;
  pagina_inicio?: number;
  pagina_fin?: number;
  fragmento_num?: number;
  pags_tag?: string;
  texto?: string;
  texto_puro?: string;
  texto_por_pagina?: Record<string, string>;
  distancia?: number;
}

export interface MensajeChatIA {
  id: string;
  role: 'user' | 'ai';
  texto: string;
  fuentes?: FuenteCitaIA[];
}

export interface PromptPersonalizadoIA {
  titulo: string;
  prompt: string;
}

export interface ResultadoSolicitudIA {
  visible: boolean;
  tituloKey: string;
  tituloTexto: string;
  html: string;
  textoPlano: string;
}
