/* LiraLoud v3 — Contrato tipado del puente Python ↔ JS (webview_bridge.js)
 * Generado a partir de `web/js/core/webview_bridge.js`, llamadas `eel.*` en `web/js/`
 * y firmas `@eel.expose` del backend congelado.
 * Regla v3: cero `any` implícitos o explícitos; contrato inmutable durante la migración.
 */

// ============================================================================
// 1. Primitivas genéricas y estructuras de dominio compartidas
// ============================================================================

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}
export type JsonArray = JsonValue[];

/** Rectángulo normalizado o en coordenadas PDF [x0, y0, x1, y1]. */
export type PdfBBox = [number, number, number, number];

export interface RpcStatusResponse {
  ok?: boolean;
  success?: boolean;
  status?: string;
  error?: string;
  mensaje?: string;
  message?: string;
  [key: string]: unknown;
}

export interface VozDisponible {
  id: string;
  nombre: string;
  idioma?: string;
  genero?: string;
  motor?: string;
  local?: boolean;
  favorita?: boolean;
  [key: string]: unknown;
}

export type NivelCompatibilidadTTS = 'optimal' | 'cable_recommended' | 'not_recommended';

export interface CompatibilidadVozItem {
  nivel: NivelCompatibilidadTTS;
  viable: boolean;
  hilosRecomendados: number;
  hilosMaximos: number;
  avisos: string[];
  soportaClonacion?: boolean;
}

export interface CompatibilidadTTSPayload {
  tier: number;
  power_mode: string;
  on_battery: boolean;
  physical_cores: number;
  logical_threads: number;
  ram_total_gb: number;
  models: Record<string, CompatibilidadVozItem>;
}

export interface TerminoDiccionario {
  val: string;
  on: boolean;
}

export interface SeccionDiccionario {
  active: boolean;
  terms: Record<string, TerminoDiccionario | string>;
}

export type DiccionarioData = Record<string, SeccionDiccionario>;

export interface ObraTeatro {
  active: boolean;
  actors: Record<string, string | Record<string, unknown>>;
}

export type DiccionarioTeatroData = Record<string, ObraTeatro>;

export type AtajosMapa = Record<string, string>;

export interface EstadoTutorial {
  completado: boolean;
  modulos_completados?: string[];
  submodulos_completados?: string[];
  [key: string]: unknown;
}

export interface ApiKeysConfig {
  proveedorActivo?: string;
  keys?: Record<string, string>;
  modelos?: Record<string, string>;
}

export interface AjustesLectura {
  velocidad?: number;
  tono?: number;
  pausa?: number;
  volumen?: number;
  idioma?: string;
  color?: string;
  padKaraoke?: number;
  colorGuia?: string;
  padGuia?: number;
  llenado?: boolean;
  recortePDF?: number;
  zoomPDF?: number;
  margenPDF?: number;
  seguirTexto?: boolean;
  omitirParen?: boolean;
  omitirCorch?: boolean;
  omitirLlaves?: boolean;
  omitirUrls?: boolean;
  omitirReferencias?: boolean;
  omitirSuperindices?: boolean;
  omitirSubindices?: boolean;
  comicSoloGlobos?: boolean;
  comic_solo_globos?: boolean;
  usarBloquesNativos?: boolean;
  modo_subrayador?: boolean;
  modo_borrador?: boolean;
  modo_editor_texto?: boolean;
  modo_mover_elementos?: boolean;
  color_subrayador?: string;
  sensibilidadSalto?: number;
  detectarSangria?: boolean;
  modo_privacidad?: boolean;
  alto_rendimiento?: boolean;
  tema_oscuro?: boolean;
  paleta_color?: string;
  buffer_extendido?: boolean;
  teatro_activo?: boolean;
  teatro_modo_captura?: 'dos_puntos' | 'marcaje';
  precargaRAM?: boolean;
  precarga_hojas?: number;
  ollama_auto_inicio?: boolean;
  ollama_auto_solicitud?: boolean;
  obra_actual?: string;
  mostrarKofi?: boolean;
  solo_lectura?: boolean;
  auto_avance?: boolean;
  idioma_ui?: string;
  pausa_sistema?: boolean;
  ducking_volumen?: boolean;
  ducking_nivel?: number;
  idioma_dictado?: string;
  kokoro_blend_voza?: string;
  kokoro_blend_vozb?: string;
  kokoro_blend_vozc?: string;
  kokoro_blend_ratio?: number;
  kokoro_blend_pesoc?: number;
  kokoro_blend_acento?: string;
  kokoro_blend_eq?: string;
  perfil_eq_piper?: string;
  eq_piper_graves?: number;
  eq_piper_medios?: number;
  eq_piper_agudos?: number;
  eq_piper_corte?: number;
  kokoro_blend_expresividad?: number;
  kokoro_blend_cadencia?: number;
  modo_zen?: boolean;
  etiquetas_zen?: boolean;
  unir_solo_lectura_zen?: boolean;
  ocr_alta_precision?: boolean;
  ocr_idioma?: string;
  hide_filtros?: boolean;
  hide_dicc?: boolean;
  hide_teatro?: boolean;
  hide_mp3?: boolean;
  traduccion_activa?: boolean;
  traduccion_origen?: string;
  traduccion_destino?: string;
  traduccion_motor?: string;
  traduccion_modo?: string;
  pretraducir_paginas?: boolean;
  sub_lineheight?: number;
  sub_wordgap?: number;
  ia_modelo_chat?: string;
  ia_modelo_embed?: string;
  ia_embed_motor?: 'onnx_e5_small' | 'bm25_only' | 'ollama';
  ia_embed_model?: string;
  ia_reranker_activo?: boolean;
  ia_leer_bloque_clic?: boolean;
  ia_modo_salida?: string;
  ia_proveedor_activo?: string;
  ia_cloud_keys?: Record<string, string>;
  ia_cloud_modelos?: Record<string, string>;
  ia_fuente_pdf?: boolean;
  ia_fuente_subrayados?: boolean;
  ia_fuente_notas?: boolean;
  ia_sub_alcance?: string;
  ia_notas_alcance?: string;
  ia_sub_amarillo?: boolean;
  ia_sub_verde?: boolean;
  ia_sub_cian?: boolean;
  ia_sub_magenta?: boolean;
  ia_sub_dorado?: boolean;
  ia_sub_rojo?: boolean;
  ia_sub_paginas?: string;
  ia_notas_paginas?: string;
  ia_notas_clasif?: string;
  ruta_carpeta_notas?: string;
  notas_filtro_modo?: string;
  notas_filtro_clasif?: string;
  sidebar_colapsado?: boolean;
  auto_ocr?: boolean;
  auto_layout?: boolean;
  tutorial_completado?: boolean;
  [key: string]: unknown;
}

