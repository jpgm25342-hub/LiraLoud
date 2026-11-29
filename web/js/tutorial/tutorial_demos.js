// ============================================================================
// 🎭 DEMOS INTERACTIVAS DEL TUTORIAL: VOCES, TEATRO, DICCIONARIO Y VISOR CANVAS
// ============================================================================

function _crearLienzoPaginaDemoTutorial({
    ancho = 800,
    alto = 1100,
    headerHeight = 48,
    headerBg = '#f8fafc',
    headerInset = 2,
    dividerY = 50,
    titulo = '',
    tituloY = 31,
    tituloFont = 'bold 13px system-ui, -apple-system, sans-serif',
    tituloColor = '#64748b',
    subtitulo = ''
} = {}) {
    const offCanvas = document.createElement('canvas');
    offCanvas.width = ancho;
    offCanvas.height = alto;
    const offCtx = offCanvas.getContext('2d');

    offCtx.fillStyle = '#ffffff';
    offCtx.fillRect(0, 0, ancho, alto);

    offCtx.strokeStyle = '#cbd5e1';
    offCtx.lineWidth = 2;
    offCtx.strokeRect(2, 2, ancho - 4, alto - 4);

    offCtx.fillStyle = headerBg;
    offCtx.fillRect(headerInset, headerInset, ancho - (headerInset * 2), headerHeight);
    if (dividerY) {
        offCtx.strokeStyle = '#e2e8f0';
        offCtx.beginPath();
        offCtx.moveTo(headerInset, dividerY);
        offCtx.lineTo(ancho - headerInset, dividerY);
        offCtx.stroke();
    }

    if (titulo) {
        offCtx.fillStyle = tituloColor;
        offCtx.font = tituloFont;
        offCtx.fillText(titulo, 40, tituloY);
    }
    if (subtitulo) {
        offCtx.fillStyle = '#0284c7';
        offCtx.font = 'bold 15px system-ui, -apple-system, sans-serif';
        offCtx.fillText(subtitulo, 60, 95);
    }
    return { offCanvas, offCtx };
}

const _EDGE_FALLBACKS_TEATRO_TOUR = {
    es: ['es-MX-DaliaNeural', 'es-ES-AlvaroNeural', 'es-CL-LorenzoNeural'],
    en: ['en-US-JennyNeural', 'en-US-GuyNeural'],
    fr: ['fr-FR-DeniseNeural', 'fr-FR-HenriNeural'],
    pt: ['pt-BR-FranciscaNeural', 'pt-BR-AntonioNeural'],
    de: ['de-DE-KatjaNeural', 'de-DE-ConradNeural'],
    zh: ['zh-CN-XiaoxiaoNeural', 'zh-CN-YunxiNeural'],
    ru: ['ru-RU-SvetlanaNeural', 'ru-RU-DmitryNeural'],
    ar: ['ar-SA-ZariyahNeural', 'ar-SA-HamedNeural'],
    hi: ['hi-IN-SwaraNeural', 'hi-IN-MadhurNeural'],
    bn: ['bn-IN-TanishaaNeural', 'bn-IN-BashkarNeural']
};

function _esVozEdgeTutorial(v) {
    const low = String(v || '').toLowerCase();
    return low.includes('neural') && !low.includes('kokoro') && !low.includes('pocket');
}

function _esVozPiperTutorial(v) {
    const low = String(v || '').toLowerCase();
    return low.endsWith('.onnx') && !low.includes('kokoro') && !low.includes('pocket');
}

function _esVozRapidaTutorial(v) {
    return _esVozEdgeTutorial(v) || _esVozPiperTutorial(v);
}

function _extraerVocesRapidasDeSelect(selEl) {
    if (!selEl) return [];
    const vals = Array.from(selEl.options).map(o => o.value).filter(Boolean);
    const edges = vals.filter(_esVozEdgeTutorial);
    return edges.length > 0 ? edges : vals.filter(_esVozPiperTutorial);
}

