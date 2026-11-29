/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

// ============================================================================
// TUTORIAL — GENERADORES DE DEMO Y MOCKS DE EEL
// ============================================================================

let demoSubrayadoAzulHecho = false;
let demoSubrayadoRosaHecho = false;
let demoCapturaHecha = false;
let origObtenerSubrayados = null;
let origObtenerCapturas = null;
let origNotasListar = null;

function activarMocksTutorialExtraccion() {
    if (typeof eel === 'undefined') window.eel = {};
    if (!origObtenerSubrayados && window.eel.obtener_todos_subrayados) {
        origObtenerSubrayados = window.eel.obtener_todos_subrayados;
    }
    if (!origObtenerCapturas && window.eel.obtener_capturas_libro) {
        origObtenerCapturas = window.eel.obtener_capturas_libro;
    }
    if (!origNotasListar && window.eel.notas_listar) {
        origNotasListar = window.eel.notas_listar;
    }

    window.eel.obtener_todos_subrayados = (ruta) => () => Promise.resolve({
        success: true,
        subrayados: window.demoSubrayadosTutorial || []
    });

    window.eel.obtener_capturas_libro = (ruta) => () => Promise.resolve({
        success: true,
        capturas: window.demoCapturasTutorial || []
    });

    window.eel.notas_listar = (libro, pag, clasif, q) => () => Promise.resolve({
        success: true,
        notas: window.notasLista || []
    });
}

function desactivarMocksTutorialExtraccion() {
    if (origObtenerSubrayados && window.eel) {
        window.eel.obtener_todos_subrayados = origObtenerSubrayados;
        origObtenerSubrayados = null;
    }
    if (origObtenerCapturas && window.eel) {
        window.eel.obtener_capturas_libro = origObtenerCapturas;
        origObtenerCapturas = null;
    }
    if (origNotasListar && window.eel) {
        window.eel.notas_listar = origNotasListar;
        origNotasListar = null;
    }
}

function generarMiniaturaDiagramaDemo() {
    const mini = document.createElement('canvas');
    mini.width = 400;
    mini.height = 140;
    const mctx = mini.getContext('2d');
    mctx.fillStyle = '#f8fafc';
    mctx.fillRect(0, 0, 400, 140);
    mctx.strokeStyle = '#0284c7';
    mctx.lineWidth = 2;
    mctx.strokeRect(1, 1, 398, 138);

    mctx.fillStyle = '#0284c7';
    mctx.font = 'bold 12px system-ui, sans-serif';
    mctx.fillText("Flujo de Aprendizaje", 18, 24);

    const boxes = ["1. Lectura", "2. Análisis", "3. Retención"];
    boxes.forEach((b, i) => {
        const bx = 16 + i * 128;
        mctx.fillStyle = '#ffffff';
        mctx.strokeStyle = '#cbd5e1';
        mctx.lineWidth = 1.2;
        mctx.fillRect(bx, 42, 110, 52);
        mctx.strokeRect(bx, 42, 110, 52);
        mctx.fillStyle = '#0f172a';
        mctx.font = 'bold 11px system-ui, sans-serif';
        mctx.fillText(b, bx + 16, 72);
        if (i < 2) {
            mctx.fillStyle = '#0284c7';
            mctx.font = 'bold 14px system-ui, sans-serif';
            mctx.fillText('➔', bx + 114, 72);
        }
    });
    return mini.toDataURL('image/png');
}
window.generarMiniaturaDiagramaDemo = generarMiniaturaDiagramaDemo;

