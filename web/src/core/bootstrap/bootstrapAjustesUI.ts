import {
  $embedMotorIA,
  $ollamaEmbedModelIA,
  $rerankerActivoIA,
  normalizarEmbedMotorIA,
} from '../../components/liraAI/liraAIState';
import { $modoCapturaTeatro } from '../../components/teatro';
import {
  asignarTextoNoV3, esNodoControladoV3, iniciarOllamaLocalEel, invocarServicioBootstrap,
  leerEstadoBootstrapRuntime, safeCheckNoV3, safeUINoV3,
} from '../runtime/bootstrapRuntime';
import { sincronizarEstadoBootstrapRuntime } from '../runtime/bootstrapRuntime';
import { establecerComicSoloGlobosBridge } from '../webviewBridge';
import {
  $ajustes, $ajustesHidratados, $modoPrivacidad, DEFAULT_AJUSTES_LECTURA,
} from '../../store';
import type { AjustesLectura } from '../../types/bridge';

function boolO(val: unknown, def: boolean): boolean { return typeof val === 'boolean' ? val : def; }
function numO(val: unknown, def: number): number { return typeof val === 'number' && Number.isFinite(val) ? val : def; }
function strO(val: unknown, def: string): string { return typeof val === 'string' && val.length > 0 ? val : def; }
function asignarEtiquetaEqDb(id: string, valor: number): void { asignarTextoNoV3(id, `${valor > 0 ? '+' : ''}${valor} dB`); }

function aplicarAjustesAlStoreYLegacy(ajustes: AjustesLectura): void {
  const legacy = leerEstadoBootstrapRuntime();
  const obra = ajustes.obra_actual;
  const obraValida =
    obra && legacy.dbTeatro && Object.prototype.hasOwnProperty.call(legacy.dbTeatro, obra)
      ? obra
      : legacy.obraActualTeatro;
  sincronizarEstadoBootstrapRuntime({
    velocidadLectura: numO(ajustes.velocidad, 1.0),
    pitchLectura: numO(ajustes.tono, 1.0),
    pausaPunto: numO(ajustes.pausa, 300),
    volumenPorcentaje: numO(ajustes.volumen, 100),
    seguirTextoActivo: boolO(ajustes.seguirTexto, true),
    obraActualTeatro: obraValida,
  });
  const combinados: AjustesLectura = { ...DEFAULT_AJUSTES_LECTURA, ...ajustes };
  $ajustes.set(combinados);
  $modoPrivacidad.set(Boolean(combinados.modo_privacidad));
  $embedMotorIA.set(normalizarEmbedMotorIA(combinados.ia_embed_motor));
  $ollamaEmbedModelIA.set(
    typeof combinados.ia_embed_model === 'string'
      ? combinados.ia_embed_model
      : ''
  );
  $rerankerActivoIA.set(Boolean(combinados.ia_reranker_activo));
  $ajustesHidratados.set(true);
}

function restaurarUIVozRecorteZoom(ajustes: AjustesLectura): void {
  invocarServicioBootstrap('sincronizarConfigTabsDesdeAjustes', ajustes);
  const leg = leerEstadoBootstrapRuntime();
  const vel = numO(leg.velocidadLectura, 1.0);
  const tono = numO(leg.pitchLectura, 1.0);
  const pausa = numO(leg.pausaPunto, 300);
  safeUINoV3('rng-velocidad', vel); safeUINoV3('num-velocidad', vel);
  safeUINoV3('rng-tono', tono); safeUINoV3('num-tono', tono);
  safeUINoV3('rng-pausa', pausa); safeUINoV3('num-pausa', pausa);
  safeUINoV3('color-resaltado', strO(ajustes.color, '#ffff00'));
  safeUINoV3('rng-pad-karaoke', numO(ajustes.padKaraoke, 2));
  safeUINoV3('color-guia-oracion', strO(ajustes.colorGuia, '#00b4ff'));
  safeUINoV3('rng-pad-guia', numO(ajustes.padGuia, 2));
  const recorte = numO(ajustes.recortePDF, 0);
  safeUINoV3('rng-recorte-pdf', recorte);
  invocarServicioBootstrap('aplicarRecorteDinamico', recorte);
}

