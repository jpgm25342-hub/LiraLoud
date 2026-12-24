import {
  $embedMotorIA,
  $ollamaEmbedModelIA,
  $rerankerActivoIA,
} from '../../components/liraAI/liraAIState';
import { $modoCapturaTeatro } from '../../components/teatro';
import { obtenerModoLecturaPreferido } from '../../engines/audio/karaokeControles';
import {
  gestionarRamFavoritosEel,
  guardarAjustesLecturaEel,
  guardarApiKeysJsonEel,
  invocarServicioBootstrap,
  leerDomCheck,
  leerDomCheckAlterno,
  leerDomFloat,
  leerDomInt,
  leerDomValor,
  leerDomValorAlterno,
  leerEstadoBootstrapRuntime,
} from '../runtime/bootstrapRuntime';
import { sincronizarEstadoBootstrapRuntime } from '../runtime/bootstrapRuntime';
import { $ajustes, $modoPrivacidad } from '../../store';
import { calcularPrecargaHojasSegura } from './bootstrapPure';
import {
  notificarLimiteRamPrecarga,
  type ResultadoPrecargaRam,
} from './bootstrapRamNotice';
import type {
  AjustesConfigSalida,
  ContextoApiKeysIA,
  PantallaCargaController,
  TimerTrackerBootstrap,
} from './types';

function strFallback(val: string | undefined, def: string): string {
  return typeof val === 'string' && val.length > 0 ? val : def;
}

function numFallback(val: number | undefined, def: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : def;
}

function boolFallback(val: boolean | undefined, def: boolean): boolean {
  return typeof val === 'boolean' ? val : def;
}

function sincronizarCampoCloudIA(
  mapaDestino: Record<string, string>,
  mapaGlobal: Record<string, string> | undefined,
  proveedorActivo: string,
  valor: string
): void {
  if (!valor) return;
  mapaDestino[proveedorActivo] = valor;
  if (mapaGlobal) mapaGlobal[proveedorActivo] = valor;
}

export function sincronizarYGuardarApiKeysIA(): ContextoApiKeysIA {
  const cfg = leerEstadoBootstrapRuntime().configProveedores;
  const proveedorActivo = strFallback(cfg?.proveedorActivo, leerDomValor('sel-ia-proveedor', 'ollama'));
  const cloudKeys: Record<string, string> = cfg?.keys ? { ...cfg.keys } : {};
  const cloudModelos: Record<string, string> = cfg?.modelos ? { ...cfg.modelos } : {};

  if (proveedorActivo && proveedorActivo !== 'ollama') {
    const apiKey = leerDomValor('txt-ia-api-key', '').trim();
    sincronizarCampoCloudIA(cloudKeys, cfg?.keys, proveedorActivo, apiKey);
    const modeloVal = leerDomValor('sel-ia-modelo-cloud', '').trim();
    if (modeloVal !== '__custom_model_prompt__') {
      sincronizarCampoCloudIA(cloudModelos, cfg?.modelos, proveedorActivo, modeloVal);
    }
  }

  void guardarApiKeysJsonEel({ proveedorActivo, keys: cloudKeys, modelos: cloudModelos });
  return { proveedorActivo, cloudKeys, cloudModelos };
}

function construirAjustesVozYVisor(): Partial<AjustesConfigSalida> {
  const leg = leerEstadoBootstrapRuntime();
  const idiomaEl = typeof document !== 'undefined' ? document.getElementById('busqueda-idioma-live') : null;
  const idioma = idiomaEl instanceof HTMLInputElement ? idiomaEl.value : undefined;
  return {
    velocidad: numFallback(leg.velocidadLectura, 1.0),
    tono: numFallback(leg.pitchLectura, 1.0),
    pausa: numFallback(leg.pausaPunto, 300),
    volumen: numFallback(leg.volumenPorcentaje, 100),
    idioma,
    color: leerDomValor('color-resaltado', '#ffff00'),
    padKaraoke: leerDomInt('rng-pad-karaoke', 2),
    colorGuia: leerDomValor('color-guia-oracion', '#00b4ff'),
    padGuia: leerDomInt('rng-pad-guia', 2),
    llenado: leerDomCheck('chk-llenado-fluido', false),
    recortePDF: leerDomInt('rng-recorte-pdf', 0),
    zoomPDF: leerDomInt('rng-zoom-pdf', 100),
    margenPDF: leerDomInt('rng-margen-pdf', 20),
    seguirTexto: leerDomCheck('chk-seguimiento', true),
    omitirParen: leerDomCheck('chk-paren', true),
    omitirCorch: leerDomCheck('chk-corch', true),
    omitirLlaves: leerDomCheck('chk-llaves', true),
    omitirUrls: leerDomCheck('chk-urls', true),
    omitirReferencias: leerDomCheck('chk-superindices', true),
    omitirSuperindices: leerDomCheck('chk-superindices', true),
    omitirSubindices: leerDomCheck('chk-subindices', false),
    comic_solo_globos: leerDomCheck('chk-solo-globos', true),
    usarBloquesNativos: leerDomCheck('chk-usar-bloques', true),
  };
}