function cargarDemoExtraccion(subAzul = false, subRosa = false) {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = 800;
    offCanvas.height = 1100;
    const ctx = offCanvas.getContext('2d');

    // 1. Fondo blanco nítido
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 800, 1100);

    // 2. Borde exterior
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 796, 1096);

    // 3. Encabezado superior
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, 2, 796, 48);
    ctx.strokeStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(2, 50);
    ctx.lineTo(798, 50);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(cfg.tituloDoc, 40, 31);

    // 4. Subtítulo
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(cfg.subtituloDoc, 60, 95);

    // 5. Oraciones
    const fontTexto = '17px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.font = fontTexto;
    ctx.textBaseline = 'alphabetic';

    const yOracion1 = 160;
    const wOracion1 = Math.round(ctx.measureText(cfg.oracion1).width);
    if (subAzul) {
        ctx.fillStyle = 'rgba(0, 255, 255, 0.42)';
        ctx.fillRect(55, yOracion1 - 22, Math.min(680, wOracion1 + 10), 32);
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillText(cfg.oracion1, 60, yOracion1);

    const yOracion2 = 230;
    const wOracion2 = Math.round(ctx.measureText(cfg.oracion2).width);
    if (subRosa) {
        ctx.fillStyle = 'rgba(255, 0, 255, 0.35)';
        ctx.fillRect(55, yOracion2 - 22, Math.min(680, wOracion2 + 10), 32);
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillText(cfg.oracion2, 60, yOracion2);

    // 6. Recuadro del Diagrama Conceptual (x=60, y=300, w=680, h=230)
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(60, 300, 680, 230, 10);
    } else {
        ctx.rect(60, 300, 680, 230);
    }
    ctx.fill();
    ctx.stroke();

    // Cabecera interna del diagrama
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(60, 300, 680, 42, [10, 10, 0, 0]);
    } else {
        ctx.rect(60, 300, 680, 42);
    }
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.stroke();

    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(cfg.diagramaTitulo, 80, 326);

    // 3 cajas esquemáticas
    const cajas = [cfg.diagramaPaso1, cfg.diagramaPaso2, cfg.diagramaPaso3];
    const iconos = ['📖', '💡', '🧠'];
    cajas.forEach((cTxt, idx) => {
        const bx = 90 + idx * 210;
        const by = 365;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, 160, 95, 8);
        } else {
            ctx.rect(bx, by, 160, 95);
        }
        ctx.fill();
        ctx.stroke();

        ctx.font = '24px system-ui, sans-serif';
        ctx.fillText(iconos[idx], bx + 65, by + 40);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(cTxt, bx + 35, by + 75);

        if (idx < 2) {
            ctx.fillStyle = '#0284c7';
            ctx.font = 'bold 20px system-ui, sans-serif';
            ctx.fillText('➔', bx + 175, by + 55);
        }
    });

    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 12px system-ui, sans-serif';
    ctx.fillText(cfg.diagramaSub, 80, 505);

    const palabras = [];
    const separarPalabras = (txt, startY) => {
        let curX = 60;
        txt.split(/\s+/).forEach(w => {
            const wWidth = Math.max(20, Math.round(ctx.measureText(w).width));
            palabras.push({
                texto: w,
                bbox: [curX, startY - 20, curX + wWidth, startY + 6]
            });
            curX += wWidth + 8;
        });
    };
    separarPalabras(cfg.oracion1, yOracion1);
    separarPalabras(cfg.oracion2, yOracion2);

    const oraciones = [
        {
            texto: cfg.oracion1,
            rects: [[55, yOracion1 - 22, Math.min(680, wOracion1 + 10), yOracion1 + 10]],
            indice_global: 0,
            palabras: palabras.slice(0, cfg.oracion1.split(/\s+/).length)
        },
        {
            texto: cfg.oracion2,
            rects: [[55, yOracion2 - 22, Math.min(680, wOracion2 + 10), yOracion2 + 10]],
            indice_global: 1,
            palabras: palabras.slice(cfg.oracion1.split(/\s+/).length)
        },
        {
            texto: cfg.diagramaTitulo,
            rects: [[60, 300, 740, 530]],
            indice_global: 2,
            palabras: []
        }
    ];

    datosPagina = {
        ancho_img: 800,
        alto_img: 1100,
        ancho_pagina_pdf: 800,
        alto_pagina_pdf: 1100,
        factor_zoom: 1.0,
        palabras: palabras,
        lineas: [{ palabras: palabras }],
        oraciones: oraciones,
        imagen: offCanvas.toDataURL('image/png')
    };

    cortesV = [];
    limitesH = { "0": [0, 1100] };
    zonasExcluidas = [];
    if (typeof dibujar === 'function') dibujar();
}

function _actualizarBurbujaTutorial(html) {
    const bubble = document.getElementById('tour-card-body')?.querySelector('.tutorial-speech-bubble');
    if (bubble) bubble.innerHTML = html;
}