function restaurarUIMargenYFiltrosTexto(ajustes: AjustesLectura): void {
  const zoom = numO(ajustes.zoomPDF, 100);
  safeUINoV3('rng-zoom-pdf', zoom);
  invocarServicioBootstrap('aplicarZoomDinamico', zoom);
  const margen = numO(ajustes.margenPDF, 20);
  safeUINoV3('rng-margen-pdf', margen);
  invocarServicioBootstrap('aplicarMargenDinamico', margen);
  safeCheckNoV3('chk-llenado-fluido', boolO(ajustes.llenado, false));
  safeCheckNoV3('chk-seguir-texto', boolO(leerEstadoBootstrapRuntime().seguirTextoActivo, true));
  safeCheckNoV3('chk-paren', boolO(ajustes.omitirParen, true));
  safeCheckNoV3('chk-corch', boolO(ajustes.omitirCorch, true));
  safeCheckNoV3('chk-llaves', boolO(ajustes.omitirLlaves, true));
  safeCheckNoV3('chk-urls', boolO(ajustes.omitirUrls, true));
  safeCheckNoV3('chk-superindices', boolO(ajustes.omitirSuperindices, boolO(ajustes.omitirReferencias, true)));
  safeCheckNoV3('chk-subindices', boolO(ajustes.omitirSubindices, false));
  const soloGlobos = boolO(ajustes.comic_solo_globos, boolO(ajustes.comicSoloGlobos, true));
  safeCheckNoV3('chk-solo-globos', soloGlobos);
  void establecerComicSoloGlobosBridge(soloGlobos);
  safeCheckNoV3('chk-usar-bloques', boolO(ajustes.usarBloquesNativos, true));
}

function restaurarUISubrayadorBorrador(ajustes: AjustesLectura): void {
  const sens = numO(ajustes.sensibilidadSalto, 0.5);
  safeUINoV3('rng-sensibilidad-salto', sens);
  asignarTextoNoV3('lbl-sensibilidad', String(sens));
  if (ajustes.color_subrayador) {
    invocarServicioBootstrap('setSubrayadoColor', ajustes.color_subrayador, false);
  }
  const opcSub = boolO(ajustes.modo_subrayador, false);
  safeCheckNoV3('chk-modo-subrayar', opcSub);
  invocarServicioBootstrap('toggleModoSubrayador', opcSub);
  const opcBorr = boolO(ajustes.modo_borrador, false);
  safeCheckNoV3('chk-modo-borrador', opcBorr);
  invocarServicioBootstrap('toggleModoBorrador', opcBorr);
}

function restaurarUIEditorMoverZen(ajustes: AjustesLectura): void {
  invocarServicioBootstrap('toggleModoEditorTexto', boolO(ajustes.modo_editor_texto, false));
  invocarServicioBootstrap('toggleModoMoverElementos', boolO(ajustes.modo_mover_elementos, false));
  const sangria = boolO(ajustes.detectarSangria, true);
  safeCheckNoV3('chk-detectar-sangria', sangria);
  safeCheckNoV3('chk-detectar-sangria-main', sangria);
  const sens = numO(ajustes.sensibilidadSalto, 0.5);
  safeUINoV3('rng-sensibilidad-salto-main', sens);
  asignarTextoNoV3('lbl-sensibilidad-main', String(sens));
  const zenHabilitado = boolO(ajustes.modo_zen, true);
  safeCheckNoV3('chk-modo-zen', zenHabilitado);
  invocarServicioBootstrap('toggleModoZen', zenHabilitado);
  const etiquetasZen = boolO(ajustes.etiquetas_zen, true);
  safeCheckNoV3('chk-etiquetas-zen', etiquetasZen);
  invocarServicioBootstrap('toggleEtiquetasZen', etiquetasZen);
  const unirZen = boolO(ajustes.unir_solo_lectura_zen, false);
  safeCheckNoV3('chk-unir-solo-lectura-zen', unirZen);
  invocarServicioBootstrap('toggleUnirSoloLecturaZen', unirZen);
}

