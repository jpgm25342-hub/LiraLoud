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

const bundlePromise = cargarModuloTS('web/src/core/runtime/engineRuntimeOps.ts');
const storePromise = cargarModuloTS('web/src/store/index.ts');
const servicesPromise = cargarModuloTS('web/src/core/appServices.ts');

test('runtimeState: patchRuntimeState, initRuntimeDefaults, deleteRuntimeField y sincronización de átomos Nano Stores sin window', async () => {
  const store = await storePromise;
  store.resetRuntimeStateForTests();
  store.setRuntimeExternalMirror(null);

  store.initRuntimeDefaults({ nivelZoomPDF: 1.0, paginaActual: 0, leyendo: false });
  assert.equal(store.getRuntimeField('nivelZoomPDF'), 1.0);
  assert.equal(store.$leyendo.get(), false);
  assert.equal(store.$paginaActual.get(), 0);

  store.patchRuntimeState({
    leyendo: true,
    paginaActual: 4,
    totalPaginas: 12,
    rutaPDFActual: '/tmp/libro.pdf',
    modoPrivacidadEstricta: true,
    _alphaLayoutIA: 0.75,
  });

  assert.equal(store.getRuntimeField('leyendo'), true);
  assert.equal(store.$leyendo.get(), true);
  assert.equal(store.$paginaActual.get(), 4);
  assert.equal(store.$totalPaginas.get(), 12);
  assert.equal(store.$rutaPDFActual.get(), '/tmp/libro.pdf');
  assert.equal(store.$modoPrivacidad.get(), true);

  // initRuntimeDefaults no sobreescribe claves existentes salvo que se listen en forzar
  store.initRuntimeDefaults({ paginaActual: 99, totalPaginas: 1 }, ['totalPaginas']);
  assert.equal(store.getRuntimeField('paginaActual'), 4);
  assert.equal(store.getRuntimeField('totalPaginas'), 1);

  store.deleteRuntimeField('_alphaLayoutIA');
  assert.equal(store.getRuntimeField('_alphaLayoutIA'), undefined);
});

test('appServices: registrarServiciosApp, tieneServicioApp e invocarServicioApp sin window', async () => {
  const svc = await servicesPromise;
  svc.resetServiciosAppForTests();
  svc.setServicesExternalMirror(null);

  assert.equal(svc.tieneServicioApp('dibujar'), false);
  assert.equal(svc.invocarServicioApp('dibujar'), undefined);

  let llamadas = 0;
  svc.registrarServiciosApp({
    dibujar: () => { llamadas += 1; return 'ok'; },
    sumar: (a, b) => Number(a) + Number(b),
  });

  assert.equal(svc.tieneServicioApp('dibujar'), true);
  assert.equal(svc.invocarServicioApp('dibujar'), 'ok');
  assert.equal(svc.invocarServicioApp('sumar', 2, 3), 5);
  assert.equal(llamadas, 1);
});

test('engineRuntimeOps: sincronizarEstadoEngine y prepararGuillotinaFiltrosSnapshotRuntime operan en memoria', async () => {
  const ops = await bundlePromise;
  assert.equal(typeof ops.registrarServiciosEngine, 'function');
  assert.equal(typeof ops.sincronizarEstadoEngine, 'function');
  assert.equal(typeof ops.detenerGuillotinaAudioRuntime, 'function');
  assert.equal(typeof ops.prepararLecturaDesdePalabraUiRuntime, 'function');
  ops.sincronizarEstadoEngine({ _alphaLayoutIA: 0.5, cortesV: [250] });
  ops.sincronizarEstadoEngine({ _alphaLayoutIA: null });
});

test('uiRuntimeOps: registrarCancelarCapturaAtajoLegacy registra, limpia y re-registra sin split-brain', async () => {
  const res = buildSync({
    stdin: {
      contents: `
        export { registrarCancelarCapturaAtajoLegacy } from './web/src/core/runtime/uiRuntimeOps.ts';
        export { crearVistaRuntime } from './web/src/core/runtime/runtimeProxy.ts';
      `,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    target: 'es2022',
  });
  const dataUrl = `data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text, 'utf8').toString('base64')}`;
  const mod = await import(dataUrl);
  const vista = mod.crearVistaRuntime();

  let n = 0;
  const cb1 = () => { n += 1; };
  const cb2 = () => { n += 10; };

  mod.registrarCancelarCapturaAtajoLegacy(cb1);
  assert.equal(vista._cancelarCapturaAtajo, cb1);
  mod.registrarCancelarCapturaAtajoLegacy(null);
  assert.equal(vista._cancelarCapturaAtajo, undefined);
  mod.registrarCancelarCapturaAtajoLegacy(cb2);
  assert.equal(vista._cancelarCapturaAtajo, cb2);
  vista._cancelarCapturaAtajo();
  assert.equal(n, 10);
});
