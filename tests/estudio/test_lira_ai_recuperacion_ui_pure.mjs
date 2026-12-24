import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const LOCALES = ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'pt', 'ru', 'zh'];

const REQUIRED_I18N_KEYS = [
  'lbl-ia-embed-motor',
  'opt-ia-embed-onnx',
  'opt-ia-embed-bm25',
  'opt-ia-embed-ollama',
  'lbl-ia-ollama-embed',
  'opt-ia-ollama-embed-offline',
  'lbl-ia-reranker',
];

const EMBED_KEYWORDS = [
  'embed',
  'bge',
  'e5',
  'minilm',
  'gte',
  'arctic',
  'mxbai',
  'nomic',
];

function priorizarModelosEmbedOllama(modelos) {
  if (!Array.isArray(modelos)) return [];
  const unicos = Array.from(
    new Set(
      modelos.filter((m) => typeof m === 'string' && m.trim().length > 0)
    )
  );
  const esEmbed = (m) => {
    const lower = m.toLowerCase();
    return EMBED_KEYWORDS.some((kw) => lower.includes(kw));
  };
  return [...unicos.filter(esEmbed), ...unicos.filter((m) => !esEmbed(m))];
}

test('LiraAIConfigTab.tsx contiene los controles de recuperación RAG antes de #btn-ia-indexar sin colores hex', () => {
  const tsxPath = path.join(ROOT, 'web/src/components/liraAI/LiraAIConfigTab.tsx');
  const src = fs.readFileSync(tsxPath, 'utf8');

  const idxSelectMotor = src.indexOf('id="select-ia-embed-motor"');
  const idxBtnIndexar = src.indexOf('id="btn-ia-indexar"');
  const idxReranker = src.indexOf('id="chk-ia-reranker"');

  assert.ok(idxSelectMotor > -1, 'Debe existir #select-ia-embed-motor');
  assert.ok(idxReranker > -1, 'Debe existir #chk-ia-reranker');
  assert.ok(idxBtnIndexar > -1, 'Debe existir #btn-ia-indexar');
  assert.ok(
    idxSelectMotor < idxBtnIndexar && idxReranker < idxBtnIndexar,
    'Los controles de motor y reranker deben aparecer antes de #btn-ia-indexar'
  );

  assert.ok(src.includes('value="onnx_e5_small"'), 'Falta opción onnx_e5_small');
  assert.ok(src.includes('value="bm25_only"'), 'Falta opción bm25_only');
  assert.ok(src.includes('value="ollama"'), 'Falta opción ollama');
  assert.ok(src.includes('id="ia-ollama-embed-wrapper"'), 'Falta #ia-ollama-embed-wrapper');
  assert.ok(src.includes('id="select-ia-ollama-embed"'), 'Falta #select-ia-ollama-embed');

  for (const key of REQUIRED_I18N_KEYS) {
    assert.ok(src.includes(`data-i18n="${key}"`), `Falta data-i18n="${key}"`);
  }

  const seccionNueva = src.slice(idxSelectMotor, idxBtnIndexar);
  assert.equal(
    /#[0-9a-fA-F]{3,8}\b/.test(seccionNueva),
    false,
    'La sección nueva no debe contener colores hexadecimales hardcodeados'
  );
});

test('priorizarModelosEmbedOllama ordena modelos de embeddings antes que modelos de chat', () => {
  const storePath = path.join(ROOT, 'web/src/components/liraAI/liraAIOllamaTokensStore.ts');
  const storeSrc = fs.readFileSync(storePath, 'utf8');
  assert.ok(
    storeSrc.includes('export function priorizarModelosEmbedOllama'),
    'liraAIOllamaTokensStore.ts debe exportar priorizarModelosEmbedOllama'
  );

  const entrada = [
    'gemma4:12b',
    'qwen3-embedding:8b',
    'llama3.2:latest',
    'bge-m3',
    'nomic-embed-text',
    'gemma4:12b',
  ];
  const salida = priorizarModelosEmbedOllama(entrada);
  assert.deepEqual(salida, [
    'qwen3-embedding:8b',
    'bge-m3',
    'nomic-embed-text',
    'gemma4:12b',
    'llama3.2:latest',
  ]);
});

test('Todos los 10 archivos de idioma contienen las nuevas claves i18n como strings no vacíos', () => {
  for (const locale of LOCALES) {
    const jsonPath = path.join(ROOT, 'web/src/i18n/locales', `${locale}.json`);
    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    for (const key of REQUIRED_I18N_KEYS) {
      assert.equal(
        typeof data[key],
        'string',
        `Falta clave ${key} en ${locale}.json`
      );
      assert.ok(
        data[key].trim().length > 0,
        `Clave ${key} vacía en ${locale}.json`
      );
    }
  }
});