export interface ProgresoLibro {
  pagina?: number;
  layout?: Record<string, unknown>;
  segmentacion?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface DocumentoCargadoResponse extends RpcStatusResponse {
  ruta?: string;
  nombre?: string;
  total_paginas?: number;
  es_escaneado?: boolean;
  tipo_documento?: string;
}

export interface PaginaDataResponse extends RpcStatusResponse {
  pagina?: number;
  ancho_img?: number;
  alto_img?: number;
  imagen?: string;
  oraciones?: Array<Record<string, unknown>>;
  palabras?: Array<Record<string, unknown>>;
  bloques?: Array<Record<string, unknown>>;
  ocr_aplicado?: boolean;
}

export interface AudioChunkResponse {
  status?: string;
  audio_b64?: string;
  pcm_b64?: string;
  sample_rate?: number;
  session_id?: string | number;
  fin?: boolean;
  done?: boolean;
  [key: string]: unknown;
}

export interface NotaItem {
  id?: string;
  ruta_archivo?: string;
  titulo?: string;
  contenido?: string;
  libro?: string;
  pagina?: number;
  clasificacion?: string;
  fecha?: string;
  [key: string]: unknown;
}

export interface ElementoPdfDescriptor {
  tipo?: string;
  id?: string | number;
  xref?: number;
  bbox?: PdfBBox;
  [key: string]: unknown;
}

export interface SystemMediaStatus {
  playing?: boolean;
  title?: string;
  artist?: string;
  available?: boolean;
  [key: string]: unknown;
}

// ============================================================================
// 2. Contrato de funciones RPC Python expuestas vía `@eel.expose`
// ============================================================================

export interface EelRpcSignatures {
  obtener_catalogo_biblioteca(
    idiomaUi?: string,
    forzarRefresco?: boolean
  ): import('../engines/herramientas/bibliotecaPure').CatalogoBibliotecaRespuesta;
  cargar_mas_carril_biblioteca(
    carrilId: string,
    idiomaUi?: string,
    pagina?: number
  ): import('../engines/herramientas/bibliotecaPure').CargarMasCarrilRespuesta;
  buscar_libros_biblioteca(
    consulta: string,
    idioma?: string,
    fuente?: string,
    pagina?: number,
    filtroExplicito?: boolean
  ): import('../engines/herramientas/bibliotecaPure').BusquedaBibliotecaRespuesta;
  establecer_filtro_explicito_biblioteca(
    activar: boolean,
    fechaNacimiento?: string
  ): import('../engines/herramientas/bibliotecaPure').FiltroExplicitoRespuesta;
  crear_etiqueta_biblioteca(
    nombre: string
  ): import('../engines/herramientas/bibliotecaPure').CrearEtiquetaRespuesta;
  eliminar_etiqueta_biblioteca(
    nombre: string
  ): import('../engines/herramientas/bibliotecaPure').EliminarEtiquetaRespuesta;
  alternar_etiqueta_libro_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo,
    etiqueta: string
  ): import('../engines/herramientas/bibliotecaPure').AlternarEtiquetaLibroRespuesta;
  alternar_favorito_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo
  ): import('../engines/herramientas/bibliotecaPure').AlternarFavoritoRespuesta;
  marcar_libro_leido_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo
  ): import('../engines/herramientas/bibliotecaPure').MarcarLeidoRespuesta;
  descargar_y_preparar_libro_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo
  ): import('../engines/herramientas/bibliotecaPure').DescargarLibroRespuesta;
  abrir_enlace_externo_biblioteca(
    url: string
  ): import('../engines/herramientas/bibliotecaPure').EnlaceExternoRespuesta;
  obtener_capitulos_mangadex_biblioteca(
    mangaId: string,
    idiomaUi?: string,
    idiomaFiltro?: string
  ): import('../engines/herramientas/bibliotecaPure').CapitulosMangaRespuesta;
  descargar_capitulo_mangadex_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo,
    capituloId: string,
    capituloLabel?: string
  ): import('../engines/herramientas/bibliotecaPure').DescargarCapituloRespuesta;
  descargar_y_unir_capitulos_mangadex_biblioteca(
    libro: import('../engines/herramientas/bibliotecaPure').LibroCatalogo,
    capitulos: readonly import('../engines/herramientas/bibliotecaPure').CapituloMangaBiblioteca[],
    idiomaLabel?: string
  ): import('../engines/herramientas/bibliotecaPure').DescargarTodosCapitulosRespuesta;
  obtener_portada_biblioteca(
    urlPortada?: string,
    rutaLocal?: string
  ): { ok: boolean; data_url?: string; error?: string };
  obtener_estado_cambios_pdf(): { pendiente: boolean; ruta: string; cantidad: number; tipos: string[] };
  confirmar_guardado_pdf_rpc(): { success: boolean; error?: string };
  descartar_cambios_pdf_rpc(): { success: boolean; restaurado?: boolean; error?: string };
  cerrar_aplicacion_confirmado(): boolean;
  // --- Core, Archivos y Persistencia ---
  abrir_archivo_legal(nombre_archivo: string): RpcStatusResponse;
  abrir_documento_legal(nombre_archivo: string): RpcStatusResponse;
  abrir_enlace_externo(url: string): RpcStatusResponse;
  cargar_ajustes_lectura(): AjustesLectura;
  guardar_ajustes_lectura(data: AjustesLectura): RpcStatusResponse | boolean;
  cargar_api_keys_json(): ApiKeysConfig;
  guardar_api_keys_json(datos: ApiKeysConfig): RpcStatusResponse | boolean;
  cargar_atajos_desde_python(): AtajosMapa;
  guardar_atajos_en_python(atajos: AtajosMapa): RpcStatusResponse | boolean;
  cargar_diccionario(): DiccionarioData;
  guardar_diccionario(data: DiccionarioData): RpcStatusResponse | boolean;
  cargar_diccionario_teatro(): DiccionarioTeatroData;
  guardar_diccionario_teatro(datos: DiccionarioTeatroData): RpcStatusResponse | boolean;
  cargar_estado_tutorial(): EstadoTutorial;
  guardar_estado_tutorial(
    completado?: boolean,
    progreso?: {
      modulos_completados?: string[];
      submodulos_completados?: string[];
    }
  ): RpcStatusResponse | boolean;
  cargar_kokoro_blends(): Record<string, unknown> | Array<Record<string, unknown>>;
  guardar_kokoro_blends(blends: Record<string, unknown> | Array<Record<string, unknown>>): RpcStatusResponse | boolean;
  cargar_lista_favoritos(): string[];
  guardar_lista_favoritos(favs: string[]): RpcStatusResponse | boolean;
  cargar_progreso_libro(ruta: string): ProgresoLibro | null;
  guardar_progreso_libro(
    ruta: string,
    pag: number,
    layout: Record<string, unknown> | null,
    segmentacion?: Record<string, unknown> | null
  ): RpcStatusResponse | boolean;
  cargar_prompts_personalizados(): Array<Record<string, unknown>>;
  guardar_prompts_personalizados(lista: Array<Record<string, unknown>>): RpcStatusResponse | boolean;
  cargar_reglas_libro(nombre_libro?: string | null): Record<string, unknown>;
  guardar_reglas_libro(
    nombre_libro: string,
    tipo: string,
    datos: Record<string, unknown>
  ): RpcStatusResponse | boolean;
  cargar_marcas_teatro(nombre_libro?: string | null): Record<string, unknown>;
  guardar_marcas_teatro(
    nombre_libro: string,
    marcas: Record<string, unknown>
  ): RpcStatusResponse | boolean;
  cargar_voz_default(): string;
  guardar_voz_default(voz: string): RpcStatusResponse | boolean;
  guardar_texto_libre_disco(
    texto: string,
    ruta?: string | null,
    guardar_como?: boolean
  ): RpcStatusResponse;
  ping_heartbeat(cliente_info?: Record<string, unknown> | null): RpcStatusResponse;
  registrar_log_frontend(nivel: string, mensaje: string, stack?: string | null): void;

  // --- Documento, Navegación, Layout y OCR ---
  obtener_archivo_inicial(): string | null;
  seleccionar_archivo(): string | null;
  cargar_documento(ruta: string, tipo_documento?: string | null): DocumentoCargadoResponse;
  establecer_modo_lectura(
    modo: 'libro' | 'sin_lectura' | 'comic',
    direccion?: 'ltr' | 'rtl' | null
  ): {
    modo_lectura?: 'libro' | 'sin_lectura' | 'comic';
    direccion_comic?: 'ltr' | 'rtl';
    es_documento_comic?: boolean;
    categoria_documento?: string;
    direccion_sugerida?: 'ltr' | 'rtl';
    modelo_comic_descargado?: boolean;
  };
  obtener_estado_modo_lectura(): {
    modo_lectura?: 'libro' | 'sin_lectura' | 'comic';
    direccion_comic?: 'ltr' | 'rtl';
    comic_solo_globos?: boolean;
    es_documento_comic?: boolean;
    categoria_documento?: string;
    direccion_sugerida?: 'ltr' | 'rtl';
    modelo_comic_descargado?: boolean;
  };
  obtener_vista_rapida_pagina(num: number, incluir_palabras?: boolean): PaginaDataResponse;
  obtener_pagina_data(
    num: number,
    lista_cortes_v?: number[] | null,
    limites_h?: Record<string, unknown> | number[] | null,
    dict_activo?: DiccionarioData | null,
    forzar_ocr?: boolean,
    auto_ocr?: boolean | null,
    zonas_excluidas?: Array<Record<string, unknown>> | null,
    recorte_pdf?: number | Record<string, unknown> | null,
    incluir_imagen?: boolean,
    ...extra: unknown[]
  ): PaginaDataResponse;
  forzar_ocr_pagina_actual(
    num?: number | null,
    lista_cortes_v?: number[] | null,
    limites_h?: Record<string, unknown> | number[] | null,
    dict_activo?: DiccionarioData | null,
    zonas_excluidas?: Array<Record<string, unknown>> | null,
    recorte_pdf?: number | Record<string, unknown> | null,
    ...extra: unknown[]
  ): PaginaDataResponse;
  autodetectar_layout_pagina(num?: number | null, forzar?: boolean): Record<string, unknown>;
  iniciar_lookahead_layout(
    pagina_actual: number,
    total_paginas?: number | null,
    auto_layout?: boolean
  ): RpcStatusResponse | void;
  invalidar_layout_pagina(num_pagina: number): RpcStatusResponse | void;
  detectar_si_documento_es_escaneado(): Record<string, unknown> | boolean;
  establecer_modo_ocr_precision(activo?: boolean): RpcStatusResponse | boolean;
  establecer_idioma_ocr_rpc(idioma?: string): RpcStatusResponse | boolean;
  obtener_idiomas_ocr_rpc(): Array<Record<string, unknown>> | Record<string, unknown>;
  pre_cache_ocr_pagina(num: number): RpcStatusResponse | void;
  obtener_miniatura_pagina(num: number): string | Record<string, unknown> | null;
  ejecutar_batch_ocr(inicio?: number, fin?: number | null): RpcStatusResponse;
  cancelar_batch_ocr(): RpcStatusResponse | boolean;
  exportar_pdf_configurado(opciones?: Record<string, unknown> | null): RpcStatusResponse;
  reaplicar_filtros_desde_snapshot(
    dict_activo: DiccionarioData | null,
    filtros?: Record<string, unknown> | null,
    resegmentar?: boolean
  ): Record<string, unknown>;

  // --- Edición PDF, Subrayados, Figuras y Fuentes ---
  agregar_anotacion_freetext(
    pdf_path: string,
    pagina_idx: number,
    bbox: PdfBBox,
    texto: string,
    config_fuente: Record<string, unknown>
  ): RpcStatusResponse;
  agregar_subrayados_lote(
    pdf_path: string,
    pagina_idx: number,
    coordenadas_list: PdfBBox[] | Array<Record<string, unknown>>,
    color_hex: string,
    id_anotacion?: string | null,
    texto_extraido?: string | null
  ): RpcStatusResponse;
  eliminar_subrayados_area(
    pdf_path: string,
    pagina_idx: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number
  ): RpcStatusResponse;
  eliminar_subrayado_punto(
    pdf_path: string,
    pagina_idx: number,
    x: number,
    y: number
  ): RpcStatusResponse;
  obtener_todos_subrayados(pdf_path: string): Array<Record<string, unknown>> | Record<string, unknown>;
  obtener_todos_subrayados_biblioteca(
    rutas_pdfs?: string[] | null
  ): Array<Record<string, unknown>> | Record<string, unknown>;
  obtener_bloques_texto_pagina(pdf_path: string, pagina_idx: number): Array<Record<string, unknown>>;
  editar_texto_pdf(
    pdf_path: string,
    pagina_idx: number,
    datos: Record<string, unknown>
  ): RpcStatusResponse;
  crear_cuadro_texto_pdf(
    pdf_path: string,
    pagina_idx: number,
    bbox: PdfBBox
  ): RpcStatusResponse;
  obtener_elementos_pagina(pdf_path: string, pagina_idx: number): ElementoPdfDescriptor[] | Record<string, unknown>;
  mover_elemento_pdf(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    nuevo_bbox: PdfBBox
  ): RpcStatusResponse;
  redimensionar_elemento_pdf(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    nuevo_bbox: PdfBBox
  ): RpcStatusResponse;
  crear_figura_pdf_rpc(
    pdf_path: string,
    pagina_idx: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    tipo?: string,
    color_borde?: string,
    color_relleno?: string | null,
    grosor?: number,
    opacidad?: number
  ): RpcStatusResponse;
  editar_figura_pdf_rpc(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    color_borde?: string | null,
    color_relleno?: string | null,
    grosor?: number | null,
    opacidad?: number | null
  ): RpcStatusResponse;
  rotar_imagen_pdf(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    angulo_grados: number,
    absoluto?: boolean
  ): RpcStatusResponse;
  seleccionar_imagen_reemplazo(): string | null;
  reemplazar_imagen_pdf(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    ruta_imagen?: string | null
  ): RpcStatusResponse;
  insertar_imagen_pdf_rpc(
    pdf_path: string,
    pagina_idx: number,
    ruta_imagen?: string | null,
    bbox?: PdfBBox | null
  ): RpcStatusResponse;
  recortar_zona_como_imagen_rpc(
    pdf_path: string,
    pagina_idx: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    duplicar?: boolean
  ): RpcStatusResponse;
  cambiar_capa_elemento_rpc(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor,
    accion: string
  ): RpcStatusResponse;
  eliminar_elemento_pdf(
    pdf_path: string,
    pagina_idx: number,
    elemento: ElementoPdfDescriptor
  ): RpcStatusResponse;
  deshacer_edicion_pdf(pdf_path?: string | null): RpcStatusResponse;
  limpiar_historial_edicion_pdf(pdf_path?: string | null): RpcStatusResponse;
  listar_fuentes_editor(): Array<Record<string, unknown>> | Record<string, unknown>;
  descargar_fuente_editor(nombre_familia: string): RpcStatusResponse;

  // --- Audio, Streaming, Voces, Tienda de Voces y VoiceLab ---
  escanear_voces_piper(): VozDisponible[];
  establecer_modo_privacidad(activo: boolean): RpcStatusResponse | boolean;
  obtener_voces_disponibles(): VozDisponible[];
  obtener_todas_las_voces_descarga(voces_sistema_cliente?: VozDisponible[] | null): VozDisponible[];
  gestionar_ram_favoritos(favoritos_ids: string[]): RpcStatusResponse | boolean;
  obtener_catalogo_tienda_voces(): Record<string, unknown>;
  descargar_voz_tienda(motor: string, voz_id: string): RpcStatusResponse;
  pausar_descarga_voz_tienda(voz_id: string): RpcStatusResponse;
  reanudar_descarga_voz_tienda(voz_id: string): RpcStatusResponse;
  cancelar_descarga_voz_tienda(voz_id: string): RpcStatusResponse;
  obtener_token_hf_tienda(): string | Record<string, unknown>;
  guardar_token_hf_tienda(token: string): RpcStatusResponse | boolean;
  abrir_url_hf_tienda(url: string): RpcStatusResponse;
  eliminar_voz_tienda(motor: string, voz_id: string): RpcStatusResponse;
  iniciar_streaming_hibrido(
    texto: string,
    voz_id: string,
    velocidad_float: number,
    session_id: string | number,
    teatro_activo_ui?: boolean,
    obra_activa_ui?: string,
    idioma_filtro?: string
  ): RpcStatusResponse | boolean;
  prender_horno_para_siguiente(
    texto_sig: string,
    voz_id: string,
    vel_float: number,
    idioma_filtro?: string
  ): RpcStatusResponse | void;
  detener_streaming_backend(limpiar_horno?: boolean): RpcStatusResponse | void;
  obtener_chunk_audio(): AudioChunkResponse | null;
  limpiar_pasteleria(): RpcStatusResponse | void;
  pre_renderizar_bloque_paginas(
    lista_paginas: number[],
    voz: string,
    velocidad: number,
    dict_activo: DiccionarioData | null,
    trad_config?: Record<string, unknown> | null,
    layouts_por_pagina?: Record<string, unknown> | null,
    auto_layout?: boolean
  ): RpcStatusResponse | void;
  descargar_audio_dedicado(
    pag_ini: number,
    pag_fin: number,
    voz_id: string,
    velocidad_float: number,
    lista_cortes_v?: number[] | null,
    limites_h?: Record<string, unknown> | number[] | null,
    dict_activo?: DiccionarioData | null,
    modo_teatro?: boolean,
    obra_actual?: string,
    opciones_corte?: Record<string, unknown> | null
  ): RpcStatusResponse;
  cancelar_exportacion_mp3(): RpcStatusResponse | boolean;
  obtener_voces_base_kokoro_blend(): Array<Record<string, unknown>>;
  probar_muestra_kokoro_blend(
    voice_key: string,
    espeak_voice?: string,
    texto?: string,
    style_scale?: number,
    cadencia?: number
  ): RpcStatusResponse;
  guardar_nueva_mezcla_kokoro(
    nombre_usuario: string,
    voz_a: string,
    peso_a: number,
    voz_b: string,
    peso_b: number,
    espeak_voice?: string,
    lang?: string,
    voz_c?: string,
    peso_c?: number,
    perfil_eq?: string,
    style_scale?: number,
    cadencia?: number
  ): RpcStatusResponse;
  crear_voz_desde_muestra(
    nombre_usuario: string,
    audio_b64: string,
    filename?: string,
    espeak_voice?: string,
    lang?: string,
    perfil_eq?: string
  ): RpcStatusResponse;
  eliminar_mezcla_kokoro(blend_id: string): RpcStatusResponse;
  clonar_voz_pocket(
    nombre_usuario: string,
    audio_b64: string,
    filename?: string,
    idioma?: string
  ): RpcStatusResponse;
  listar_clones_pocket(): Array<Record<string, unknown>> | Record<string, unknown>;
  eliminar_clon_pocket(voice_id: string): RpcStatusResponse;
  probar_muestra_clon_pocket(voice_id: string, texto?: string): RpcStatusResponse;
  limpiar_cache_audio_tutorial(idioma_conservar?: string | null): RpcStatusResponse | void;
  sintetizar_audio_tutorial(
    texto: string,
    voz_edge?: string,
    lang_iso?: string | null
  ): RpcStatusResponse;

  // --- IA / RAG y Tienda Ollama ---
  buscar_modelos_hf_gguf(query?: string, limit?: number): Array<Record<string, unknown>> | Record<string, unknown>;
  iniciar_ollama_local(): RpcStatusResponse;
  obtener_info_hardware_ollama(): Record<string, unknown>;
  descargar_modelo_ollama(nombre_modelo: string): RpcStatusResponse;
  cancelar_descarga_ollama(nombre_modelo: string): RpcStatusResponse;
  pausar_descarga_ollama(nombre_modelo: string): RpcStatusResponse;
  rag_verificar_estado(): Record<string, unknown>;
  rag_configurar_recuperacion(
    embed_motor?: string | null,
    ollama_embed_model?: string | null,
    reranker_activo?: boolean | null
  ): RpcStatusResponse;
  rag_indexar_documento_actual(
    dict_activo?: DiccionarioData | null,
    embed_motor?: string | null,
    ollama_embed_model?: string | null,
    reranker_activo?: boolean | null
  ): RpcStatusResponse;
  rag_preguntar(
    pregunta: string,
    doc_id?: string | null,
    top_k?: number,
    modo_salida?: string,
    contexto_extra?: string,
    ignorar_pdf?: boolean,
    idioma_ui?: string | null
  ): RpcStatusResponse;
  rag_ejecutar_solicitud(
    tipo_solicitud: string,
    doc_id?: string | null,
    prompt_personalizado?: string | null,
    modo_salida?: string,
    contexto_extra?: string,
    ignorar_pdf?: boolean,
    idioma_ui?: string | null
  ): RpcStatusResponse;
  rag_obtener_historial_chat(doc_id?: string | null): Array<Record<string, unknown>> | Record<string, unknown>;
  rag_limpiar_historial_chat(doc_id?: string | null): RpcStatusResponse;
  rag_cambiar_modelos(chat_model?: string | null, embed_model?: string | null): RpcStatusResponse;
  rag_configurar_proveedor(
    proveedor: string,
    api_key?: string | null,
    modelo_cloud?: string | null
  ): RpcStatusResponse;
  rag_verificar_conexion_cloud(
    proveedor: string,
    api_key?: string | null,
    modelo_cloud?: string | null
  ): RpcStatusResponse;
  rag_obtener_modelos_proveedor(
    proveedor: string,
    api_key?: string | null
  ): Record<string, unknown>;
  rag_obtener_estadisticas_tokens(proveedor?: string | null): Record<string, unknown>;
  rag_sincronizar_tokens_api(
    proveedor?: string | null,
    api_key?: string | null
  ): Record<string, unknown>;
  rag_contar_tokens_gemini(
    texto: string,
    modelo?: string | null,
    api_key?: string | null
  ): Record<string, unknown>;
  rag_buscar_coordenadas_fuente(
    pagina: number,
    texto_snippet?: string | null,
    pagina_fin?: number | null,
    texto_afirmacion?: string | null
  ): Record<string, unknown>;

  // --- Estudio: Notas, Extracciones, WebReader, Traducción, Búsqueda, Dictado y Media ---
  notas_obtener_ruta_base(config_ruta?: string): string;
  notas_listar(
    config_ruta?: string,
    filtro_libro?: string | null,
    filtro_pagina?: number | null,
    filtro_clasificacion?: string | null,
    busqueda?: string
  ): NotaItem[] | Record<string, unknown>;
  notas_guardar(nota_data: NotaItem, config_ruta?: string): RpcStatusResponse;
  notas_eliminar(ruta_archivo: string, config_ruta?: string): RpcStatusResponse;
  notas_obtener_clasificaciones_y_libros(config_ruta?: string): Record<string, unknown>;
  notas_seleccionar_carpeta_dialogo(config_actual?: string): string | null;
  notas_abrir_carpeta_explorador(config_ruta?: string): RpcStatusResponse;
  notas_procesar_con_ia(
    texto_nota: string,
    instruccion: string,
    accion?: string
  ): RpcStatusResponse;
  guardar_captura_extraccion(
    ruta_pdf: string,
    pagina_idx: number,
    titulo: string,
    imagen_base64: string
  ): RpcStatusResponse;
  obtener_capturas_libro(ruta_pdf?: string | null): Array<Record<string, unknown>> | Record<string, unknown>;
  eliminar_captura_extraccion(id_captura: string): RpcStatusResponse;
  iniciar_captura_pantalla(): RpcStatusResponse;
  importar_url_como_pdf(url: string): DocumentoCargadoResponse;
  importar_texto_como_pdf(texto: string, titulo?: string): DocumentoCargadoResponse;
  buscar_texto_avanzado(
    query: string,
    pagina_inicio?: number,
    offset_en_pagina?: number,
    max_resultados?: number | null
  ): Record<string, unknown>;
  pretraducir_bloque_paginas(
    num_pagina_central: number,
    origen?: string,
    destino?: string,
    motor?: string,
    incluir_adyacentes?: boolean
  ): RpcStatusResponse | void;
  traducir_texto_backend(
    texto: string,
    origen?: string,
    destino?: string,
    motor?: string
  ): RpcStatusResponse | string;
  obtener_catalogo_idiomas_traduccion(): Array<Record<string, unknown>> | Record<string, unknown>;
  limpiar_cache_traducciones(): RpcStatusResponse | boolean;
  transcribir_dictado_voz(
    audio_base64: string,
    mime_type?: string,
    idioma?: string
  ): RpcStatusResponse;
  system_media_play_pause(): RpcStatusResponse | boolean;
  system_media_next(): RpcStatusResponse | boolean;
  system_media_prev(): RpcStatusResponse | boolean;
  system_media_status(): SystemMediaStatus;
  backend_trigger_duck(): RpcStatusResponse | void;
  backend_trigger_unduck(): RpcStatusResponse | void;
  set_persistent_duck(active: boolean, nivel: number): RpcStatusResponse | void;

  // Organizar PDF
  seleccionar_pdfs_multiples: () => EelCall<{
    ok: boolean;
    cancelado?: boolean;
    archivos?: PdfOrganizadorInfo[];
    error?: string;
  }>;
  obtener_info_pdf_organizador: (ruta?: string) => EelCall<{
    ok: boolean;
    archivo?: PdfOrganizadorInfo;
    error?: string;
  }>;
  obtener_miniaturas_organizador: (
    ruta?: string,
    inicio?: number,
    cantidad?: number
  ) => EelCall<{
    ok: boolean;
    ruta: string;
    nombre: string;
    total_paginas: number;
    inicio: number;
    paginas: PaginaMiniaturaOrganizador[];
    error?: string;
  }>;
  juntar_pdfs_como_copia: (rutasOrdenadas: string[]) => EelCall<{
    ok: boolean;
    cancelado?: boolean;
    ruta?: string;
    total_paginas?: number;
    archivos_unidos?: number;
    error?: string;
  }>;
  aplicar_fusion_pdf_actual: (rutasOrdenadas: string[]) => EelCall<{
    ok: boolean;
    ruta?: string;
    total_paginas?: number;
    archivos_unidos?: number;
    error?: string;
  }>;
  guardar_orden_paginas_como_copia: (
    rutaOrigen: string,
    ordenIndices: number[]
  ) => EelCall<{
    ok: boolean;
    cancelado?: boolean;
    ruta?: string;
    total_paginas?: number;
    error?: string;
  }>;
  aplicar_orden_paginas_pdf_actual: (ordenIndices: number[]) => EelCall<{
    ok: boolean;
    ruta?: string;
    total_paginas?: number;
    error?: string;
  }>;
  obtener_escenas_vinietas_pagina: (
    num_pagina: number,
    direccion?: string | null,
    forzar?: boolean
  ) => EelCall<EscenasVinietasResponse>;
  obtener_imagen_vinieta_escalada: (
    num_pagina: number,
    bbox_norm: PdfBBox,
    max_ancho?: number,
    max_alto?: number,
    puntos_norm?: PuntoNorm[] | null
  ) => EelCall<ImagenVinietaEscaladaResponse>;
  establecer_comic_solo_globos: (activo: boolean) => EelCall<{ comic_solo_globos?: boolean }>;
  obtener_layout_editable_comic: (
    num_pagina: number,
    direccion?: string | null
  ) => EelCall<LayoutEditableComicResponse>;
  guardar_layout_editable_comic: (
    num_pagina: number,
    vinietas: VinietaEditable[],
    globos: GloboEditable[],
    direccion?: string | null
  ) => EelCall<LayoutEditableComicResponse>;
  restaurar_layout_editable_comic: (
    num_pagina: number,
    direccion?: string | null
  ) => EelCall<LayoutEditableComicResponse>;
  listar_audios_sfx_comic_rpc?: () => EelCall<AudioSfxListaResponse>;
  seleccionar_e_importar_audio_sfx_comic?: () => EelCall<AudioSfxImportResponse>;
  obtener_audio_sfx_comic_rpc?: (archivo: string) => EelCall<AudioSfxDataUrlResponse>;
  eliminar_audio_sfx_comic_rpc?: (archivo: string) => EelCall<AudioSfxListaResponse>;
}