function _registrarSubrayadoDemoEnPanel(sObj) {
    window.demoSubrayadosTutorial = window.demoSubrayadosTutorial || [];
    if (!window.demoSubrayadosTutorial.some(s => s.id === sObj.id)) window.demoSubrayadosTutorial.push(sObj);
    if (typeof appendExtractedText === 'function') appendExtractedText(sObj.texto, sObj.color, sObj.id, sObj.pagina);
    if (typeof actualizarContadoresExtraccion === 'function') {
        actualizarContadoresExtraccion(window.demoSubrayadosTutorial.length, (window.demoCapturasTutorial || []).length);
    }
}

function simularSubrayadoDemo(color, siguiente) {
    if (color !== 'azul' && color !== 'rosa') return;
    const cfg = DEMO_EXTRACCION_POR_IDIOMA[detectarIdiomaTutorialActivo()] || DEMO_EXTRACCION_POR_IDIOMA.es;
    const esAzul = (color === 'azul');

    if (esAzul) demoSubrayadoAzulHecho = true;
    else demoSubrayadoRosaHecho = true;
    cargarDemoExtraccion(true, esAzul ? demoSubrayadoRosaHecho : true);

    _registrarSubrayadoDemoEnPanel(esAzul
        ? { id: 'sub_demo_azul_1', texto: cfg.oracion1, color: '#00FFFF', pagina: 0 }
        : { id: 'sub_demo_rosa_2', texto: cfg.oracion2, color: '#FF00FF', pagina: 0 });
    removerMouseHintPaso3();
    _actualizarBurbujaTutorial(esAzul
        ? (cfg.exitoSubrayadoAzul || `<span style="color:#00ffff; font-weight:bold;">✔ 1ª Oración Subrayada en Azul</span>`)
        : (cfg.exitoSubrayadoRosa || cfg.exitoSubrayado));

    setTimeoutTutorial(() => { if (typeof siguiente === 'function') siguiente(); }, esAzul ? 900 : 1100);
}

function simularCapturaDemo(siguiente, customDataUrl) {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_EXTRACCION_POR_IDIOMA[langIso] || DEMO_EXTRACCION_POR_IDIOMA.es;

    demoCapturaHecha = true;
    const esValido = typeof customDataUrl === 'string' && customDataUrl.startsWith('data:image') && customDataUrl.length > 200;
    const miniDataUrl = esValido
        ? customDataUrl
        : generarMiniaturaDiagramaDemo();

    const cObj = {
        id: 'cap_demo_diagrama_1',
        titulo: cfg.diagramaTitulo,
        data_url: miniDataUrl,
        img_src: miniDataUrl,
        pagina: 0,
        fecha: new Date().toISOString()
    };
    window.demoCapturasTutorial = [cObj];

    const visorEl = document.getElementById('visor-container') || document.body;
    const flash = document.createElement('div');
    flash.style.position = 'absolute';
    flash.style.inset = '0';
    flash.style.backgroundColor = 'rgba(255, 255, 255, 0.7)';
    flash.style.zIndex = '99999';
    flash.style.pointerEvents = 'none';
    flash.style.transition = 'opacity 0.4s ease';
    visorEl.appendChild(flash);
    setTimeout(() => {
        flash.style.opacity = '0';
        setTimeout(() => flash.remove(), 400);
    }, 50);

    const cont = document.getElementById('extracted-texts');
    if (cont && typeof renderizarTarjetaCaptura === 'function') {
        renderizarTarjetaCaptura(cObj, cont);
    }
    if (typeof actualizarContadoresExtraccion === 'function') {
        actualizarContadoresExtraccion((window.demoSubrayadosTutorial || []).length, window.demoCapturasTutorial.length);
    }

    removerMouseHintPaso3();
    const bodyEl = document.getElementById('tour-card-body');
    if (bodyEl) {
        const bubble = bodyEl.querySelector('.tutorial-speech-bubble');
        if (bubble) {
            bubble.innerHTML = cfg.exitoRecorte;
        }
    }
    setTimeoutTutorial(() => {
        if (typeof siguiente === 'function') siguiente();
    }, 1100);
}

