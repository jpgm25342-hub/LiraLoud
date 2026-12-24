import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarGuardadoSeguroPure() {
  const entry = path.join(ROOT, 'web', 'src', 'components', 'editor', 'guardadoSeguroPure.ts');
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

test('debePedirConfirmacionCambioPdf retorna false si no hay cambios pendientes o rutaActual vacía', async () => {
  const m = await cargarGuardadoSeguroPure();
  assert.equal(
    m.debePedirConfirmacionCambioPdf({ pendiente: false, rutaActual: 'C:/docs/a.pdf', rutaDestino: 'C:/docs/b.pdf' }),
    false
  );
  assert.equal(
    m.debePedirConfirmacionCambioPdf({ pendiente: true, rutaActual: '', rutaDestino: 'C:/docs/b.pdf' }),
    false
  );
});

test('debePedirConfirmacionCambioPdf retorna false si rutaDestino coincide con rutaActual (normalizado)', async () => {
  const m = await cargarGuardadoSeguroPure();
  assert.equal(
    m.debePedirConfirmacionCambioPdf({
      pendiente: true,
      rutaActual: 'C:\\Docs\\Libro.pdf',
      rutaDestino: 'c:/docs/libro.pdf',
    }),
    false
  );
});

test('debePedirConfirmacionCambioPdf retorna true si pendiente y cambia de PDF o abre selector sin destino', async () => {
  const m = await cargarGuardadoSeguroPure();
  assert.equal(
    m.debePedirConfirmacionCambioPdf({
      pendiente: true,
      rutaActual: 'C:/docs/a.pdf',
      rutaDestino: 'C:/docs/b.pdf',
    }),
    true
  );
  assert.equal(
    m.debePedirConfirmacionCambioPdf({
      pendiente: true,
      rutaActual: 'C:/docs/a.pdf',
    }),
    true
  );
});

test('mapearClaveI18nTipoCambioPdf mapea los 4 tipos de cambios irreversibles', async () => {
  const m = await cargarGuardadoSeguroPure();
  assert.equal(m.mapearClaveI18nTipoCambioPdf('texto').key, 'pdf-guard-tipo-texto');
  assert.equal(m.mapearClaveI18nTipoCambioPdf('figura').key, 'pdf-guard-tipo-figura');
  assert.equal(m.mapearClaveI18nTipoCambioPdf('elemento').key, 'pdf-guard-tipo-elemento');
  assert.equal(m.mapearClaveI18nTipoCambioPdf('traduccion').key, 'pdf-guard-tipo-traduccion');
});

test('estructura UI, CSS, engine y bridge para guardado seguro PDF', () => {
  const appModals = fs.readFileSync(path.join(ROOT, 'web', 'src', 'AppModals.tsx'), 'utf8');
  assert.match(appModals, /GuardarCambiosPdfModal/);

  const modalSrc = fs.readFileSync(
    path.join(ROOT, 'web', 'src', 'components', 'editor', 'GuardarCambiosPdfModal.tsx'),
    'utf8'
  );
  assert.match(modalSrc, /lira-svg-icon/);
  assert.match(modalSrc, /currentColor/);
  assert.match(modalSrc, /display:\s*'flex'/, 'GuardarCambiosPdfModal must set display: flex to override .overlay-bloqueante display: none');
  assert.match(modalSrc, /ocr-modal-header/, 'GuardarCambiosPdfModal must use existing OCR modal header classes');
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(modalSrc), false, 'No emojis allowed in GuardarCambiosPdfModal.tsx');

  const cssSrc = fs.readFileSync(path.join(ROOT, 'web', 'css', '02-generales', 'overlays.css'), 'utf8');
  assert.match(cssSrc, /#modal-guardar-cambios-pdf/, '#modal-guardar-cambios-pdf must be styled in overlays.css');
  const cssSliceIdx = cssSrc.indexOf('.modal-guardado-pdf-card');
  assert.notEqual(cssSliceIdx, -1, '.modal-guardado-pdf-card must exist in overlays.css');
  const cssSlice = cssSrc.slice(cssSliceIdx);
  assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(cssSlice), false, 'Only var(--ui-*) tokens allowed');

  const engineSrc = fs.readFileSync(
    path.join(ROOT, 'web', 'src', 'engines', 'pdf', 'pdfDocumentoEngine.ts'),
    'utf8'
  );
  const matches = engineSrc.match(/asegurarCambiosGuardadosAntesDeCambiarPdf/g) || [];
  assert.ok(matches.length >= 2, 'pdfDocumentoEngine.ts must guard both abrirDocumentoDesdeRuta and abrirBuscador');

  const storeSrc = fs.readFileSync(
    path.join(ROOT, 'web', 'src', 'components', 'editor', 'guardadoSeguroStore.ts'),
    'utf8'
  );
  assert.match(storeSrc, /eelObj\.expose/);
  assert.match(storeSrc, /solicitar_confirmacion_cierre_pdf/);
});

