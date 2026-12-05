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

function createUISandbox() {
    const elements = new Map();
    const makeEl = (id) => {
        if (!elements.has(id)) {
            elements.set(id, {
                id,
                value: '100',
                innerText: '',
                innerHTML: '',
                title: '',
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
                width: 800,
                height: 600,
                offsetWidth: 800,
                offsetHeight: 600,
                getContext() { return { drawImage() {} }; }
            });
        }
        return elements.get(id);
    };

    const intervals = new Set();
    const timeouts = new Set();
    const biquads = [];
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
        requestAnimationFrame: () => 1,
        cancelAnimationFrame: () => {},
        performance: { now: () => Date.now() },
        atob: (s) => Buffer.from(s, 'base64').toString('binary'),
        Math, JSON, Array, Object, Promise, Proxy, Reflect, Map, Set, WeakSet, Error,
        Uint8Array, Int16Array, Float32Array, ArrayBuffer,
        document: {
            body: { classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c, f) { if (f) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } } },
            getElementById: (id) => makeEl(id),
            querySelectorAll: () => [],
            querySelector: () => null,
            addEventListener() {},
            removeEventListener() {}
        },
        localStorage: {
            _d: {},
            getItem(k) { return this._d[k] ?? null; },
            setItem(k, v) { this._d[k] = String(v); }
        },
        AudioContext: class FakeAudioContext {
            constructor() {
                this.currentTime = 1.0;
                this.state = 'running';
                this.destination = {};
            }
            createBuffer(ch, len, sr) {
                const data = new Float32Array(len);
                return { duration: len / sr, getChannelData: () => data };
            }
            createBufferSource() {
                return { buffer: null, playbackRate: { value: 1 }, connect() {}, start() {}, stop() {} };
            }
            createBiquadFilter() {
                const node = { type: '', frequency: { value: 0 }, gain: { value: 0 }, Q: { value: 0 }, connect() {} };
                biquads.push(node);
                return node;
            }
            createDynamicsCompressor() {
                return { threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connect() {} };
            }
            createGain() {
                return { gain: { value: 1 }, connect() {} };
            }
            suspend() { this.state = 'suspended'; return Promise.resolve(); }
            resume() { this.state = 'running'; return Promise.resolve(); }
        },
        // Estado global esperado por karaoke.js, dspAudio.js y ui.js
        leyendo: false,
        isPlayingPiper: false,
        piperQueueTimer: null,
        audioCtx: null,
        rutaPDFActual: 'libro_test.pdf',
        paginaActual: 0,
        totalPaginas: 3,
        nivelZoomPDF: 1.0,
        vozPredeterminada: 'es_ES-davefx-medium',
        velocidadLectura: 1.0,
        volumenPorcentaje: 100,
        readingSessionID: 0,
        activeAudioSources: [],
        nextScheduleTime: 0,
        indiceOracion: -1,
        oracionActiva: null,
        palabraKaraoke: null,
        datosPagina: null,
        cortesV: [],
        limitesH: {},
        zonasExcluidas: [],
        memoriaLayout: {},
        bloqueoCambioPagina: false,
        dibujar() {},
        obtenerDiccionarioConsolidado: () => ({}),
        actualizarKaraokeSubtitulos() {},
        actualizarKaraokeIA() {},
        guardarTodosAjustes() {},
        aplicarMascaraParentesis: (pals) => ({ listaVisual: pals || [], textoClean: (pals || []).map(p => p.texto).join(' ') }),
        addEventListener() {},
        removeEventListener() {},
        eel: {
            expose() {},
            iniciar_streaming_hibrido() {},
            prender_horno_para_siguiente() {},
            detener_streaming_backend: () => () => {},
            backend_trigger_duck: () => () => {},
            backend_trigger_unduck: () => () => {},
            obtener_chunk_audio: () => () => Promise.resolve(null),
            guardar_progreso_libro: () => () => Promise.resolve(true)
        }
    };
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.createContext(ctx);
    const cleanup = () => {
        for (const id of intervals) clearInterval(id);
        for (const id of timeouts) clearTimeout(id);
        intervals.clear();
        timeouts.clear();
    };
    return { ctx, makeEl, biquads, cleanup };
}

