import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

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
  assert.equal(m.limpiarNombreFuenteJS('OpenSans_Regular'), 'Open Sans');
  assert.equal(m.limpiarNombreFuenteJS('Open_Sans_Regular'), 'Open Sans');
  assert.equal(m.limpiarNombreFuenteJS('EBGaramond'), 'EB Garamond');
  assert.equal(m.limpiarNombreFuenteJS('UAAAAA+EBGaramond-SemiBoldItalic'), 'EB Garamond');
  assert.equal(m.limpiarNombreFuenteJS('AAAAAA+Arial-BoldMT'), 'Arial');
  assert.equal(m.limpiarNombreFuenteJS('CAAAAA+TimesNewRomanPS-ItalicMT'), 'Times New Roman');
  assert.equal(m.limpiarNombreFuenteJS('TimesNewRomanPSMT'), 'Times New Roman');
  assert.equal(m.limpiarNombreFuenteJS('Times#20New#20Roman-BoldMT'), 'Times New Roman');
  assert.equal(m.limpiarNombreFuenteJS('Arial#20Narrow-Bold'), 'Arial Narrow');
  assert.equal(m.limpiarNombreFuenteJS('Arial-Black'), 'Arial Black');
  assert.equal(m.limpiarNombreFuenteJS('MinionPro-It'), 'Minion');
  assert.equal(m.limpiarNombreFuenteJS('DAAAAA+MS-PGothic'), 'MS PGothic');
  assert.equal(m.limpiarNombreFuenteJS('TrebuchetMS'), 'Trebuchet MS');
  assert.equal(m.limpiarNombreFuenteJS('ComicSansMS'), 'Comic Sans MS');
  assert.equal(m.limpiarNombreFuenteJS('RobotoCondensed-Regular'), 'Roboto Condensed');
  assert.equal(m.limpiarNombreFuenteJS('Roboto Condensed-Bold'), 'Roboto Condensed');
  assert.equal(m.limpiarNombreFuenteJS('Avenir Book'), 'Avenir Book');
  assert.equal(m.limpiarNombreFuenteJS('helv'), 'Helvetica');
  assert.equal(m.limpiarNombreFuenteJS('cour'), 'Courier New');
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

test('seleccionarLineaEnBloquePorY selecciona línea por banda Y, hueco cercano, clamping y casos vacíos', async () => {
  const m = await modPromise;
  // Párrafo de [100, 100, 300, 150] (alto total 50) con 3 líneas separadas por huecos de 5pt:
  // L0: y 100..112 (centro 106) -> ratio 0.00..0.24
  // hueco 112..119 (punto medio 115.5) -> ratio 0.24..0.38
  // L1: y 119..131 (centro 125) -> ratio 0.38..0.62
  // hueco 131..138 (punto medio 134.5) -> ratio 0.62..0.76
  // L2: y 138..150 (centro 144) -> ratio 0.76..1.00
  const linea0 = { id: 'l0', bbox: [100, 100, 300, 112], texto: 'Primera línea' };
  const linea1 = { id: 'l1', bbox: [100, 119, 300, 131], texto: 'Segunda línea' };
  const linea2 = { id: 'l2', bbox: [100, 138, 250, 150], texto: 'Tercera línea' };
  const parrafo = {
    id: 'p1',
    bbox: [100, 100, 300, 150],
    es_parrafo: true,
    alineacion: 'justify',
    lineas: [linea0, linea1, linea2],
  };

  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 0.12)?.id, 'l0');
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 0.50)?.id, 'l1');
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 0.88)?.id, 'l2');

  // Hueco entre L0 (centro 106) y L1 (centro 125):
  // ratio 0.28 -> yPdf = 114 (dist L0 = 8, dist L1 = 11) => L0
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 0.28)?.id, 'l0');
  // ratio 0.34 -> yPdf = 117 (dist L0 = 11, dist L1 = 8) => L1
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 0.34)?.id, 'l1');

  // Clamping fuera de rango [0, 1] y no finitos
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, -0.5)?.id, 'l0');
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, 1.8)?.id, 'l2');
  assert.equal(m.seleccionarLineaEnBloquePorY(parrafo, Number.NaN)?.id, 'l0');

  // Menos de 2 líneas o sin líneas devuelve null
  assert.equal(m.seleccionarLineaEnBloquePorY({ id: 's1', bbox: [0, 0, 100, 12], lineas: [linea0] }, 0.5), null);
  assert.equal(m.seleccionarLineaEnBloquePorY({ id: 's0', bbox: [0, 0, 100, 12], lineas: [] }, 0.5), null);
  assert.equal(m.seleccionarLineaEnBloquePorY({ id: 'sn', bbox: [0, 0, 100, 12] }, 0.5), null);

  // construirSpansInicialesEditor propaga alineacion cuando existe
  const initParrafo = m.construirSpansInicialesEditor(parrafo);
  assert.equal(initParrafo.alineacion, 'justify');
  const initSimple = m.construirSpansInicialesEditor(linea0);
  assert.equal(initSimple.alineacion, undefined);
});