function _asegurarOpcionVozTeatroUI(selVoz, vozPersonaje, vozNarrador) {
    if (!selVoz || !vozPersonaje) return;
    if (!Array.from(selVoz.options).some(o => o.value === vozPersonaje)) {
        const opt = document.createElement('option');
        opt.value = vozPersonaje;
        opt.textContent = `🌐 ${vozPersonaje}`;
        selVoz.appendChild(opt);
    }
    if (!_esVozRapidaTutorial(selVoz.value) || selVoz.value === vozNarrador) {
        selVoz.value = vozPersonaje;
    }
}

function _seleccionarIdiomaSelectTeatroTutorial(langIso) {
    const selIdioma = document.getElementById('select-idioma-teatro');
    if (selIdioma) {
        if (selIdioma.options.length === 0 && typeof cargarIdiomasTeatro === 'function') cargarIdiomasTeatro();
        if (Array.from(selIdioma.options).some(o => o.value === langIso)) selIdioma.value = langIso;
    }
    if (typeof filtrarVocesTeatroClon === 'function') filtrarVocesTeatroClon();
}

function _elegirVozPersonajeDistinta(poolCombinado, fallbackPar, vozNarrador, langIso) {
    return poolCombinado.find(v => v !== vozNarrador && v.toLowerCase().startsWith(langIso))
        || poolCombinado.find(v => v !== vozNarrador)
        || fallbackPar.find(v => v !== vozNarrador)
        || vozNarrador;
}

function obtenerParVocesTeatroTutorial(langIso = 'es') {
    _seleccionarIdiomaSelectTeatroTutorial(langIso);
    const selVoz = document.getElementById('select-voz-teatro');
    const selLive = document.getElementById('selector-voz-live') || document.getElementById('modal-voz');
    const fallbackPar = _EDGE_FALLBACKS_TEATRO_TOUR[langIso] || _EDGE_FALLBACKS_TEATRO_TOUR.es;

    const poolCombinado = [...new Set([..._extraerVocesRapidasDeSelect(selVoz), ..._extraerVocesRapidasDeSelect(selLive), ...fallbackPar])];
    const vozBaseRaw = selLive?.value || '';
    const vozNarrador = _esVozRapidaTutorial(vozBaseRaw) ? vozBaseRaw : (poolCombinado[0] || fallbackPar[0]);
    const vozPersonaje = _elegirVozPersonajeDistinta(poolCombinado, fallbackPar, vozNarrador, langIso);

    _asegurarOpcionVozTeatroUI(selVoz, vozPersonaje, vozNarrador);
    return { vozNarrador: vozNarrador || vozPersonaje, vozPersonaje: vozPersonaje || vozNarrador };
}

function _asegurarEstructuraObraTeatroTutorial() {
    if (typeof dbTeatro === 'undefined' || !dbTeatro) window.dbTeatro = {};
    if (typeof obraActualTeatro === 'undefined' || !obraActualTeatro) {
        window.obraActualTeatro = Object.keys(dbTeatro)[0] || 'General';
        obraActualTeatro = window.obraActualTeatro;
    }
    if (!dbTeatro[obraActualTeatro]) dbTeatro[obraActualTeatro] = { active: true, actors: {} };
    dbTeatro[obraActualTeatro].active = true;
    dbTeatro[obraActualTeatro].actors = dbTeatro[obraActualTeatro].actors || {};
    return dbTeatro[obraActualTeatro].actors;
}

function _limpiarDuplicadosActoresTutorial(actorsObj, cfg, eliminarActorEjemplo) {
    const norm = (s) => s.replace(/[:.,;]/g, '').trim().toLowerCase();
    const preNorm = norm(cfg.actorPreRegistrado);
    const ejNorm = norm(cfg.actorEjemplo);
    for (const k of Object.keys(actorsObj)) {
        const kNorm = norm(k);
        if (kNorm === preNorm && k !== cfg.actorPreRegistrado) delete actorsObj[k];
        if (kNorm === ejNorm && (eliminarActorEjemplo || k !== cfg.actorEjemplo)) delete actorsObj[k];
    }
}