function configurarTraduccionTutorial(activa = true, origen = 'auto', destino = 'es', modo = 'solo_traduccion') {
    if (typeof safeCheck === 'function') {
        safeCheck('chk-traduccion-activa', activa);
        safeCheck('main-chk-traduccion-activa', activa);
        safeCheck('zen-chk-traduccion-activa', activa);
    } else {
        const c1 = document.getElementById('chk-traduccion-activa');
        if (c1) c1.checked = activa;
        const c2 = document.getElementById('main-chk-traduccion-activa');
        if (c2) c2.checked = activa;
        const c3 = document.getElementById('zen-chk-traduccion-activa');
        if (c3) c3.checked = activa;
    }
    if (typeof safeUI === 'function') {
        safeUI('sel-traduccion-origen', origen);
        safeUI('main-sel-traduccion-origen', origen);
        safeUI('zen-sel-traduccion-origen', origen);
        safeUI('sel-traduccion-destino', destino);
        safeUI('main-sel-traduccion-destino', destino);
        safeUI('zen-sel-traduccion-destino', destino);
        safeUI('sel-traduccion-modo', modo);
        safeUI('main-sel-traduccion-modo', modo);
        safeUI('zen-sel-traduccion-modo', modo);
    } else {
        ['sel-traduccion-origen', 'main-sel-traduccion-origen', 'zen-sel-traduccion-origen'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = origen;
        });
        ['sel-traduccion-destino', 'main-sel-traduccion-destino', 'zen-sel-traduccion-destino'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = destino;
        });
        ['sel-traduccion-modo', 'main-sel-traduccion-modo', 'zen-sel-traduccion-modo'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = modo;
        });
    }
    if (!activa) {
        const detMain = document.getElementById('details-traduccion-main');
        if (detMain) detMain.open = false;
        const detZen = document.getElementById('zen-details-traduccion');
        if (detZen) detZen.open = false;
        if (typeof window.limpiarSubtitulosTraduccion === 'function') {
            window.limpiarSubtitulosTraduccion();
        }
    }
}

function cargarDemoTraduccion() {
    const langIso = detectarIdiomaTutorialActivo();
    const cfg = DEMO_TRADUCCION_POR_IDIOMA[langIso] || DEMO_TRADUCCION_POR_IDIOMA.es;
    window.cacheTraduccionesJS = window.cacheTraduccionesJS || new Map();
    const resCache = { texto_traducido: cfg.textoTraducido, origen_detectado: cfg.origen };

    const motores = ['hibrido', 'online', 'offline', 'libre'];
    motores.forEach(m => {
        window.cacheTraduccionesJS.set(`${cfg.origen}-->${cfg.destino}::${m}::${cfg.textoDoc.trim()}`, resCache);
        window.cacheTraduccionesJS.set(`auto-->${cfg.destino}::${m}::${cfg.textoDoc.trim()}`, resCache);
    });

    if (typeof eel === 'undefined') window.eel = {};
    if (typeof window.eel.traducir_texto_backend !== 'function') {
        window.eel.traducir_texto_backend = (txt, orig, dest, mot) => Promise.resolve({ texto_traducido: cfg.textoTraducido, origen_detectado: orig });
    }

    configurarTraduccionTutorial(true, cfg.origen, cfg.destino, 'solo_traduccion');
    cargarTextoDemoEnVisor(cfg.textoDoc, cfg.tituloDoc, cfg.subtituloDoc);
}

function generarImagenBase64Demo(ancho, alto, lineasTexto) {
    const { offCanvas, offCtx } = _crearLienzoPaginaDemoTutorial({
        ancho,
        alto,
        headerHeight: 55,
        headerBg: '#f1f5f9',
        headerInset: 0,
        dividerY: 0,
        titulo: 'DOCUMENTO DE CALIBRACIÓN - LIRALOUD',
        tituloY: 34,
        tituloFont: 'bold 13px system-ui, sans-serif',
        tituloColor: '#475569'
    });

    // Renderizar textos
    lineasTexto.forEach(lt => {
        offCtx.fillStyle = lt.color || '#0f172a';
        offCtx.font = lt.font || '16px system-ui, sans-serif';
        offCtx.fillText(lt.texto, lt.x, lt.y);
    });

    return offCanvas.toDataURL('image/png');
}

window.generarImagenBase64Demo = generarImagenBase64Demo;
window.activarMocksTutorialExtraccion = activarMocksTutorialExtraccion;
window.desactivarMocksTutorialExtraccion = desactivarMocksTutorialExtraccion;
window.cargarDemoExtraccion = cargarDemoExtraccion;
window.simularSubrayadoDemo = simularSubrayadoDemo;
window.simularCapturaDemo = simularCapturaDemo;
window.configurarTraduccionTutorial = configurarTraduccionTutorial;
window.cargarDemoTraduccion = cargarDemoTraduccion;