test('esAtajoDeshacerEditorTexto detecta solo Ctrl+Z / Cmd+Z sin Shift ni Alt', async () => {
  const m = await modPromise;
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, key: 'z' }), true);
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: false, metaKey: true, shiftKey: false, altKey: false, key: 'Z' }), true);
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: true, metaKey: false, shiftKey: true, altKey: false, key: 'z' }), false);
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: true, key: 'z' }), false);
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, key: 'z' }), false);
  assert.equal(m.esAtajoDeshacerEditorTexto({ ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, key: 'y' }), false);
});

test('construirSpansInicialesEditor propaga sangria_primera_linea finita no negativa', async () => {
  const m = await modPromise;
  const conSangria = m.construirSpansInicialesEditor({
    id: 'p-indent',
    bbox: [72, 100, 400, 160],
    texto: 'Texto con sangría inicial.',
    es_parrafo: true,
    sangria_primera_linea: 18.5,
  });
  assert.equal(conSangria.sangria_primera_linea, 18.5);

  const cero = m.construirSpansInicialesEditor({
    id: 'p-zero',
    bbox: [72, 100, 400, 160],
    texto: 'Sin sangría.',
    sangria_primera_linea: 0,
  });
  assert.equal(cero.sangria_primera_linea, 0);

  const invalida = m.construirSpansInicialesEditor({
    id: 'p-bad',
    bbox: [72, 100, 400, 160],
    texto: 'Inválida.',
    sangria_primera_linea: -4,
  });
  assert.equal(invalida.sangria_primera_linea, undefined);

  const omitida = m.construirSpansInicialesEditor({
    id: 'p-none',
    bbox: [72, 100, 400, 160],
    texto: 'Omitida.',
  });
  assert.equal(omitida.sangria_primera_linea, undefined);
});

test('calcularEscalaCanvasEditor y ptAPxVisualEditor a diferentes zooms y fallbacks', async () => {
  const m = await modPromise;
  // Fallback 96 / 72 = 1.3333...
  assert.ok(Math.abs(m.calcularEscalaCanvasEditor(null, null) - (96 / 72)) < 1e-4);
  assert.ok(Math.abs(m.calcularEscalaCanvasEditor({ w: 0, h: 0 }, [0, 0, 100, 100]) - (96 / 72)) < 1e-4);

  // 100% zoom: PDF pt = 100, visual px = 133.33 -> escala 1.3333
  const escala100 = m.calcularEscalaCanvasEditor({ w: 133.333, h: 200 }, [0, 0, 100, 150]);
  assert.ok(Math.abs(escala100 - (96 / 72)) < 1e-2);
  assert.ok(Math.abs(m.ptAPxVisualEditor(12, escala100) - 16) < 0.2);

  // 150% zoom: PDF pt = 100, visual px = 200 -> escala 2.0
  const escala150 = m.calcularEscalaCanvasEditor({ w: 200, h: 300 }, [0, 0, 100, 150]);
  assert.equal(escala150, 2.0);
  assert.equal(m.ptAPxVisualEditor(12, escala150), 24);

  // 200% zoom: PDF pt = 100, visual px = 266.666 -> escala ~2.666
  const escala200 = m.calcularEscalaCanvasEditor({ w: 266.666, h: 400 }, [0, 0, 100, 150]);
  assert.ok(Math.abs(escala200 - (2 * 96 / 72)) < 1e-2);

  // Clamping en [0.5, 4.0]
  assert.equal(m.calcularEscalaCanvasEditor({ w: 10, h: 10 }, [0, 0, 100, 100]), 0.5);
  assert.equal(m.calcularEscalaCanvasEditor({ w: 1000, h: 1000 }, [0, 0, 100, 100]), 4.0);
});

test('limpiarNombreFuenteJS en Aptos, TimesNewRomanPS-ItalicMT, Arial-BoldMT, AdvPS8E82, Georgia-BoldItalic', async () => {
  const m = await modPromise;
  assert.equal(m.limpiarNombreFuenteJS('Aptos'), 'Aptos');
  assert.equal(m.limpiarNombreFuenteJS('Aptos-Bold'), 'Aptos');
  assert.equal(m.limpiarNombreFuenteJS('TimesNewRomanPS-ItalicMT'), 'Times New Roman');
  assert.equal(m.limpiarNombreFuenteJS('Arial-BoldMT'), 'Arial');
  assert.equal(m.limpiarNombreFuenteJS('Georgia-BoldItalic'), 'Georgia');
  assert.equal(m.limpiarNombreFuenteJS('AdvPS8E82'), 'AdvPS8E82');
});