test('Karaoke y Audio (#20, #21): Play -> Pausa -> Reanudar -> Stop, SID obsoleto y alineación por T', async (t) => {
    const { ctx, makeEl, cleanup } = createUISandbox();
    t.after(cleanup);

    let streamCalls = 0;
    let empezarCalls = 0;
    ctx.eel.iniciar_streaming_hibrido = () => { streamCalls++; };
    ctx.empezarDesdePalabra = (pal) => { empezarCalls++; ctx.palabraReanudada = pal; };
    ctx.canvas = makeEl('lienzo-pdf');
    ctx.ctx = ctx.canvas.getContext('2d');

    loadScripts(ctx, ['web/js/motorAudio/dspAudio.js', 'web/js/graficos/karaoke.js']);

    ctx.datosPagina = {
        oraciones: [
            { texto: 'Primera oración de prueba.', rects: [[10, 10, 120, 30]], palabras: [{ texto: 'Primera', bbox: [10, 10, 50, 30] }, { texto: 'oración', bbox: [55, 10, 100, 30] }] },
            { texto: 'Segunda oración de prueba.', rects: [[10, 40, 120, 60]], palabras: [{ texto: 'Segunda', bbox: [10, 40, 55, 60] }] }
        ]
    };
    ctx.window.listaPalabrasActuales = ctx.datosPagina.oraciones[0].palabras;
    ctx.window.ultimoIdxAudio = 1;

    // 1. Play
    await ctx.iniciarLectura();
    assert.equal(ctx.leyendo, true);
    assert.equal(makeEl('btn-play').title, 'Pausa');
    await new Promise(r => setTimeout(r, 70));
    assert.equal(streamCalls, 1);

    // 2. Pausa -> guarda palabraPausada y detiene streaming sin destruir UI
    ctx.pausarLectura();
    assert.equal(ctx.leyendo, false);
    assert.equal(makeEl('btn-play').title, 'Leer');
    assert.equal(ctx.window.palabraPausada.texto, 'oración');

    // 3. Reanudar -> usa empezarDesdePalabra con palabraPausada
    await ctx.iniciarLectura();
    assert.equal(empezarCalls, 1);
    assert.equal(ctx.palabraReanudada.texto, 'oración');

    // 4. Stop total limpia estado
    ctx.detenerLectura(true);
    assert.equal(ctx.leyendo, false);
    assert.equal(ctx.window.palabraPausada, null);
    assert.equal(ctx.oracionActiva, null);

    // 5. Filtro de SID obsoleto en procesarAudioRaw + resolución de palabra en partitura
    ctx.window.currentReadingSession = 10;
    ctx.window.lastProcessedSID = -1;
    const pcmB64 = Buffer.from(new Int16Array([100, -100, 200, -200]).buffer).toString('base64');
    ctx.procesarAudioRaw(pcmB64, 5); // SID viejo (5 != 10) debe descartarse
    assert.equal(ctx.window.lastProcessedSID, -1);

    const palRes = ctx.window.resolverPalabraKaraoke({ w: 'oración', vIdx: 1 }, ctx.datosPagina.oraciones[0].palabras, 0);
    assert.equal(palRes.texto, 'oración');
});

test('Modos y Visor (#5, #6, #15, #26): Solo Lectura bloquea reproducción y Zoom respeta límites min/max', (t) => {
    const { ctx, makeEl, cleanup } = createUISandbox();
    t.after(cleanup);
    ctx.canvas = makeEl('lienzo-pdf');
    ctx.ctx = ctx.canvas.getContext('2d');
    ctx.mostrarToastLira = () => {};

    loadScripts(ctx, ['web/js/modulos/ui.js', 'web/js/graficos/karaoke.js']);

    // Zoom límites [50%, 250%]
    ctx.aplicarZoomDinamico(10);
    assert.equal(ctx.nivelZoomPDF, 0.5);
    assert.equal(makeEl('val-zoom-pdf').innerText, '50%');

    ctx.aplicarZoomDinamico(500);
    assert.equal(ctx.nivelZoomPDF, 2.5);
    assert.equal(makeEl('val-zoom-pdf').innerText, '250%');

    // Modo Solo Lectura bloquea iniciarLectura()
    ctx.datosPagina = { oraciones: [{ texto: 'Hola', rects: [], palabras: [] }] };
    ctx.window.modoSoloLecturaActivo = true;
    ctx.iniciarLectura();
    assert.equal(ctx.leyendo, false);
});

test('Ecualizador (#23): aplica ganancias personalizadas y cambia visibilidad de bandas', (t) => {
    const { ctx, makeEl, biquads, cleanup } = createUISandbox();
    t.after(cleanup);

    loadScripts(ctx, ['web/js/motorAudio/dspAudio.js']);
    ctx.initAudioContext();
    ctx.gainNode = ctx.audioCtx.createGain();

    const sel = makeEl('sel-eq-piper-perfil');
    const panel = makeEl('panel-eq-piper-personalizado');
    sel.value = 'personalizado';
    ctx.actualizarVisibilidadEqPiperPersonalizado();
    assert.equal(panel.style.display, 'block');

    makeEl('rng-eq-piper-graves').value = '3.5';
    makeEl('rng-eq-piper-medios').value = '-1.5';
    makeEl('rng-eq-piper-agudos').value = '2.0';
    makeEl('rng-eq-piper-corte').value = '9500';
    ctx.window.perfilEqPiperActivo = 'personalizado';
    ctx.window.currentReadingSession = 1;

    const pcmB64 = Buffer.from(new Int16Array([100, -100, 200, -200]).buffer).toString('base64');
    ctx.procesarAudioRaw(pcmB64, 1);

    const gains = biquads.filter(b => b.type === 'peaking').map(b => b.gain.value);
    assert.ok(gains.includes(3.5) && gains.includes(-1.5) && gains.includes(2.0), `Ganancias esperadas en Biquads, obtuvo: ${gains}`);

    // Reseteo a perfil no personalizado oculta panel de bandas manuales
    sel.value = 'estudio';
    ctx.actualizarVisibilidadEqPiperPersonalizado();
    assert.equal(panel.style.display, 'none');
});