export type PuntoNorm = [number, number];

export interface AudioSfxVinieta {
  archivo: string;
  nombre: string;
  volumen?: number;
  paso?: number;
}

export interface AudioSfxItem {
  archivo: string;
  nombre: string;
  tamano_kb: number;
}

export interface AudioSfxListaResponse {
  ok?: boolean;
  audios?: AudioSfxItem[];
  error?: string;
}

export interface AudioSfxImportResponse {
  ok?: boolean;
  cancelado?: boolean;
  archivo?: string;
  nombre?: string;
  audios?: AudioSfxItem[];
  error?: string;
}

export interface AudioSfxDataUrlResponse {
  ok?: boolean;
  archivo?: string;
  data_url?: string;
  error?: string;
}

export interface VinietaEditable {
  id: string;
  orden: number;
  bbox_norm: PdfBBox;
  puntos_norm?: PuntoNorm[];
  audio_sfx?: AudioSfxVinieta | null;
  audios_sfx?: AudioSfxVinieta[];
  paso_voz?: number;
}

export interface GloboEditable {
  id: string;
  orden: number;
  bbox_norm: PdfBBox;
  vinieta_id: string | null;
  label?: string;
  paso?: number;
}

export interface LayoutEditableComicResponse {
  ok: boolean;
  error?: string;
  num_pagina?: number;
  direccion?: string;
  solo_globos?: boolean;
  tiene_override?: boolean;
  vinietas: VinietaEditable[];
  globos: GloboEditable[];
  total_palabras?: number;
  total_escenas?: number;
}

