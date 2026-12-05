import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function loadScripts(ctx, relPaths) {
    for (const rel of relPaths) {
        const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        vm.runInContext(code, ctx, { filename: rel });
    }
}

function createBaseSandbox() {
    const elements = new Map();
    const makeEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, {
                id,
                value: '0',
                innerText: '',
                innerHTML: '',
                checked: false,
                disabled: false,
                style: { display: 'none', opacity: '1', setProperty() {} },
                classList: {
                    _set: new Set(),
                    add(c) { this._set.add(c); },
                    remove(c) { this._set.delete(c); },
                    toggle(c, f) {
                        if (f === undefined) {
                            if (this._set.has(c)) this._set.delete(c);
                            else this._set.add(c);
                        } else if (f) this._set.add(c);
                        else this._set.delete(c);
                    },
                    contains(c) { return this._set.has(c); }
                },
                options: [],
                width: 0,
                height: 0,
                offsetWidth: 800,
                offsetHeight: 600,
                getContext() {
                    return { drawImage() {} };
                }
            });
        }
        return elements.get(id);
    };

    const intervals = new Set();
    const timeouts = new Set();
    const listeners = {};
    const ctx = {
        console: { log() {}, warn() {}, error() {}, debug() {} },
        setTimeout: (fn, ms, ...a) => {
            const id = setTimeout(() => { timeouts.delete(id); fn(...a); }, ms);
            timeouts.add(id);
            return id;
        },
        clearTimeout: (id) => { timeouts.delete(id); clearTimeout(id); },
        setInterval: (fn, ms, ...a) => {
            const id = setInterval(fn, ms, ...a);
            intervals.add(id);
            return id;
        },
        clearInterval: (id) => { intervals.delete(id); clearInterval(id); },
        requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0),
        performance: { now: () => Date.now() },
        Math,
        JSON,
        Array,
        Object,
        Promise,
        Proxy,
        Reflect,
        WeakSet,
        Error,
        CustomEvent: function (name) { this.type = name; },
        localStorage: {
            _data: {},
            getItem(k) { return this._data[k] ?? null; },
            setItem(k, v) { this._data[k] = String(v); }
        },
        document: {
            getElementById: (id) => makeEl(id),
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener(ev, fn) {
                listeners[ev] = listeners[ev] || [];
                listeners[ev].push(fn);
            },
            removeEventListener(ev, fn) {
                if (listeners[ev]) {
                    listeners[ev] = listeners[ev].filter(f => f !== fn);
                }
            }
        },
        Image: class FakeImage {
            set src(val) {
                this._src = val;
                this.complete = true;
                if (typeof this.onload === 'function') this.onload();
            }
            get src() { return this._src; }
        },
        addEventListener(ev, fn) {
            listeners[ev] = listeners[ev] || [];
            listeners[ev].push(fn);
        },
        dispatchEvent(ev) {
            for (const fn of (listeners[ev.type] || [])) fn(ev);
        }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    ctx.queueMicrotask = queueMicrotask;
    vm.createContext(ctx);
    const cleanup = () => {
        for (const id of intervals) clearInterval(id);
        for (const id of timeouts) clearTimeout(id);
        intervals.clear();
        timeouts.clear();
    };
    return { ctx, makeEl, listeners, cleanup };
}

