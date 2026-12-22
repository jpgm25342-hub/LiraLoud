import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarModuloPure(relPath) {
  const entry = path.join(ROOT, relPath);
  const res = buildSync({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    target: 'es2022',
  });
  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const dspPromise = cargarModuloPure('web/src/engines/audio/dspAudioPure.ts');
const karaokePromise = cargarModuloPure('web/src/engines/audio/karaokePure.ts');

test('decodificarBase64APcmFloat32 decodifica PCM16 little-endian a Float32 normalizado', async () => {
  const dsp = await dspPromise;
  assert.equal(dsp.decodificarBase64APcmFloat32('').length, 0);

  const int16 = new Int16Array([0, 16384, -32768, 32767]);
  const b64 = Buffer.from(int16.buffer).toString('base64');
  const float32 = dsp.decodificarBase64APcmFloat32(b64);

  assert.equal(float32.length, 4);
  assert.equal(float32[0], 0);
  assert.ok(Math.abs(float32[1] - 0.5) < 1e-6);
  assert.equal(float32[2], -1);
  assert.ok(Math.abs(float32[3] - 32767 / 32768) < 1e-6);
});

test('calcularDelayFinFrasePiper calcula solapamiento gapless y cola final', async () => {
  const dsp = await dspPromise;
  assert.equal(dsp.calcularDelayFinFrasePiper(2.0, 1.5, true), 0);
  assert.equal(dsp.calcularDelayFinFrasePiper(1.0, 1.5, true), 220);
  assert.ok(Math.abs(dsp.calcularDelayFinFrasePiper(1.0, 1.05, true) - 50) < 1e-9);
  assert.ok(Math.abs(dsp.calcularDelayFinFrasePiper(1.0, 1.2, false) - 240) < 1e-9);
  assert.equal(dsp.calcularDelayFinFrasePiper(1.0, 1.0, false), 0);
});

test('perfiles DSP Kokoro, Piper y personalizado resuelven filtros y compresor esperados', async () => {
  const dsp = await dspPromise;
  assert.ok(dsp.PERFILES_DSP_KOKORO.cristalino.filtros.length === 2);
  assert.ok(dsp.PERFILES_DSP_PIPER.anti_siseo.filtros[0].frequency === 5000);

  const pers = dsp.construirPerfilPiperPersonalizado({
    graves: 3.5,
    medios: 0.05,
    agudos: -2.0,
    corte: 9500,
  });
  assert.equal(pers.filtros.length, 3);
  assert.equal(pers.filtros[0].gain, 3.5);
  assert.equal(pers.filtros[1].gain, -2.0);
  assert.equal(pers.filtros[2].type, 'lowpass');
  assert.equal(pers.filtros[2].frequency, 9500);

  assert.equal(
    dsp.resolverPerfilDspActivo({ vozId: 'kokoro-es-dora', perfilKokoro: 'natural' }),
    null
  );
  assert.equal(
    dsp.resolverPerfilDspActivo({ vozId: 'Local-es-piper.onnx', perfilPiper: 'natural' }),
    null
  );
  const activoPers = dsp.resolverPerfilDspActivo({
    vozId: 'Local-es-piper.onnx',
    perfilPiper: 'personalizado',
    eqPersonalizado: { graves: 4, medios: 0, agudos: 0, corte: 14000 },
  });
  assert.equal(activoPers.filtros.length, 1);
});

test('alineación karaoke Latina, CJK (_cjkSlice), caché por pIdx y progreso fraccional', async () => {
  const k = await karaokePromise;
  assert.equal(k.normUnicodeKaraoke('¡Hola, Mundo!'), 'holamundo');

  const stLat = k.crearEstadoAlineacionKaraoke();
  const palabrasLat = [{ texto: 'Hola,' }, { texto: 'mundo!' }, { texto: 'LiraLoud.' }];
  const m1 = k.resolverPalabraKaraokePure({ w: 'Hola', s: 0, e: 0.4, vIdx: 0 }, palabrasLat, 0, stLat);
  const m2 = k.resolverPalabraKaraokePure({ w: 'mundo', s: 0.4, e: 0.8, vIdx: 1 }, palabrasLat, 1, stLat);
  assert.equal(m1?.texto, 'Hola,');
  assert.equal(m2?.texto, 'mundo!');
  assert.equal(k.resolverPalabraKaraokePure({ w: 'otro', s: 0.4, e: 0.8 }, palabrasLat, 1, stLat), m2);

  const stCjk = k.crearEstadoAlineacionKaraoke();
  const palabrasCjk = [{ texto: '你好世界' }];
  const c1 = k.resolverPalabraKaraokePure({ w: '你好', s: 0, e: 0.3 }, palabrasCjk, 0, stCjk);
  const c2 = k.resolverPalabraKaraokePure({ w: '世界', s: 0.3, e: 0.6 }, palabrasCjk, 1, stCjk);
  assert.deepEqual(c1?._cjkSlice, { startFrac: 0, endFrac: 0.5 });
  assert.deepEqual(c2?._cjkSlice, { startFrac: 0.5, endFrac: 1 });

  assert.ok(Math.abs(k.calcularProgresoPalabraKaraoke(0.5, { w: 'a', s: 0.2, e: 0.8 }) - 0.5) < 1e-9);
  assert.equal(k.calcularProgresoPalabraKaraoke(1.5, { w: 'a', s: 0.2, e: 0.8 }), 1);
  assert.equal(k.calcularProgresoPalabraKaraoke(0.5, { w: 'a', s: 0.5, e: 0.5 }), 0);
});

test('calcularLimitesHorno, esVozLocalSegura y sanitizarMotorTraduccionPrivacidad', async () => {
  const k = await karaokePromise;
  assert.deepEqual(k.calcularLimitesHorno('Local-es.onnx', true), { limitePalabras: 150, limiteOraciones: 3 });
  assert.deepEqual(k.calcularLimitesHorno('kokoro-dora', false), { limitePalabras: 80, limiteOraciones: 2 });
  assert.deepEqual(k.calcularLimitesHorno('Local-es.onnx', false), { limitePalabras: 1500, limiteOraciones: 35 });
  assert.deepEqual(k.calcularLimitesHorno('es-MX-DaliaNeural', false), { limitePalabras: 1200, limiteOraciones: 28 });

  assert.equal(k.esVozLocalSegura('Local-es_ES-davefx-medium'), true);
  assert.equal(k.esVozLocalSegura('kokoro-es-dora'), true);
  assert.equal(k.esVozLocalSegura('mi_voz.onnx'), true);
  assert.equal(k.esVozLocalSegura('es-MX-DaliaNeural'), false);
  assert.equal(k.esVozLocalSegura('Microsoft Helena Online (Natural)'), false);

  assert.equal(k.sanitizarMotorTraduccionPrivacidad('online', true), 'offline');
  assert.equal(k.sanitizarMotorTraduccionPrivacidad('hibrido', true), 'offline');
  assert.equal(k.sanitizarMotorTraduccionPrivacidad('online', false), 'online');
});

test('karaokeSecuencia solo activa tieneMarcaTeatro en modo marcaje/comic (no bloquea dos_puntos)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'web/src/engines/audio/karaokeSecuencia.ts'),
    'utf8'
  );
  assert.match(
    src,
    /const\s+tieneMarcaTeatro\s*=\s*Boolean\(\s*esModoMarcaje\s*&&\s*oracion\.personaje_teatro\s*\)/,
    'tieneMarcaTeatro debe requerir esModoMarcaje para no desactivar el detector Nombre: del backend en modo dos_puntos'
  );
});
