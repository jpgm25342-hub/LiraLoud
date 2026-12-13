import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function cargarModuloTS(relPath) {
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

const compatModPromise = cargarModuloTS('web/src/components/tiendaVoces/compatibilidadHelpers.ts');

test('compatibilidadHelpers: normalizarCompatibilidadVoz con datos validos', async () => {
  const m = await compatModPromise;
  const raw = {
    nivel: 'optimal',
    viable: true,
    hilosRecomendados: 4,
    hilosMaximos: 8,
    avisos: ['Aviso prueba'],
    soportaClonacion: false,
  };
  const norm = m.normalizarCompatibilidadVoz(raw);
  assert.deepEqual(norm, {
    nivel: 'optimal',
    viable: true,
    hilosRecomendados: 4,
    hilosMaximos: 8,
    avisos: ['Aviso prueba'],
    soportaClonacion: false,
  });
});

test('compatibilidadHelpers: normalizarCompatibilidadVoz con datos invalidos o faltantes retorna undefined', async () => {
  const m = await compatModPromise;
  assert.equal(m.normalizarCompatibilidadVoz(null), undefined);
  assert.equal(m.normalizarCompatibilidadVoz(undefined), undefined);
  assert.equal(m.normalizarCompatibilidadVoz('cadena'), undefined);
  assert.equal(m.normalizarCompatibilidadVoz({ nivel: 'invalido' }), undefined);
  assert.equal(m.normalizarCompatibilidadVoz({ nivel: 'optimal', hilosRecomendados: 'no-num' }), undefined);
});

test('compatibilidadHelpers: obtenerMetaBadgeCompatibilidad genera etiquetas y clases para los 3 niveles', async () => {
  const m = await compatModPromise;
  const opt = m.obtenerMetaBadgeCompatibilidad({
    nivel: 'optimal',
    viable: true,
    hilosRecomendados: 4,
    hilosMaximos: 6,
    avisos: [],
  });
  assert.equal(opt.etiqueta, 'Óptimo');
  assert.equal(opt.claseTono, 'tts-compat-optimo');
  assert.ok(opt.titulo.includes('Hilos: 4–6'));

  const cable = m.obtenerMetaBadgeCompatibilidad({
    nivel: 'cable_recommended',
    viable: true,
    hilosRecomendados: 2,
    hilosMaximos: 2,
    avisos: ['Batería baja'],
  });
  assert.equal(cable.etiqueta, 'Mejor con cable');
  assert.equal(cable.claseTono, 'tts-compat-cable');
  assert.ok(cable.titulo.includes('Batería baja'));

  const lento = m.obtenerMetaBadgeCompatibilidad({
    nivel: 'not_recommended',
    viable: false,
    hilosRecomendados: 1,
    hilosMaximos: 1,
    avisos: ['Hardware modesto'],
  });
  assert.equal(lento.etiqueta, 'Lento en esta PC');
  assert.equal(lento.claseTono, 'tts-compat-lento');
  assert.ok(lento.titulo.includes('Hardware modesto'));
});

test('compatibilidadHelpers: resolverModeloDesdeVozId mapea correctamente prefijos y sufijos de motores', async () => {
  const m = await compatModPromise;
  assert.equal(m.resolverModeloDesdeVozId('Local-es_ES-claude-high.onnx'), 'piper-high');
  assert.equal(m.resolverModeloDesdeVozId('Local-es_ES-davefx-medium.onnx'), 'piper-medium');
  assert.equal(m.resolverModeloDesdeVozId('es_ES-claude-high'), 'piper-high');
  assert.equal(m.resolverModeloDesdeVozId('es_ES-davefx-medium'), 'piper-medium');
  assert.equal(m.resolverModeloDesdeVozId('pocket:es_cloned_1'), 'pocket-tts');
  assert.equal(m.resolverModeloDesdeVozId('kokoro:af_bella'), 'kokoro-82m');
  assert.equal(m.resolverModeloDesdeVozId('kitten-pico:voice1'), 'kitten-tts-2-pico');
  assert.equal(m.resolverModeloDesdeVozId('kitten-mini:voice1'), 'kitten-tts-2-mini');
  assert.equal(m.resolverModeloDesdeVozId('mms:spa'), 'mms-tts');
  assert.equal(m.resolverModeloDesdeVozId('coqui:vits-es'), 'coqui-vits');
  assert.equal(m.resolverModeloDesdeVozId('supertonic:voice1'), 'supertonic-3');
  assert.equal(m.resolverModeloDesdeVozId('onecore:es_ES_Helena'), 'win-onecore');
  assert.equal(m.resolverModeloDesdeVozId('Microsoft Server Speech Translation Color Speech (es-ES, AlvaroNeural)'), 'edge-tts');
  assert.equal(m.resolverModeloDesdeVozId('es-ES-AlvaroNeural'), 'edge-tts');
});
