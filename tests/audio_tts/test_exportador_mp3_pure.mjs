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

const exportadorPurePromise = cargarModuloPure('web/src/components/exportadorMP3/exportadorMP3Pure.ts');

test('esRangoPaginasValidoExport valida limites e intervalos', async () => {
  const { esRangoPaginasValidoExport } = await exportadorPurePromise;

  assert.equal(esRangoPaginasValidoExport(1, 5, 10), true);
  assert.equal(esRangoPaginasValidoExport(3, 3, 10), true);
  assert.equal(esRangoPaginasValidoExport(0, 5, 10), false);
  assert.equal(esRangoPaginasValidoExport(6, 5, 10), false);
  assert.equal(esRangoPaginasValidoExport(1, 11, 10), false);
  assert.equal(esRangoPaginasValidoExport(2, 8, 0), true);
});

test('normalizarRangoPaginasExport normaliza valores invalidos y forzarTodo', async () => {
  const { normalizarRangoPaginasExport } = await exportadorPurePromise;

  assert.deepEqual(normalizarRangoPaginasExport('', '', 12, false), { ini: 1, fin: 12 });
  assert.deepEqual(normalizarRangoPaginasExport('0', '99', 12, false), { ini: 1, fin: 12 });
  assert.deepEqual(normalizarRangoPaginasExport('3', '7', 12, false), { ini: 3, fin: 7 });
  assert.deepEqual(normalizarRangoPaginasExport('3', '7', 12, true), { ini: 1, fin: 12 });
  assert.deepEqual(normalizarRangoPaginasExport('0', '4', 0, false), { ini: 1, fin: 1 });
  assert.deepEqual(normalizarRangoPaginasExport('2', '4', 0, false), { ini: 2, fin: 1 });
});

test('construirOpcionesExportPdf construye payload limpio con defaults y normalizacion', async () => {
  const { construirOpcionesExportPdf } = await exportadorPurePromise;

  assert.deepEqual(
    construirOpcionesExportPdf({
      ini: 2,
      fin: 9,
      incluirSubrayados: false,
      aplanarAnotaciones: true,
      optimizarPeso: false,
      corteModo: 'pagina',
      cortePaginas: '0',
    }),
    {
      pag_ini: 2,
      pag_fin: 9,
      incluir_subrayados: false,
      aplanar_anotaciones: true,
      optimizar_peso: false,
      corte_modo: 'pagina',
      corte_paginas: 1,
    }
  );

  assert.deepEqual(construirOpcionesExportPdf({ ini: 1, fin: 4, corteModo: 'invalido' }), {
    pag_ini: 1,
    pag_fin: 4,
    incluir_subrayados: true,
    aplanar_anotaciones: false,
    optimizar_peso: true,
    corte_modo: 'unico',
    corte_paginas: 1,
  });
});

test('construirOpcionesExportMp3 normaliza corte, traduccion y libro teatro', async () => {
  const { construirOpcionesExportMp3 } = await exportadorPurePromise;

  assert.deepEqual(
    construirOpcionesExportMp3({
      corteModo: 'duracion',
      corteMinutos: '25',
      cortePaginas: '3',
      empaquetarZip: false,
      usarLimites: false,
      libroTeatro: [{ personaje: 'Ana' }],
      traduccionActiva: true,
      traduccionOrigen: 'en',
      traduccionDestino: 'es',
      traduccionMotor: 'offline',
      traduccionModo: 'aprendizaje',
    }),
    {
      corte_modo: 'duracion',
      corte_minutos: 25,
      corte_paginas: 3,
      empaquetar_zip: false,
      usar_limites: false,
      libro_teatro: [{ personaje: 'Ana' }],
      traduccion_activa: true,
      traduccion_origen: 'en',
      traduccion_destino: 'es',
      traduccion_motor: 'offline',
      traduccion_modo: 'aprendizaje',
    }
  );

  assert.deepEqual(construirOpcionesExportMp3({ corteModo: 'otro', corteMinutos: '-2' }), {
    corte_modo: 'unico',
    corte_minutos: 1,
    corte_paginas: 1,
    empaquetar_zip: true,
    usar_limites: true,
    libro_teatro: [],
    traduccion_activa: false,
    traduccion_origen: 'auto',
    traduccion_destino: 'es',
    traduccion_motor: 'hibrido',
    traduccion_modo: 'solo_traduccion',
  });
});

test('esMensajeErrorExportMp3 detecta icono de error en respuesta string', async () => {
  const { esMensajeErrorExportMp3 } = await exportadorPurePromise;

  assert.equal(esMensajeErrorExportMp3('\u274C Error de red'), true);
  assert.equal(esMensajeErrorExportMp3('Audio guardado con exito'), false);
  assert.equal(esMensajeErrorExportMp3(null), false);
  assert.equal(esMensajeErrorExportMp3({ ok: false }), false);
});

test('exportadorRuntime.ts y exportadorTypes.ts retirados sin imports *Legacy en callers', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'web/src/core/runtime/exportadorRuntime.ts')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'web/src/core/runtime/exportadorTypes.ts')), false);

  const storeSrc = fs.readFileSync(path.join(ROOT, 'web/src/components/exportadorMP3/exportadorMP3Store.ts'), 'utf8');
  const tabSrc = fs.readFileSync(path.join(ROOT, 'web/src/components/exportadorMP3/ExportadorMP3TabAudio.tsx'), 'utf8');

  assert.equal(/exportadorRuntime|ExportLegacy/.test(storeSrc), false);
  assert.equal(/exportadorRuntime|ExportLegacy/.test(tabSrc), false);
});