function construirAjustesHerramientasYPrivacidad(): Partial<AjustesConfigSalida> {
  const leg = leerEstadoBootstrapRuntime();
  const elIdiomaUi =
    typeof document !== 'undefined' ? document.querySelector('input[name="radio-idioma"]:checked') : null;
  const elSidebar = typeof document !== 'undefined' ? document.getElementById('sidebar-izquierda') : null;
  const tutorialLS =
    typeof localStorage !== 'undefined' && localStorage.getItem('liraloud_tutorial_completado') === 'true';

  return {
    modo_subrayador: Boolean(leg.modoSubrayadorActivo),
    modo_borrador: Boolean(leg.modoBorradorActivo),
    modo_editor_texto: Boolean(leg.modoEditorTextoActivo),
    modo_mover_elementos: Boolean(leg.modoMoverElementosActivo),
    color_subrayador: strFallback(leg.colorSubrayadorActual, '#FFFF00'),
    sensibilidadSalto: leerDomFloat('rng-sensibilidad-salto', 0.5),
    detectarSangria: leerDomCheck('chk-detectar-sangria', true),
    modo_privacidad: leerDomCheck('chk-modo-privacidad', $modoPrivacidad.get()),
    alto_rendimiento: leerDomCheck('chk-alto-rendimiento', false),
    tema_oscuro: leerDomCheck('btn-tema-config', false),
    paleta_color: typeof document !== 'undefined' && document.documentElement.dataset.theme && document.documentElement.dataset.theme !== 'oscuro'
      ? document.documentElement.dataset.theme
      : 'cafe',
    buffer_extendido: leerDomCheck('chk-buffer-extendido', false),
    teatro_activo: leerDomCheck('chk-teatro-global', false),
    teatro_modo_captura: $modoCapturaTeatro.get(),
    precargaRAM: leerDomCheck('chk-precarga-ram', false),
    precarga_hojas: calcularPrecargaHojasSegura(leerDomInt('num-precarga-hojas', 2)),
    ollama_auto_inicio: leerDomCheck('chk-ollama-auto-inicio', false),
    ollama_auto_solicitud: leerDomCheck('chk-ollama-auto-solicitud', false),
    obra_actual: leg.obraActualTeatro ?? undefined,
    mostrarKofi: leerDomCheck('chk-kofi', true),
    solo_lectura: obtenerModoLecturaPreferido() === 'sin_lectura',
    auto_avance: leerDomCheck('chk-auto-avance', true),
    idioma_ui: elIdiomaUi instanceof HTMLInputElement ? elIdiomaUi.value : 'en',
    pausa_sistema: leerDomCheck('chk-pausa-sistema', false),
    ducking_volumen: leerDomCheck('chk-ducking-volumen', false),
    ducking_nivel: leerDomInt('rng-ducking-nivel', 20),
    idioma_dictado: leerDomValor('sel-idioma-dictado', strFallback(leg.idiomaDictadoActual, 'auto')),
    sidebar_colapsado: elSidebar ? elSidebar.classList.contains('colapsado') : false,
    auto_ocr: boolFallback(leg.autoOCRActivo, leerDomCheck('chk-auto-ocr', true)),
    auto_layout: boolFallback(leg.autoLayoutActivo, leerDomCheck('chk-auto-layout', false)),
    tutorial_completado: leg.tutorialCompletado === true || tutorialLS,
  };
}