function restaurarUIOcrYSidebar(ajustes: AjustesLectura): void {
  invocarServicioBootstrap('toggleOcrAltaPrecision', boolO(ajustes.ocr_alta_precision, false), false);
  invocarServicioBootstrap('cambiarIdiomaOCR', strO(ajustes.ocr_idioma, 'latin'), false);
  invocarServicioBootstrap('toggleSidebarIzquierda', boolO(ajustes.sidebar_colapsado, false));
  try { invocarServicioBootstrap('toggleOpcionesSegmentacion'); } catch { /* silencioso */ }
}

function restaurarUIPrivacidadYDucking(ajustes: AjustesLectura): void {
  safeCheckNoV3('chk-alto-rendimiento', boolO(ajustes.alto_rendimiento, false));
  const modoPriv = boolO(ajustes.modo_privacidad, false);
  safeCheckNoV3('chk-modo-privacidad', modoPriv);
  invocarServicioBootstrap('toggleModoPrivacidad', modoPriv);
  safeCheckNoV3('chk-buffer-extendido', boolO(ajustes.buffer_extendido, false));
  safeCheckNoV3('chk-teatro-global', boolO(ajustes.teatro_activo, false));
  $modoCapturaTeatro.set(ajustes.teatro_modo_captura === 'marcaje' ? 'marcaje' : 'dos_puntos');
  invocarServicioBootstrap('sincronizarIndicadorTeatroZen');
  safeCheckNoV3('chk-auto-avance', boolO(ajustes.auto_avance, true));
  safeCheckNoV3('chk-pausa-sistema', boolO(ajustes.pausa_sistema, false));
  safeCheckNoV3('chk-ducking-volumen', boolO(ajustes.ducking_volumen, false));
  const duckNivel = numO(ajustes.ducking_nivel, 20);
  safeUINoV3('rng-ducking-nivel', duckNivel);
  asignarTextoNoV3('lbl-ducking-nivel', `${duckNivel}%`);
  const idiomaDictado = strO(ajustes.idioma_dictado, 'auto');
  sincronizarEstadoBootstrapRuntime({ idiomaDictadoActual: idiomaDictado });
  invocarServicioBootstrap('inicializarSelectorIdiomaDictado', idiomaDictado);
  safeUINoV3('sel-idioma-dictado', idiomaDictado);
}

function restaurarUIKokoroEqPiper(ajustes: AjustesLectura): void {
  safeUINoV3('sel-kokoro-blend-voza', strO(ajustes.kokoro_blend_voza, 'ef_dora'));
  safeUINoV3('sel-kokoro-blend-vozb', strO(ajustes.kokoro_blend_vozb, 'af_bella'));
  safeUINoV3('sel-kokoro-blend-vozc', strO(ajustes.kokoro_blend_vozc, 'ninguna'));
  safeUINoV3('rng-kokoro-blend-ratio', numO(ajustes.kokoro_blend_ratio, 70));
  safeUINoV3('rng-kokoro-blend-pesoc', numO(ajustes.kokoro_blend_pesoc, 0));
  safeUINoV3('sel-kokoro-blend-acento', strO(ajustes.kokoro_blend_acento, 'es-419'));
  safeUINoV3('sel-kokoro-blend-eq', strO(ajustes.kokoro_blend_eq, 'estudio'));
  const eqPerfil = strO(ajustes.perfil_eq_piper, 'estudio');
  safeUINoV3('sel-eq-piper-perfil', eqPerfil);
  sincronizarEstadoBootstrapRuntime({ perfilEqPiperActivo: eqPerfil });
  const g = numO(ajustes.eq_piper_graves, 0);
  const m = numO(ajustes.eq_piper_medios, 0);
  const a = numO(ajustes.eq_piper_agudos, 0);
  const c = numO(ajustes.eq_piper_corte, 8000);
  safeUINoV3('rng-eq-piper-graves', g); safeUINoV3('rng-eq-piper-medios', m);
  safeUINoV3('rng-eq-piper-agudos', a); safeUINoV3('rng-eq-piper-corte', c);
  asignarEtiquetaEqDb('lbl-eq-piper-graves-val', g);
  asignarEtiquetaEqDb('lbl-eq-piper-medios-val', m);
  asignarEtiquetaEqDb('lbl-eq-piper-agudos-val', a);
  asignarTextoNoV3('lbl-eq-piper-corte-val', `${c} Hz`);
  invocarServicioBootstrap('actualizarVisibilidadEqPiperPersonalizado');
}

