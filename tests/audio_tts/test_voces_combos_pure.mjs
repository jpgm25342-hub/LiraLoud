import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

const vocesPurePromise = cargarModuloPure('web/src/engines/audio/vocesPure.ts');

test('esVozOnlineRestringida detecta voces online, natural y no locales, pero no motores extendidos', async () => {
  const { esVozOnlineRestringida } = await vocesPurePromise;

  assert.equal(esVozOnlineRestringida('es-MX-DaliaNeural'), true);
  assert.equal(esVozOnlineRestringida('Microsoft Sabina Online (Natural)'), true);
  assert.equal(esVozOnlineRestringida('Local-es_ES-davefx-medium.onnx'), false);
  assert.equal(esVozOnlineRestringida('kokoro_af_heart'), false);
  assert.equal(esVozOnlineRestringida('local-custom.onnx'), false);
  assert.equal(esVozOnlineRestringida('Local-voice-online'), true);

  // Extended local engines: kokoro:, pocket:, kitten-pico:, kitten-mini:, supertonic:, coqui:, mms:, onecore:
  assert.equal(esVozOnlineRestringida('kokoro:af_bella'), false);
  assert.equal(esVozOnlineRestringida('pocket:clone1'), false);
  assert.equal(esVozOnlineRestringida('kitten-pico:Paul'), false);
  assert.equal(esVozOnlineRestringida('kitten-mini:Javier'), false);
  assert.equal(esVozOnlineRestringida('supertonic:M1'), false);
  assert.equal(esVozOnlineRestringida('coqui:es_css10'), false);
  assert.equal(esVozOnlineRestringida('mms:spa'), false);
  assert.equal(esVozOnlineRestringida('onecore:es_ES_Helena'), false);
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

test('clasificarVozPython maneja motores locales extendidos con y sin privacidad', async () => {
  const { clasificarVozPython } = await vocesPurePromise;

  const pico = { id: 'kitten-pico:Paul', nombre: 'Paul (Kitten Pico)', tipo: 'local' };
  const mini = { id: 'kitten-mini:Javier', nombre: 'Javier (Kitten Mini)', tipo: 'local' };
  const supertonic = { id: 'supertonic:M1', nombre: 'M1 (Supertonic)', tipo: 'local' };
  const coqui = { id: 'coqui:es_css10', nombre: 'CSS10 (Coqui)', tipo: 'local' };
  const mmsSpa = { id: 'mms:spa', nombre: 'MMS Español', tipo: 'local' };
  const mmsEng = { id: 'mms:eng', nombre: 'MMS Inglés', tipo: 'local' };
  const pocket = { id: 'pocket:clone1', nombre: 'Clon 1 (Pocket)', tipo: 'local' };

  // En modo normal (langFilter='es') deben ser aceptados y preservar id exacto (sin 'Local-')
  assert.deepEqual(clasificarVozPython(pico, 'es', 'es', false), {
    id: 'kitten-pico:Paul',
    nombre: 'Paul (Kitten Pico)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(mini, 'es', 'es', false), {
    id: 'kitten-mini:Javier',
    nombre: 'Javier (Kitten Mini)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(supertonic, 'es', 'es', false), {
    id: 'supertonic:M1',
    nombre: 'M1 (Supertonic)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(coqui, 'es', 'es', false), {
    id: 'coqui:es_css10',
    nombre: 'CSS10 (Coqui)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(mmsSpa, 'es', 'es', false), {
    id: 'mms:spa',
    nombre: 'MMS Español',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(pocket, 'es', 'es', false), {
    id: 'pocket:clone1',
    nombre: 'Clon 1 (Pocket)',
    origen: 'piper',
  });

  // mms:eng NO debe coincidir con langFilter='es'
  assert.equal(clasificarVozPython(mmsEng, 'es', 'es', false), null);
  // pero sí debe coincidir con langFilter='en'
  assert.deepEqual(clasificarVozPython(mmsEng, 'en', 'en', false), {
    id: 'mms:eng',
    nombre: 'MMS Inglés',
    origen: 'piper',
  });

  // En MODO PRIVACIDAD ESTRICTA (modoPrivacidadActivo=true): TODOS los locales extendidos deben mantenerse
  assert.deepEqual(clasificarVozPython(pico, 'es', 'es', true), {
    id: 'kitten-pico:Paul',
    nombre: 'Paul (Kitten Pico)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(supertonic, 'es', 'es', true), {
    id: 'supertonic:M1',
    nombre: 'M1 (Supertonic)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(coqui, 'es', 'es', true), {
    id: 'coqui:es_css10',
    nombre: 'CSS10 (Coqui)',
    origen: 'piper',
  });
  assert.deepEqual(clasificarVozPython(mmsSpa, 'es', 'es', true), {
    id: 'mms:spa',
    nombre: 'MMS Español',
    origen: 'piper',
  });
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

test('vozCoincideConIdioma normaliza prefijos edge- y local- y motores extendidos', async () => {
  const { vozCoincideConIdioma } = await vocesPurePromise;

  assert.equal(vozCoincideConIdioma('es-MX-DaliaNeural', 'es'), true);
  assert.equal(vozCoincideConIdioma('Local-es_ES-davefx-medium.onnx', 'es'), true);
  assert.equal(vozCoincideConIdioma('edge-ja-JP-NanamiNeural', 'ja'), true);
  assert.equal(vozCoincideConIdioma('en-US-JennyNeural', 'es'), false);
  assert.equal(vozCoincideConIdioma('', 'es'), false);

  // Multilingües: supertonic, pocket, kitten-pico
  assert.equal(vozCoincideConIdioma('supertonic:M1', 'es'), true);
  assert.equal(vozCoincideConIdioma('supertonic:M1', 'en'), true);
  assert.equal(vozCoincideConIdioma('supertonic:M1', 'fr'), true);
  assert.equal(vozCoincideConIdioma('pocket:voice1', 'es'), true);
  assert.equal(vozCoincideConIdioma('kitten-pico:Paul', 'es'), true);

  // kitten-mini: soporta 16 idiomas exactos (incluye es, en, fr; rechaza zh, ar)
  assert.equal(vozCoincideConIdioma('kitten-mini:Javier', 'es'), true);
  assert.equal(vozCoincideConIdioma('kitten-mini:Javier', 'en'), true);
  assert.equal(vozCoincideConIdioma('kitten-mini:Javier', 'fr'), true);
  assert.equal(vozCoincideConIdioma('kitten-mini:Javier', 'zh'), false);

  // coqui:es_*
  assert.equal(vozCoincideConIdioma('coqui:es_css10', 'es'), true);
  assert.equal(vozCoincideConIdioma('coqui:es_css10', 'en'), false);

  // mms:spa -> es, mms:eng -> en
  assert.equal(vozCoincideConIdioma('mms:spa', 'es'), true);
  assert.equal(vozCoincideConIdioma('mms:spa', 'en'), false);
  assert.equal(vozCoincideConIdioma('mms:eng', 'en'), true);

  // kokoro prefijos por idioma
  assert.equal(vozCoincideConIdioma('kokoro:ef_dora', 'es'), true);
  assert.equal(vozCoincideConIdioma('kokoro:em_alex', 'es'), true);
  assert.equal(vozCoincideConIdioma('kokoro:af_bella', 'en'), true);
  assert.equal(vozCoincideConIdioma('kokoro:af_bella', 'es'), false);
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

test('vozCoincideConIdioma valida conjuntos exactos de idiomas reales para motores extendidos', async () => {
  const { vozCoincideConIdioma } = await vocesPurePromise;

  // supertonic: 31 exact languages (includes es, en, ja, ko, ar, ru, vi; rejects zh, bn)
  for (const lang of ['es', 'en', 'ja', 'ko', 'ar', 'ru', 'vi']) {
    assert.equal(vozCoincideConIdioma('supertonic:M1', lang), true, `supertonic debe soportar ${lang}`);
  }
  assert.equal(vozCoincideConIdioma('supertonic:M1', 'zh'), false, 'supertonic NO debe soportar zh');
  assert.equal(vozCoincideConIdioma('supertonic:M1', 'bn'), false, 'supertonic NO debe soportar bn');

  // kitten-pico: 8 exact languages (de, en, es, fr, hi, it, pt, ru; rejects ja, ko, zh, ar, bn)
  for (const lang of ['es', 'en', 'de', 'fr', 'hi', 'it', 'pt', 'ru']) {
    assert.equal(vozCoincideConIdioma('kitten-pico:Paul', lang), true, `kitten-pico debe soportar ${lang}`);
  }
  for (const lang of ['ja', 'ko', 'zh', 'ar', 'bn']) {
    assert.equal(vozCoincideConIdioma('kitten-pico:Paul', lang), false, `kitten-pico NO debe soportar ${lang}`);
  }

  // kitten-mini: 16 exact languages (includes es, en, ja, ko, tr, sw; rejects zh, ar, bn)
  for (const lang of ['es', 'en', 'ja', 'ko', 'tr', 'sw']) {
    assert.equal(vozCoincideConIdioma('kitten-mini:Javier', lang), true, `kitten-mini debe soportar ${lang}`);
  }
  for (const lang of ['zh', 'ar', 'bn']) {
    assert.equal(vozCoincideConIdioma('kitten-mini:Javier', lang), false, `kitten-mini NO debe soportar ${lang}`);
  }

  // pocket: 6 exact languages (de, en, es, fr, it, pt; rejects ja, zh, ru)
  for (const lang of ['es', 'en', 'fr', 'de', 'it', 'pt']) {
    assert.equal(vozCoincideConIdioma('pocket:narrador', lang), true, `pocket debe soportar ${lang}`);
  }
  for (const lang of ['ja', 'zh', 'ru']) {
    assert.equal(vozCoincideConIdioma('pocket:narrador', lang), false, `pocket NO debe soportar ${lang}`);
  }
});

test('clasificarVozPython con v.idiomas respeta el array exacto sin filtraciones', async () => {
  const { clasificarVozPython } = await vocesPurePromise;

  // Voz con v.idiomas explícito no soportando 'ja' ni 'zh'
  const picoLimitado = {
    id: 'kitten-pico:Paul',
    nombre: 'Paul (Kitten Pico)',
    tipo: 'local',
    idiomas: ['de', 'en', 'es', 'fr', 'hi', 'it', 'pt', 'ru'],
  };

  assert.ok(clasificarVozPython(picoLimitado, 'es', 'es', false));
  assert.ok(clasificarVozPython(picoLimitado, 'de', 'de', false));
  assert.equal(clasificarVozPython(picoLimitado, 'ja', 'ja', false), null);
  assert.equal(clasificarVozPython(picoLimitado, 'zh', 'zh', false), null);

  // Voz Supertonic con v.idiomas explícito que rechaza zh y bn
  const supertonicVoz = {
    id: 'supertonic:M1',
    nombre: 'M1 (Supertonic)',
    tipo: 'local',
    idiomas: ['ar', 'bg', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'fi', 'fr', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'ko', 'lt', 'lv', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'tr', 'uk', 'vi'],
  };
  assert.ok(clasificarVozPython(supertonicVoz, 'ko', 'ko', false));
  assert.equal(clasificarVozPython(supertonicVoz, 'zh', 'zh', false), null);
  assert.equal(clasificarVozPython(supertonicVoz, 'bn', 'bn', false), null);
});

test('coincideOpcionCombo valida texto, valor exacto y aliases según flags', async () => {
  const { coincideOpcionCombo } = await vocesPurePromise;

  assert.equal(coincideOpcionCombo('Español (España)', 'es', 'spanish castellano', 'esp', false), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish castellano', 'castellano', false), false);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish castellano', 'castellano', true), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish', 'es', true), true);
  assert.equal(coincideOpcionCombo('Español', 'es', 'spanish', 'fr', true), false);
});

test('vocesRuntime.ts ha sido retirado y sus callers no tienen imports *Legacy', () => {
  const legacyBridgePath = path.join(ROOT, 'web/src/core/runtime/vocesRuntime.ts');
  assert.equal(fs.existsSync(legacyBridgePath), false, 'vocesRuntime.ts debe estar eliminado');

  for (const rel of [
    'web/src/engines/audio/gestorVocesEngine.ts',
    'web/src/engines/audio/combosLiveEngine.ts',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(src.includes('vocesRuntime'), false, `${rel} no debe importar vocesRuntime`);
    assert.equal(/\b[a-zA-Z0-9_]+Legacy\b/.test(src), false, `${rel} no debe usar símbolos *Legacy`);
  }
});

test('gestorVocesEngine y exportadorMP3Store importan poblarSelectIdiomas directamente de estadoCatalogos', () => {
  for (const rel of [
    'web/src/engines/audio/gestorVocesEngine.ts',
    'web/src/components/exportadorMP3/exportadorMP3Store.ts',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(
      src.includes("getServicioApp") && src.includes("'poblarSelectIdiomas'"),
      false,
      `${rel} no debe buscar poblarSelectIdiomas en appServices (no se registra ahí)`
    );
    assert.match(
      src,
      /import\s*\{[^}]*poblarSelectIdiomas[^}]*\}\s*from\s*['"][^'"]*estadoCatalogos['"]/,
      `${rel} debe importar poblarSelectIdiomas directamente desde estadoCatalogos`
    );
  }
});