export interface ImagenVinietaEscaladaResponse {
  ok: boolean;
  imagen?: string;
  ancho?: number;
  alto?: number;
  duracion_ms?: number;
  error?: string;
}

export interface EscenaVinieta {
  indice: number;
  bbox: PdfBBox;
  bbox_norm: PdfBBox;
  puntos_norm?: PuntoNorm[];
  audio_sfx?: AudioSfxVinieta | null;
  audios_sfx?: AudioSfxVinieta[];
  paso_voz?: number;
  textos: string[];
  globos_bboxes?: PdfBBox[];
  voces_textos?: Array<string | null>;
  personajes_textos?: Array<string | null>;
  pasos_textos?: number[];
  texto: string;
  tiene_texto: boolean;
  espera_silencio_ms: number;
  es_virtual?: boolean;
}

export interface EscenasVinietasResponse {
  ok: boolean;
  error?: string;
  num_pagina?: number;
  total_paginas?: number;
  direccion?: string;
  ancho_pdf?: number;
  alto_pdf?: number;
  ancho_img?: number;
  alto_img?: number;
  imagen?: string;
  escenas: EscenaVinieta[];
}

export interface PdfOrganizadorInfo {
  ruta: string;
  nombre: string;
  total_paginas: number;
  miniatura?: string;
}