function _configurarActorEjemploTutorial(actorsObj, cfg, vozNarrador, vozPersonaje, incluirActorEjemplo, eliminarActorEjemplo) {
    if (eliminarActorEjemplo) { delete actorsObj[cfg.actorEjemplo]; return; }
    if (!incluirActorEjemplo) return;

    const selVoz = document.getElementById('select-voz-teatro');
    const vozElegida = (selVoz?.value && selVoz.value !== vozNarrador && _esVozRapidaTutorial(selVoz.value))
        ? selVoz.value
        : (vozPersonaje || vozNarrador);
    if (selVoz && vozElegida) selVoz.value = vozElegida;
    if (vozElegida) actorsObj[cfg.actorEjemplo] = { voz: vozElegida, on: true };
}

function asegurarEstadoTeatroTutorial(incluirActorEjemplo = true, eliminarActorEjemplo = false) {
    try {
        const langIso = detectarIdiomaTutorialActivo();
        const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;
        const { vozNarrador, vozPersonaje } = obtenerParVocesTeatroTutorial(langIso);

        const actorsObj = _asegurarEstructuraObraTeatroTutorial();
        _limpiarDuplicadosActoresTutorial(actorsObj, cfg, eliminarActorEjemplo);
        if (vozNarrador) actorsObj[cfg.actorPreRegistrado] = { voz: vozNarrador, on: true };
        _configurarActorEjemploTutorial(actorsObj, cfg, vozNarrador, vozPersonaje, incluirActorEjemplo, eliminarActorEjemplo);

        const chkGlobal = document.getElementById('chk-teatro-global');
        if (chkGlobal) chkGlobal.checked = true;
        if (typeof renderizarSidebarTeatro === 'function') renderizarSidebarTeatro();
        if (typeof renderizarActores === 'function') renderizarActores();
        if (typeof eel !== 'undefined' && typeof eel.guardar_diccionario_teatro === 'function') eel.guardar_diccionario_teatro(dbTeatro)();
        if (typeof eel !== 'undefined' && typeof eel.limpiar_pasteleria === 'function') eel.limpiar_pasteleria()();
    } catch (e) {
        console.warn("⚠️ Error sincronizando estado de Modo Teatro en tutorial:", e);
    }
}

function _debeEliminarClaveDiccionarioTour(sec, k, objetivo, forzar) {
    if (!objetivo) return false;
    if (k.toLowerCase() !== objetivo.toLowerCase()) return false;
    return sec !== seccionActual || k !== objetivo || forzar;
}

function _limpiarDuplicadosDiccionarioTutorial(cfg, eliminarEjemplo) {
    for (const sec in dbDiccionario) {
        const termsObj = dbDiccionario[sec]?.terms;
        if (!termsObj) continue;
        for (const k of Object.keys(termsObj)) {
            if (_debeEliminarClaveDiccionarioTour(sec, k, cfg.siglaEjemplo, eliminarEjemplo)
                || _debeEliminarClaveDiccionarioTour(sec, k, cfg.siglaExtra, false)) {
                delete termsObj[k];
            }
        }
    }
}

function _persistirDiccionarioTutorial() {
    if (typeof renderizarTerminos === 'function') renderizarTerminos();
    if (typeof eel !== 'undefined' && typeof eel.guardar_diccionario === 'function') eel.guardar_diccionario(dbDiccionario)();
    if (typeof eel !== 'undefined' && typeof eel.limpiar_pasteleria === 'function') eel.limpiar_pasteleria()();
}

