// ==========================================================================
// 🚀 ARRANQUE - FASES DE CARGA INICIAL (TUTORIAL, DATOS BASE, IA, ZOOM)
// ==========================================================================

async function _cargarEstadoTutorialInicial() {
    // 🛑 FASE 0: Lectura prioritaria y aislada de tutorial_estado.json
    if (typeof eel !== 'undefined' && typeof eel.cargar_estado_tutorial === 'function') {
        try {
            const estTut = await eel.cargar_estado_tutorial()();
            window.tutorialCompletado = Boolean(estTut && estTut.completado === true);
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('liraloud_tutorial_completado', window.tutorialCompletado ? 'true' : 'false');
            }
        } catch (eTut) {
            window.tutorialCompletado = false;
        }
    }
}

async function _cargarDatosBaseInicial() {
    // FASE 3: Estructuras de Diccionario y Abreviaturas
    logCarga("Cargando Abreviaturas (abreviaturas.json)...");
    dbDiccionario = await eel.cargar_diccionario()();
    if (dbDiccionario && Object.keys(dbDiccionario).length > 0) {
        let huboCambios = false;
        for (let sec in dbDiccionario) {
            let terms = dbDiccionario[sec].terms;
            for (let key in terms) {
                if (typeof terms[key] === 'string') {
                    terms[key] = { val: terms[key], on: true };
                    huboCambios = true;
                }
            }
        }
        if (huboCambios) await eel.guardar_diccionario(dbDiccionario)();
    }

    // FASE 4: Reparto de Actores y Teatro Clínico
    logCarga("Cargando Reparto de Actores (teatro.json)...");
    try {
        dbTeatro = await eel.cargar_diccionario_teatro()();
        if (!dbTeatro || Object.keys(dbTeatro).length === 0) {
            dbTeatro = { "Cuento KJFñÑGDOLAP": { active: true, actors: {} } };
        }
        obraActualTeatro = Object.keys(dbTeatro)[0];
    } catch (e) {
        dbTeatro = { "Cuento General": { active: true, actors: {} } };
        obraActualTeatro = "Cuento General";
    }

    if (!dbDiccionario || Object.keys(dbDiccionario).length === 0) {
        dbDiccionario = { "General": { active: true, terms: {} } };
        seccionActual = "General";
    } else {
        seccionActual = Object.keys(dbDiccionario)[0];
    }

    // FASE 5: Mapeo de Atajos del Sistema
    logCarga("Cargando Atajos (atajos.json)...");
    misAtajos = await eel.cargar_atajos_desde_python()();
    aplicarAtajosAlNavegador();
}

function _restaurarIdiomaVocesInicial(ajustes) {
    const idiomaGuardado = ajustes.idioma || "Español";
    const inpLive = document.getElementById('busqueda-idioma-live');
    const inpMp3 = document.getElementById('busqueda-idioma-mp3');
    if (inpLive) inpLive.value = idiomaGuardado;
    if (inpMp3) inpMp3.value = idiomaGuardado;

    setTimeout(() => {
        // Sincronizar selectores ocultos para que el filtro interno (actualizarListaVocesUI) funcione correctamente
        const sincronizarCombo = (id, texto) => {
            let select = document.getElementById(id);
            if (select && select.options.length > 0) {
                let opt = Array.from(select.options).find(o => o.text === texto);
                if (opt) select.value = opt.value;
            }
        };
        sincronizarCombo('filtro-idioma', idiomaGuardado);
        sincronizarCombo('modal-filtro-idioma', idiomaGuardado);

        if (typeof filtrarVocesPorIdiomaLive === 'function') {
            filtrarVocesPorIdiomaLive();
            if (vozPredeterminada) {
                const selVoz = document.getElementById('selector-voz-live');
                if (selVoz) {
                    const existeVoz = [...selVoz.options].some(o => o.value === vozPredeterminada);
                    if (existeVoz) {
                        selVoz.value = vozPredeterminada;
                        const inpVozLive = document.getElementById('busqueda-voz-live');
                        if (inpVozLive) inpVozLive.value = vozPredeterminada;
                    }
                }
            }
        }
    }, 1300);
}

function _restaurarEstadoIAModelos(ajustes) {
    // Restaurar estado de modelos de LiraAI y opciones de lectura
    if (typeof estadoIA !== 'undefined') {
        if (ajustes?.ia_modelo_chat) estadoIA.modeloChatSeleccionado = ajustes.ia_modelo_chat;
        if (ajustes?.ia_modelo_embed) estadoIA.modeloEmbedSeleccionado = ajustes.ia_modelo_embed;
    }
}

function _fusionarClavesYModelosProveedores(keys, modelos) {
    if (keys && typeof keys === 'object') {
        configProveedores.keys = Object.assign({}, configProveedores.keys, keys);
    }
    if (modelos && typeof modelos === 'object') {
        configProveedores.modelos = Object.assign({}, configProveedores.modelos, modelos);
    }
}

async function _priorizarApiKeysJsonDedicado() {
    if (typeof eel === 'undefined' || typeof eel.cargar_api_keys_json !== 'function') return;
    try {
        const apiData = await eel.cargar_api_keys_json()();
        if (!apiData || typeof apiData !== 'object') return;
        if (apiData.proveedorActivo) configProveedores.proveedorActivo = apiData.proveedorActivo;
        _fusionarClavesYModelosProveedores(apiData.keys, apiData.modelos);
    } catch (eApi) { /* silencioso */ }
}

