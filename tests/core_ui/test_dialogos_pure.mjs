import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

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

const purePromise = cargarModuloTS('web/src/core/dialogos/dialogosPure.ts');
const dataPromise = cargarModuloTS('web/src/core/dialogos/iconosSvgData.ts');

test('integridad del catálogo CUERPOS_SVG, ALIAS_CLAVES y construirMapaIconosDialogoSVG', async () => {
  const pure = await purePromise;
  const data = await dataPromise;

  const mapaV3 = pure.construirMapaIconosDialogoSVG();
  const clavesCanonicas = Object.keys(data.CUERPOS_SVG);
  assert.ok(clavesCanonicas.length >= 20, `Se esperaban >=20 iconos canónicos, hallados ${clavesCanonicas.length}`);

  for (const clave of clavesCanonicas) {
    assert.ok(mapaV3[clave], `Falta icono canónico "${clave}" en construirMapaIconosDialogoSVG`);
    assert.strictEqual(
      pure.obtenerIconoDialogoSVG(clave),
      mapaV3[clave],
      `SVG inconsistente para clave canónica "${clave}"`
    );
    assert.match(mapaV3[clave], /^<svg class="lira-svg-icon" /);
  }
  for (const [alias, destino] of Object.entries(data.ALIAS_CLAVES)) {
    assert.ok(data.CUERPOS_SVG[destino], `Alias "${alias}" apunta a clave inexistente "${destino}"`);
  }
});

test('resolverClaveIcono resuelve claves, alias, emojis Unicode y fallback info', async () => {
  const pure = await purePromise;
  const data = await dataPromise;

  for (const clave of Object.keys(data.CUERPOS_SVG)) {
    assert.equal(pure.resolverClaveIcono(clave), clave);
  }
  for (const [alias, esperada] of Object.entries(data.ALIAS_CLAVES)) {
    assert.equal(pure.resolverClaveIcono(alias), esperada);
    assert.equal(pure.resolverClaveIcono(alias.toUpperCase()), esperada);
  }
  for (const [emoji, esperada] of Object.entries(data.MAPA_EMOJI_UNICODE)) {
    assert.equal(pure.resolverClaveIcono(emoji), esperada);
    assert.equal(pure.resolverClaveIcono(`${emoji}\uFE0F`), esperada);
  }

  assert.equal(pure.resolverClaveIcono('desconocido'), 'info');
  assert.equal(pure.resolverClaveIcono(''), 'info');
  assert.equal(pure.resolverClaveIcono(null), 'info');
  assert.equal(pure.resolverClaveIcono('toString'), 'info');
  assert.equal(pure.resolverClaveIcono('constructor'), 'info');
  assert.equal(pure.resolverClaveIcono('inexistente', null), null);
});

test('obtenerIconoDialogoSVG sanitiza extraClass frente a inyeccion XSS', async () => {
  const pure = await purePromise;

  const svgOk = pure.obtenerIconoDialogoSVG('success', 'mi-clase');
  assert.match(svgOk, /^<svg class="lira-svg-icon mi-clase" /);
  assert.match(svgOk, /polyline points="9 12 11\.5 14\.5 15\.5 9\.5"/);

  const svgXss = pure.obtenerIconoDialogoSVG('error', 'ok" onclick="evil()<script>');
  assert.doesNotMatch(svgXss, /onclick=/);
  assert.doesNotMatch(svgXss, /<script>/);
  assert.doesNotMatch(svgXss, /"/g.test(svgXss) ? /^$/ : /class="[^"]*evil\(\)/);
  assert.match(svgXss, /^<svg class="lira-svg-icon ok onclickevilscript"/);
});

test('limpiarTextoEmoji extrae emoji inicial, resuelve clave y conserva texto restante', async () => {
  const pure = await purePromise;

  assert.deepEqual(pure.limpiarTextoEmoji('  \u26A0\uFE0F Cuidado con esto'), {
    texto: 'Cuidado con esto',
    clave: 'advertencia',
  });
  assert.deepEqual(pure.limpiarTextoEmoji('\u2705 Guardado correctamente'), {
    texto: 'Guardado correctamente',
    clave: 'exito',
  });
  assert.deepEqual(pure.limpiarTextoEmoji('Texto normal sin emoji'), {
    texto: 'Texto normal sin emoji',
    clave: null,
  });
  assert.deepEqual(pure.limpiarTextoEmoji(null), {
    texto: '',
    clave: null,
  });
});

test('escapeHtml escapa caracteres HTML peligrosos y valores nulos', async () => {
  const pure = await purePromise;

  assert.equal(
    pure.escapeHtml(`<script>alert("x" & 'y')</script>`),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
  );
  assert.equal(pure.escapeHtml(null), '');
  assert.equal(pure.escapeHtml(undefined), '');
  assert.equal(pure.escapeHtml(42), '42');
});