test('webview_bridge.js: protege _returnValuesCallbacks contra IDs obsoletos tras recarga sin romper llamadas activas', async () => {
    const { ctx } = createBaseSandbox();

    // Simula el objeto window.pywebview inyectado por pywebview (api.js + finish.js)
    ctx.pywebview = {
        _returnValuesCallbacks: {},
        api: {},
        _createApi(funcList) {
            for (const item of funcList) {
                ctx.pywebview._returnValuesCallbacks[item.func] = {};
                ctx.pywebview.api[item.func] = () => new Promise((resolve, reject) => {
                    const id = 'activo123';
                    ctx.pywebview._returnValuesCallbacks[item.func][id] = (ret) => {
                        delete ctx.pywebview._returnValuesCallbacks[item.func][id];
                        resolve(JSON.parse(ret.value));
                    };
                });
            }
        }
    };
    ctx.pywebview._createApi([{ func: 'autodetectar_layout_pagina' }]);

    loadScripts(ctx, ['web/js/core/webview_bridge.js']);

    // 1. Callback obsoleto (de antes de recargar /index.html) NO debe lanzar TypeError
    assert.doesNotThrow(() => {
        ctx.pywebview._returnValuesCallbacks['autodetectar_layout_pagina']['09288895239567674']({
            value: '{"exito":true}'
        });
    });

    // 2. Función aún no inicializada en _returnValuesCallbacks NO debe lanzar TypeError
    assert.doesNotThrow(() => {
        ctx.pywebview._returnValuesCallbacks['funcion_inexistente']['999']({ value: 'null' });
    });

    // 3. Llamada activa normal sigue resolviendo correctamente
    const p = ctx.eel.autodetectar_layout_pagina(0)();
    await new Promise(r => setTimeout(r, 10));
    ctx.pywebview._returnValuesCallbacks['autodetectar_layout_pagina']['activo123']({
        value: JSON.stringify({ exito: true, cortesV: [300] })
    });
    const res = await p;
    assert.equal(res.exito, true);
    assert.deepEqual([...res.cortesV], [300]);

    // 4. Simular recarga posterior de _createApi + evento pywebviewready
    ctx.pywebview._createApi([{ func: 'autodetectar_layout_pagina' }]);
    ctx.dispatchEvent({ type: 'pywebviewready' });
    assert.doesNotThrow(() => {
        ctx.pywebview._returnValuesCallbacks['autodetectar_layout_pagina']['09288895239567674']({
            value: '{}'
        });
    });
});

test('ui.js y pdfManager.js: aplicarRecorteDinamico en arranque y cargarPagina sin PDF no llaman a autodetectar_layout_pagina', async (t) => {
    const { ctx, cleanup } = createBaseSandbox();
    t.after(cleanup);
    const llamadas = [];

    ctx.rutaPDFActual = '';
    ctx.paginaActual = 0;
    ctx.totalPaginas = 0;
    ctx.datosPagina = null;
    ctx.nivelZoomPDF = 1.0;
    ctx.cortesV = [];
    ctx.limitesH = {};
    ctx.zonasExcluidas = [];
    ctx.memoriaLayout = {};
    ctx.bloqueoCambioPagina = false;
    ctx.canvas = ctx.document.getElementById('lienzo-pdf');
    ctx.ctx = ctx.canvas.getContext('2d');
    ctx.detenerLectura = () => {};
    ctx.dibujar = () => {};
    ctx.obtenerDiccionarioConsolidado = () => ({});
    ctx.ocultarHUDScannerOCR = () => {};
    ctx.eel = {
        autodetectar_layout_pagina: () => () => { llamadas.push('autodetectar'); return Promise.resolve({}); },
        obtener_vista_rapida_pagina: () => () => { llamadas.push('vista_rapida'); return Promise.resolve(null); },
        obtener_pagina_data: () => () => { llamadas.push('pagina_data'); return Promise.resolve(null); }
    };

    loadScripts(ctx, ['web/js/modulos/ui.js', 'web/js/navegacion/pdfManager.js']);

    ctx.aplicarRecorteDinamico(0, false);
    ctx.aplicarRecorteDinamico(10, true);
    await ctx.cargarPagina(0);
    await new Promise(r => setTimeout(r, 450));

    assert.deepEqual(llamadas, []);
});

