import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const IDIOMAS = ['es', 'en', 'fr', 'de', 'zh', 'pt', 'ru', 'ar', 'hi', 'bn'];

function cargarI18nPure() {
  const entry = path.join(ROOT, 'web', 'src', 'i18n', 'i18nPure.ts');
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

function cargarLocalesIndex() {
  const entry = path.join(ROOT, 'web', 'src', 'i18n', 'locales', 'index.ts');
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

const purePromise = cargarI18nPure();
const localesPromise = cargarLocalesIndex();

test('paridad 1:1 exacta de los 10 diccionarios locales/*.json contra web/js/i18n/*.js', async () => {
  const localesMod = await localesPromise;
  assert.deepEqual([...localesMod.IDIOMAS_SOPORTADOS], IDIOMAS);

  for (const lang of IDIOMAS) {
    const jsPath = path.join(ROOT, 'web', 'js', 'i18n', `${lang}.js`);
    const jsonPath = path.join(ROOT, 'web', 'src', 'i18n', 'locales', `${lang}.json`);
    const ctx = { window: { LIRA_I18N: {} } };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(jsPath, 'utf8'), ctx);

    const legacyDict = ctx.window.LIRA_I18N[lang];
    const jsonDict = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const bundledDict = localesMod.LOCALES_I18N[lang];

    assert.deepEqual(Object.keys(jsonDict), Object.keys(legacyDict), `Claves distintas en ${lang}.json`);
    for (const key of Object.keys(legacyDict)) {
      assert.strictEqual(jsonDict[key], legacyDict[key], `Valor distinto en ${lang}.json[${key}]`);
      assert.strictEqual(bundledDict[key], legacyDict[key], `Valor distinto en LOCALES_I18N.${lang}[${key}]`);
    }
  }
});

test('esCodigoIdiomaValido valida códigos soportados y rechaza valores inválidos o de prototipo', async () => {
  const m = await purePromise;
  const { LOCALES_I18N } = await localesPromise;

  for (const lang of IDIOMAS) {
    assert.equal(m.esCodigoIdiomaValido(lang, LOCALES_I18N), true);
  }
  assert.equal(m.esCodigoIdiomaValido('it', LOCALES_I18N), false);
  assert.equal(m.esCodigoIdiomaValido('', LOCALES_I18N), false);
  assert.equal(m.esCodigoIdiomaValido('toString', LOCALES_I18N), false);
  assert.equal(m.esCodigoIdiomaValido('constructor', LOCALES_I18N), false);
  assert.equal(m.esCodigoIdiomaValido(null, LOCALES_I18N), false);
  assert.equal(m.esCodigoIdiomaValido(123, LOCALES_I18N), false);
});

test('resolverValorI18n y buscarTextoRawI18n siguen cadena de fallback lang -> es -> en -> fallback -> key', async () => {
  const m = await purePromise;
  const dicts = {
    es: { solo_es: 'En español', vacio_es: '', solo_en: '' },
    en: { solo_es: 'In English', vacio_es: 'English fallback', solo_en: 'Only EN' },
    fr: { solo_es: '', vacio_es: '', solo_en: '', propio: 'En français' },
    de: {}, zh: {}, pt: {}, ru: {}, ar: {}, hi: {}, bn: {},
  };

  assert.equal(m.resolverValorI18n(dicts, 'fr', 'propio'), 'En français');
  assert.equal(m.resolverValorI18n(dicts, 'fr', 'solo_es'), 'En español');
  assert.equal(m.resolverValorI18n(dicts, 'fr', 'solo_en'), undefined);
  assert.equal(m.resolverValorI18n(dicts, 'fr', ''), undefined);

  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'propio'), 'En français');
  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'solo_es'), 'En español');
  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'vacio_es'), 'English fallback');
  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'solo_en'), 'Only EN');
  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'inexistente', 'Alternativa'), 'Alternativa');
  assert.equal(m.buscarTextoRawI18n(dicts, 'fr', 'inexistente'), 'inexistente');
});

test('interpolarTextoI18n y traducirTextoPure interpolan {param} y manejan fallback + params', async () => {
  const m = await purePromise;
  const { LOCALES_I18N } = await localesPromise;

  assert.equal(
    m.interpolarTextoI18n('Página {actual} de {total} ({faltante})', { actual: 0, total: 12 }),
    'Página 0 de 12 ({faltante})'
  );
  assert.equal(
    m.traducirTextoPure(LOCALES_I18N, 'es', ''),
    ''
  );
  assert.equal(
    m.traducirTextoPure(LOCALES_I18N, 'es', 'clave_inexistente_demo', 'Paso {n} ({ok})', { n: 3, ok: false }),
    'Paso 3 (false)'
  );
  assert.equal(
    m.traducirTextoPure(LOCALES_I18N, 'en', 'tour-paso3-sub2-instruccion', { palabra: 'LiraLoud' }),
    LOCALES_I18N.en['tour-paso3-sub2-instruccion'].replace('{palabra}', 'LiraLoud')
  );
});