async function cargarGuardadoSeguroStore() {
  const entry = path.join(ROOT, 'web', 'src', 'components', 'editor', 'guardadoSeguroStore.ts');
  const res = buildSync({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    target: 'es2022',
  });
  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

test('flujo store guardado seguro: abrir al cambiar PDF, cancelar, guardar, descartar y cierre app', async () => {
  const prevWindow = globalThis.window;
  const calls = [];
  let estadoBackend = {
    pendiente: true,
    ruta: 'C:/docs/docA.pdf',
    cantidad: 1,
    tipos: ['figura'],
  };

  globalThis.window = {
    mostrarToast: () => {},
    addEventListener: () => {},
    eel: {
      expose: () => {},
      obtener_estado_cambios_pdf: () => async () => estadoBackend,
      confirmar_guardado_pdf_rpc: () => async () => {
        calls.push('confirmar');
        estadoBackend = { ...estadoBackend, pendiente: false, cantidad: 0, tipos: [] };
        return { success: true };
      },
      descartar_cambios_pdf_rpc: () => async () => {
        calls.push('descartar');
        estadoBackend = { ...estadoBackend, pendiente: false, cantidad: 0, tipos: [] };
        return { success: true, restaurado: true };
      },
      cerrar_aplicacion_confirmado: () => async () => {
        calls.push('cerrar');
        return true;
      },
    },
  };

  try {
    const store = await cargarGuardadoSeguroStore();

    // 1. Cancelar cambio de archivo desbloquea la promesa con false y cierra modal
    const pCancel = store.asegurarCambiosGuardadosAntesDeCambiarPdf('C:/docs/docB.pdf');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(store.$guardadoSeguroState.get().abierto, true);
    assert.equal(store.$guardadoSeguroState.get().motivo, 'cambiar');
    assert.deepEqual(store.$guardadoSeguroState.get().tipos, ['figura']);
    store.elegirCancelarGuardadoPdf();
    assert.equal(await pCancel, false);
    assert.equal(store.$guardadoSeguroState.get().abierto, false);

    // 2. Guardar cambios confirma en backend y resuelve true permitiendo cambiar de archivo
    const pSave = store.asegurarCambiosGuardadosAntesDeCambiarPdf('C:/docs/docB.pdf');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(store.$guardadoSeguroState.get().abierto, true);
    await store.elegirGuardarCambiosPdf();
    assert.equal(await pSave, true);
    assert.equal(store.$guardadoSeguroState.get().abierto, false);
    assert.deepEqual(calls, ['confirmar']);

    // 3. Descartar cambios restaura en backend y resuelve true permitiendo cambiar de archivo
    estadoBackend = {
      pendiente: true,
      ruta: 'C:/docs/docB.pdf',
      cantidad: 2,
      tipos: ['texto', 'traduccion'],
    };
    const pDiscard = store.asegurarCambiosGuardadosAntesDeCambiarPdf('C:/docs/docC.pdf');
    await new Promise((r) => setTimeout(r, 10));
    await store.elegirDescartarCambiosPdf();
    assert.equal(await pDiscard, true);
    assert.deepEqual(calls, ['confirmar', 'descartar']);

    // 4. Cierre de aplicación abre modal en modo cerrar y al descartar ejecuta cierre confirmado
    estadoBackend = {
      pendiente: true,
      ruta: 'C:/docs/docC.pdf',
      cantidad: 1,
      tipos: ['elemento'],
    };
    store.solicitar_confirmacion_cierre_pdf(estadoBackend);
    assert.equal(store.$guardadoSeguroState.get().abierto, true);
    assert.equal(store.$guardadoSeguroState.get().motivo, 'cerrar');
    await store.elegirDescartarCambiosPdf();
    assert.equal(store.$guardadoSeguroState.get().abierto, false);
    assert.deepEqual(calls, ['confirmar', 'descartar', 'descartar', 'cerrar']);
  } finally {
    globalThis.window = prevWindow;
  }
});