test('Flujo de captura: renderiza vista rápida inmediatamente antes del OCR, sin Batch OCR ni autodetectar_layout_pagina, y con un solo obtener_pagina_data', async (t) => {
    const { ctx, makeEl, cleanup } = createBaseSandbox();
    t.after(cleanup);
    const eventos = [];
    let resolverOcr;
    const promesaOcr = new Promise(r => { resolverOcr = r; });

    ctx.rutaPDFActual = '';
    ctx.paginaActual = 0;
    ctx.totalPaginas = 0;
    ctx.datosPagina = null;
    ctx.nivelZoomPDF = 1.0;
    ctx.vozPredeterminada = '';
    ctx.velocidadLectura = 1.0;
    ctx.cortesV = [];
    ctx.limitesH = {};
    ctx.zonasExcluidas = [];
    ctx.memoriaLayout = {};
    ctx.bloqueoCambioPagina = false;

    const canvas = makeEl('lienzo-pdf');
    canvas.getContext = () => ({
        drawImage() {
            eventos.push('canvas_drawImage');
        }
    });
    ctx.canvas = canvas;
    ctx.ctx = canvas.getContext('2d');

    ctx.detenerLectura = () => {};
    ctx.dibujar = () => { eventos.push('dibujar'); };
    ctx.obtenerDiccionarioConsolidado = () => ({});
    ctx.mostrarToastLira = (msg) => { eventos.push(`toast:${msg}`); };
    ctx.liraAlert = (msg) => { eventos.push(`alert:${msg}`); };

    ctx.eel = {
        expose() {},
        iniciar_captura_pantalla: () => () => Promise.resolve({ ok: true, ruta: 'temp_converted/captura_test.pdf' }),
        cargar_documento: (ruta) => () => { eventos.push(`cargar_documento:${ruta}`); return Promise.resolve(true); },
        detectar_si_documento_es_escaneado: () => () => {
            eventos.push('detectar_escaneado');
            return Promise.resolve({ es_escaneado: true, total_paginas: 1, completamente_cacheado: false });
        },
        ejecutar_batch_ocr: () => () => {
            eventos.push('batch_ocr');
            return Promise.resolve({ exito: true });
        },
        autodetectar_layout_pagina: () => () => {
            eventos.push('autodetectar_layout');
            return Promise.resolve({ exito: true, cortesV: [] });
        },
        obtener_vista_rapida_pagina: (num) => () => {
            eventos.push(`vista_rapida:${num}`);
            return Promise.resolve({
                imagen: 'data:image/jpeg;base64,AAA',
                ancho_img: 800,
                alto_img: 600,
                ancho_pagina_pdf: 600,
                alto_pagina_pdf: 450,
                total_paginas: 1
            });
        },
        obtener_pagina_data: (num, cortes, limH, dict, forzarOcr, autoOcr, zonas, recorte, incluirImg) => () => {
            eventos.push({ op: 'obtener_pagina_data', num, autoOcr, incluirImg, hudVisible: makeEl('ocr-scanner-overlay').style.display });
            return promesaOcr;
        },
        guardar_progreso_libro: () => () => Promise.resolve(true)
    };

    loadScripts(ctx, [
        'web/js/modulos/ocrManager.js',
        'web/js/navegacion/pdfManager.js',
        'web/js/navegacion/webReader.js'
    ]);

    // Incluso con Auto-OCR desactivado globalmente, una captura debe forzar OCR
    ctx.window.autoOCRActivo = false;

    const flujoCaptura = ctx.lanzarCaptura();

    // Esperar a que vista rápida pinte el canvas mientras el OCR sigue en curso
    await new Promise(r => setTimeout(r, 30));

    // La imagen de captura YA debe estar dibujada en el canvas antes de que termine el OCR
    assert.ok(eventos.includes('vista_rapida:0'), 'Debe solicitar vista rápida de inmediato');
    assert.ok(eventos.includes('canvas_drawImage'), 'La captura debe dibujarse en el canvas antes de terminar OCR');
    assert.equal(eventos.includes('batch_ocr'), false, 'No debe bloquear la captura con Batch OCR');
    assert.equal(eventos.includes('autodetectar_layout'), false, 'No debe lanzar autodetectar_layout_pagina en captura');

    // Simular notificación de inicio de OCR desde Python mientras esCaptura está activo
    ctx.notificar_inicio_ocr_pagina(0);
    assert.equal(makeEl('ocr-scanner-overlay').style.display, 'flex', 'Debe mostrar el HUD ligero de escaneo mientras corre OCR en la captura');

    // Ahora completamos el OCR en Python
    resolverOcr({
        oraciones: [{ texto: 'Hola mundo', rects: [[10, 10, 100, 30]], palabras: [{ texto: 'Hola', bbox: [10, 10, 50, 30] }] }],
        palabras: [{ texto: 'Hola', bbox: [10, 10, 50, 30] }, { texto: 'mundo', bbox: [55, 10, 100, 30] }],
        total_paginas: 1,
        factor_zoom: 1.5,
        ancho_img: 800,
        alto_img: 600,
        ancho_pagina_pdf: 600,
        alto_pagina_pdf: 450
    });

    await flujoCaptura;

    assert.equal(makeEl('ocr-scanner-overlay').style.opacity, '0', 'Debe iniciar el cierre del HUD de escaneo al terminar obtener_pagina_data');
    const llamadasData = eventos.filter(e => typeof e === 'object' && e.op === 'obtener_pagina_data');
    assert.equal(llamadasData.length, 1, 'Debe procesar la página 0 exactamente una vez');
    assert.equal(llamadasData[0].autoOcr, true, 'Debe habilitar auto_ocr para la captura');
    assert.equal(llamadasData[0].incluirImg, false, 'No debe re-codificar la imagen ya entregada por vista rápida');
    assert.equal(ctx.datosPagina.oraciones.length, 1);
});