test('preservación de spans de colores mixtos y negrita al alternar atributos', async () => {
  const m = await modPromise;
  const spans = [
    { texto: 'Texto ', fuente: 'Arial', tamano: 12, color: '#ff0000', negrita: false, cursiva: false, subrayado: false },
    { texto: 'azul ', fuente: 'Arial', tamano: 12, color: '#0000ff', negrita: true, cursiva: false, subrayado: false },
    { texto: 'verde', fuente: 'Arial', tamano: 12, color: '#00ff00', negrita: false, cursiva: false, subrayado: false },
  ];
  // Dividir seleccionando 'zul ' (offset 7 a 11)
  const partidos = m.dividirSegmentosPorSeleccion(spans, 7, 11);
  assert.equal(partidos.length, 4);
  assert.equal(partidos[0].texto, 'Texto ');
  assert.equal(partidos[0].color, '#ff0000');
  assert.equal(partidos[1].texto, 'a');
  assert.equal(partidos[1].color, '#0000ff');
  assert.equal(partidos[1].enSeleccion, false);
  assert.equal(partidos[2].texto, 'zul ');
  assert.equal(partidos[2].enSeleccion, true);
  assert.equal(partidos[3].texto, 'verde');
  assert.equal(partidos[3].color, '#00ff00');
  assert.equal(partidos[3].enSeleccion, false);

  // Cambiar color a #ffff00 solo en la selección no altera los colores ni negrita de los otros spans
  const mutados = partidos.map((p) => (p.enSeleccion ? { ...p, color: '#ffff00' } : p));
  assert.equal(mutados[0].color, '#ff0000');
  assert.equal(mutados[1].color, '#0000ff');
  assert.equal(mutados[1].negrita, true);
  assert.equal(mutados[2].color, '#ffff00');
  assert.equal(mutados[2].negrita, true);
  assert.equal(mutados[3].color, '#00ff00');
});

test('construirSpansInicialesEditor propaga sangria_francesa y fuente_sugerida', async () => {
  const m = await modPromise;
  const bloque = {
    id: 'p-francesa',
    bbox: [72, 100, 400, 160],
    texto: 'Párrafo con sangría francesa.',
    es_parrafo: true,
    sangria_primera_linea: 0,
    sangria_francesa: 24,
    fuente_sugerida: 'Inter',
  };
  const init = m.construirSpansInicialesEditor(bloque);
  assert.equal(init.sangria_francesa, 24);
  assert.equal(init.fuente_sugerida, 'Inter');
});

test('calcularDimensionesResizePopup permite encoger bajo 620px y clampea a min/max', async () => {
  const m = await modPromise;
  // Encoger por debajo de 620px
  assert.deepEqual(
    m.calcularDimensionesResizePopup({
      startWidth: 620,
      startHeight: 200,
      deltaX: -250,
      deltaY: -60,
      maxWidth: 880,
      maxHeight: 580,
    }),
    { width: 370, height: 140 }
  );

  // Clampear al mínimo 220x90
  assert.deepEqual(
    m.calcularDimensionesResizePopup({
      startWidth: 620,
      startHeight: 200,
      deltaX: -500,
      deltaY: -200,
      maxWidth: 880,
      maxHeight: 580,
    }),
    { width: 220, height: 90 }
  );

  // Agrandar hasta los límites del contenedor
  assert.deepEqual(
    m.calcularDimensionesResizePopup({
      startWidth: 620,
      startHeight: 200,
      deltaX: 400,
      deltaY: 500,
      maxWidth: 880,
      maxHeight: 580,
    }),
    { width: 880, height: 580 }
  );

  // Entradas no finitas hacen fallback seguro
  assert.deepEqual(
    m.calcularDimensionesResizePopup({
      startWidth: Number.NaN,
      startHeight: 150,
      deltaX: Number.NaN,
      deltaY: 10.6,
      maxWidth: 800,
      maxHeight: 500,
    }),
    { width: 220, height: 161 }
  );
});

test('regla de negocio: fuente sugerida ya instalada no debe ofrecerse para descarga de nuevo', async () => {
  // Simulador de la decisión pura implementada en resolverDescargaSugerida
  function debeOfrecerDescargaSugerida(fuenteSugerida, catalogo) {
    if (!fuenteSugerida) return false;
    const info = catalogo.find(
      (f) => f.clave === fuenteSugerida.toLowerCase().replace(/[\s\-_]/g, '')
    );
    if (info && info.instalada) {
      return false; // Ya instalada -> no re-descargar
    }
    return true;
  }

  const catalogoConInterInstalada = [
    { familia: 'Inter', clave: 'inter', instalada: true, descargable: false },
    { familia: 'Roboto', clave: 'roboto', instalada: false, descargable: true },
  ];

  assert.equal(debeOfrecerDescargaSugerida('Inter', catalogoConInterInstalada), false);
  assert.equal(debeOfrecerDescargaSugerida('Roboto', catalogoConInterInstalada), true);
  assert.equal(debeOfrecerDescargaSugerida('Open Sans', catalogoConInterInstalada), true);
  assert.equal(debeOfrecerDescargaSugerida(null, catalogoConInterInstalada), false);
});

