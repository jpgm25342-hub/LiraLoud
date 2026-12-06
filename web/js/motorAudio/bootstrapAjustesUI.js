// ==========================================================================
// ⚙️ ARRANQUE - RESTAURACIÓN VISUAL DE AJUSTES (SAFEUI / SAFECHECK)
// ==========================================================================

function _esNodoControladoV3(el) {
    return Boolean(el && typeof el.closest === 'function' && el.closest('[data-v3-tab]'));
}

function _asignarTextoNoV3(id, texto) {
    const el = document.getElementById(id);
    if (el && !_esNodoControladoV3(el)) el.textContent = texto;
}

function _sincronizarV3Tabs(ajustes) {
    if (typeof window.sincronizarConfigTabsDesdeAjustes === 'function') {
        window.sincronizarConfigTabsDesdeAjustes(ajustes);
    }
}

function _restaurarUIVozRecorteZoom(ajustes) {
    _sincronizarV3Tabs(ajustes);
    safeUI('rng-velocidad', velocidadLectura); safeUI('num-velocidad', velocidadLectura);
    safeUI('rng-tono', pitchLectura); safeUI('num-tono', pitchLectura);
    safeUI('rng-pausa', pausaPunto); safeUI('num-pausa', pausaPunto);
    safeUI('color-resaltado', ajustes?.color || "#ffff00");
    safeUI('rng-pad-karaoke', ajustes?.padKaraoke ?? 2);
    safeUI('color-guia-oracion', ajustes?.colorGuia || "#00b4ff");
    safeUI('rng-pad-guia', ajustes?.padGuia ?? 2);

    // Restaurar Recorte de Bordes
    const recorteGuardado = ajustes?.recortePDF ?? 0;
    safeUI('rng-recorte-pdf', recorteGuardado);
    if (typeof aplicarRecorteDinamico === 'function') aplicarRecorteDinamico(recorteGuardado);
}

function _restaurarUIMargenYFiltrosTexto(ajustes) {
    // Restaurar Zoom
    const zoomGuardado = ajustes?.zoomPDF ?? 100;
    safeUI('rng-zoom-pdf', zoomGuardado);
    if (typeof aplicarZoomDinamico === 'function') aplicarZoomDinamico(zoomGuardado);

    // Restaurar Márgenes Laterales
    const margenGuardado = ajustes?.margenPDF ?? 20;
    safeUI('rng-margen-pdf', margenGuardado);
    if (typeof aplicarMargenDinamico === 'function') aplicarMargenDinamico(margenGuardado);

    safeCheck('chk-llenado-fluido', ajustes?.llenado ?? false);
    safeCheck('chk-seguir-texto', window.seguirTextoActivo);
    safeCheck('chk-paren', ajustes?.omitirParen ?? true);
    safeCheck('chk-corch', ajustes?.omitirCorch ?? true);
    safeCheck('chk-llaves', ajustes?.omitirLlaves ?? true);
    safeCheck('chk-urls', ajustes?.omitirUrls ?? true);
    safeCheck('chk-superindices', ajustes?.omitirSuperindices ?? ajustes?.omitirReferencias ?? true);
    safeCheck('chk-subindices', ajustes?.omitirSubindices ?? false);
    safeCheck('chk-usar-bloques', ajustes?.usarBloquesNativos ?? true);
}

function _restaurarUISubrayadorBorrador(ajustes) {
    const rngSalto = document.getElementById('rng-sensibilidad-salto');
    if (rngSalto) {
        rngSalto.value = ajustes?.sensibilidadSalto ?? 0.5;
        _asignarTextoNoV3('lbl-sensibilidad', rngSalto.value);
    }

    // Restaurar color del Subrayador primero (sin activarlo)
    if (ajustes?.color_subrayador && typeof setSubrayadoColor === 'function') {
        setSubrayadoColor(ajustes.color_subrayador, false);
    }

    // Restaurar estado del Subrayador
    const opcSubrayador = ajustes?.modo_subrayador ?? false;
    safeCheck('chk-modo-subrayar', opcSubrayador);
    if (typeof toggleModoSubrayador === 'function') toggleModoSubrayador(opcSubrayador);

    const opcBorrador = ajustes?.modo_borrador ?? false;
    safeCheck('chk-modo-borrador', opcBorrador);
    if (typeof toggleModoBorrador === 'function') toggleModoBorrador(opcBorrador);
}

