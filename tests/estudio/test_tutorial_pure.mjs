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

const tutorialMod = cargarModuloTS('web/src/engines/tutorial/index.ts');

test('tutorialDatos: teclasDelAtajoPure, aplicarAtajoEnTextoPure y comboDesdeEvento', async () => {
  const m = await tutorialMod;
  assert.deepEqual(m.teclasDelAtajoPure('control+ ', 'Espacio'), ['Ctrl', 'Espacio']);
  assert.deepEqual(m.teclasDelAtajoPure('control+alt+arrowup', 'Space'), ['Ctrl', 'Alt', '↑']);
  assert.deepEqual(m.teclasDelAtajoPure('shift+k', 'Space'), ['Shift', 'K']);

  assert.equal(
    m.aplicarAtajoEnTextoPure('Atajo (Ctrl + Espacio)', 'Alt + L'),
    'Atajo (Alt + L)'
  );
  assert.equal(
    m.aplicarAtajoEnTextoPure('Pulsa <b>Ctrl + Espacio</b> (o <b>Alt + Espacio</b>)', 'Shift + K'),
    'Pulsa <b>Shift + K</b>'
  );

  assert.equal(
    m.comboDesdeEvento({ ctrlKey: true, altKey: false, shiftKey: false, key: ' ', code: 'Space' }),
    'control+ '
  );
  assert.equal(
    m.comboDesdeEvento({ ctrlKey: true, altKey: true, shiftKey: false, key: 'K', code: 'KeyK' }),
    'control+alt+k'
  );
  assert.equal(
    m.comboDesdeEvento({ ctrlKey: true, altKey: false, shiftKey: false, key: 'Control', code: 'ControlLeft' }),
    'control'
  );
});

test('tutorialDatos: interpolarPlantillaTourPure reemplaza variables {k} y ${cfg.k}', async () => {
  const m = await tutorialMod;
  const res = m.interpolarPlantillaTourPure(
    'Sigla {siglaEjemplo} significa ${cfg.significadoEjemplo} y {desconocida}',
    { siglaEjemplo: 'ONU', significadoEjemplo: 'Organización de las Naciones Unidas' }
  );
  assert.equal(res, 'Sigla ONU significa Organización de las Naciones Unidas y {desconocida}');
});

test('tutorialPosicionPure: resuelve clases de modal derecho y posiciones relativas', async () => {
  const m = await tutorialMod;
  assert.equal(m.resolverClaseModalDerechoTour('paso_7a_campo_sigla'), 'tour-diccionario-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_8b_desactivar_abreviatura'), 'tour-diccionario-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_9c_asignar_voz_teatro'), 'tour-teatro-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_10b_chat_ia'), 'tour-ia-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_10p_explorar_gestor'), 'tour-gestor-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_11d_tab_estilo'), 'tour-config-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_1_lanzador'), null);

  assert.equal(m.esPosicionTopLeftTourPure('paso_10q_nota_rapida', 'center', 0, false), true);
  assert.equal(m.esPosicionTopLeftTourPure('paso_3_leer_y_pausar', 'adaptable-paso-1', 2, false), true);
  assert.equal(m.esPosicionTopLeftTourPure('paso_10r_cuaderno_apuntes', 'bottom-center', 0, true), false);
  assert.equal(m.esPosicionTopLeftTourPure('paso_10r_cuaderno_apuntes', 'top-left', 0, false), true);

  const posTopRight = m.calcularPosicionRelativaTour(
    'top-right',
    { top: 100, bottom: 140, left: 200, right: 300 },
    420,
    240,
    { width: 1280, height: 800 }
  );
  assert.equal(posTopRight.top, 70);
  assert.equal(posTopRight.left, 830);

  const posAutoFlip = m.calcularPosicionRelativaTour(
    undefined,
    { top: 650, bottom: 700, left: 100, right: 200 },
    400,
    240,
    { width: 1280, height: 800 }
  );
  assert.equal(posAutoFlip.top, 398);
});

test('tutorialAudio y tutorialRender: limpieza de locución, emojis y mapeo de iconos', async () => {
  const m = await tutorialMod;
  assert.equal(
    m.limpiarTextoParaLocucionTour('<b>Hola</b> &amp; pulsa "✕" 👉'),
    'Hola y pulsa tache'
  );
  assert.equal(m.limpiarEmojisTourHtml('✨ Paso 1 (⚙️) "✕" ➔'), 'Paso 1 "X"');
  assert.equal(m.claveIconoPasoTour('paso_1_lanzador'), 'archivo');
  assert.equal(m.claveIconoPasoTour('paso_9a_abrir_teatro'), 'teatro');
  assert.equal(m.claveIconoPasoTour('paso_11a_abrir_config'), 'configuracion');
  assert.equal(m.claveIconoPasoTour('paso_12_final'), 'graduacion');
});

test('datos y PASOS_TOUR_GUI: integridad de idiomas y pasos con IDs únicos', async () => {
  const m = await tutorialMod;
  const idiomasBase = ['es', 'en', 'fr', 'de', 'pt', 'zh', 'ru', 'ar', 'hi', 'bn'];
  for (const lang of idiomasBase) {
    assert.ok(m.CALIBRACION_POR_IDIOMA[lang], `Falta CALIBRACION_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_PASO4_POR_IDIOMA[lang], `Falta DEMO_PASO4_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_ABREVIATURAS_POR_IDIOMA[lang], `Falta DEMO_ABREVIATURAS_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_TEATRO_POR_IDIOMA[lang], `Falta DEMO_TEATRO_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_IA_POR_IDIOMA[lang], `Falta DEMO_IA_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_TRADUCCION_POR_IDIOMA[lang], `Falta DEMO_TRADUCCION_POR_IDIOMA.${lang}`);
    assert.ok(m.DEMO_EXTRACCION_POR_IDIOMA[lang], `Falta DEMO_EXTRACCION_POR_IDIOMA.${lang}`);
  }

  assert.equal(
    m.PASOS_TOUR_GUI.length,
    m.PASOS_LECTURA.length + m.PASOS_HERRAMIENTAS.length
  );
  assert.ok(m.PASOS_TOUR_GUI.length >= 30, `Se esperaban >= 30 pasos, hallados ${m.PASOS_TOUR_GUI.length}`);

  const ids = m.PASOS_TOUR_GUI.map((p) => p.id);
  const unicos = new Set(ids);
  assert.equal(unicos.size, ids.length, 'PASOS_TOUR_GUI contiene IDs duplicados');
  assert.equal(ids[0], 'paso_1_lanzador');
  assert.equal(ids[ids.length - 1], 'paso_12_final');

  const idsConfig = m.PASOS_HERR_OCR_CONFIG.map((p) => p.id);
  for (const id of [
    'paso_11b_tab_teclado',
    'paso_11c_tab_audio',
    'paso_11d_tab_estilo',
    'paso_11e_tab_rendimiento',
    'paso_11f_tab_idioma',
  ]) {
    assert.ok(idsConfig.includes(id), `Falta ${id} en PASOS_HERR_OCR_CONFIG`);
  }
});