function asegurarEstadoDiccionarioTutorial(activarEjemplo = true, eliminarEjemplo = false) {
    try {
        if (typeof dbDiccionario === 'undefined' || !dbDiccionario) return;
        const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_ABREVIATURAS_POR_IDIOMA.es;

        if (!seccionActual) seccionActual = Object.keys(dbDiccionario)[0] || 'GENERAL';
        if (!dbDiccionario[seccionActual]) dbDiccionario[seccionActual] = { active: true, terms: {} };
        dbDiccionario[seccionActual].active = true;
        dbDiccionario[seccionActual].terms = dbDiccionario[seccionActual].terms || {};

        _limpiarDuplicadosDiccionarioTutorial(cfg, eliminarEjemplo);

        const terms = dbDiccionario[seccionActual].terms;
        if (cfg.siglaExtra && cfg.significadoExtra) terms[cfg.siglaExtra] = { val: cfg.significadoExtra, on: true };
        if (cfg.siglaEjemplo && cfg.significadoEjemplo) {
            if (eliminarEjemplo) delete terms[cfg.siglaEjemplo];
            else terms[cfg.siglaEjemplo] = { val: cfg.significadoEjemplo, on: Boolean(activarEjemplo) };
        }
        _persistirDiccionarioTutorial();
    } catch (e) {
        console.warn("⚠️ Error sincronizando estado de diccionario en tutorial:", e);
    }
}

function configurarOracionDemoAbreviaturas(expandirEjemplo = true) {
    try {
        const langIso = detectarIdiomaTutorialActivo();
        const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
        if (!datosPagina || !datosPagina.oraciones || !datosPagina.oraciones[0] || !datosPagina.palabras) return;

        const palsMapeadas = [];
        datosPagina.palabras.forEach(pObj => {
            const limpio = pObj.texto.replace(/[.,;:]/g, '').toLowerCase();
            if (cfg.siglaExtra && limpio === cfg.siglaExtra.toLowerCase()) {
                const n = cfg.significadoExtra.trim().split(/\s+/).length;
                for (let k = 0; k < n; k++) palsMapeadas.push(pObj);
            } else if (expandirEjemplo && cfg.siglaEjemplo && limpio === cfg.siglaEjemplo.toLowerCase()) {
                const n = cfg.significadoEjemplo.trim().split(/\s+/).length;
                for (let k = 0; k < n; k++) palsMapeadas.push(pObj);
            } else {
                palsMapeadas.push(pObj);
            }
        });

        datosPagina.oraciones[0].texto = cfg.texto;
        datosPagina.oraciones[0].palabras = palsMapeadas;
    } catch (e) {
        console.warn("⚠️ Error mapeando oración demo de abreviaturas:", e);
    }
}


