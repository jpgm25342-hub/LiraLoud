import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarTraduccionDocPure() {
  const entry = path.join(ROOT, 'web', 'src', 'components', 'traduccion', 'traduccionDocPure.ts');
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

const modPromise = cargarTraduccionDocPure();

test('normalizarRangoTraduccion acota límites, invierte o corrige NaN y calcula cantidad', async () => {
  const m = await modPromise;
  assert.deepEqual(m.normalizarRangoTraduccion(2, 5, 10), { desde: 2, hasta: 5, cantidad: 4 });
  assert.deepEqual(m.normalizarRangoTraduccion(0, 99, 8), { desde: 1, hasta: 8, cantidad: 8 });
  assert.deepEqual(m.normalizarRangoTraduccion(6, 3, 8), { desde: 6, hasta: 6, cantidad: 1 });
  assert.deepEqual(m.normalizarRangoTraduccion(NaN, NaN, 5), { desde: 1, hasta: 1, cantidad: 1 });
  assert.deepEqual(m.normalizarRangoTraduccion(3, 4, 0), { desde: 1, hasta: 1, cantidad: 1 });
});

test('validarParametrosTraduccionDoc valida PDF, estado enCurso, destino e idiomas iguales', async () => {
  const m = await modPromise;
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: false, origen: 'en', destino: 'es', enCurso: false }),
    { valido: false, codigoError: 'sin_pdf' }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'en', destino: 'es', enCurso: true }),
    { valido: false, codigoError: 'en_curso' }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'en', destino: '', enCurso: false }),
    { valido: false, codigoError: 'destino_invalido' }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'es', destino: 'es', enCurso: false }),
    { valido: false, codigoError: 'mismo_idioma' }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'auto', destino: 'auto', enCurso: false }),
    { valido: false, codigoError: 'destino_invalido' }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'auto', destino: 'es', enCurso: false }),
    { valido: true }
  );
  assert.deepEqual(
    m.validarParametrosTraduccionDoc({ tienePdf: true, origen: 'en', destino: 'es', enCurso: false }),
    { valido: true }
  );
});

test('calcularPorcentajeTraduccion acota entre 0 y 100 y maneja total <= 0', async () => {
  const m = await modPromise;
  assert.equal(m.calcularPorcentajeTraduccion(0, 10), 0);
  assert.equal(m.calcularPorcentajeTraduccion(5, 10), 50);
  assert.equal(m.calcularPorcentajeTraduccion(10, 10), 100);
  assert.equal(m.calcularPorcentajeTraduccion(15, 10), 100);
  assert.equal(m.calcularPorcentajeTraduccion(-2, 10), 0);
  assert.equal(m.calcularPorcentajeTraduccion(3, 0), 0);
  assert.equal(m.calcularPorcentajeTraduccion(NaN, 10), 0);
});

test('formatearResumenRangoTraduccion soporta singular/plural y plantilla personalizada', async () => {
  const m = await modPromise;
  assert.equal(
    m.formatearResumenRangoTraduccion(3, 3),
    'Total a traducir: 1 página (Págs. 3 a 3)'
  );
  assert.equal(
    m.formatearResumenRangoTraduccion(2, 5),
    'Total a traducir: 4 páginas (Págs. 2 a 5)'
  );
  assert.equal(
    m.formatearResumenRangoTraduccion(1, 4, 'Translate {cantidad} pages ({desde}-{hasta})'),
    'Translate 4 pages (1-4)'
  );
});

test('debeTraducirPaginaEnNavegacion valida modo activo, estado, ruta PDF, página y duplicados', async () => {
  const m = await modPromise;
  const traducidas = new Set([2, 5]);
  // default OFF -> false
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: false,
      enCurso: false,
      rutaPdf: '/doc.pdf',
      pagina1Based: 1,
      paginasYaTraducidas: traducidas,
    }),
    false
  );
  // ON + unseen page -> true
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: false,
      rutaPdf: '/doc.pdf',
      pagina1Based: 3,
      paginasYaTraducidas: traducidas,
    }),
    true
  );
  // already translated page -> false
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: false,
      rutaPdf: '/doc.pdf',
      pagina1Based: 2,
      paginasYaTraducidas: traducidas,
    }),
    false
  );
  // enCurso -> false
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: true,
      rutaPdf: '/doc.pdf',
      pagina1Based: 3,
      paginasYaTraducidas: traducidas,
    }),
    false
  );
  // no PDF -> false
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: false,
      rutaPdf: '',
      pagina1Based: 1,
      paginasYaTraducidas: traducidas,
    }),
    false
  );
  // pagina1Based < 1 -> false
  assert.equal(
    m.debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: false,
      rutaPdf: '/doc.pdf',
      pagina1Based: 0,
      paginasYaTraducidas: traducidas,
    }),
    false
  );
});

test('claveCacheMemoriaTraduccion normaliza ruta y destino y combinarMemoriaPaginas fusiona sin duplicados', async () => {
  const m = await modPromise;
  assert.equal(m.claveCacheMemoriaTraduccion('  /docs/a.pdf  ', ' ES '), '/docs/a.pdf::es');
  assert.notEqual(
    m.claveCacheMemoriaTraduccion('/docs/a.pdf', 'es'),
    m.claveCacheMemoriaTraduccion('/docs/a.pdf', 'fr')
  );
  const combinadas = m.combinarMemoriaPaginas(new Set([1, 3]), [2, 3, 5, 0, -1, 2.5]);
  assert.deepEqual([...combinadas].sort((a, b) => a - b), [1, 2, 3, 5]);
});