test('webReader.js: lanzarCaptura evita doble disparo simultáneo y restaura bienvenida si falla o se cancela', async (t) => {
    const { ctx, makeEl, cleanup } = createBaseSandbox();
    t.after(cleanup);
    let iniciarCalls = 0;
    let resolverCaptura;
    let capturaModo = 'pendiente';

    makeEl('lira-bienvenida').style.display = 'flex';
    ctx.rutaPDFActual = '';
    ctx.paginaActual = 0;
    ctx.totalPaginas = 0;
    ctx.datosPagina = null;
    ctx.nivelZoomPDF = 1.0;
    ctx.cortesV = [];
    ctx.limitesH = {};
    ctx.zonasExcluidas = [];
    ctx.memoriaLayout = {};
    ctx.canvas = makeEl('lienzo-pdf');
    ctx.ctx = ctx.canvas.getContext('2d');
    ctx.detenerLectura = () => {};
    ctx.dibujar = () => {};
    ctx.obtenerDiccionarioConsolidado = () => ({});
    ctx.liraAlert = () => {};

    ctx.eel = {
        expose() {},
        iniciar_captura_pantalla: () => () => {
            iniciarCalls++;
            if (capturaModo === 'pendiente') {
                return new Promise(r => { resolverCaptura = r; });
            }
            return Promise.resolve({ ok: true, ruta: 'temp_converted/fail.pdf' });
        },
        cargar_documento: () => () => Promise.resolve(false)
    };

    loadScripts(ctx, ['web/js/navegacion/pdfManager.js', 'web/js/navegacion/webReader.js']);

    // 1. Doble clic simultáneo: el segundo debe ser ignorado mientras _capturaEnCurso es true
    const p1 = ctx.lanzarCaptura();
    const p2 = ctx.lanzarCaptura();
    await p2;
    assert.equal(iniciarCalls, 1);

    // Cancelación restaura pantalla de bienvenida
    resolverCaptura({ ok: false, error: 'Captura cancelada por el usuario.' });
    await p1;
    assert.equal(makeEl('lira-bienvenida').style.display, 'flex');

    // 2. Si cargar_documento falla tras captura exitosa, también restaura bienvenida
    // y el temporizador de _destruirBienvenida (260ms) NO debe ocultarla después
    capturaModo = 'fallo_carga';
    await ctx.lanzarCaptura();
    assert.equal(makeEl('lira-bienvenida').style.display, 'flex');
    await new Promise(r => setTimeout(r, 300));
    assert.equal(makeEl('lira-bienvenida').style.display, 'flex', 'El timer de _destruirBienvenida no debe ocultar la bienvenida restaurada');
});