function cargarTextoDemoEnVisor(textoOpcional = null, tituloOpcional = null, subtituloOpcional = null) {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = CALIBRACION_POR_IDIOMA[langIso] || CALIBRACION_POR_IDIOMA.es;
    const texto = textoOpcional || cfg.texto;

    const { offCanvas, offCtx } = _crearLienzoPaginaDemoTutorial({
        titulo: tituloOpcional || cfg.tituloDoc,
        subtitulo: subtituloOpcional || cfg.subtituloDoc
    });

    // 5. Configurar tipografía del texto principal
    const fontTexto = '18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    offCtx.font = fontTexto;
    offCtx.textBaseline = 'alphabetic';

    let palabras = [];
    let curX = 60;
    let curY = 165; // Margen vertical amplio respecto al subtítulo (70px)
    const maxLineX = 720;
    const lineHeight = 40;

    const palabrasRaw = texto.split(/\s+/).filter(Boolean);
    const spaceWidth = Math.round(offCtx.measureText(" ").width);

    palabrasRaw.forEach((p) => {
        const wordMetrics = offCtx.measureText(p);
        const wordWidth = Math.max(20, Math.round(wordMetrics.width));

        if (curX + wordWidth > maxLineX) {
            curX = 60;
            curY += lineHeight;
        }

        // Pintar cada palabra directamente en el lienzo en curX, curY
        offCtx.fillStyle = '#0f172a';
        offCtx.font = fontTexto;
        offCtx.fillText(p, curX, curY);

        // Bbox que coincide exactamente con los píxeles donde fue dibujada
        const palObj = {
            texto: p,
            bbox: [curX, curY - 19, curX + wordWidth, curY + 5]
        };
        palabras.push(palObj);

        curX += wordWidth + spaceWidth;
    });

    // Dividir en oraciones naturales para sincronización precisa con el motor de audio
    const idxPunto = palabras.findIndex(p => p.texto.includes('.'));
    let oraciones = [];

    if (idxPunto !== -1 && idxPunto < palabras.length - 1) {
        const palsOracion1 = palabras.slice(0, idxPunto + 1);
        const palsOracion2 = palabras.slice(idxPunto + 1);
        const txtOracion1 = palsOracion1.map(p => p.texto).join(" ");
        const txtOracion2 = palsOracion2.map(p => p.texto).join(" ");

        const rectOracion1 = [
            Math.min(...palsOracion1.map(p => p.bbox[0])),
            Math.min(...palsOracion1.map(p => p.bbox[1])),
            Math.max(...palsOracion1.map(p => p.bbox[2])),
            Math.max(...palsOracion1.map(p => p.bbox[3]))
        ];
        const rectOracion2 = [
            Math.min(...palsOracion2.map(p => p.bbox[0])),
            Math.min(...palsOracion2.map(p => p.bbox[1])),
            Math.max(...palsOracion2.map(p => p.bbox[2])),
            Math.max(...palsOracion2.map(p => p.bbox[3]))
        ];

        oraciones = [
            { texto: txtOracion1, rects: [rectOracion1], indice_global: 0, palabras: palsOracion1 },
            { texto: txtOracion2, rects: [rectOracion2], indice_global: 1, palabras: palsOracion2 }
        ];
    } else {
        oraciones = [{
            texto: texto,
            rects: [[60, 140, 740, curY + 15]],
            indice_global: 0,
            palabras: palabras
        }];
    }

    let imgData = offCanvas.toDataURL('image/png');

    datosPagina = {
        ancho_img: 800,
        alto_img: 1100,
        ancho_pagina_pdf: 800,
        alto_pagina_pdf: 1100,
        factor_zoom: 1.0,
        palabras: palabras,
        lineas: [{ palabras: palabras }],
        oraciones: oraciones,
        imagen: imgData
    };

    cortesV = [];
    limitesH = { "0": [0, 1100] };
    zonasExcluidas = [];
    if (typeof dibujar === 'function') dibujar();
}

const _CJK_DEMO_RE = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

function _tokenizarTextoConCJKDemo(ctx, texto, maxWidth) {
    const tokens = [];
    for (const parte of String(texto || '').split(/\s+/).filter(Boolean)) {
        if (_CJK_DEMO_RE.test(parte) && ctx.measureText(parte).width > maxWidth) {
            for (const ch of Array.from(parte)) tokens.push({ t: ch, cjk: true });
        } else {
            tokens.push({ t: parte, cjk: false });
        }
    }
    return tokens;
}

function _pintarBloqueTokensDemo(ctx, texto, opts, todasPalabras) {
    const pals = [];
    let curX = opts.x0;
    let curY = opts.y0;
    for (const { t: p, cjk } of _tokenizarTextoConCJKDemo(ctx, texto, opts.x1 - opts.x0)) {
        const w = cjk ? Math.max(6, Math.round(ctx.measureText(p).width)) : Math.max(14, Math.round(ctx.measureText(p).width));
        if (curX + w > opts.x1) { curX = opts.x0; curY += opts.lineHeight; }
        ctx.fillText(p, curX, curY);
        const objPal = { texto: p, bbox: [curX, curY - opts.topPad, curX + w, curY + opts.botPad] };
        todasPalabras.push(objPal);
        pals.push(objPal);
        curX += w + (cjk ? 1 : opts.gap);
    }
    return pals;
}

function _dibujarColumnaPaso4(ctx, titulo, texto, colX0, colX1, todasPalabras) {
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(titulo, colX0, 100);
    ctx.fillStyle = '#0f172a';
    ctx.font = '14px system-ui, sans-serif';
    const palsCol = _pintarBloqueTokensDemo(ctx, texto, { x0: colX0, x1: colX1, y0: 128, lineHeight: 24, topPad: 14, botPad: 5, gap: 6 }, todasPalabras);
    const minY = palsCol.length > 0 ? Math.min(...palsCol.map(w => w.bbox[1])) : 110;
    const maxY = palsCol.length > 0 ? Math.max(...palsCol.map(w => w.bbox[3])) : 420;
    return { pals: palsCol, rect: [colX0 - 4, minY - 4, colX1 + 4, maxY + 4] };
}

