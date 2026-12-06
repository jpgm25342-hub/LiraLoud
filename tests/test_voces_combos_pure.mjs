import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

const vocesPurePromise = cargarModuloPure('web/src/engines/audio/vocesPure.ts');

test('esVozOnlineRestringida detecta voces online, natural y no locales', async () => {
  const { esVozOnlineRestringida } = await vocesPurePromise;

  assert.equal(esVozOnlineRestringida('es-MX-DaliaNeural'), true);
  assert.equal(esVozOnlineRestringida('Microsoft Sabina Online (Natural)'), true);
  assert.equal(esVozOnlineRestringida('Local-es_ES-davefx-medium.onnx'), false);
  assert.equal(esVozOnlineRestringida('kokoro_af_heart'), false);
  assert.equal(esVozOnlineRestringida('local-custom.onnx'), false);
  assert.equal(esVozOnlineRestringida('Local-voice-online'), true);
});

test('clasificarVozPython clasifica voces nube y piper con y sin privacidad', async () => {
  const { clasificarVozPython } = await vocesPurePromise;

  const nube = { id: 'es-MX-DaliaNeural', nombre: 'Dalia (Edge)', tipo: 'nube' };
  const piper = { id: 'es_ES-davefx-medium.onnx', nombre: 'DaveFX (Piper)', tipo: 'local' };

  assert.deepEqual(clasificarVozPython(nube, 'es', 'es', false), {
    id: 'es-MX-DaliaNeural',
    nombre: 'Dalia (Edge)',
    origen: 'nube',
  });
  assert.equal(clasificarVozPython(nube, 'es', 'es', true), null);
  assert.equal(clasificarVozPython(nube, 'fr', 'fr', false), null);

  assert.deepEqual(clasificarVozPython(piper, 'es', 'es', true), {
    id: 'Local-es_ES-davefx-medium.onnx',
    nombre: 'DaveFX (Piper)',
    origen: 'piper',
  });
  assert.equal(clasificarVozPython(piper, 'en', 'en', false), null);
});

test('clasificarVozSistema filtra Online/Natural en modo privacidad y respeta idioma', async () => {
  const { clasificarVozSistema } = await vocesPurePromise;

  const online = { name: 'Microsoft Sabina Online (Natural)', lang: 'es-MX' };
  const local = { name: 'Microsoft Helena Desktop', lang: 'es-ES' };

  assert.deepEqual(clasificarVozSistema(online, 'es', false), {
    id: 'Microsoft Sabina Online (Natural)',
    nombre: 'Microsoft Sabina Online (Natural)',
    origen: 'navegador',
  });
  assert.equal(clasificarVozSistema(online, 'es', true), null);
  assert.deepEqual(clasificarVozSistema(local, 'es', true), {
    id: 'Microsoft Helena Desktop',
    nombre: 'Microsoft Helena Desktop',
    origen: 'navegador',
  });
  assert.equal(clasificarVozSistema(local, 'fr', false), null);
});

test('recolectarVocesDisponiblesPure combina Python y sistema respetando privacidad', async () => {
  const { recolectarVocesDisponiblesPure } = await vocesPurePromise;

  const vocesPython = [
    { id: 'es-MX-DaliaNeural', nombre: 'Dalia (Edge)', tipo: 'nube' },
    { id: 'es_ES-davefx-medium.onnx', nombre: 'DaveFX (Piper)', tipo: 'local' },
  ];
  const vocesSistema = [
    { name: 'Microsoft Sabina Online (Natural)', lang: 'es-MX' },
    { name: 'Microsoft Helena Desktop', lang: 'es-ES' },
  ];

  const normal = recolectarVocesDisponiblesPure(vocesPython, vocesSistema, 'es', false);
  assert.equal(normal.length, 4);
  assert.deepEqual(
    normal.map((v) => v.origen),
    ['nube', 'piper', 'navegador', 'navegador']
  );

  const privado = recolectarVocesDisponiblesPure(vocesPython, vocesSistema, 'es', true);
  assert.equal(privado.length, 2);
  assert.deepEqual(
    privado.map((v) => v.id),
    ['Local-es_ES-davefx-medium.onnx', 'Microsoft Helena Desktop']
  );
});

test('vozCoincideConIdioma normaliza prefijos edge- y local-', async () => {
  const { vozCoincideConIdioma } = await vocesPurePromise;

  assert.equal(vozCoincideConIdioma('es-MX-DaliaNeural', 'es'), true);
  assert.equal(vozCoincideConIdioma('Local-es_ES-davefx-medium.onnx', 'es'), true);
  assert.equal(vozCoincideConIdioma('edge-ja-JP-NanamiNeural', 'ja'), true);
  assert.equal(vozCoincideConIdioma('en-US-JennyNeural', 'es'), false);
  assert.equal(vozCoincideConIdioma('', 'es'), false);
});

test('resolverCodigoIdiomaLive mapea alias multilingües y usa fallback', async () => {
  const { resolverCodigoIdiomaLive, MAPA_IDIOMAS_LIVE_ALIAS } = await vocesPurePromise;

  assert.equal(Object.keys(MAPA_IDIOMAS_LIVE_ALIAS).length >= 30, true);
  assert.equal(resolverCodigoIdiomaLive('  Español ', 'en'), 'es');
  assert.equal(resolverCodigoIdiomaLive('mexico', 'es'), 'es-mx');
  assert.equal(resolverCodigoIdiomaLive('日本語', 'es'), 'ja');
  assert.equal(resolverCodigoIdiomaLive('한국어', 'es'), 'ko');
  assert.equal(resolverCodigoIdiomaLive('desconocido', 'pt'), 'pt');
  assert.equal(resolverCodigoIdiomaLive('fr', ''), 'fr');
});

test('coincideOpcionCombo valida texto, valor exacto y aliases según flags', async () => {
  const { coincideOpcionCombo } = await vocesPurePromise;

  assert.equal(coincideOpcionCombo('Español (España)', 'es', 'spanish castellano', 'esp', false), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish castellano', 'castellano', false), false);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish castellano', 'castellano', true), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish', 'es', true), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish', 'fr', true), false);
});
