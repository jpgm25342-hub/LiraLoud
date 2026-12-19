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

const purePromise = cargarModuloTS('web/src/core/bootstrap/bootstrapPure.ts');

test('clasificarClaseLogCarga clasifica mensajes de error, éxito, cargando e info', async () => {
  const pure = await purePromise;
  assert.equal(pure.clasificarClaseLogCarga('Error fatal de red'), 'log-error');
  assert.equal(pure.clasificarClaseLogCarga('❌ Falló el motor'), 'log-error');
  assert.equal(pure.clasificarClaseLogCarga('¡Todos los modelos listos!'), 'log-exito');
  assert.equal(pure.clasificarClaseLogCarga('Operación completada con éxito'), 'log-exito');
  assert.equal(pure.clasificarClaseLogCarga('Cargando Ajustes de Lectura...'), 'log-cargando');
  assert.equal(pure.clasificarClaseLogCarga('Preparando modales...'), 'log-info');
});

test('calcularPrecargaHojasSegura acota entre 0 y 5 con fallback 2 para no finitos', async () => {
  const pure = await purePromise;
  assert.equal(pure.calcularPrecargaHojasSegura(-3), 0);
  assert.equal(pure.calcularPrecargaHojasSegura(0), 0);
  assert.equal(pure.calcularPrecargaHojasSegura(3.8), 3);
  assert.equal(pure.calcularPrecargaHojasSegura(12), 5);
  assert.equal(pure.calcularPrecargaHojasSegura(Number.NaN), 2);
  assert.equal(pure.calcularPrecargaHojasSegura(Number.POSITIVE_INFINITY), 2);
});

test('normalizarDiccionarioLegacy convierte strings legados a { val, on: true } sin mutar el original', async () => {
  const pure = await purePromise;
  const entrada = {
    General: {
      active: true,
      terms: {
        'Dr.': 'Doctor',
        'Sr.': { val: 'Señor', on: false },
        'p.ej': { val: 'por ejemplo', on: true, auto: true },
      },
    },
  };
  const { normalizado, huboCambios } = pure.normalizarDiccionarioLegacy(entrada);
  assert.equal(huboCambios, true);
  assert.deepEqual(normalizado.General.terms['Dr.'], { val: 'Doctor', on: true });
  assert.deepEqual(normalizado.General.terms['Sr.'], { val: 'Señor', on: false });
  assert.deepEqual(normalizado.General.terms['p.ej'], { val: 'por ejemplo', on: true, auto: true });
  assert.equal(entrada.General.terms['Dr.'], 'Doctor');

  const yaNorm = pure.normalizarDiccionarioLegacy(normalizado);
  assert.equal(yaNorm.huboCambios, false);

  const vacio = pure.normalizarDiccionarioLegacy({});
  assert.equal(vacio.huboCambios, false);
  assert.deepEqual(vacio.normalizado, { General: { active: true, terms: {} } });
});

test('calcularProgresoVisualInterpolado respeta tope 99.1 antes del último paso y permite 100 al final', async () => {
  const pure = await purePromise;
  const intermedio = pure.calcularProgresoVisualInterpolado(99.0, 0.5, 4, 5, 0.1);
  assert.equal(intermedio.progresoSiguiente, 99.5);
  assert.equal(intermedio.visualRealista, 99.1);

  const ultimo = pure.calcularProgresoVisualInterpolado(99.5, 0.5, 5, 5, 0);
  assert.equal(ultimo.visualRealista, 100);

  const piso = pure.calcularProgresoVisualInterpolado(-1, 0, 1, 5, -0.5);
  assert.equal(piso.visualRealista, 0);
});

test('calcularNuevoTamanoLetra y calcularNuevoZoomRueda acotan en rangos válidos', async () => {
  const pure = await purePromise;
  assert.equal(pure.calcularNuevoTamanoLetra(14, -100), 16);
  assert.equal(pure.calcularNuevoTamanoLetra(14, 100), 12);
  assert.equal(pure.calcularNuevoTamanoLetra(10, 100), 10);
  assert.equal(pure.calcularNuevoTamanoLetra(60, -100), 60);

  assert.equal(pure.calcularNuevoZoomRueda(1.0, -100), 110);
  assert.equal(pure.calcularNuevoZoomRueda(1.0, 100), 90);
  assert.equal(pure.calcularNuevoZoomRueda(0.5, 100), 50);
  assert.equal(pure.calcularNuevoZoomRueda(2.5, -100), 250);
});