function _aplicarLimitesFasePaso4(fase) {
    const mapaFases = {
        columnas: { v: [], h: { "0": [0, 1100] } },
        horizontales: { v: [275, 525], h: { "0": [0, 1100], "1": [0, 1100], "2": [0, 1100] } },
        excluir: { v: [275, 525], h: { "0": [75, 990], "1": [75, 990], "2": [75, 990] } }
    };
    const cfgFase = mapaFases[fase];
    if (cfgFase) {
        cortesV = [...cfgFase.v];
        limitesH = JSON.parse(JSON.stringify(cfgFase.h));
    }
    if (fase !== 'excluir') zonasExcluidas = [];
}

function cargarDemoPaso4Limites(fase = 'columnas') {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_PASO4_POR_IDIOMA[langIso] || DEMO_PASO4_POR_IDIOMA.es;

    const { offCanvas, offCtx: ctx } = _crearLienzoPaginaDemoTutorial({
        headerHeight: 55,
        headerInset: 4,
        dividerY: 60,
        titulo: cfg.encabezado,
        tituloY: 36,
        tituloFont: 'bold 13px system-ui, sans-serif'
    });

    ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(275, 75); ctx.lineTo(275, 975); ctx.moveTo(525, 75); ctx.lineTo(525, 975); ctx.stroke();

    const todasPalabras = [];
    cfg.encabezado.split(/\s+/).forEach((p, idx) => {
        todasPalabras.push({ texto: p, bbox: [40 + (idx * 55), 20, 90 + (idx * 55), 45] });
    });

    const col1 = _dibujarColumnaPaso4(ctx, cfg.col1Titulo, cfg.col1Texto, 40, 260, todasPalabras);
    const col2 = _dibujarColumnaPaso4(ctx, cfg.col2Titulo, cfg.col2Texto, 290, 510, todasPalabras);
    const col3 = _dibujarColumnaPaso4(ctx, cfg.col3Titulo, cfg.col3Texto, 540, 760, todasPalabras);

    ctx.fillStyle = '#fffbeb'; ctx.fillRect(538, 430, 222, 95);
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.5; ctx.strokeRect(538, 430, 222, 95);
    ctx.fillStyle = '#b45309'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillText("📢 " + cfg.anuncioTitulo, 546, 452);
    ctx.fillStyle = '#78350f'; ctx.font = '12px system-ui, sans-serif';
    _pintarBloqueTokensDemo(ctx, cfg.anuncioTexto, { x0: 546, x1: 750, y0: 474, lineHeight: 20, topPad: 12, botPad: 4, gap: 5 }, todasPalabras);

    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(4, 1000); ctx.lineTo(796, 1000); ctx.stroke();
    ctx.fillStyle = '#94a3b8'; ctx.font = 'italic 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(cfg.pieTexto, 400, 1032);
    ctx.textAlign = 'start';
    cfg.pieTexto.split(/\s+/).forEach((p, idx) => {
        todasPalabras.push({ texto: p, bbox: [320 + (idx * 40), 1018, 355 + (idx * 40), 1042] });
    });

    datosPagina = {
        ancho_img: 800, alto_img: 1100, ancho_pagina_pdf: 800, alto_pagina_pdf: 1100, factor_zoom: 1.0,
        palabras: todasPalabras, lineas: [{ palabras: todasPalabras }],
        oraciones: [
            { texto: cfg.col1Texto, rects: [col1.rect], indice_global: 0, palabras: col1.pals },
            { texto: cfg.col2Texto, rects: [col2.rect], indice_global: 1, palabras: col2.pals },
            { texto: cfg.col3Texto, rects: [col3.rect], indice_global: 2, palabras: col3.pals }
        ],
        imagen: offCanvas.toDataURL('image/png')
    };

    _aplicarLimitesFasePaso4(fase);
    if (typeof dibujar === 'function') dibujar();
}