export interface PaginaMiniaturaOrganizador {
  indice: number;
  miniatura?: string;
}

// ============================================================================
// 3. Callbacks JS expuestos a Python mediante `eel.expose(...)`
// ============================================================================

export interface EelJsCallbacks {
  solicitar_confirmacion_cierre_pdf?(info: { pendiente: boolean; ruta: string; cantidad: number; tipos: string[] }): void;
  abrir_desde_extension(ruta: string, tipo?: string): void;
  actualizarProgresoOllama(datos: Record<string, unknown>): void;
  actualizarProgresoVozTienda(datos: Record<string, unknown>): void;
  actualizar_log_carga(mensaje: string): void;
  actualizar_progreso_modal(paso: number, total: number): void;
  actualizar_progreso_descarga_biblioteca(datos: Record<string, unknown>): void;
  actualizar_progreso_ocr_batch(actual: number, total: number, mensaje?: string): void;
  finalizar_batch_ocr(resultado?: Record<string, unknown>): void;
  actualizar_progreso_traduccion_doc(
    actual: number,
    total: number,
    porcentaje: number,
    tiempoEstimado?: string,
    paginaActual?: number
  ): void;
  finalizar_traduccion_documento(
    completado: boolean,
    paginasTraducidas?: number,
    errorMsg?: string
  ): void;
  notificar_fin_ocr_pagina(num_pagina: number, exito?: boolean): void;
  notificar_inicio_ocr_pagina(num_pagina: number): void;
  recibirStreamIA(chunk: string, finalizado?: boolean): void;
}

