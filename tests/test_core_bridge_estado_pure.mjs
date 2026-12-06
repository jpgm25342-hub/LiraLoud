import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

const bridgePromise = cargarModuloTS('web/src/core/webviewBridge.ts');
const loaderPromise = cargarModuloTS('web/src/core/componentesLoader.ts');
const catalogosPromise = cargarModuloTS('web/src/core/estadoCatalogos.ts');
const estadoPromise = cargarModuloTS('web/src/core/estadoCore.ts');

test('crearProxyEel soporta ()(), thenable, callback, errores, método faltante y expose', async () => {
  const { crearProxyEel } = await bridgePromise;
  const expuestas = {};
  const warns = [];
  const errors = [];
  const api = {
    sumar: async (a, b) => a + b,
    fallar: async () => {
      throw new Error('boom_py');
    },
  };
  const eel = crearProxyEel({
    obtenerApiAsync: () => Promise.resolve(api),
    onExpose: (nombre, fn) => {
      expuestas[nombre] = fn;
    },
    logger: {
      warn: (m) => warns.push(m),
      error: (m) => errors.push(m),
    },
  });

  assert.equal(await eel.sumar(3, 4), 7);
  assert.equal(await eel.sumar(10, 5)(), 15);

  let cbRes = null;
  const resCb = await eel.sumar(2, 8)((val) => {
    cbRes = val;
  });
  assert.equal(resCb, 10);
  assert.equal(cbRes, 10);

  await assert.rejects(() => eel.fallar()(), /boom_py/);
  assert.equal(errors.length, 1);

  let cbFaltante = 'sin_llamar';
  const resFaltante = await eel.no_existe(1)((v) => {
    cbFaltante = v;
  });
  assert.equal(resFaltante, undefined);
  assert.equal(cbFaltante, undefined);
  assert.equal(warns.length, 1);

  function miFn(x) {
    return x * 2;
  }
  eel.expose(miFn);
  eel.expose(miFn, 'aliasFn');
  assert.equal(eel._exposed_functions.miFn, miFn);
  assert.equal(eel._exposed_functions.aliasFn, miFn);
  assert.equal(expuestas.miFn, miFn);
  assert.equal(expuestas.aliasFn, miFn);
});

test('crearProxyEel e inicializarWebviewBridge encolan llamadas antes de pywebviewready y vacían la cola al estar listo', async () => {
  const { crearProxyEel, inicializarWebviewBridge, destruirWebviewBridge } = await bridgePromise;

  let resolverApi;
  const apiDiferida = new Promise((resolve) => {
    resolverApi = resolve;
  });
  const eelPure = crearProxyEel({ obtenerApiAsync: () => apiDiferida });
  const promesaPure = eelPure.ping_tardio('mundo')();
  await new Promise((r) => setTimeout(r, 10));
  resolverApi({ ping_tardio: (msg) => `hola:${msg}` });
  assert.equal(await promesaPure, 'hola:mundo');

  const prevWindow = globalThis.window;
  const prevEvent = globalThis.Event;
  const listeners = new Map();
  const dispatched = [];
  const mockWin = {
    pywebview: undefined,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev) {
      dispatched.push(ev.type);
      for (const fn of listeners.get(ev.type) ?? []) fn(ev);
      return true;
    },
  };
  globalThis.Event = class MockEvent {
    constructor(type) {
      this.type = type;
    }
  };
  globalThis.window = mockWin;

  try {
    const eel = inicializarWebviewBridge();
    assert.ok(eel);
    assert.equal(mockWin.eel, eel);
    assert.ok(dispatched.includes('lira:bridge-listo'));

    const pLlamada = eel.eco('lira')();
    await new Promise((r) => setTimeout(r, 10));

    mockWin.pywebview = {
      api: { eco: (v) => `ok:${v}` },
      _returnValuesCallbacks: { eco: {} },
    };
    mockWin.dispatchEvent(new globalThis.Event('pywebviewready'));
    assert.equal(await pLlamada, 'ok:lira');

    const cbObsoleto = mockWin.pywebview._returnValuesCallbacks.eco.cb_999;
    assert.equal(typeof cbObsoleto, 'function');
    assert.doesNotThrow(() => cbObsoleto('ignorado'));

    destruirWebviewBridge();
    assert.equal(listeners.get('pywebviewready')?.size ?? 0, 0);
  } finally {
    destruirWebviewBridge();
    globalThis.window = prevWindow;
    globalThis.Event = prevEvent;
  }
});