function cargarDemoAbreviaturas() {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_ABREVIATURAS_POR_IDIOMA[langIso] || DEMO_ABREVIATURAS_POR_IDIOMA.es;
    cargarTextoDemoEnVisor(cfg.texto);
}

function cargarDemoTeatro() {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_TEATRO_POR_IDIOMA[langIso] || DEMO_TEATRO_POR_IDIOMA.es;

    const { offCanvas, offCtx } = _crearLienzoPaginaDemoTutorial({
        titulo: cfg.tituloDoc,
        subtitulo: cfg.subtituloDoc
    });

    const fontNormal = '18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const fontActor = 'bold 18px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    const coloresActores = ['#5b4db8', '#0284c7', '#059669'];

    let palabrasTodas = [];
    let oraciones = [];
    let curY = 175;
    const maxLineX = 720;
    const lineHeight = 38;

    cfg.lineas.forEach((lin, lIdx) => {
        let curX = 60;
        let linPalabras = [];
        const tokens = lin.split(/\s+/).filter(Boolean);
        const startY = curY - 22;

        tokens.forEach((p, pIdx) => {
            const esNombreActor = pIdx === 0 && p.endsWith(':');
            offCtx.font = esNombreActor ? fontActor : fontNormal;
            offCtx.fillStyle = esNombreActor ? (coloresActores[lIdx % coloresActores.length]) : '#0f172a';

            const wordMetrics = offCtx.measureText(p);
            const wordWidth = Math.max(20, Math.round(wordMetrics.width));
            const spaceWidth = Math.round(offCtx.measureText(" ").width);

            if (curX + wordWidth > maxLineX) {
                curX = 60;
                curY += lineHeight;
            }

            offCtx.fillText(p, curX, curY);

            const objPal = {
                texto: p,
                bbox: [curX, curY - 19, curX + wordWidth, curY + 5]
            };
            palabrasTodas.push(objPal);
            linPalabras.push(objPal);

            curX += wordWidth + spaceWidth;
        });

        // En Modo Teatro, Python elimina el prefijo "Personaje:" antes de sintetizar el audio,
        // por lo que las palabras habladas para el Karaoke corresponden al diálogo (sin el token 0).
        const palabrasDialogo = linPalabras.length > 1 ? linPalabras.slice(1) : linPalabras;

        oraciones.push({
            texto: lin,
            rects: [[56, startY, 740, curY + 10]],
            indice_global: lIdx,
            palabras: palabrasDialogo
        });

        curY += 68;
    });

    const imgData = offCanvas.toDataURL('image/png');

    datosPagina = {
        ancho_img: 800,
        alto_img: 1100,
        ancho_pagina_pdf: 800,
        alto_pagina_pdf: 1100,
        factor_zoom: 1.0,
        palabras: palabrasTodas,
        lineas: [{ palabras: palabrasTodas }],
        oraciones: oraciones,
        imagen: imgData
    };

    cortesV = [];
    limitesH = { "0": [0, 1100] };
    zonasExcluidas = [];

    if (typeof dibujar === 'function') dibujar();
}



window.obtenerParVocesTeatroTutorial = obtenerParVocesTeatroTutorial;
window.asegurarEstadoTeatroTutorial = asegurarEstadoTeatroTutorial;
window.asegurarEstadoDiccionarioTutorial = asegurarEstadoDiccionarioTutorial;
window.configurarOracionDemoAbreviaturas = configurarOracionDemoAbreviaturas;
window.cargarTextoDemoEnVisor = cargarTextoDemoEnVisor;
window.cargarDemoPaso4Limites = cargarDemoPaso4Limites;
window.cargarDemoAbreviaturas = cargarDemoAbreviaturas;
window.cargarDemoTeatro = cargarDemoTeatro;