function construirAjustesVoiceLabYTraduccion(): Partial<AjustesConfigSalida> {
  const leg = leerEstadoBootstrapRuntime();
  return {
    kokoro_blend_voza: leerDomValor('sel-kokoro-blend-voza', 'ef_dora'),
    kokoro_blend_vozb: leerDomValor('sel-kokoro-blend-vozb', 'af_bella'),
    kokoro_blend_vozc: leerDomValor('sel-kokoro-blend-vozc', 'ninguna'),
    kokoro_blend_ratio: leerDomInt('rng-kokoro-blend-ratio', 70),
    kokoro_blend_pesoc: leerDomInt('rng-kokoro-blend-pesoc', 0),
    kokoro_blend_acento: leerDomValor('sel-kokoro-blend-acento', 'es-419'),
    kokoro_blend_eq: leerDomValor('sel-kokoro-blend-eq', 'estudio'),
    perfil_eq_piper: leerDomValor('sel-eq-piper-perfil', 'estudio'),
    eq_piper_graves: leerDomFloat('rng-eq-piper-graves', 0),
    eq_piper_medios: leerDomFloat('rng-eq-piper-medios', 0),
    eq_piper_agudos: leerDomFloat('rng-eq-piper-agudos', 0),
    eq_piper_corte: leerDomFloat('rng-eq-piper-corte', 8000),
    kokoro_blend_expresividad: leerDomFloat('sel-kokoro-blend-expresividad', 1.0),
    kokoro_blend_cadencia: leerDomFloat('sel-kokoro-blend-cadencia', 1.0),
    modo_zen: leerDomCheck('chk-modo-zen', true),
    etiquetas_zen: leerDomCheck('chk-etiquetas-zen', true),
    unir_solo_lectura_zen: leerDomCheck('chk-unir-solo-lectura-zen', false),
    ocr_alta_precision: Boolean(leg.ocrAltaPrecisionActivo),
    ocr_idioma: strFallback(leg.ocrIdiomaActual, 'latin'),
    hide_filtros: leerDomCheck('chk-hide-filtros', false),
    hide_dicc: leerDomCheck('chk-hide-dicc', false),
    hide_teatro: leerDomCheck('chk-hide-teatro', false),
    hide_mp3: leerDomCheck('chk-hide-mp3', false),
    traduccion_activa: leerDomCheckAlterno('chk-traduccion-activa', 'zen-chk-traduccion-activa', false),
    traduccion_origen: leerDomValorAlterno('sel-traduccion-origen', 'zen-sel-traduccion-origen', 'auto'),
    traduccion_destino: leerDomValorAlterno('sel-traduccion-destino', 'zen-sel-traduccion-destino', 'es'),
    traduccion_motor: leerDomValor('sel-traduccion-motor', 'online'),
    traduccion_modo: leerDomValorAlterno('sel-traduccion-modo', 'zen-sel-traduccion-modo', 'solo_traduccion'),
    sub_lineheight: leerDomInt('rng-sub-lineheight', 13),
    sub_wordgap: leerDomInt('rng-sub-wordgap', 4),
  };
}