function _restaurarUIEditorMoverZen(ajustes) {
    const opcEditor = ajustes?.modo_editor_texto ?? false;
    if (typeof toggleModoEditorTexto === 'function') toggleModoEditorTexto(opcEditor);

    const opcMoverElementos = ajustes?.modo_mover_elementos ?? false;
    if (typeof toggleModoMoverElementos === 'function') toggleModoMoverElementos(opcMoverElementos);

    safeCheck('chk-detectar-sangria', ajustes?.detectarSangria ?? true);
    safeCheck('chk-detectar-sangria-main', ajustes?.detectarSangria ?? true);
    const rngSaltoMain = document.getElementById('rng-sensibilidad-salto-main');
    if (rngSaltoMain) {
        rngSaltoMain.value = ajustes?.sensibilidadSalto ?? 0.5;
        document.getElementById('lbl-sensibilidad-main').innerText = rngSaltoMain.value;
    }

    const zenHabilitado = ajustes?.modo_zen ?? true;
    safeCheck('chk-modo-zen', zenHabilitado);
    if (typeof toggleModoZen === 'function') {
        toggleModoZen(zenHabilitado);
    }
}

function _restaurarUIEtiquetasYUnirZen(ajustes) {
    const etiquetasZenHabilitadas = ajustes?.etiquetas_zen ?? true;
    safeCheck('chk-etiquetas-zen', etiquetasZenHabilitadas);
    if (typeof toggleEtiquetasZen === 'function') {
        toggleEtiquetasZen(etiquetasZenHabilitadas);
    }

    const unirSoloLecturaZen = ajustes?.unir_solo_lectura_zen ?? false;
    safeCheck('chk-unir-solo-lectura-zen', unirSoloLecturaZen);
    if (typeof toggleUnirSoloLecturaZen === 'function') {
        toggleUnirSoloLecturaZen(unirSoloLecturaZen);
    }
}

function _restaurarUIOcrYSidebar(ajustes) {
    const ocrAltaPrecision = ajustes?.ocr_alta_precision ?? false;
    if (typeof toggleOcrAltaPrecision === 'function') {
        toggleOcrAltaPrecision(ocrAltaPrecision, false);
    }

    const ocrIdioma = ajustes?.ocr_idioma || 'latin';
    if (typeof cambiarIdiomaOCR === 'function') {
        cambiarIdiomaOCR(ocrIdioma, false);
    }

    const sidebarColapsado = ajustes?.sidebar_colapsado ?? false;
    if (typeof toggleSidebarIzquierda === 'function') {
        toggleSidebarIzquierda(sidebarColapsado);
    }

    try { toggleOpcionesSegmentacion(); } catch (e) { }
}

function _restaurarUIIdiomaDictado(ajustes) {
    const idiomaDictado = ajustes?.idioma_dictado || 'auto';
    window.idiomaDictadoActual = idiomaDictado;
    if (typeof inicializarSelectorIdiomaDictado === 'function') {
        inicializarSelectorIdiomaDictado(idiomaDictado);
    } else {
        safeUI('sel-idioma-dictado', idiomaDictado);
    }
}

function _restaurarUIPrivacidadYDucking(ajustes) {
    safeCheck('chk-alto-rendimiento', ajustes?.alto_rendimiento ?? false);
    const modoPrivacidad = ajustes?.modo_privacidad ?? false;
    safeCheck('chk-modo-privacidad', modoPrivacidad);
    if (typeof toggleModoPrivacidad === 'function') {
        toggleModoPrivacidad(modoPrivacidad);
    }
    safeCheck('chk-buffer-extendido', ajustes?.buffer_extendido ?? false);
    safeCheck('chk-teatro-global', ajustes?.teatro_activo ?? false);
    if (typeof sincronizarIndicadorTeatroZen === 'function') sincronizarIndicadorTeatroZen();
    safeCheck('chk-auto-avance', ajustes?.auto_avance ?? true);
    safeCheck('chk-pausa-sistema', ajustes?.pausa_sistema ?? false);
    safeCheck('chk-ducking-volumen', ajustes?.ducking_volumen ?? false);
    safeUI('rng-ducking-nivel', ajustes?.ducking_nivel ?? 20);
    _asignarTextoNoV3('lbl-ducking-nivel', (ajustes?.ducking_nivel ?? 20) + '%');
    _restaurarUIIdiomaDictado(ajustes);
}

