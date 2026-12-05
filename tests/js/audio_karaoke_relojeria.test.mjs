import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEntornoJS, cargarScript } from './harness.mjs';

test('Área 4 (dspAudio): initAudioContext crea grafo Web Audio y procesarAudioRaw fija ancla y compensa tono', () => {
    const env = crearEntornoJS({
        api: {},
        usarFakeTimers: true,
        globals: {
            audioCtx: null,
            gainNode: null,
            volumenPorcentaje: 100,
            pitchLectura: 1.25,
            piperSampleRate: 24000,
            vozPredeterminada: 'Local-es-piper-demo.onnx',
            leyendo: true,
            activeAudioSources: [],
            nextScheduleTime: 0,
            duracionAudioAcumulada: 0,
            ultimoMomentoInicioPiper: 0,
        },
    });
    cargarScript(env.context, 'web/js/motorAudio/dspAudio.js');

    env.window.initAudioContext();
    assert.ok(env.window.audioCtx);

    // 2400 muestras Int16 @ 24000 Hz = 0.10 s nominales; con pitch=1.25 -> 0.08 s reales
    const pcm = new Int16Array(2400);
    for (let i = 0; i < pcm.length; i++) pcm[i] = 1000;
    const b64 = Buffer.from(pcm.buffer).toString('base64');

    env.window.audioCtx.currentTime = 1.0;
    env.window.procesarAudioRaw(b64, 7);

    assert.equal(env.window.lastProcessedSID, 7);
    assert.ok(env.window.ultimoMomentoInicioPiper >= 1.0);
    assert.equal(env.window.audioCtx.createdSources.length, 1);
    const src = env.window.audioCtx.createdSources[0];
    assert.equal(src.playbackRate.value, 1.25);
    const duracionProgramada = env.window.nextScheduleTime - env.window.ultimoMomentoInicioPiper;
    assert.ok(Math.abs(duracionProgramada - 0.08) < 0.005);
});

test('Área 4 (dspAudio + relojería): cicloConsumoPiper procesa meta/lyrics y descarta sid rezagado', async () => {
    const paquetes = [
        { t: 'meta', sr: 24000, sid: 10 },
        { t: 'meta', sr: 16000, sid: 9 }, // sesión vieja después -> NO debe sobrescribir 24000
        { t: 'lyrics', sid: 10, data: [{ w: 'Hola', s: 0.0, e: 0.5 }] },
    ];
    let idx = 0;

    const env = crearEntornoJS({
        api: {
            obtener_chunk_audio: async () => (idx < paquetes.length ? paquetes[idx++] : null),
        },
        usarFakeTimers: true,
        globals: {
            audioCtx: null,
            gainNode: null,
            volumenPorcentaje: 100,
            pitchLectura: 1.0,
            leyendo: true,
            isPlayingPiper: true,
            currentReadingSession: 10,
            readingSessionID: 10,
            piperQueueTimer: null,
            activeAudioSources: [],
            nextScheduleTime: 0,
            reproducirSecuencia: () => {},
            indiceOracion: 0,
            oracionesPagina: [{ texto: 'Hola' }],
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/motorAudio/dspAudio.js');
    env.window.initAudioContext();

    for (let i = 0; i < 3; i++) {
        env.window.cicloConsumoPiper();
        await new Promise(r => setImmediate(r));
    }

    assert.equal(env.window.piperSampleRate, 24000);
    assert.ok(Array.isArray(env.window.partituraActual));
    assert.equal(env.window.partituraActual[0].w, 'Hola');
});

test('Área 4 (ducking + volumen): sincronizarVolumen y sincronizarDuckingNivel actualizan UI y backend', async () => {
    const duckCalls = [];
    let guardados = 0;
    const env = crearEntornoJS({
        api: {
            set_persistent_duck: async (activo, nivel) => { duckCalls.push({ activo, nivel }); return true; },
        },
        globals: {
            volumenPorcentaje: 100,
            audioCtx: { currentTime: 0.5 },
            gainNode: { gain: { value: 1.0, setTargetAtTime(v) { this.value = v; } } },
            guardarTodosAjustes: () => { guardados += 1; },
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/motorAudio/filtrosLectura.js');
    cargarScript(env.context, 'web/js/modulos/ducking.js');

    env.document.registrarElemento('input', 'rng-volumen-master', { value: '100' });
    env.document.registrarElemento('input', 'num-volumen-master', { value: '100' });
    env.document.registrarElemento('input', 'chk-ducking-volumen', { checked: true });
    env.document.registrarElemento('input', 'rng-ducking-nivel', { value: '20' });
    env.document.registrarElemento('span', 'lbl-ducking-nivel');
    env.document.registrarElemento('div', 'ducking-onda-baja');
    env.document.registrarElemento('div', 'ducking-onda-media');
    env.document.registrarElemento('div', 'ducking-onda-alta');
    env.document.registrarElemento('div', 'ducking-icono-mute');

    env.window.sincronizarVolumen('65');
    assert.equal(env.window.volumenPorcentaje, 65);
    assert.ok(Math.abs(env.window.gainNode.gain.value - 0.65) < 0.001);

    env.window.sincronizarDuckingNivel(30);
    await new Promise(r => setTimeout(r, 15));
    assert.equal(env.document.getElementById('lbl-ducking-nivel').innerText, '30%');
    assert.equal(duckCalls.length, 1);
    assert.deepEqual(duckCalls[0], { activo: true, nivel: 30 });
    assert.equal(guardados, 1);
});

test('Área 4 y 5 (concurrencia): obtenerTraduccionOptimizada deduplica promesas en vuelo y usa caché', async () => {
    let llamadasBackend = 0;
    const env = crearEntornoJS({
        api: {
            traducir_texto_backend: async (txt) => {
                llamadasBackend += 1;
                await new Promise(r => setTimeout(r, 10));
                return { texto_traducido: `TR:${txt}` };
            },
        },
    });
    cargarScript(env.context, 'web/js/core/webview_bridge.js');
    cargarScript(env.context, 'web/js/graficos/karaoke.js');

    // Dos llamadas concurrentes idénticas -> 1 sola llamada real al backend
    const [r1, r2] = await Promise.all([
        env.window.obtenerTraduccionOptimizada('Hello world', 'en', 'es', 'online'),
        env.window.obtenerTraduccionOptimizada('Hello world', 'en', 'es', 'online'),
    ]);
    assert.equal(r1.texto_traducido, 'TR:Hello world');
    assert.equal(r2.texto_traducido, 'TR:Hello world');
    assert.equal(llamadasBackend, 1);

    // Tercera llamada desde caché -> sigue en 1 llamada backend
    const r3 = await env.window.obtenerTraduccionOptimizada('Hello world', 'en', 'es', 'online');
    assert.equal(r3.texto_traducido, 'TR:Hello world');
    assert.equal(llamadasBackend, 1);
});
