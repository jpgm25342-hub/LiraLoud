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
  assert.equal(m.resolverClaseModalDerechoTour('paso_audio_eq_ducking'), 'tour-config-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_tienda_voicelab'), 'tour-config-abierto');
  assert.equal(m.resolverClaseModalDerechoTour('paso_1_lanzador'), null);
  assert.equal(typeof m.estaNarrandoAudioTutorial, 'function');
  assert.equal(m.estaNarrandoAudioTutorial(), false);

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
    m.limpiarTextoParaLocucionTour('<b>Hola</b> &amp; pulsa "✕" 👉 (💻)'),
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

test('tutorialModulos: estructura Sifu M1–M9, navegación inteligente y cálculo de progreso', async () => {
  const m = await tutorialMod;
  assert.equal(m.MODULOS_TUTORIAL.length, 9, 'Debe definir 9 módulos grandes (M1–M9)');
  assert.deepEqual(
    m.MODULOS_TUTORIAL.map((mod) => mod.id),
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9']
  );

  // Verificar submódulos exactos por módulo según especificación
  const subIds = (modId) => m.obtenerModuloPorId(modId).submodulos.map((s) => s.id);
  assert.deepEqual(subIds('m1'), ['m1_que_es', 'm1_abrir', 'm1_lectura_filtros', 'm1_modos_lectura']);
  assert.deepEqual(subIds('m2'), ['m2_motores_voz', 'm2_idioma_voz', 'm2_tienda_clonacion']);
  assert.deepEqual(subIds('m3'), ['m3_columnas', 'm3_margenes', 'm3_excluir']);
  assert.deepEqual(subIds('m4'), ['m4_diccionario', 'm4_teatro']);
  assert.deepEqual(subIds('m5'), ['m5_ia', 'm5_traductor']);
  assert.deepEqual(subIds('m6'), ['m6_subrayado', 'm6_recortes', 'm6_notas']);
  assert.deepEqual(subIds('m7'), ['m7_modo_zen', 'm7_temas_atajos']);
  assert.deepEqual(subIds('m8'), ['m8_ocr', 'm8_mp3']);
  assert.deepEqual(subIds('m9'), ['m9_vinietas_globos', 'm9_secuencia_teatro']);

  // Sin dictado de voz en M6
  const todosSubIds = m.MODULOS_TUTORIAL.flatMap((mod) => mod.submodulos.map((s) => s.id));
  assert.equal(todosSubIds.length, 23);
  assert.equal(todosSubIds.some((id) => id.includes('dictado')), false);

  // Navegación siguiente módulo / submódulo
  assert.equal(m.obtenerSiguienteModulo('m1')?.id, 'm2');
  assert.equal(m.obtenerSiguienteModulo('m9'), null);
  assert.equal(m.obtenerSiguienteSubmodulo('m1_abrir')?.id, 'm1_lectura_filtros');
  assert.equal(m.obtenerSiguienteSubmodulo('m1_modos_lectura')?.id, 'm2_motores_voz');
  assert.equal(m.obtenerSiguienteSubmodulo('m9_secuencia_teatro'), null);

  // Progreso: completar todos los submódulos de m4 marca m4 automáticamente
  let progreso = { completado: false, modulos_completados: [], submodulos_completados: [] };
  progreso = m.marcarSubmoduloCompletadoPure(progreso, 'm4_diccionario');
  assert.deepEqual(progreso.modulos_completados, []);
  progreso = m.marcarSubmoduloCompletadoPure(progreso, 'm4_teatro');
  assert.deepEqual(progreso.modulos_completados, ['m4']);

  const resumen = m.calcularProgresoTutorial(progreso);
  assert.equal(resumen.modulosCompletados, 1);
  assert.equal(resumen.totalModulos, 9);
  assert.equal(resumen.submodulosCompletados, 2);
  assert.equal(resumen.totalSubmodulos, 23);
  assert.equal(resumen.siguienteModuloRecomendadoId, 'm1');
});

