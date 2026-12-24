import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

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

test('integridad de los 10 diccionarios locales/*.json y cobertura completa de LiraAI + Modo Teatro', async () => {
  const localesMod = await localesPromise;
  assert.deepEqual([...localesMod.IDIOMAS_SOPORTADOS], IDIOMAS);

  const clavesRequeridasIaTeatro = [
    'lbl-ia-saludo-1',
    'lbl-ia-saludo-2',
    'ttl-teatro-activo-aviso',
    'msg-teatro-activo-aviso',
    'btn-apagar-teatro',
    'btn-entendido',
    'lbl-ia-res-resumen',
    'lbl-ia-res-conclusiones',
    'lbl-ia-res-conceptos',
    'lbl-ia-res-flashcards',
    'msg-ia-generando-analisis',
    'msg-ia-analizando-respuesta',
    'msg-ia-indexando-doc',
    'btn-ia-ver-fuentes',
    'lbl-ia-relevancia',
    'btn-ia-saltar-fuente',
    'prompt-ia-chip-trata',
    'prompt-ia-chip-puntos',
    'prompt-ia-chip-metodo',
  ];

  const clavesEs = Object.keys(localesMod.LOCALES_I18N.es);
  assert.ok(clavesEs.length >= 200, `Se esperaban >=200 claves en es.json, halladas ${clavesEs.length}`);

  for (const lang of IDIOMAS) {
    const jsonPath = path.join(ROOT, 'web', 'src', 'i18n', 'locales', `${lang}.json`);
    const jsonDict = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const bundledDict = localesMod.LOCALES_I18N[lang];

    assert.deepEqual(Object.keys(bundledDict), Object.keys(jsonDict), `Claves distintas entre JSON y LOCALES_I18N.${lang}`);
    for (const k of clavesRequeridasIaTeatro) {
      assert.ok(
        typeof bundledDict[k] === 'string' && bundledDict[k].trim().length > 0,
        `Falta o está vacía la clave requerida "${k}" en ${lang}.json`
      );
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

const CLAVES_HTML_PERMITIDAS = new Set([]);
const ENTIDAD_HTML_RE = /&(?:[a-zA-Z][a-zA-Z0-9]+|#\d+|#x[0-9a-fA-F]+);/g;

test('locales/*.json: ninguna traducción contiene entidades HTML literales escapadas', () => {
  const hallazgos = [];
  for (const lang of IDIOMAS) {
    const jsonPath = path.join(ROOT, 'web', 'src', 'i18n', 'locales', `${lang}.json`);
    const dict = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    for (const [clave, valor] of Object.entries(dict)) {
      if (typeof valor !== 'string' || CLAVES_HTML_PERMITIDAS.has(clave)) continue;
      const matches = valor.match(ENTIDAD_HTML_RE);
      if (matches) {
        hallazgos.push(`${lang}.json[${clave}]: ${matches.join(', ')}`);
      }
    }
  }
  assert.deepEqual(
    hallazgos,
    [],
    `Se encontraron entidades HTML literales en locales/*.json:\n  - ${hallazgos.join('\n  - ')}`
  );
});
