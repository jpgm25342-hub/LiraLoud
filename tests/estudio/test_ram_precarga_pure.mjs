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

const modPromise = cargarModuloTS('web/src/core/bootstrap/bootstrapRamNotice.ts');

test('normalizarResultadoPrecargaRam: maneja legacy boolean, null/undefined y objeto estructurado', async () => {
  const m = await modPromise;
  assert.equal(m.normalizarResultadoPrecargaRam(true), null);
  assert.equal(m.normalizarResultadoPrecargaRam(false), null);
  assert.equal(m.normalizarResultadoPrecargaRam(null), null);
  assert.equal(m.normalizarResultadoPrecargaRam(undefined), null);
  assert.equal(m.normalizarResultadoPrecargaRam('ok'), null);

  const raw = {
    ok: true,
    cargadas: 3,
    total: 10,
    omitidas: 7,
    modelos_omitidos: ['es_ES-davefx-medium'],
    colchon_mb: 1536,
    motivo: 'ram_limit',
  };
  const norm = m.normalizarResultadoPrecargaRam(raw);
  assert.deepEqual(norm, raw);
});

test('construirAvisoLimiteRamPrecarga: retorna null si omitidas === 0 o legacy true', async () => {
  const m = await modPromise;
  assert.equal(m.construirAvisoLimiteRamPrecarga(true), null);
  assert.equal(m.construirAvisoLimiteRamPrecarga(null), null);
  assert.equal(m.construirAvisoLimiteRamPrecarga({ ok: true, cargadas: 3, total: 3, omitidas: 0 }), null);
});

test('construirAvisoLimiteRamPrecarga: interpola cargadas, total y omitidas cuando omitidas > 0', async () => {
  const m = await modPromise;
  let claveUsada = '';
  let paramsUsados = null;
  const traducir = (clave, fallback, params) => {
    claveUsada = clave;
    paramsUsados = params;
    let out = fallback;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        out = out.replaceAll(`{${k}}`, String(v));
      }
    }
    return out;
  };

  const msg = m.construirAvisoLimiteRamPrecarga(
    { ok: true, cargadas: 3, total: 10, omitidas: 7, motivo: 'ram_limit' },
    traducir
  );

  assert.equal(claveUsada, 'ram-precarga-limite-aviso');
  assert.deepEqual(paramsUsados, { cargadas: 3, total: 10, omitidas: 7 });
  assert.equal(
    msg,
    'Límite seguro de RAM: se precargaron 3 de 10 voces favoritas para mantener 1.5 GB libres. Las 7 restantes se cargarán bajo demanda.'
  );
});

test('estaPrecargaRamHabilitada: solo permite precargar cuando el botón/toggle está activado', async () => {
  const m = await modPromise;
  assert.equal(m.estaPrecargaRamHabilitada(false, true), false);
  assert.equal(m.estaPrecargaRamHabilitada(true, false), true);
  assert.equal(m.estaPrecargaRamHabilitada(null, false), false);
  assert.equal(m.estaPrecargaRamHabilitada(undefined, false), false);
  assert.equal(m.estaPrecargaRamHabilitada(null, true), true);
});