test('tutorialModulos y PASOS_TOUR_GUI: cero pasoIds colgantes', async () => {
  const m = await tutorialMod;
  const idsExistentes = new Set(m.PASOS_TOUR_GUI.map((p) => p.id));
  const faltantes = [];
  for (const mod of m.MODULOS_TUTORIAL) {
    for (const sub of mod.submodulos) {
      for (const pasoId of sub.pasoIds) {
        if (!idsExistentes.has(pasoId)) {
          faltantes.push(`${sub.id} -> ${pasoId}`);
        }
      }
    }
  }
  assert.deepEqual(faltantes, [], `Faltan pasoIds en PASOS_TOUR_GUI: ${faltantes.join(', ')}`);
});

test('tutorialAnimaciones: 15 animaciones válidas sin colores hardcodeados', async () => {
  const m = await tutorialMod;
  assert.equal(m.ANIMACIONES_TOUR_IDS.length, 15);
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-modos-escenarios'), 'Debe incluir anim-modos-escenarios');
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-eq-ducking'), 'Debe incluir anim-eq-ducking');
  const patronesColor = [/#[0-9a-f]{3,8}\b/i, /\brgba?\s*\(/i, /\bhsla?\s*\(/i];
  for (const id of m.ANIMACIONES_TOUR_IDS) {
    const html = m.renderizarAnimacionTourHtml(id);
    assert.ok(typeof html === 'string' && html.length > 0, `HTML vacío para ${id}`);
    assert.ok(
      html.includes('<svg') || html.includes('tour-anim-'),
      `Falta <svg o clase tour-anim- en ${id}`
    );
    for (const patron of patronesColor) {
      assert.equal(
        patron.test(html),
        false,
        `Color hardcodeado detectado en ${id} con patrón ${patron}`
      );
    }
  }
});

test('pasos mejorados, iconos nuevos y limpieza de selectores onclick*=', async () => {
  const m = await tutorialMod;
  const paso4b = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_4b_limites_horizontales');
  assert.ok(paso4b, 'Debe existir paso_4b_limites_horizontales');
  assert.equal(paso4b.animacionId, 'anim-margenes-auto');

  for (const idNuevo of [
    'paso_modos_lectura',
    'paso_modelos_voz_intro',
    'paso_modelos_voz_anim',
    'paso_tienda_ubicacion',
    'paso_tienda_voicelab',
    'paso_estilo_zen',
    'paso_estilo_temas_atajos',
    'paso_comic_vinietas',
    'paso_comic_secuencia_teatro',
  ]) {
    const icono = m.claveIconoPasoTour(idNuevo);
    assert.ok(icono && icono !== 'defecto', `claveIconoPasoTour debe mapear ${idNuevo} (obtenido: ${icono})`);
  }

  const subMotores = m.obtenerSubmoduloPorId('m2_motores_voz');
  assert.deepEqual(subMotores?.pasoIds, ['paso_modelos_voz_intro', 'paso_modelos_voz_anim']);
  const subTienda = m.obtenerSubmoduloPorId('m2_tienda_clonacion');
  assert.deepEqual(subTienda?.pasoIds, ['paso_tienda_ubicacion', 'paso_audio_eq_ducking', 'paso_tienda_voicelab']);

  for (const idSinBoton of [
    'paso_modelos_voz_intro',
    'paso_modelos_voz_anim',
    'paso_tienda_ubicacion',
    'paso_tienda_voicelab',
  ]) {
    const p = m.PASOS_TOUR_GUI.find((step) => step.id === idSinBoton);
    assert.ok(p, `Debe existir ${idSinBoton}`);
    assert.equal(p.botonDemoExtra, undefined, `${idSinBoton} no debe tener botonDemoExtra artificial`);
  }

  for (const paso of m.PASOS_TOUR_GUI) {
    if (typeof paso.targetSelector === 'string') {
      assert.equal(
        paso.targetSelector.includes('onclick*='),
        false,
        `Selector frágil onclick*= encontrado en ${paso.id}: ${paso.targetSelector}`
      );
    }
  }
});

test('tutorial.css cumple guardrails de paleta/!important y estiliza Hub, cierre Sifu y animaciones', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(path.join(process.cwd(), 'web/css/04-funciones/tutorial.css'), 'utf8');

  assert.equal(/#[0-9a-fA-F]{3,8}\b/i.test(css), false, 'tutorial.css no debe contener colores hex');
  assert.equal(/\b(?:rgb|rgba|hsl|hsla)\s*\(/i.test(css), false, 'tutorial.css no debe contener rgb/rgba/hsl');
  assert.equal(/!important\b/i.test(css), false, 'tutorial.css no debe contener !important');

  for (const selector of [
    '#tour-hub-overlay',
    '#tour-cierre-overlay',
    '.tour-anim-stage',
    '.tour-anim-modelos-nube-local',
    '.tour-anim-modelos-voz',
    '.tour-anim-modos-lectura',
    '.tour-anim-tienda-recorrido',
    '.tour-anim-tienda-clonacion',
    '.tour-anim-margenes-auto',
    '.tour-anim-modo-zen',
    '.tour-anim-estilo-preferencias',
    '.tour-anim-ocr-audiolibro',
    '.tour-anim-comic-vinietas',
    '.tour-anim-comic-teatro',
  ]) {
    assert.ok(css.includes(selector), `tutorial.css debe definir estilos para ${selector}`);
  }

  const hubTs = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialHub.ts'), 'utf8');
  assert.equal(hubTs.includes('tour-hub-formato-pill'), false, 'tutorialHub.ts no debe renderizar .tour-hub-formato-pill');
  assert.ok(hubTs.includes('btn-tour-hub-completo'), 'tutorialHub.ts debe exponer #btn-tour-hub-completo');
  assert.ok(hubTs.includes('btn-tour-hub-saltar'), 'tutorialHub.ts debe exponer #btn-tour-hub-saltar');

  const storyboardTs = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialStoryboard.ts'), 'utf8');
  assert.equal(storyboardTs.includes('tour-storyboard-bar'), false, 'tutorialStoryboard.ts no debe contener .tour-storyboard-bar');
  assert.equal(css.includes('tour-storyboard-bar'), false, 'tutorial.css no debe contener .tour-storyboard-bar');
});

test('Módulo 1 (T10): autoAvanzarTrasLectura, orden de filtros 3.1-3.2 -> filtros -> 3.3 y 2 láminas de modos', async () => {
  const m = await tutorialMod;
  for (const idAuto of [
    'paso_1a_que_es_liraloud',
    'paso_3b_filtros_escenarios',
    'paso_modos_escenarios',
    'paso_modos_lectura',
  ]) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === idAuto);
    assert.ok(paso, `Debe existir ${idAuto}`);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${idAuto} debe tener autoAvanzarTrasLectura === true`);
  }

  const fs = await import('node:fs');
  const variablesCss = fs.readFileSync(path.join(process.cwd(), 'web/css/01-core/variables.css'), 'utf8');
  const tutorialCss = fs.readFileSync(path.join(process.cwd(), 'web/css/04-funciones/tutorial.css'), 'utf8');
  const contrasteDefs = variablesCss.match(/--ui-contraste:\s*[^;]+;/g) || [];
  assert.equal(contrasteDefs.length, 5, 'variables.css debe definir --ui-contraste en los 5 temas');
  assert.ok(tutorialCss.includes('var(--ui-contraste)'), 'tutorial.css debe consumir var(--ui-contraste) para remarcar funciones');

  const subFiltros = m.obtenerSubmoduloPorId('m1_lectura_filtros');
  assert.deepEqual(subFiltros?.pasoIds, [
    'paso_3_leer_y_pausar',
    'paso_3b_filtros_escenarios',
    'paso_3c_aplicar_filtros',
  ]);

  const subModos = m.obtenerSubmoduloPorId('m1_modos_lectura');
  assert.deepEqual(subModos?.pasoIds, [
    'paso_modos_escenarios',
    'paso_modos_lectura',
  ]);
});

test('tutorialStoryboard: normalizarTextoBusquedaTour, calcularProgresoPalabraPure y resolverCuesActivosPure', async () => {
  const m = await tutorialMod;
  assert.equal(m.normalizarTextoBusquedaTour('Imágenes y Cómics'), 'imagenes y comics');

  const texto = 'Podés abrir documentos en PDF, Word, EPUB, texto plano TXT, imágenes escaneadas y hasta cómics.';
  const pPdf = m.calcularProgresoPalabraPure(texto, 'PDF', 0.04, 0.2);
  const pWord = m.calcularProgresoPalabraPure(texto, 'Word', 0.04, 0.3);
  const pEpub = m.calcularProgresoPalabraPure(texto, 'EPUB', 0.04, 0.4);
  const pNoEncontrado = m.calcularProgresoPalabraPure(texto, 'Inexistente', 0.04, 0.77);

  assert.ok(pPdf >= 0 && pPdf < pWord && pWord < pEpub, `Orden esperado PDF < Word < EPUB (${pPdf}, ${pWord}, ${pEpub})`);
  assert.equal(pNoEncontrado, 0.77);

  const cues = [
    { id: 'pdf', atPct: pPdf },
    { id: 'word', atPct: pWord },
    { id: 'epub', atPct: pEpub },
  ];

  const inicio = m.resolverCuesActivosPure(cues, 0);
  assert.deepEqual(inicio.revelados, []);
  assert.equal(inicio.actualId, null);

  const medio = m.resolverCuesActivosPure(cues, pWord + 0.001);
  assert.deepEqual(medio.revelados, ['pdf', 'word']);
  assert.equal(medio.actualId, 'word');

  const fin = m.resolverCuesActivosPure(cues, 1);
  assert.deepEqual(fin.revelados, ['pdf', 'word', 'epub']);
  assert.equal(fin.actualId, 'epub');
});

test('Módulo 2 (T12): secuencia m2_tienda_clonacion, autoAvanzarTrasLectura, storyboards y EQ antes de Ducking', async () => {
  const m = await tutorialMod;
  const subTienda = m.obtenerSubmoduloPorId('m2_tienda_clonacion');
  assert.ok(subTienda, 'Debe existir submódulo m2_tienda_clonacion');
  assert.deepEqual(subTienda.pasoIds, [
    'paso_tienda_ubicacion',
    'paso_audio_eq_ducking',
    'paso_tienda_voicelab',
  ]);

  const idsAutoAvance = [
    'paso_modelos_voz_intro',
    'paso_modelos_voz_anim',
    'paso_tienda_ubicacion',
    'paso_audio_eq_ducking',
    'paso_tienda_voicelab',
  ];
  for (const id of idsAutoAvance) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
  }

  const idsStoryboard = [
    'paso_modelos_voz_intro',
    'paso_modelos_voz_anim',
    'paso_audio_eq_ducking',
    'paso_tienda_voicelab',
  ];
  for (const id of idsStoryboard) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(
      Array.isArray(paso.storyboardCues) && paso.storyboardCues.length > 0,
      `${id} debe tener storyboardCues no vacío`
    );
  }

  const pasoTienda = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_tienda_ubicacion');
  assert.equal(pasoTienda.botonDemoExtra, undefined, 'paso_tienda_ubicacion no debe tener botonDemoExtra');

  const pasoEqDucking = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_audio_eq_ducking');
  const inst = pasoEqDucking.getInstruccion();
  const idxEq = inst.indexOf('Ecualizador');
  const idxDucking = inst.indexOf('Ducking');
  assert.ok(idxEq !== -1 && idxDucking !== -1 && idxEq < idxDucking, 'Ecualizador debe presentarse antes de Ducking');
});


