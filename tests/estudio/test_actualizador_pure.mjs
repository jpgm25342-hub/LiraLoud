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

const modPromise = cargarModuloTS('web/src/components/actualizador/actualizadorPure.ts');

test('formatearTamanoBytesUpdate: formatea bytes a KB/MB o cadena vacía', async () => {
  const m = await modPromise;
  assert.equal(m.formatearTamanoBytesUpdate(0), '');
  assert.equal(m.formatearTamanoBytesUpdate(-10), '');
  assert.equal(m.formatearTamanoBytesUpdate(null), '');
  assert.equal(m.formatearTamanoBytesUpdate(512 * 1024), '512 KB');
  assert.equal(m.formatearTamanoBytesUpdate(1048576), '1.0 MB');
  assert.equal(m.formatearTamanoBytesUpdate(89128960), '85.0 MB');
});

test('normalizarRespuestaActualizacion: rechaza no-objetos y normaliza campos faltantes', async () => {
  const m = await modPromise;
  assert.equal(m.normalizarRespuestaActualizacion(null), null);
  assert.equal(m.normalizarRespuestaActualizacion(undefined), null);
  assert.equal(m.normalizarRespuestaActualizacion('error'), null);
  assert.equal(m.normalizarRespuestaActualizacion([]), null);

  const norm = m.normalizarRespuestaActualizacion({
    ok: true,
    hay_actualizacion: true,
    version_actual: '2.2.0',
    version_nueva: '2.3.0',
    notas: '## Novedades\n- Mejora 1',
    asset_url: 'https://github.com/jpgm25342-hub/LiraLoud/releases/download/v2.3.0/LiraLoud_Setup.exe',
    asset_nombre: 'LiraLoud_Setup.exe',
    asset_tamano: 89128960,
  });

  assert.deepEqual(norm, {
    ok: true,
    hay_actualizacion: true,
    version_actual: '2.2.0',
    version_nueva: '2.3.0',
    notas: '## Novedades\n- Mejora 1',
    fecha_publicacion: '',
    url_release: '',
    asset_url: 'https://github.com/jpgm25342-hub/LiraLoud/releases/download/v2.3.0/LiraLoud_Setup.exe',
    asset_nombre: 'LiraLoud_Setup.exe',
    asset_tamano: 89128960,
    sha256_url: '',
    motivo: '',
  });
});

test('debeMostrarModalActualizacion: respeta versionOmitida en modo automático pero no en manual', async () => {
  const m = await modPromise;
  const info = {
    ok: true,
    hay_actualizacion: true,
    version_actual: '2.2.0',
    version_nueva: '2.3.0',
  };

  assert.equal(m.debeMostrarModalActualizacion(null, '', false), false);
  assert.equal(m.debeMostrarModalActualizacion({ ...info, hay_actualizacion: false }, '', true), false);
  assert.equal(m.debeMostrarModalActualizacion(info, '2.3.0', false), false);
  assert.equal(m.debeMostrarModalActualizacion(info, '2.3.0', true), true);
  assert.equal(m.debeMostrarModalActualizacion(info, '2.2.5', false), true);
  assert.equal(m.debeMostrarModalActualizacion(info, '', false), true);
});

test('parsearLineasNotasRelease: limpia markdown y limita a 12 líneas sin HTML', async () => {
  const m = await modPromise;
  assert.deepEqual(m.parsearLineasNotasRelease(''), []);
  assert.deepEqual(m.parsearLineasNotasRelease(null), []);

  const body = [
    '## Novedades v2.3.0',
    '',
    '- Corrección de audio',
    '* Soporte para PDFs grandes',
    '### Detalles',
    '1. Paso uno',
    ...Array.from({ length: 15 }, (_, i) => `- Línea extra ${i + 1}`),
  ].join('\n');

  const lineas = m.parsearLineasNotasRelease(body);
  assert.equal(lineas.length, 12);
  assert.equal(lineas[0], 'Novedades v2.3.0');
  assert.equal(lineas[1], 'Corrección de audio');
  assert.equal(lineas[2], 'Soporte para PDFs grandes');
  assert.equal(lineas[3], 'Detalles');
  assert.equal(lineas[4], '1. Paso uno');
});