function restaurarUIEtiquetasMezclasYAuto(ajustes: AjustesLectura): void {
  safeUINoV3('sel-kokoro-blend-expresividad', numO(ajustes.kokoro_blend_expresividad, 1.0));
  safeUINoV3('sel-kokoro-blend-cadencia', numO(ajustes.kokoro_blend_cadencia, 1.0));
  invocarServicioBootstrap('actualizarEtiquetasBlendKokoro');
  invocarServicioBootstrap('cargarYRenderizarMezclasKokoroUI');
  invocarServicioBootstrap('cargarYRenderizarClonesPocketUI');
  const autoOcr = boolO(ajustes.auto_ocr, true);
  safeCheckNoV3('chk-auto-ocr', autoOcr);
  invocarServicioBootstrap('toggleAutoOCR', autoOcr);
  const autoLayout = boolO(ajustes.auto_layout, true);
  safeCheckNoV3('chk-auto-layout', autoLayout);
  invocarServicioBootstrap('toggleAutoLayout', autoLayout);
  const temaOscuro = boolO(ajustes.tema_oscuro, false);
  const paletaColor = strO(ajustes.paleta_color, 'cafe');
  safeCheckNoV3('btn-tema-config', temaOscuro);
  if (temaOscuro) {
    invocarServicioBootstrap('toggleDarkMode', true, false);
  } else if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = paletaColor;
  }
}

function restaurarUIIdiomaVisibilidadYDuckingFlotante(ajustes: AjustesLectura): void {
  const idiomaUi = strO(ajustes.idioma_ui, 'en');
  if (typeof document !== 'undefined') {
    const radio = document.querySelector(`input[name="radio-idioma"][value="${idiomaUi}"]`);
    if (radio instanceof HTMLInputElement && !esNodoControladoV3(radio)) radio.checked = true;
  }
  invocarServicioBootstrap('toggleIdiomaDrop', idiomaUi);
  const kofi = boolO(ajustes.mostrarKofi, true);
  safeCheckNoV3('chk-kofi', kofi);
  invocarServicioBootstrap('toggleBotonKofi', kofi);
  invocarServicioBootstrap('toggleModoSoloLectura', boolO(ajustes.solo_lectura, false), true);
  const hideFiltros = boolO(ajustes.hide_filtros, false);
  safeCheckNoV3('chk-hide-filtros', hideFiltros);
  invocarServicioBootstrap('toggleVisibilidadElemento', '.fila-filtros', hideFiltros);
  const hideDicc = boolO(ajustes.hide_dicc, false);
  safeCheckNoV3('chk-hide-dicc', hideDicc);
  invocarServicioBootstrap('toggleVisibilidadElemento', '#btn-dicc', hideDicc);
  const hideTeatro = boolO(ajustes.hide_teatro, false);
  safeCheckNoV3('chk-hide-teatro', hideTeatro);
  invocarServicioBootstrap('toggleVisibilidadElemento', '#btn-teatro', hideTeatro);
  const hideMp3 = boolO(ajustes.hide_mp3, false);
  safeCheckNoV3('chk-hide-mp3', hideMp3);
  invocarServicioBootstrap('toggleVisibilidadElemento', '#btn-abrir-descarga', hideMp3);
  const duckNivel = numO(ajustes.ducking_nivel, 20);
  safeUINoV3('rng-ducking-flotante', duckNivel);
  asignarTextoNoV3('lbl-ducking-flotante-nivel', `${duckNivel}%`);
  invocarServicioBootstrap('aplicarVisibilidadDucking');
}