function _restaurarUIKokoroEqPiper(ajustes) {
    // 🧪 Restaurar Laboratorio de Mezclas Kokoro
    safeUI('sel-kokoro-blend-voza', ajustes?.kokoro_blend_voza ?? 'ef_dora');
    safeUI('sel-kokoro-blend-vozb', ajustes?.kokoro_blend_vozb ?? 'af_bella');
    safeUI('sel-kokoro-blend-vozc', ajustes?.kokoro_blend_vozc ?? 'ninguna');
    safeUI('rng-kokoro-blend-ratio', ajustes?.kokoro_blend_ratio ?? 70);
    safeUI('rng-kokoro-blend-pesoc', ajustes?.kokoro_blend_pesoc ?? 0);
    safeUI('sel-kokoro-blend-acento', ajustes?.kokoro_blend_acento ?? 'es-419');
    safeUI('sel-kokoro-blend-eq', ajustes?.kokoro_blend_eq ?? 'estudio');
    const eqPiperPerfil = ajustes?.perfil_eq_piper ?? 'estudio';
    safeUI('sel-eq-piper-perfil', eqPiperPerfil);
    window.perfilEqPiperActivo = eqPiperPerfil;

    const eqGraves = ajustes?.eq_piper_graves ?? 0;
    const eqMedios = ajustes?.eq_piper_medios ?? 0;
    const eqAgudos = ajustes?.eq_piper_agudos ?? 0;
    const eqCorte = ajustes?.eq_piper_corte ?? 8000;
    safeUI('rng-eq-piper-graves', eqGraves);
    safeUI('rng-eq-piper-medios', eqMedios);
    safeUI('rng-eq-piper-agudos', eqAgudos);
    safeUI('rng-eq-piper-corte', eqCorte);
}

function _asignarEtiquetaEqDb(id, valor) {
    _asignarTextoNoV3(id, (valor > 0 ? '+' : '') + valor + ' dB');
}

function _restaurarUIEtiquetasEqYMezclas(ajustes) {
    const eqGraves = ajustes?.eq_piper_graves ?? 0;
    const eqMedios = ajustes?.eq_piper_medios ?? 0;
    const eqAgudos = ajustes?.eq_piper_agudos ?? 0;
    const eqCorte = ajustes?.eq_piper_corte ?? 8000;
    _asignarEtiquetaEqDb('lbl-eq-piper-graves-val', eqGraves);
    _asignarEtiquetaEqDb('lbl-eq-piper-medios-val', eqMedios);
    _asignarEtiquetaEqDb('lbl-eq-piper-agudos-val', eqAgudos);
    _asignarTextoNoV3('lbl-eq-piper-corte-val', eqCorte + ' Hz');
    if (typeof actualizarVisibilidadEqPiperPersonalizado === 'function') {
        actualizarVisibilidadEqPiperPersonalizado();
    }
    safeUI('sel-kokoro-blend-expresividad', ajustes?.kokoro_blend_expresividad ?? 1.0);
    safeUI('sel-kokoro-blend-cadencia', ajustes?.kokoro_blend_cadencia ?? 1.0);
    if (typeof actualizarEtiquetasBlendKokoro === 'function') {
        actualizarEtiquetasBlendKokoro();
    }
    if (typeof cargarYRenderizarMezclasKokoroUI === 'function') {
        cargarYRenderizarMezclasKokoroUI();
    }
    if (typeof cargarYRenderizarClonesPocketUI === 'function') {
        cargarYRenderizarClonesPocketUI();
    }
}

function _restaurarUIAutoOcrLayoutTema(ajustes) {
    const autoOcrActivo = ajustes?.auto_ocr ?? true;
    safeCheck('chk-auto-ocr', autoOcrActivo);
    if (typeof toggleAutoOCR === 'function') {
        toggleAutoOCR(autoOcrActivo);
    }

    const autoLayoutActivo = ajustes?.auto_layout ?? true;
    safeCheck('chk-auto-layout', autoLayoutActivo);
    if (typeof toggleAutoLayout === 'function') {
        toggleAutoLayout(autoLayoutActivo);
    }

    safeCheck('btn-tema-config', ajustes?.tema_oscuro ?? false);
    if (ajustes?.tema_oscuro && typeof toggleDarkMode === 'function') {
        toggleDarkMode(true, false);
    }
}

function _restaurarUIIdiomaKofiSoloLectura(ajustes) {
    const idiomaUiGuardado = ajustes?.idioma_ui || 'en';
    const radioIdioma = document.querySelector(`input[name="radio-idioma"][value="${idiomaUiGuardado}"]`);
    if (radioIdioma) {
        radioIdioma.checked = true;
        if (typeof toggleIdiomaDrop === 'function') toggleIdiomaDrop(idiomaUiGuardado);
    }

    // Aplicar visibilidad inicial de Ko-fi
    const mostrarKofiActivo = ajustes?.mostrarKofi ?? true;
    safeCheck('chk-kofi', mostrarKofiActivo);
    if (typeof toggleBotonKofi === 'function') {
        toggleBotonKofi(mostrarKofiActivo);
    }
    if (typeof toggleModoSoloLectura === 'function') {
        toggleModoSoloLectura(ajustes?.solo_lectura ?? false, true);
    }

    const hideFiltros = ajustes?.hide_filtros ?? false;
    safeCheck('chk-hide-filtros', hideFiltros);
    if (typeof toggleVisibilidadElemento === 'function') {
        toggleVisibilidadElemento('.fila-filtros', hideFiltros);
    }
}