test('pdfManager.js: captura con otro PDF abierto limpia datosPagina, recorte previo y no duplica drawImage', async (t) => {
    const { ctx, makeEl, cleanup } = createBaseSandbox();
    t.after(cleanup);
    let drawCalls = 0;
    let progresoGuardadoConImagenVieja = false;
    let resolverOcr;
    const promesaOcr = new Promise(r => { resolverOcr = r; });

    ctx.rutaPDFActual = 'libro_anterior.pdf';
    ctx.paginaActual = 3;
    ctx.totalPaginas = 10;
    ctx.datosPagina = {
        imagen: 'data:image/jpeg;base64,OLD',
        ancho_pagina_pdf: 500,
        alto_pagina_pdf: 700,
        factor_zoom: 1.5,
        ancho_img: 750,
        alto_img: 1050
    };
    ctx.oracionActiva = { texto: 'Vieja' };
    ctx.nivelZoomPDF = 1.0;
    ctx.vozPredeterminada = '';
    ctx.cortesV = [250];
    ctx.limitesH = { '0': [50, 650] };
    ctx.zonasExcluidas = [[10, 10, 40, 40]];
    ctx.memoriaLayout = { '3': { cortesV: [250] } };
    ctx.bloqueoCambioPagina = false;

    const wrapper = makeEl('pdf-crop-wrapper');
    wrapper.style.width = '300px';
    wrapper.style.height = '400px';

    const canvas = makeEl('lienzo-pdf');
    canvas.style.position = 'relative';
    canvas.style.left = '-40px';
    canvas.style.top = '-30px';
    canvas.getContext = () => ({
        drawImage() {
            drawCalls++;
        }
    });
    ctx.canvas = canvas;
    ctx.ctx = canvas.getContext('2d');
    ctx.detenerLectura = () => {};
    ctx.dibujar = () => {};
    ctx.obtenerDiccionarioConsolidado = () => ({});
    ctx.mostrarToastLira = () => {};

    ctx.eel = {
        expose() {},
        cargar_documento: () => () => Promise.resolve(true),
        detectar_si_documento_es_escaneado: () => () => Promise.resolve({ es_escaneado: true, total_paginas: 1, completamente_cacheado: false }),
        obtener_vista_rapida_pagina: () => () => Promise.resolve({
            imagen: 'data:image/jpeg;base64,NEW',
            ancho_img: 800,
            alto_img: 600,
            ancho_pagina_pdf: 600,
            alto_pagina_pdf: 450,
            total_paginas: 1
        }),
        obtener_pagina_data: () => () => promesaOcr,
        guardar_progreso_libro: (ruta, pag, layout) => () => {
            if (ruta.includes('captura_nueva') && layout['0']?.width === 500) {
                progresoGuardadoConImagenVieja = true;
            }
            return Promise.resolve(true);
        }
    };

    loadScripts(ctx, ['web/js/modulos/ocrManager.js', 'web/js/navegacion/pdfManager.js']);

    const pAbrir = ctx.abrirDocumentoDesdeRuta('temp_converted/captura_nueva.pdf', true, true);
    await new Promise(r => setTimeout(r, 30));

    // Mientras OCR corre, datosPagina no debe conservar la página del PDF viejo ni el wrapper recortado previo
    assert.equal(ctx.datosPagina, null);
    assert.equal(progresoGuardadoConImagenVieja, false);
    assert.equal(wrapper.style.width, '');
    assert.equal(canvas.style.left, '');
    assert.equal(drawCalls, 1, 'FakeImage síncrono con complete=true no debe dibujar dos veces');

    resolverOcr({
        oraciones: [{ texto: 'Nueva captura', rects: [[10, 10, 80, 30]], palabras: [] }],
        palabras: [{ texto: 'Nueva', bbox: [10, 10, 40, 30] }],
        total_paginas: 1,
        factor_zoom: 1.5,
        ancho_img: 800,
        alto_img: 600,
        ancho_pagina_pdf: 600,
        alto_pagina_pdf: 450
    });
    await pAbrir;
    assert.equal(ctx.datosPagina.oraciones[0].texto, 'Nueva captura');
});