function restaurarUITraduccionYSubtitulos(ajustes: AjustesLectura): void {
  const tradActiva = boolO(ajustes.traduccion_activa, false);
  safeCheckNoV3('chk-traduccion-activa', tradActiva);
  safeCheckNoV3('zen-chk-traduccion-activa', tradActiva);
  const orig = strO(ajustes.traduccion_origen, 'auto');
  const dest = strO(ajustes.traduccion_destino, 'es');
  const modo = strO(ajustes.traduccion_modo, 'solo_traduccion');
  safeUINoV3('sel-traduccion-origen', orig); safeUINoV3('zen-sel-traduccion-origen', orig);
  safeUINoV3('sel-traduccion-destino', dest); safeUINoV3('zen-sel-traduccion-destino', dest);
  safeUINoV3('sel-traduccion-motor', strO(ajustes.traduccion_motor, 'online'));
  safeUINoV3('sel-traduccion-modo', modo); safeUINoV3('zen-sel-traduccion-modo', modo);
  safeCheckNoV3('chk-pretraducir-paginas', boolO(ajustes.pretraducir_paginas, true));
  invocarServicioBootstrap('actualizarVisibilidadPrecargaHojas');
  invocarServicioBootstrap('toggleMenuTraduccion', tradActiva);
  invocarServicioBootstrap('actualizarVisibilidadBtnTraduccion');
  const subLh = numO(ajustes.sub_lineheight, 12);
  const subWg = numO(ajustes.sub_wordgap, 2);
  safeUINoV3('rng-sub-lineheight', subLh); safeUINoV3('rng-sub-wordgap', subWg);
  asignarTextoNoV3('val-sub-lineheight', (subLh / 10).toFixed(1));
  asignarTextoNoV3('val-sub-wordgap', `${subWg}px`);
  invocarServicioBootstrap('aplicarSubtituloEspaciado');
}

export function restaurarNotasYRendimientoOllama(ajustes: AjustesLectura): void {
  sincronizarEstadoBootstrapRuntime({
    rutaNotasPersonalizada: strO(ajustes.ruta_carpeta_notas, ''),
    filtroNotasModo: strO(ajustes.notas_filtro_modo, 'pagina_actual'),
    filtroNotasClasificacion: strO(ajustes.notas_filtro_clasif, 'TODAS'),
  });
  safeCheckNoV3('chk-precarga-ram', boolO(ajustes.precargaRAM, false));
  const precargaHojas = numO(ajustes.precarga_hojas, 2);
  safeUINoV3('num-precarga-hojas', precargaHojas);
  const ollamaAutoInicio = boolO(ajustes.ollama_auto_inicio, false);
  const ollamaAutoSolicitud = boolO(ajustes.ollama_auto_solicitud, false);
  safeCheckNoV3('chk-ollama-auto-inicio', ollamaAutoInicio);
  safeCheckNoV3('chk-ollama-auto-solicitud', ollamaAutoSolicitud);
  sincronizarEstadoBootstrapRuntime({ precargaHojas, ollamaAutoSolicitud });
  if (ollamaAutoInicio) iniciarOllamaLocalEel();
}

export function aplicarAjustesLecturaAUI(ajustes: AjustesLectura): void {
  aplicarAjustesAlStoreYLegacy(ajustes);
  restaurarUIVozRecorteZoom(ajustes);
  restaurarUIMargenYFiltrosTexto(ajustes);
  restaurarUISubrayadorBorrador(ajustes);
  restaurarUIEditorMoverZen(ajustes);
  restaurarUIOcrYSidebar(ajustes);
  restaurarUIPrivacidadYDucking(ajustes);
  restaurarUIKokoroEqPiper(ajustes);
  restaurarUIEtiquetasMezclasYAuto(ajustes);
  restaurarUIIdiomaVisibilidadYDuckingFlotante(ajustes);
  restaurarUITraduccionYSubtitulos(ajustes);
}