// ============================================================================
// 4. Tipos del Proxy `window.eel` y del canal `window.pywebview`
// ============================================================================

export interface EelInvocation<TResult> extends PromiseLike<TResult> {
  (): Promise<TResult>;
  (callback: (result: TResult) => void): Promise<TResult>;
  catch<TRejected = never>(
    onrejected?: ((reason: unknown) => TRejected | PromiseLike<TRejected>) | null
  ): Promise<TResult | TRejected>;
  finally(onfinally?: (() => void) | null): Promise<TResult>;
}

export type EelCallable<TArgs extends readonly unknown[], TResult> = (
  ...args: TArgs
) => EelInvocation<TResult>;

export type EelRpcBridge = {
  [K in keyof EelRpcSignatures]: EelCallable<
    Parameters<EelRpcSignatures[K]>,
    ReturnType<EelRpcSignatures[K]>
  >;
} & {
  obtener_compatibilidad_tts?: () => () => Promise<CompatibilidadTTSPayload>;
};

export type PyWebViewApi = {
  [K in keyof EelRpcSignatures]: (
    ...args: Parameters<EelRpcSignatures[K]>
  ) => Promise<ReturnType<EelRpcSignatures[K]>> | ReturnType<EelRpcSignatures[K]>;
};

export interface EelBaseBridge {
  _exposed_functions: Record<string, (...args: never[]) => unknown>;
  _websocket: { readonly readyState: number };
  expose<TArgs extends readonly unknown[], TReturn>(
    fn: (...args: TArgs) => TReturn,
    name?: string
  ): void;
  set_host(host: string): void;
}

export type EelBridge = EelBaseBridge & EelRpcBridge;

export interface PyWebViewGlobal {
  api: Partial<PyWebViewApi>;
  _returnValuesCallbacks?: Record<string, Record<string, (...args: unknown[]) => unknown>>;
}

declare global {
  interface Window {
    eel: EelBridge;
    pywebview?: PyWebViewGlobal;
  }

  const eel: EelBridge;
}

export {};
