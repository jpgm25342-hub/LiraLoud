import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function cargarEditorTextoPure() {
  const entry = path.join(ROOT, 'web', 'src', 'engines', 'editor', 'editorTextoPure.ts');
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

const modPromise = cargarEditorTextoPure();

test('conversión RGB/Hex bidireccional y normalización de colores', async () => {
  const m = await modPromise;
  assert.equal(m.rgbPdfToHex([1, 0, 0.5]), '#ff0080');
  assert.equal(m.rgbPdfToHex(0x1a2b3c), '#1a2b3c');
  assert.equal(m.rgbPdfToHex('#ABC'), '#aabbcc');
  assert.equal(m.rgbPdfToHex(null), '#000000');

  const [r, g, b] = m.hexToRgbPdf('#ff8000');
  assert.equal(r, 1);
  assert.ok(Math.abs(g - 128 / 255) < 1e-6);
  assert.equal(b, 0);
  assert.deepEqual(m.hexToRgbPdf('#0f0'), [0, 1, 0]);
  assert.deepEqual(m.hexToRgbPdf(''), [0, 0, 0]);

  assert.deepEqual(m.hexToRgb255('#0f8'), [0, 255, 136]);
  assert.equal(m.normalizarColorHex('rgb(255, 0, 128)'), '#ff0080');
});

test('getFontFamilyName, normalización y limpieza de nombres de fuente', async () => {
  const m = await modPromise;
  assert.equal(m.normalizarClaveFamiliaJS('Times New Roman'), 'timesnewroman');
  assert.equal(m.limpiarNombreFuenteJS('ABCDEF+Roboto-BoldItalic'), 'Roboto');
  assert.equal(m.limpiarNombreFuenteJS('tiro'), 'Times New Roman');
  assert.equal(m.limpiarNombreFuenteJS('OpenSans_Regular'), 'Open Sans Regular');
  assert.equal(m.limpiarNombreFuenteJS(''), 'Helvetica');

  assert.equal(m.getFontFamilyName('helv'), 'Helvetica, Arial, sans-serif');
  assert.equal(m.getFontFamilyName('tiro'), '"Times New Roman", Times, serif');
  assert.equal(m.getFontFamilyName('ABCDEF+FiraCode-Bold'), '"Fira Code", Helvetica, Arial, sans-serif');
});

test('fusión de segmentos contiguos, partición por selección y spans iniciales', async () => {
  const m = await modPromise;
  const base = {
    fuente: 'Arial',
    tamano: 12,
    color: '#112233',
    negrita: false,
    cursiva: false,
    subrayado: false,
  };
  const fusionados = m.fusionarSegmentosContiguos([
    { ...base, texto: 'Hola ' },
    { ...base, fuente: 'arial', texto: 'mundo' },
    { ...base, negrita: true, texto: '!' },
    { ...base, texto: '' },
  ]);
  assert.equal(fusionados.length, 2);
  assert.equal(fusionados[0].texto, 'Hola mundo');
  assert.equal(fusionados[1].texto, '!');
  assert.equal(fusionados[1].negrita, true);

  const partidos = m.dividirSegmentosPorSeleccion(fusionados, 5, 11);
  assert.deepEqual(
    partidos.map((p) => ({ texto: p.texto, enSeleccion: p.enSeleccion })),
    [
      { texto: 'Hola ', enSeleccion: false },
      { texto: 'mundo', enSeleccion: true },
      { texto: '!', enSeleccion: true },
    ]
  );

  const init = m.construirSpansInicialesEditor({
    id: 'b1',
    bbox: [10, 20, 100, 40],
    texto: 'Prueba',
    fuente: 'ABCDEF+Helvetica-Bold',
    tamano: 14,
    color: 0xff0000,
    flags: 18,
  });
  assert.equal(init.familiaInicial, 'Helvetica');
  assert.equal(init.colorInicial, '#ff0000');
  assert.equal(init.spansIniciales[0].negrita, true);
  assert.equal(init.spansIniciales[0].cursiva, true);
});

test('contraste adaptativo de botón de color y área de edición', async () => {
  const m = await modPromise;
  const btnClaro = m.calcularContrasteBotonColor('#ffffff');
  assert.equal(btnClaro.color, '#0f172a');

  const btnOscuro = m.calcularContrasteBotonColor('#000000');
  assert.equal(btnOscuro.color, '#f8fafc');

  assert.deepEqual(m.calcularContrasteEditor(['#ffffff', '#111111']), {
    background: '#64748b',
    caretColor: '#f8fafc',
  });
  assert.deepEqual(m.calcularContrasteEditor(['#f8fafc']), {
    background: '#1e293b',
    caretColor: '#38bdf8',
  });
  assert.deepEqual(m.calcularContrasteEditor(['#111827']), {
    background: '#ffffff',
    caretColor: '#0f172a',
  });
});

test('cálculo bidireccional de rectángulos canvas ↔ PDF', async () => {
  const m = await modPromise;
  const bbox = [100, 200, 105, 208];
  const rect = m.calcularRectCanvasEditor(bbox, 2, 30, 40);
  assert.equal(rect.x, 230);
  assert.equal(rect.y, 440);
  assert.equal(rect.w, 10);
  assert.equal(rect.h, 16);
  assert.equal(rect.clickW, 24);
  assert.equal(rect.clickH, 24);
  assert.equal(rect.clickX, 230 + (10 - 24) / 2);
  assert.equal(rect.clickY, 440 + (16 - 24) / 2);

  const bboxRoundTrip = m.calcularPdfRectDesdeCanvas(
    { x: rect.x, y: rect.y, w: rect.w, h: rect.h },
    2,
    30,
    40
  );
  assert.deepEqual(bboxRoundTrip, bbox);
  assert.deepEqual(m.calcularPdfRectDesdeCanvas({ x: 10, y: 20, w: 30, h: 40 }, 0, 0, 0), [0, 0, 0, 0]);
});