function construirAjustesIA(iaCtx: ContextoApiKeysIA): Partial<AjustesConfigSalida> {
  const leg = leerEstadoBootstrapRuntime();
  return {
    ia_modelo_chat: leerDomValor('ia-select-modelo-chat', strFallback(leg.estadoIA?.modeloChatSeleccionado, 'gemma4:12b')),
    ia_modelo_embed: leerDomValor('ia-select-modelo-embed', strFallback(leg.estadoIA?.modeloEmbedSeleccionado, 'nomic-embed-text')),
    ia_embed_motor: $embedMotorIA.get(),
    ia_embed_model: $ollamaEmbedModelIA.get(),
    ia_reranker_activo: $rerankerActivoIA.get(),
    ia_leer_bloque_clic: leerDomCheck('chk-ia-leer-bloque', true),
    ia_modo_salida: leerDomValorAlterno('sel-ia-modo-salida', 'sel-ia-modo-salida-config', strFallback(leg.modoSalidaIA, 'trazabilidad')),
    ia_proveedor_activo: iaCtx.proveedorActivo,
    ia_cloud_keys: iaCtx.cloudKeys,
    ia_cloud_modelos: iaCtx.cloudModelos,
    ia_fuente_pdf: leerDomCheck('chk-ia-fuente-pdf', true),
    ia_fuente_subrayados: leerDomCheck('chk-ia-fuente-subrayados', false),
    ia_fuente_notas: leerDomCheck('chk-ia-fuente-notas', false),
    ia_sub_alcance: leerDomValor('sel-ia-sub-alcance', 'libro_actual'),
    ia_notas_alcance: leerDomValor('sel-ia-notas-alcance', 'libro_actual'),
    ia_sub_amarillo: leerDomCheck('chk-ia-sub-amarillo', true),
    ia_sub_verde: leerDomCheck('chk-ia-sub-verde', true),
    ia_sub_cian: leerDomCheck('chk-ia-sub-cian', true),
    ia_sub_magenta: leerDomCheck('chk-ia-sub-magenta', true),
    ia_sub_dorado: leerDomCheck('chk-ia-sub-dorado', true),
    ia_sub_rojo: leerDomCheck('chk-ia-sub-rojo', true),
    ia_sub_paginas: leerDomValor('txt-ia-sub-paginas', ''),
    ia_notas_paginas: leerDomValor('txt-ia-notas-paginas', ''),
    notas_filtro_modo: strFallback(leg.filtroNotasModo, 'pagina_actual'),
    notas_filtro_clasif: strFallback(leg.filtroNotasClasificacion, 'TODAS'),
  };
}

export function construirConfigAjustesLectura(iaCtx: ContextoApiKeysIA): AjustesConfigSalida {
  return {
    ...construirAjustesVozYVisor(),
    ...construirAjustesHerramientasYPrivacidad(),
    ...construirAjustesVoiceLabYTraduccion(),
    ...construirAjustesIA(iaCtx),
  };
}

function esperarCancelable(ms: number, timers: TimerTrackerBootstrap): Promise<void> {
  return new Promise((resolve) => {
    if (timers.estaDestruido()) return resolve();
    timers.programarTimeout(resolve, ms);
  });
}

export async function recargarRamFavoritosConOverlay(
  vocesFavoritas: string[],
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap
): Promise<void> {
  pantallaCtrl.invocarPantallaCarga('Inyectando modelos en RAM...');
  invocarServicioBootstrap('cerrarConfiguracion');
  let resPrecarga: ResultadoPrecargaRam | null = null;
  try {
    resPrecarga = await gestionarRamFavoritosEel(vocesFavoritas);
    await esperarCancelable(3500, timers);
  } catch (err) {
    console.error('🔥 Error en la inyección dinámica de RAM:', err);
  } finally {
    const pantalla = typeof document !== 'undefined' ? document.getElementById('pantalla-carga') : null;
    if (pantalla) {
      pantalla.style.opacity = '0';
      timers.programarTimeout(() => {
        pantalla.style.display = 'none';
      }, 500);
    }
    if (resPrecarga) notificarLimiteRamPrecarga(resPrecarga);
  }
}

export async function ejecutarGuardarTodosAjustes(
  forceRamReload: boolean,
  pantallaCtrl: PantallaCargaController,
  timers: TimerTrackerBootstrap
): Promise<void> {
  const leg = leerEstadoBootstrapRuntime();
  if (!leg.ajustesInicialesCargados) {
    console.log('⏳ [PERSISTENCIA] Ignorado: El sistema aún está arrancando.');
    return;
  }
  try {
    const iaCtx = sincronizarYGuardarApiKeysIA();
    const config = construirConfigAjustesLectura(iaCtx);
    $ajustes.set({ ...$ajustes.get(), ...config });
    $modoPrivacidad.set(Boolean(config.modo_privacidad));
    sincronizarEstadoBootstrapRuntime({ precargaHojas: config.precarga_hojas });

    console.log('💾 [PERSISTENCIA] Grabando paquete completo:', config);
    await guardarAjustesLecturaEel(config);

    const favs = leerEstadoBootstrapRuntime().vocesFavoritas;
    if (config.precargaRAM && Array.isArray(favs) && favs.length > 0 && forceRamReload) {
      await recargarRamFavoritosConOverlay(favs, pantallaCtrl, timers);
    }
  } catch (e) {
    console.error('🔥 Fallo en persistencia:', e);
  }
}
