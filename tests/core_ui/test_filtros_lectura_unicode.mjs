import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarFiltrosLecturaPure() {
  const entry = path.join(ROOT, 'web', 'src', 'engines', 'audio', 'filtrosLecturaPure.ts');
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

const modPromise = cargarFiltrosLecturaPure();

test('aplicarMascaraParentesisPure preserva palabras en ruso, japonés, chino, coreano, árabe, hindi y bengalí', async () => {
  const { aplicarMascaraParentesisPure } = await modPromise;
  const muestras = [
    { idioma: 'ru', palabras: ['Привет', 'мир', '2026'], esperado: 'Привет мир 2026' },
    { idioma: 'ja', palabras: ['こんにちは', 'モジュラー設計'], esperado: 'こんにちは モジュラー設計' },
    { idioma: 'zh-CN', palabras: ['你好', '模块化架构'], esperado: '你好 模块化架构' },
    { idioma: 'ko', palabras: ['안녕하세요', '아키텍처'], esperado: '안녕하세요 아키텍처' },
    { idioma: 'ar', palabras: ['مرحبا', 'بالعالم'], esperado: 'مرحبا بالعالم' },
    { idioma: 'hi', palabras: ['नमस्ते', 'संरचना'], esperado: 'नमस्ते संरचना' },
    { idioma: 'bn', palabras: ['নমস্কার', 'আর্কিটেকচার'], esperado: 'নমস্কার আর্কিটেকচার' },
  ];

  for (const m of muestras) {
    const entrada = m.palabras.map((texto) => ({ texto }));
    const res = aplicarMascaraParentesisPure(entrada, {});
    assert.equal(res.textoClean, m.esperado, `[${m.idioma}] Se descartaron palabras no latinas`);
    assert.equal(res.listaVisual.length, m.palabras.length, `[${m.idioma}] listaVisual incompleta`);
  }
});

test('aplicarMascaraParentesisPure sigue ignorando puntuación pura y paréntesis opcionales', async () => {
  const { aplicarMascaraParentesisPure } = await modPromise;
  const entrada = [
    { texto: 'Привет' },
    { texto: '---' },
    { texto: '(nota)' },
    { texto: 'мир' },
  ];
  const res = aplicarMascaraParentesisPure(entrada, { saltarParen: true });
  assert.equal(res.textoClean, 'Привет мир');
});