test('crearProxyReturnValuesCallbacks protege callbacks obsoletos o mapas inexistentes sin TypeError', async () => {
  const { crearProxyReturnValuesCallbacks } = await bridgePromise;
  const mapa = { fnA: { cb_1: () => 42 } };
  const proxy = crearProxyReturnValuesCallbacks(mapa);

  assert.equal(proxy.fnA.cb_1(), 42);
  assert.equal(typeof proxy.fnA.cb_obsoleto, 'function');
  assert.doesNotThrow(() => proxy.fnA.cb_obsoleto('x'));
  assert.equal(typeof proxy.fnInexistente.cb_otro, 'function');
  assert.doesNotThrow(() => proxy.fnInexistente.cb_otro());

  proxy.fnNueva = {};
  assert.equal(typeof proxy.fnNueva.cb_fantasma, 'function');
  assert.doesNotThrow(() => proxy.fnNueva.cb_fantasma());
});

test('esRutaComponenteLocalSegura valida rutas locales y rechaza esquemas, // y ..', async () => {
  const { esRutaComponenteLocalSegura } = await loaderPromise;
  assert.equal(esRutaComponenteLocalSegura('componentes/modales/lanzador.html'), true);
  assert.equal(esRutaComponenteLocalSegura('./componentes/layout/barra.html'), true);

  assert.equal(esRutaComponenteLocalSegura(''), false);
  assert.equal(esRutaComponenteLocalSegura('   '), false);
  assert.equal(esRutaComponenteLocalSegura('http://localhost/a.html'), false);
  assert.equal(esRutaComponenteLocalSegura('https://evil.test/a.html'), false);
  assert.equal(esRutaComponenteLocalSegura('javascript:alert(1)'), false);
  assert.equal(esRutaComponenteLocalSegura('data:text/html,<p>x</p>'), false);
  assert.equal(esRutaComponenteLocalSegura('//evil.test/a.html'), false);
  assert.equal(esRutaComponenteLocalSegura('../secret.html'), false);
  assert.equal(esRutaComponenteLocalSegura('componentes/../secret.html'), false);
});

test('estadoCatalogos mantiene paridad exacta con web/js/core/estado.js', async () => {
  const catalogos = await catalogosPromise;

  const ctx = {
    window: {},
    document: { getElementById: () => ({ getContext: () => null }) },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(
    `${fs.readFileSync(path.join(ROOT, 'web/js/core/estado.js'), 'utf8')}\nwindow.__lex = { MAPA_IDIOMAS, nombresAcciones };`,
    ctx
  );

  const clonar = (v) => JSON.parse(JSON.stringify(v));
  assert.deepEqual(clonar(catalogos.IDIOMAS_VOCES), clonar(ctx.window.IDIOMAS_VOCES));
  assert.deepEqual(clonar(catalogos.ALIASES_IDIOMAS), clonar(ctx.window.ALIASES_IDIOMAS));
  assert.deepEqual(clonar(catalogos.MAPA_IDIOMAS), clonar(ctx.window.__lex.MAPA_IDIOMAS));
  assert.deepEqual(clonar(catalogos.nombresAcciones), clonar(ctx.window.__lex.nombresAcciones));

  assert.equal(catalogos.obtenerNombreIdioma('es-MX'), 'Español');
  assert.equal(catalogos.obtenerNombreIdioma('en'), 'English');
  assert.equal(catalogos.obtenerNombreIdioma('xx-YY'), 'XX-YY');
  assert.equal(catalogos.obtenerNombreIdioma(''), '');
});

test('crearEstadoCoreInicial entrega todas las claves y defaults esperados con instancias frescas', async () => {
  const { crearEstadoCoreInicial } = await estadoPromise;
  const e1 = crearEstadoCoreInicial();
  const e2 = crearEstadoCoreInicial();

  assert.equal(e1.paginaActual, 0);
  assert.equal(e1.totalPaginas, 0);
  assert.equal(e1.indiceOracion, -1);
  assert.equal(e1.velocidadLectura, 1.0);
  assert.equal(e1.pitchLectura, 1.0);
  assert.equal(e1.pausaPunto, 300);
  assert.equal(e1.tamanoLetraActual, 14);
  assert.equal(e1.nivelZoomPDF, 1.0);
  assert.equal(e1.volumenPorcentaje, 100);
  assert.equal(e1.factorCompensacionBaja, 1.10);
  assert.equal(e1.factorCompensacionAlta, 0.85);
  assert.deepEqual(e1.arrastre, { tipo: null, index: -1, colKey: null, cual: null });
  assert.deepEqual(e1.libroTeatro, { rutaDoc: '', obra: null, intervenciones: [], personajes: {} });
  assert.notEqual(e1.cortesV, e2.cortesV);
  assert.notEqual(e1.arrastre, e2.arrastre);
  assert.notEqual(e1.libroTeatro, e2.libroTeatro);
  assert.equal(typeof e1.obtenerNombreIdioma, 'function');
  assert.equal(typeof e1.poblarSelectIdiomas, 'function');
});