test('webview_bridge.js: espera a _createApi/pywebviewready si window.pywebview.api inicia vacío', async () => {
    const { ctx } = createBaseSandbox();
    ctx.pywebview = {
        _returnValuesCallbacks: {},
        api: {},
        _createApi(funcList) {
            for (const item of funcList) {
                ctx.pywebview._returnValuesCallbacks[item.func] = {};
                ctx.pywebview.api[item.func] = () => Promise.resolve({ ok: true });
            }
        }
    };

    loadScripts(ctx, ['web/js/core/webview_bridge.js']);

    let resuelto = false;
    const p = ctx.eel.iniciar_captura_pantalla()().then(r => {
        resuelto = true;
        return r;
    });
    await new Promise(r => setTimeout(r, 15));
    assert.equal(resuelto, false, 'No debe intentar invocar api vacío antes de pywebviewready');

    ctx.pywebview._createApi([{ func: 'iniciar_captura_pantalla' }]);
    ctx.dispatchEvent({ type: 'pywebviewready' });
    const res = await p;
    assert.equal(res.ok, true);
});

test('pdfManager.js: autodetectar_layout_pagina en PDF normal pasa los 9 argumentos correctos y respeta el token de carga', async () => {
    const { ctx } = createBaseSandbox();
    const llamadasData = [];

    ctx.rutaPDFActual = 'libro.pdf';
    ctx.paginaActual = 0;
    ctx.totalPaginas = 5;
    ctx.datosPagina = null;
    ctx.nivelZoomPDF = 1.0;
    ctx.cortesV = [];
    ctx.limitesH = {};
    ctx.zonasExcluidas = [];
    ctx.memoriaLayout = {};
    ctx.bloqueoCambioPagina = false;
    ctx.window.autoLayoutActivo = true;
    ctx.window.autoOCRActivo = true;
    ctx.window.precargaHojas = 0;
    ctx.canvas = ctx.document.getElementById('lienzo-pdf');
    ctx.ctx = ctx.canvas.getContext('2d');
    ctx.detenerLectura = () => {};
    ctx.dibujar = () => {};
    ctx.obtenerDiccionarioConsolidado = () => ({ dr: 'doctor' });
    ctx.ocultarHUDScannerOCR = () => {};

    let resolverLayout;
    const promesaLayout = new Promise(r => { resolverLayout = r; });

    ctx.eel = {
        expose() {},
        autodetectar_layout_pagina: () => () => promesaLayout,
        obtener_vista_rapida_pagina: () => () => Promise.resolve({
            imagen: 'data:image/jpeg;base64,AAA',
            ancho_img: 600,
            alto_img: 800,
            ancho_pagina_pdf: 400,
            alto_pagina_pdf: 600,
            total_paginas: 5
        }),
        obtener_pagina_data: (...args) => () => {
            llamadasData.push(args);
            return Promise.resolve({
                oraciones: [{ texto: 'Uno', rects: [], palabras: [] }],
                palabras: [],
                total_paginas: 5,
                factor_zoom: 1.5,
                ancho_img: 600,
                alto_img: 800,
                ancho_pagina_pdf: 400,
                alto_pagina_pdf: 600
            });
        },
        pre_cache_ocr_pagina: () => () => Promise.resolve(true),
        guardar_progreso_libro: () => () => Promise.resolve(true)
    };

    loadScripts(ctx, ['web/js/navegacion/pdfManager.js']);

    const pCarga = ctx.cargarPagina(0);
    await new Promise(r => setTimeout(r, 10));
    resolverLayout({
        exito: true,
        cortesV: [200],
        limitesH: { '0': [30, 570], '1': [30, 570] },
        zonasExcluidas: [[10, 10, 50, 50]],
        alto_pagina: 600
    });
    await pCarga;

    assert.equal(llamadasData.length, 1);
    const seg = llamadasData[0];
    assert.deepEqual([...seg[1]], [200]);
    assert.deepEqual([...seg[6]], [[10, 10, 50, 50]], 'zonas_excluidas debe ir en el parámetro 7 (índice 6)');
    assert.equal(seg[7], 0, 'recorte_pdf debe ir en el parámetro 8 (índice 7)');
    assert.equal(seg[8], false, 'incluir_imagen debe ser false cuando vista rápida ya entregó imagen');
});