function _restaurarUIVisibilidadBotonesYDucking(ajustes) {
    const hideDicc = ajustes?.hide_dicc ?? false;
    safeCheck('chk-hide-dicc', hideDicc);
    if (typeof toggleVisibilidadElemento === 'function') {
        toggleVisibilidadElemento('#btn-dicc', hideDicc);
    }

    const hideTeatro = ajustes?.hide_teatro ?? false;
    safeCheck('chk-hide-teatro', hideTeatro);
    if (typeof toggleVisibilidadElemento === 'function') {
        toggleVisibilidadElemento('#btn-teatro', hideTeatro);
    }

    const hideMp3 = ajustes?.hide_mp3 ?? false;
    safeCheck('chk-hide-mp3', hideMp3);
    if (typeof toggleVisibilidadElemento === 'function') {
        toggleVisibilidadElemento('#btn-abrir-descarga', hideMp3);
    }

    // Sincronizar ducking al cargar
    if (document.getElementById('rng-ducking-flotante')) {
        document.getElementById('rng-ducking-flotante').value = (ajustes?.ducking_nivel ?? 20);
        document.getElementById('lbl-ducking-flotante-nivel').innerText = (ajustes?.ducking_nivel ?? 20) + '%';
    }
    if (typeof aplicarVisibilidadDucking === 'function') aplicarVisibilidadDucking();
}

function _restaurarUITraduccionBase(ajustes) {
    // Sincronizar estado de Traducción
    const tradActiva = ajustes?.traduccion_activa ?? false;
    safeCheck('chk-traduccion-activa', tradActiva);
    safeCheck('zen-chk-traduccion-activa', tradActiva);
    const tradOrigen = ajustes?.traduccion_origen ?? 'auto';
    const tradDestino = ajustes?.traduccion_destino ?? 'es';
    const tradModo = ajustes?.traduccion_modo ?? 'solo_traduccion';
    safeUI('sel-traduccion-origen', tradOrigen);
    safeUI('zen-sel-traduccion-origen', tradOrigen);
    safeUI('sel-traduccion-destino', tradDestino);
    safeUI('zen-sel-traduccion-destino', tradDestino);
    safeUI('sel-traduccion-motor', ajustes?.traduccion_motor ?? 'online');
    safeUI('sel-traduccion-modo', tradModo);
    safeUI('zen-sel-traduccion-modo', tradModo);
    safeCheck('chk-pretraducir-paginas', ajustes?.pretraducir_paginas ?? true);
    if (typeof actualizarVisibilidadPrecargaHojas === 'function') {
        actualizarVisibilidadPrecargaHojas();
    }
}

function _restaurarUISubtitulosEspaciado(ajustes) {
    const tradActiva = ajustes?.traduccion_activa ?? false;
    if (typeof toggleMenuTraduccion === 'function') {
        toggleMenuTraduccion(tradActiva);
    }
    if (typeof actualizarVisibilidadBtnTraduccion === 'function') {
        actualizarVisibilidadBtnTraduccion();
    }

    // Subtítulos: Interlineado y Separación de palabras
    const subLineHeight = ajustes?.sub_lineheight ?? 12;
    const subWordGap = ajustes?.sub_wordgap ?? 2;
    safeUI('rng-sub-lineheight', subLineHeight);
    safeUI('rng-sub-wordgap', subWordGap);
    _asignarTextoNoV3('val-sub-lineheight', (subLineHeight / 10).toFixed(1));
    _asignarTextoNoV3('val-sub-wordgap', subWordGap + 'px');
    if (typeof aplicarSubtituloEspaciado === 'function') aplicarSubtituloEspaciado();
}

function _restaurarNotasInicial(ajustes) {
    // Restaurar estado del Cuaderno de Notas
    window.rutaNotasPersonalizada = ajustes?.ruta_carpeta_notas || "";
    window.filtroNotasModo = ajustes?.notas_filtro_modo || "pagina_actual";
    window.filtroNotasClasificacion = ajustes?.notas_filtro_clasif || "TODAS";
}

function _restaurarRendimientoOllamaInicial(ajustes) {
    safeCheck('chk-precarga-ram', ajustes?.precargaRAM ?? false);
    window.precargaHojas = ajustes?.precarga_hojas ?? 2;
    safeUI('num-precarga-hojas', window.precargaHojas);
    const ollamaAutoInicio = ajustes?.ollama_auto_inicio ?? false;
    const ollamaAutoSolicitud = ajustes?.ollama_auto_solicitud ?? false;
    safeCheck('chk-ollama-auto-inicio', ollamaAutoInicio);
    safeCheck('chk-ollama-auto-solicitud', ollamaAutoSolicitud);
    window.ollamaAutoSolicitud = ollamaAutoSolicitud;
    if (ollamaAutoInicio && typeof eel !== 'undefined' && typeof eel.iniciar_ollama_local === 'function') {
        eel.iniciar_ollama_local()().catch(() => { });
    }
}