async function _restaurarProveedoresCloudIA(ajustes) {
    if (typeof configProveedores === 'undefined') return;
    if (ajustes?.ia_proveedor_activo) configProveedores.proveedorActivo = ajustes.ia_proveedor_activo;
    _fusionarClavesYModelosProveedores(ajustes?.ia_cloud_keys, ajustes?.ia_cloud_modelos);
    // Priorizar api_keys.json dedicado si existe
    await _priorizarApiKeysJsonDedicado();
}

function _restaurarProveedorYModoSalidaIA(ajustes) {
    if (typeof cambiarProveedorIA === 'function') {
        cambiarProveedorIA(ajustes?.ia_proveedor_activo || 'ollama');
    }
    const iaLeerBloque = ajustes?.ia_leer_bloque_clic ?? true;
    safeCheck('chk-ia-leer-bloque', iaLeerBloque);
    safeCheck('chk-ia-leer-bloque-config', iaLeerBloque);

    const modoSalidaRestaurado = ajustes?.ia_modo_salida || 'trazabilidad';
    safeUI('sel-ia-modo-salida', modoSalidaRestaurado);
    safeUI('sel-ia-modo-salida-config', modoSalidaRestaurado);
    if (typeof cambiarModoSalidaIA === 'function') {
        cambiarModoSalidaIA(modoSalidaRestaurado);
    }
}

function _restaurarFuentesIAPrincipales(ajustes) {
    // Restaurar estado de la pestaña Fuentes de LiraAI
    const fuentePdf = ajustes?.ia_fuente_pdf ?? true;
    const fuenteSubs = ajustes?.ia_fuente_subrayados ?? false;
    const fuenteNotas = ajustes?.ia_fuente_notas ?? false;
    safeCheck('chk-ia-fuente-pdf', fuentePdf);
    safeCheck('chk-ia-fuente-subrayados', fuenteSubs);
    safeCheck('chk-ia-fuente-notas', fuenteNotas);
    safeUI('sel-ia-sub-alcance', ajustes?.ia_sub_alcance || "libro_actual");
    safeUI('sel-ia-notas-alcance', ajustes?.ia_notas_alcance || "libro_actual");
    safeCheck('chk-ia-sub-amarillo', ajustes?.ia_sub_amarillo ?? true);
    safeCheck('chk-ia-sub-verde', ajustes?.ia_sub_verde ?? true);
}

function _restaurarFuentesIAAlcance(ajustes) {
    safeCheck('chk-ia-sub-cian', ajustes?.ia_sub_cian ?? true);
    safeCheck('chk-ia-sub-magenta', ajustes?.ia_sub_magenta ?? true);
    safeCheck('chk-ia-sub-dorado', ajustes?.ia_sub_dorado ?? true);
    safeCheck('chk-ia-sub-rojo', ajustes?.ia_sub_rojo ?? true);
    safeUI('txt-ia-sub-paginas', ajustes?.ia_sub_paginas || "");
    safeUI('txt-ia-notas-paginas', ajustes?.ia_notas_paginas || "");
    safeUI('txt-ia-notas-clasif', ajustes?.ia_notas_clasif || "");

    const fuenteSubs = ajustes?.ia_fuente_subrayados ?? false;
    const fuenteNotas = ajustes?.ia_fuente_notas ?? false;
    if (typeof toggleOpcionesSubrayadosUI === 'function') toggleOpcionesSubrayadosUI(fuenteSubs);
    if (typeof toggleOpcionesNotasUI === 'function') toggleOpcionesNotasUI(fuenteNotas);
    if (typeof actualizarEstadoFuentesUI === 'function') actualizarEstadoFuentesUI();
}

function _programarTutorialInicial() {
    if (!window.tutorialCompletado) {
        setTimeout(() => {
            if (!window.tutorialCompletado) {
                if (typeof window.mostrarSelectorIdiomaInicial === 'function') {
                    window.mostrarSelectorIdiomaInicial();
                } else if (typeof abrirTutorial === 'function') {
                    abrirTutorial(0, { auto: true });
                }
            }
        }, 1200);
    }
}

function _registrarZoomRuedaInicial() {
    let boxTexto = document.getElementById('texto-lectura');
    boxTexto.style.fontSize = tamanoLetraActual + "px";

    // Listeners estructurales para Zoom táctil/rueda
    boxTexto.addEventListener('wheel', function (e) {
        if (e.ctrlKey) {
            e.preventDefault();
            tamanoLetraActual += (e.deltaY < 0 ? 2 : -2);
            if (tamanoLetraActual < 10) tamanoLetraActual = 10;
            if (tamanoLetraActual > 60) tamanoLetraActual = 60;
            boxTexto.style.fontSize = tamanoLetraActual + "px";
        }
    }, { passive: false });

    let visorContainer = document.getElementById('visor-container');
    visorContainer.addEventListener('wheel', function (e) {
        if (e.ctrlKey) {
            e.preventDefault();
            const nuevoZoomPct = Math.max(50, Math.min(250, Math.round((nivelZoomPDF * 100) + (e.deltaY < 0 ? 10 : -10))));
            if (typeof aplicarZoomDinamico === 'function') {
                aplicarZoomDinamico(nuevoZoomPct);
            } else {
                nivelZoomPDF = nuevoZoomPct / 100;
                if (datosPagina) {
                    canvas.style.width = (datosPagina.ancho_img * nivelZoomPDF) + "px";
                    canvas.style.height = (datosPagina.alto_img * nivelZoomPDF) + "px";
                }
            }
            if (typeof window.sincronizarCapaTextoSoloLectura === 'function') {
                window.sincronizarCapaTextoSoloLectura();
            }
        } else if (e.altKey) {
            e.preventDefault();
            visorContainer.scrollLeft += e.deltaY;
        }
    }, { passive: false });
}
