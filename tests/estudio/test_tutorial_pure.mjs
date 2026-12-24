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
  assert.deepEqual(subIds('m4'), ['m4_diccionario', 'm4_teatro', 'm4_teatro_brocha']);
  assert.deepEqual(subIds('m5'), ['m5_ia', 'm5_traductor']);
  assert.deepEqual(subIds('m6'), ['m6_subrayado', 'm6_recortes', 'm6_notas']);
  assert.deepEqual(subIds('m7'), ['m7_ocr', 'm7_mp3']);
  assert.deepEqual(subIds('m8'), [
    'm8_modo_y_direccion',
    'm8_editar_vinietas',
    'm8_globos_texto',
    'm8_orden_lectura',
    'm8_teatro_y_secuencia',
  ]);
  assert.deepEqual(subIds('m9'), [
    'm9_temas_colores',
    'm9_zen_botones',
    'm9_resaltado_palabras',
    'm9_preferencias_avanzadas',
  ]);

  // Sin dictado de voz en M6
  const todosSubIds = m.MODULOS_TUTORIAL.flatMap((mod) => mod.submodulos.map((s) => s.id));
  assert.equal(todosSubIds.length, 29);
  assert.equal(todosSubIds.some((id) => id.includes('dictado')), false);

  // Navegación siguiente módulo / submódulo
  assert.equal(m.obtenerSiguienteModulo('m1')?.id, 'm2');
  assert.equal(m.obtenerSiguienteModulo('m9'), null);
  assert.equal(m.obtenerSiguienteSubmodulo('m1_abrir')?.id, 'm1_lectura_filtros');
  assert.equal(m.obtenerSiguienteSubmodulo('m1_modos_lectura')?.id, 'm2_motores_voz');
  assert.equal(m.obtenerSiguienteSubmodulo('m9_preferencias_avanzadas'), null);

  // Progreso: completar todos los submódulos de m4 marca m4 automáticamente
  let progreso = { completado: false, modulos_completados: [], submodulos_completados: [] };
  progreso = m.marcarSubmoduloCompletadoPure(progreso, 'm4_diccionario');
  assert.deepEqual(progreso.modulos_completados, []);
  progreso = m.marcarSubmoduloCompletadoPure(progreso, 'm4_teatro');
  assert.deepEqual(progreso.modulos_completados, []);
  progreso = m.marcarSubmoduloCompletadoPure(progreso, 'm4_teatro_brocha');
  assert.deepEqual(progreso.modulos_completados, ['m4']);

  const resumen = m.calcularProgresoTutorial(progreso);
  assert.equal(resumen.modulosCompletados, 1);
  assert.equal(resumen.totalModulos, 9);
  assert.equal(resumen.submodulosCompletados, 3);
  assert.equal(resumen.totalSubmodulos, 29);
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

test('tutorialAnimaciones: 16 animaciones válidas sin colores hardcodeados', async () => {
  const m = await tutorialMod;
  assert.equal(m.ANIMACIONES_TOUR_IDS.length, 31);
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-m5-ia-motores'), 'Debe incluir anim-m5-ia-motores');
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-m5-trad-motores'), 'Debe incluir anim-m5-trad-motores');
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-m5-trad-documento'), 'Debe incluir anim-m5-trad-documento');
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-modos-escenarios'), 'Debe incluir anim-modos-escenarios');
  assert.ok(m.ANIMACIONES_TOUR_IDS.includes('anim-eq-ducking'), 'Debe incluir anim-eq-ducking');
  assert.ok(
    m.ANIMACIONES_TOUR_IDS.includes('anim-auto-layout-clic-derecho'),
    'Debe incluir anim-auto-layout-clic-derecho'
  );
  assert.ok(
    m.ANIMACIONES_TOUR_IDS.includes('anim-m4-abreviaturas-intro'),
    'Debe incluir anim-m4-abreviaturas-intro'
  );
  assert.ok(
    m.ANIMACIONES_TOUR_IDS.includes('anim-m4-teatro-modos'),
    'Debe incluir anim-m4-teatro-modos'
  );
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

test('Módulo 3 (T15): auto-layout clic derecho, storyboard sincronizado, hint tecla+clic horizontal y congruencia narrativa', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  const subColumnas = m.obtenerSubmoduloPorId('m3_columnas');
  assert.deepEqual(subColumnas?.pasoIds, ['paso_m3_auto_limites', 'paso_4a_limites_columnas']);

  const pasoAuto = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m3_auto_limites');
  assert.ok(pasoAuto, 'Debe existir paso_m3_auto_limites');
  assert.equal(pasoAuto.animacionId, 'anim-auto-layout-clic-derecho');
  assert.equal(pasoAuto.autoAvanzarTrasLectura, true);
  assert.ok(Array.isArray(pasoAuto.storyboardCues) && pasoAuto.storyboardCues.length >= 3);
  const instAuto = pasoAuto.getInstruccion().toLowerCase();
  assert.ok(instAuto.includes('autom'), 'paso_m3_auto_limites debe explicar ajuste automático');
  assert.ok(instAuto.includes('lento') || instAuto.includes('manual'), 'debe explicar opción si va lento o manual');
  assert.ok(instAuto.includes('clic derecho'), 'debe explicar cómo desactivar con clic derecho');

  const animAutoHtml = m.renderizarAnimacionTourHtml('anim-auto-layout-clic-derecho');
  assert.ok(animAutoHtml.includes('data-cue='), 'anim-auto-layout-clic-derecho debe tener cues sincronizados');

  const paso4b = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_4b_limites_horizontales');
  assert.ok(Array.isArray(paso4b.storyboardCues) && paso4b.storyboardCues.length >= 2, 'paso_4b debe tener storyboardCues');

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  for (const key of ['tour-paso4a-titulo', 'tour-paso4b-titulo', 'tour-paso4c-titulo']) {
    assert.equal(/Paso 4\./i.test(esJson[key] || ''), false, `${key} (ES) no debe usar numeración heredada Paso 4.x`);
    assert.equal(/Step 4\./i.test(enJson[key] || ''), false, `${key} (EN) no debe usar numeración heredada Step 4.x`);
  }
  assert.equal(esJson['tour-paso4b-detalle'].includes('<b></b>'), false, 'tour-paso4b-detalle (ES) no debe tener <b></b> vacío');
  assert.equal(enJson['tour-paso4b-detalle'].includes('<b></b>'), false, 'tour-paso4b-detalle (EN) no debe tener <b></b> vacío');
  assert.ok(esJson['tour-paso4b-instruccion'].includes('Shift'), 'tour-paso4b-instruccion (ES) debe mencionar Shift');
  assert.ok(enJson['tour-paso4b-instruccion'].includes('Shift'), 'tour-paso4b-instruccion (EN) debe mencionar Shift');
  assert.equal(/Paso 5|Abreviaturas/i.test(esJson['tour-paso4c-exito'] || ''), false, 'tour-paso4c-exito no debe romper narrativa hablando del Paso 5');

  const css = fs.readFileSync(path.join(process.cwd(), 'web/css/04-funciones/tutorial.css'), 'utf8');
  assert.ok(css.includes('.tour-anim-auto-layout-clic-derecho'), 'tutorial.css debe estilizar .tour-anim-auto-layout-clic-derecho');
  assert.ok(css.includes('.tour-keyboard-passive'), 'tutorial.css debe estilizar .tour-keyboard-passive');
  assert.ok(css.includes('.tour-mouse-icon-compact'), 'tutorial.css debe estilizar .tour-mouse-icon-compact');

  const accionesLimites = fs.readFileSync(
    path.join(process.cwd(), 'web/src/engines/tutorial/pasos/pasosLecturaLimitesAcciones.ts'),
    'utf8'
  );
  assert.ok(
    accionesLimites.includes("teclas: ['Shift']") && accionesLimites.includes("conMouse: 'izquierdo'"),
    'paso_4b debe invocar posicionarKeyboardHint con combo animado Shift + clic izquierdo'
  );
});

test('tutorialStoryboard (T17): resolverIndiceEscenaActivaPure y 3 escenas full-frame en anim-auto-layout-clic-derecho', async () => {
  const m = await tutorialMod;

  assert.equal(typeof m.resolverIndiceEscenaActivaPure, 'function', 'resolverIndiceEscenaActivaPure debe exportarse');
  assert.equal(m.resolverIndiceEscenaActivaPure([], null), -1);
  const escenas = [
    ['cue_columnas', 'cue_encabezado', 'cue_pie'],
    ['cue_auto_scan'],
    ['cue_lento_manual', 'cue_clic_derecho'],
  ];
  assert.equal(m.resolverIndiceEscenaActivaPure(escenas, null), 0);
  assert.equal(m.resolverIndiceEscenaActivaPure(escenas, 'cue_desconocido'), 0);
  assert.equal(m.resolverIndiceEscenaActivaPure(escenas, 'cue_encabezado'), 0);
  assert.equal(m.resolverIndiceEscenaActivaPure(escenas, 'cue_auto_scan'), 1);
  assert.equal(m.resolverIndiceEscenaActivaPure(escenas, 'cue_clic_derecho'), 2);

  const animAutoHtml = m.renderizarAnimacionTourHtml('anim-auto-layout-clic-derecho');
  assert.ok(animAutoHtml.includes('tour-anim-scenes'), 'Debe usar contenedor .tour-anim-scenes');
  const sceneMatches = animAutoHtml.match(/class="tour-anim-scene(?:\s|")[^>]*data-scene-cues="/g) || [];
  assert.equal(sceneMatches.length, 3, 'Debe renderizar 3 escenas .tour-anim-scene[data-scene-cues]');
  for (const cueId of [
    'cue_columnas',
    'cue_encabezado',
    'cue_pie',
    'cue_auto_scan',
    'cue_lento_manual',
    'cue_clic_derecho',
  ]) {
    assert.ok(animAutoHtml.includes(cueId), `anim-auto-layout-clic-derecho debe incluir ${cueId}`);
  }
});

test('Módulo 4 (T18): intros .tour-anim-scenes de 3 escenas, pasoIds, índice 6 estable, copy ES/EN sin Paso 5/6 y claveIconoPasoTour', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  const subDicc = m.obtenerSubmoduloPorId('m4_diccionario');
  assert.deepEqual(subDicc?.pasoIds, [
    'paso_m4_abrev_intro',
    'paso_6_abrir_abreviaturas',
    'paso_7a_campo_sigla',
    'paso_7b_campo_significado',
    'paso_8_leer_abreviatura',
    'paso_8b_desactivar_abreviatura',
    'paso_8c_comprobar_desactivado',
  ]);

  const subTeatro = m.obtenerSubmoduloPorId('m4_teatro');
  assert.deepEqual(subTeatro?.pasoIds, [
    'paso_m4_teatro_intro',
    'paso_9a_abrir_teatro',
    'paso_9b_explicar_dos_puntos',
    'paso_9c_asignar_voz_teatro',
    'paso_9d_probar_teatro',
  ]);

  assert.equal(
    m.PASOS_TOUR_GUI[6]?.id,
    'paso_6_abrir_abreviaturas',
    'paso_6_abrir_abreviaturas debe mantenerse en el índice 6 de PASOS_TOUR_GUI'
  );

  for (const [id, animId] of [
    ['paso_m4_abrev_intro', 'anim-m4-abreviaturas-intro'],
    ['paso_m4_teatro_intro', 'anim-m4-teatro-modos'],
  ]) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(paso.animacionId, animId);
    assert.equal(paso.autoAvanzarTrasLectura, true);
    assert.equal(paso.posicion, 'below-offset');
    assert.ok(Array.isArray(paso.storyboardCues) && paso.storyboardCues.length >= 5);

    const html = m.renderizarAnimacionTourHtml(animId);
    assert.ok(html.includes('tour-anim-scenes'), `${animId} debe usar .tour-anim-scenes`);
    const scenes = html.match(/class="tour-anim-scene(?:\s|")[^>]*data-scene-cues="/g) || [];
    assert.equal(scenes.length, 3, `${animId} debe tener 3 escenas .tour-anim-scene[data-scene-cues]`);
  }

  const pasoAbrev = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m4_abrev_intro');
  const instAbrev = pasoAbrev.getInstruccion();
  assert.ok(/biblioteca/i.test(instAbrev), 'paso_m4_abrev_intro debe explicar la biblioteca');
  assert.ok(instAbrev.includes('Este Libro'), 'paso_m4_abrev_intro debe explicar Este Libro');

  const pasoTeatro = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m4_teatro_intro');
  const instTeatro = pasoTeatro.getInstruccion();
  assert.ok(instTeatro.includes('Modo Brocha') || instTeatro.includes('Marcaje'), 'paso_m4_teatro_intro debe explicar Modo Brocha / Marcaje');

  assert.equal(m.claveIconoPasoTour('paso_m4_abrev_intro'), 'diccionario');
  assert.equal(m.claveIconoPasoTour('paso_m4_teatro_intro'), 'teatro');

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  const m4TitleKeys = [
    'tour-paso5-titulo',
    'tour-paso5-1-titulo',
    'tour-paso5-2-titulo',
    'tour-paso5-3-titulo',
    'tour-paso5-4-titulo-a',
    'tour-paso5-4-titulo-b',
    'tour-paso5-5-titulo',
    'tour-paso6-titulo',
    'tour-paso6-1-titulo',
    'tour-paso6-2-titulo',
    'tour-paso6-3-titulo',
  ];
  for (const key of m4TitleKeys) {
    assert.equal(/Paso [56]/i.test(esJson[key] || ''), false, `${key} (ES) no debe contener Paso 5/6`);
    assert.equal(/Step [56]/i.test(enJson[key] || ''), false, `${key} (EN) no debe contener Step 5/6`);
  }
});

test('T20: calcularPosicionHintEnVisorPure, coherencia narrativa M4, abrirDiccionario en paso_8b y modularización M3/M4', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  assert.equal(typeof m.calcularPosicionHintEnVisorPure, 'function', 'calcularPosicionHintEnVisorPure debe exportarse desde tutorial/index.ts');

  const basePos = m.calcularPosicionHintEnVisorPure({
    pdfX: 100,
    pdfY: 200,
    anchoPdf: 500,
    altoPdf: 800,
    canvasRect: { left: 100, top: 300, width: 500, height: 800 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
    offsetX: 14,
    offsetY: 56,
  });
  assert.equal(basePos.left, 186);
  assert.equal(basePos.top, 444);
  assert.equal(basePos.visible, true);

  const scrolledDownPos = m.calcularPosicionHintEnVisorPure({
    pdfX: 100,
    pdfY: 200,
    anchoPdf: 500,
    altoPdf: 800,
    canvasRect: { left: 100, top: 150, width: 500, height: 800 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
    offsetX: 14,
    offsetY: 56,
  });
  assert.equal(scrolledDownPos.top, 294);
  assert.equal(scrolledDownPos.visible, true);

  const clippedAbove = m.calcularPosicionHintEnVisorPure({
    pdfX: 100,
    pdfY: 200,
    anchoPdf: 500,
    altoPdf: 800,
    canvasRect: { left: 100, top: -200, width: 500, height: 800 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
    offsetX: 14,
    offsetY: 56,
  });
  assert.equal(clippedAbove.visible, false);

  const clippedBelow = m.calcularPosicionHintEnVisorPure({
    pdfX: 100,
    pdfY: 200,
    anchoPdf: 500,
    altoPdf: 800,
    canvasRect: { left: 100, top: 600, width: 500, height: 800 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
    offsetX: 14,
    offsetY: 56,
  });
  assert.equal(clippedBelow.visible, false);

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));

  assert.equal(/^\s*¡?Bien hecho/i.test(esJson['tour-paso5-instruccion'] || ''), false, 'tour-paso5-instruccion no debe iniciar con ¡Bien hecho!');
  assert.equal(/^\s*¡?Bien hecho/i.test(esJson['tour-paso5-zen-menu'] || ''), false, 'tour-paso5-zen-menu no debe iniciar con ¡Bien hecho!');
  assert.equal(/^\s*Well done/i.test(enJson['tour-paso5-instruccion'] || ''), false, 'tour-paso5-instruccion (EN) no debe iniciar con Well done!');
  assert.equal(/^\s*Well done/i.test(enJson['tour-paso5-zen-menu'] || ''), false, 'tour-paso5-zen-menu (EN) no debe iniciar con Well done!');

  assert.equal(/^\s*¡?Excelente/i.test(esJson['tour-paso6-instruccion'] || ''), false, 'tour-paso6-instruccion no debe iniciar con ¡Excelente!');
  assert.equal(/^\s*¡?Excelente/i.test(esJson['tour-paso6-zen-menu'] || ''), false, 'tour-paso6-zen-menu no debe iniciar con ¡Excelente!');
  assert.equal(/^\s*Excellent/i.test(enJson['tour-paso6-instruccion'] || ''), false, 'tour-paso6-instruccion (EN) no debe iniciar con Excellent!');
  assert.equal(/^\s*Excellent/i.test(enJson['tour-paso6-zen-menu'] || ''), false, 'tour-paso6-zen-menu (EN) no debe iniciar con Excellent!');

  const extTs = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/pasos/pasosLecturaDiccionarioExt.ts'), 'utf8');
  assert.ok(extTs.includes('abrirDiccionario'), 'pasosLecturaDiccionarioExt.ts debe importar y usar abrirDiccionario');
  assert.equal(extTs.includes('window.abrirDiccionario'), false, 'pasosLecturaDiccionarioExt.ts no debe depender de window.abrirDiccionario');

  const animTs = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialAnimaciones.ts'), 'utf8');
  const animLineCount = animTs.split('\n').length;
  assert.ok(animLineCount < 460, `tutorialAnimaciones.ts debe mantenerse conciso (< 460 líneas, actual: ${animLineCount})`);
  assert.ok(fs.existsSync(path.join(process.cwd(), 'web/src/engines/tutorial/animaciones/animacionesModulos3y4.ts')), 'Debe existir animacionesModulos3y4.ts');
});

test('Módulo 4.3 · Modo Brocha (T22): aplicarMarcasBrochaADemoPure, pasoIds, índices, guard en teatroMarcajeStore y limpieza', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  assert.equal(typeof m.aplicarMarcasBrochaADemoPure, 'function', 'Debe exportar aplicarMarcasBrochaADemoPure');

  const oraciones = [
    { texto: 'La tormenta iluminó el puente.', inicio: 0, fin: 4 },
    { texto: '—¡Mira allá arriba!—', inicio: 5, fin: 7 },
  ];
  const marcasPagina = [{ inicio: 5, fin: 7, personaje: 'Sofía' }];
  const actors = { Sofía: { voz: 'es-MX-DaliaNeural' } };
  const tagged = m.aplicarMarcasBrochaADemoPure(oraciones, marcasPagina, actors);
  assert.equal(tagged[0].personaje_teatro, undefined, 'La oración del narrador no debe etiquetarse');
  assert.equal(tagged[1].personaje_teatro, 'Sofía', 'La oración pintada debe etiquetarse con Sofía');
  assert.equal(tagged[1].voz_teatro, 'es-MX-DaliaNeural', 'La oración pintada debe recibir voz_teatro');

  const subBrocha = m.obtenerSubmoduloPorId('m4_teatro_brocha');
  assert.deepEqual(subBrocha?.pasoIds, [
    'paso_m4_brocha_activar',
    'paso_m4_brocha_pintar',
    'paso_m4_brocha_probar',
  ]);

  assert.equal(m.PASOS_TOUR_GUI[0]?.id, 'paso_1_lanzador');
  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');

  assert.equal(m.resolverClaseModalDerechoTour('paso_m4_brocha_activar'), 'tour-teatro-abierto');
  assert.equal(m.claveIconoPasoTour('paso_m4_brocha_pintar'), 'teatro');

  const marcajeStoreTs = fs.readFileSync(path.join(process.cwd(), 'web/src/components/teatro/teatroMarcajeStore.ts'), 'utf8');
  assert.ok(marcajeStoreTs.includes('esTutorialActivoLegacy'), 'teatroMarcajeStore.ts debe proteger guardar_marcas_teatro con esTutorialActivoLegacy');

  const limpiezaTs = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialLimpieza.ts'), 'utf8');
  assert.ok(limpiezaTs.includes('$modoMarcajeTeatroActivo'), 'tutorialLimpieza.ts debe resetear $modoMarcajeTeatroActivo');
});

test('Módulo 5 (T24): intros/cierre .tour-anim-scenes de 3 escenas, pasoIds, índice 6 estable, copy ES/EN sin Paso 7/8 y claveIconoPasoTour', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  const subIa = m.obtenerSubmoduloPorId('m5_ia');
  assert.equal(subIa?.pasoIds[0], 'paso_m5_ia_intro');
  const subTrad = m.obtenerSubmoduloPorId('m5_traductor');
  assert.equal(subTrad?.pasoIds[0], 'paso_m5_trad_motores');
  assert.equal(subTrad?.pasoIds[subTrad.pasoIds.length - 1], 'paso_m5_trad_documento');

  for (const id of ['paso_m5_ia_intro', 'paso_m5_trad_motores', 'paso_m5_trad_documento']) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
    assert.ok((paso.storyboardCues?.length ?? 0) >= 3, `${id} debe tener >= 3 storyboardCues`);
    const html = m.renderizarAnimacionTourHtml(paso.animacionId);
    assert.ok(html.includes('tour-anim-scenes'), `${id} debe renderizar .tour-anim-scenes`);
    const sceneCount = (html.match(/data-scene-cues=/g) || []).length;
    assert.equal(sceneCount, 3, `${id} debe tener 3 .tour-anim-scene`);
    assert.equal(/#[0-9a-fA-F]{3,8}|rgb\(|hsl\(/i.test(html), false, `${id} no debe tener colores hardcodeados`);
  }

  const pasoIaIntro = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m5_ia_intro');
  const txtIa = pasoIaIntro.getInstruccion();
  assert.ok(/Ollama/i.test(txtIa) && /descargar/i.test(txtIa), 'paso_m5_ia_intro debe explicar Ollama y que requiere descargarlo');
  assert.ok(/Gemini|Groq|OpenRouter|OpenAI|DeepSeek/i.test(txtIa), 'paso_m5_ia_intro debe mencionar APIs en la nube');

  const pasoTradMotores = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m5_trad_motores');
  const txtTrad = pasoTradMotores.getInstruccion();
  assert.ok(/Google Translate/i.test(txtTrad), 'paso_m5_trad_motores debe explicar Google Translate');
  assert.ok(/Argos Translate/i.test(txtTrad) && /descargar/i.test(txtTrad), 'paso_m5_trad_motores debe explicar Argos Translate y descarga de paquetes');
  assert.ok(/H[íi]brido/i.test(txtTrad), 'paso_m5_trad_motores debe explicar el modo Híbrido');

  const pasoTradDoc = m.PASOS_TOUR_GUI.find((p) => p.id === 'paso_m5_trad_documento');
  const txtDoc = pasoTradDoc.getInstruccion();
  assert.ok(/P[áa]gina actual/i.test(txtDoc) && /rango/i.test(txtDoc) && /Todas las p[áa]ginas/i.test(txtDoc), 'paso_m5_trad_documento debe explicar página actual, rango y todas las páginas');

  assert.equal(m.claveIconoPasoTour('paso_m5_ia_intro'), 'ia');
  assert.equal(m.claveIconoPasoTour('paso_m5_trad_motores'), 'traduccion');
  assert.equal(m.claveIconoPasoTour('paso_m5_trad_documento'), 'traduccion');

  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  for (const [k, v] of Object.entries(esJson)) {
    if (k.startsWith('tour-paso10') && k.includes('titulo')) {
      assert.equal(/Paso\s*[78]/i.test(String(v)), false, `es.json ${k} no debe contener Paso 7/8`);
    }
  }
  for (const [k, v] of Object.entries(enJson)) {
    if (k.startsWith('tour-paso10') && k.includes('titulo')) {
      assert.equal(/Step\s*[78]/i.test(String(v)), false, `en.json ${k} no debe contener Step 7/8`);
    }
  }
  for (const [k, v] of Object.entries(esJson)) {
    if (k.startsWith('tour-paso7-') || k.startsWith('tour-traductor-')) {
      assert.equal(/en azul/i.test(String(v)), false, `es.json ${k} no debe contener "en azul"`);
    }
  }
  for (const [k, v] of Object.entries(enJson)) {
    if (k.startsWith('tour-paso7-') || k.startsWith('tour-traductor-')) {
      assert.equal(/in blue/i.test(String(v)), false, `en.json ${k} no debe contener "in blue"`);
    }
  }
});

test('Módulo 6 (T26): intros .tour-anim-scenes de 3 escenas, gesto drag-and-drop, calcularRectDragHintEnVisorPure y tono todo público', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');

  assert.equal(
    typeof m.calcularRectDragHintEnVisorPure,
    'function',
    'calcularRectDragHintEnVisorPure debe exportarse desde tutorial/index.ts'
  );

  const dragBase = m.calcularRectDragHintEnVisorPure({
    pdfX0: 60,
    pdfY0: 300,
    pdfX1: 740,
    pdfY1: 530,
    anchoPdf: 800,
    altoPdf: 1100,
    canvasRect: { left: 100, top: 200, width: 400, height: 550 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
  });
  assert.equal(dragBase.left, 130);
  assert.equal(dragBase.top, 350);
  assert.equal(dragBase.width, 340);
  assert.equal(dragBase.height, 115);
  assert.equal(dragBase.visible, true);

  const dragClipped = m.calcularRectDragHintEnVisorPure({
    pdfX0: 60,
    pdfY0: 300,
    pdfX1: 740,
    pdfY1: 530,
    anchoPdf: 800,
    altoPdf: 1100,
    canvasRect: { left: 100, top: -400, width: 400, height: 550 },
    visorRect: { left: 50, top: 80, right: 900, bottom: 700 },
  });
  assert.equal(dragClipped.visible, false);

  const subSub = m.obtenerSubmoduloPorId('m6_subrayado');
  assert.deepEqual(subSub?.pasoIds, [
    'paso_m6_extraccion_intro',
    'paso_10l_subrayar_azul',
    'paso_10m_subrayar_rosa',
  ]);
  const subRec = m.obtenerSubmoduloPorId('m6_recortes');
  assert.deepEqual(subRec?.pasoIds, [
    'paso_m6_recorte_gesto',
    'paso_10n_capturar_recorte',
    'paso_10o_abrir_gestor',
    'paso_10p_explorar_gestor',
  ]);
  const subNot = m.obtenerSubmoduloPorId('m6_notas');
  assert.deepEqual(subNot?.pasoIds, [
    'paso_m6_notas_intro',
    'paso_10q_nota_rapida',
    'paso_10r_cuaderno_apuntes',
  ]);

  for (const [id, animId, iconoEsperado] of [
    ['paso_m6_extraccion_intro', 'anim-m6-extraccion-intro', 'editar'],
    ['paso_m6_recorte_gesto', 'anim-m6-recorte-drag', 'imagen'],
    ['paso_m6_notas_intro', 'anim-m6-notas-flujo', 'editar'],
  ]) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(paso.animacionId, animId);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
    assert.equal(paso.posicion, 'below-offset');
    assert.ok((paso.storyboardCues?.length ?? 0) >= 3, `${id} debe tener >= 3 storyboardCues`);
    assert.equal(m.claveIconoPasoTour(id), iconoEsperado);

    const html = m.renderizarAnimacionTourHtml(animId);
    assert.ok(html.includes('tour-anim-scenes'), `${animId} debe renderizar .tour-anim-scenes`);
    const sceneCount = (html.match(/data-scene-cues=/g) || []).length;
    assert.equal(sceneCount, 3, `${animId} debe tener 3 .tour-anim-scene`);
    assert.equal(/#[0-9a-fA-F]{3,8}|rgb\(|hsl\(/i.test(html), false, `${animId} no debe tener colores hardcodeados`);
  }

  const dragHtml = m.renderizarAnimacionTourHtml('anim-m6-recorte-drag');
  assert.ok(dragHtml.includes('tour-anim-m6-drag-box'), 'anim-m6-recorte-drag debe incluir el recuadro de arrastre animado');
  assert.ok(dragHtml.includes('tour-anim-m6-drag-cursor'), 'anim-m6-recorte-drag debe incluir el cursor animado de drag-and-drop');

  assert.equal(m.PASOS_TOUR_GUI[0]?.id, 'paso_1_lanzador');
  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  assert.equal(/^Estudio:/i.test(esJson['tour-mod-m6-titulo'] || ''), false, 'tour-mod-m6-titulo (ES) debe ser para todo público, sin prefijo Estudio:');
  assert.equal(/^Study:/i.test(enJson['tour-mod-m6-titulo'] || ''), false, 'tour-mod-m6-titulo (EN) debe ser para todo público, sin prefijo Study:');

  const extrJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/datos/extraccionEsIt.json'), 'utf8'));
  const m6Keys = [
    'tituloDoc', 'subtituloDoc', 'oracion1', 'oracion2', 'diagramaTitulo',
    'tituloSubrayadoAzul', 'instSubrayadoAzul', 'detalleSubrayadoAzul',
    'tituloSubrayadoRosa', 'instSubrayadoRosa', 'detalleSubrayadoRosa',
    'tituloRecorte', 'instRecorte', 'detalleRecorte',
    'tituloAbrirGestor', 'instAbrirGestor', 'detalleAbrirGestor',
    'tituloGestor', 'instGestor', 'detalleGestor',
    'tituloNotaRapida', 'instNotaRapida', 'detalleNotaRapida',
    'tituloCuaderno', 'instCuaderno', 'detalleCuaderno', 'btnCuadernoContinuar',
  ];
  for (const lang of ['es', 'en']) {
    for (const k of m6Keys) {
      const val = String(extrJson[lang][k] || '');
      assert.equal(/(?:Paso|Step)\s*9\./i.test(val), false, `extraccionEsIt.${lang}.${k} no debe tener Paso/Step 9.x`);
      assert.equal(/en azul|in blue/i.test(val), false, `extraccionEsIt.${lang}.${k} no debe mencionar "en azul"/"in blue"`);
      assert.equal(/#[0-9a-fA-F]{3,8}/i.test(val), false, `extraccionEsIt.${lang}.${k} no debe contener colores hex hardcodeados`);
      assert.equal(/\bestudiar\b|\bstudy\b/i.test(val), false, `extraccionEsIt.${lang}.${k} debe mantenerse enfocado a todo público`);
    }
    assert.equal(/Configuraci[oó]n|Configuration|OCR/i.test(extrJson[lang].btnCuadernoContinuar || ''), false, `btnCuadernoContinuar (${lang}) debe cerrar Módulo 6 sin mencionar OCR/Configuración`);
  }

  for (const rel of [
    'web/src/engines/tutorial/pasos/pasosHerrEdicion.ts',
    'web/src/engines/tutorial/pasos/pasosHerrExtraccion.ts',
    'web/src/engines/tutorial/pasos/pasosHerrNotas.ts',
    'web/src/engines/tutorial/pasos/pasosHerrCuaderno.ts',
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(/iluminad[ao]s?\s+en\s+azul/i.test(src), false, `${rel} no debe decir "iluminado en azul"`);
    assert.equal(/Paso\s*9\./i.test(src), false, `${rel} no debe tener prefijo "Paso 9."`);
    assert.equal(/Reconocimiento OCR/i.test(src), false, `${rel} no debe mencionar Reconocimiento OCR al cerrar Módulo 6`);
  }

  const extrSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/pasos/pasosHerrExtraccion.ts'), 'utf8');
  assert.ok(extrSrc.includes('posicionarDragHintEnCoordenadas'), 'pasosHerrExtraccion.ts debe activar posicionarDragHintEnCoordenadas');
  const limpSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialLimpieza.ts'), 'utf8');
  assert.ok(limpSrc.includes('removerDragHint'), 'tutorialLimpieza.ts debe limpiar el drag hint con removerDragHint');

  for (const [k, v] of [...Object.entries(esJson), ...Object.entries(enJson)]) {
    if (k.startsWith('tour-paso9-6-') || k.startsWith('tour-paso9-7-')) {
      const s = String(v);
      assert.equal(/(?:Paso|Step)\s*9\./i.test(s), false, `${k} no debe tener Paso/Step 9.x`);
      assert.equal(/#[0-9a-fA-F]{3,8}/i.test(s), false, `${k} no debe tener colores hex hardcodeados`);
      assert.equal(/OCR|Study/i.test(s), false, `${k} no debe filtrar OCR ni Study`);
    }
  }
});

test('Módulo 6 (T28): 8 refinamientos de experiencia en vivo (Zen spotlight, arrow-up, gestor, nota abierta, cuaderno)', async () => {
  const fs = await import('node:fs');
  const mod6Src = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/pasos/pasosModulos6.ts'), 'utf8');
  assert.equal(/paso_m6_recorte_gesto[\s\S]*?btn-zen-menu/.test(mod6Src), false, 'paso_m6_recorte_gesto no debe resaltar #btn-zen-menu');
  assert.equal(/paso_m6_notas_intro[\s\S]*?btn-zen-menu/.test(mod6Src), false, 'paso_m6_notas_intro no debe resaltar #btn-zen-menu');

  const hintsSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialHints.ts'), 'utf8');
  assert.ok(hintsSrc.includes("arrow-up"), 'tutorialHints.ts debe alternar clase arrow-up en posicionarMouseHintEnElemento');
  const cssSrc = fs.readFileSync(path.join(process.cwd(), 'web/css/04-funciones/tutorial.css'), 'utf8');
  assert.ok(cssSrc.includes('.tour-mouse-icon.arrow-up .tour-mouse-arrow-down'), 'tutorial.css debe definir .tour-mouse-icon.arrow-up .tour-mouse-arrow-down');

  const extrJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/datos/extraccionEsIt.json'), 'utf8'));
  for (const lang of ['es', 'en']) {
    assert.equal(/Adem[aá]s de texto, puedes guardar|In addition to text, you can save/i.test(extrJson[lang].instRecorte || ''), false, `instRecorte (${lang}) no debe repetir "Además de texto, puedes guardar"`);
    assert.equal(/vinculada.*p[aá]gina actual|linked.*current page/i.test(extrJson[lang].detalleNotaRapida || ''), false, `detalleNotaRapida (${lang}) no debe repetir que queda vinculada a la página actual`);
  }
  assert.ok(/p[aá]gina/i.test(extrJson.es.instGestor || '') && /filtrar/i.test(extrJson.es.instGestor || ''), 'instGestor (ES) debe explicar clic para ir a la página y filtrar');
  assert.ok(/page/i.test(extrJson.en.instGestor || '') && /filter/i.test(extrJson.en.instGestor || ''), 'instGestor (EN) debe explicar clic para ir a la página y filtrar');

  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  assert.ok(/voz|dicta/i.test(esJson['tour-paso9-6-abierta-inst'] || '') && /Lira AI/i.test(esJson['tour-paso9-6-abierta-inst'] || ''), 'tour-paso9-6-abierta-inst (ES) debe explicar dictado por voz y Lira AI');
  assert.ok(/voice|dictat/i.test(enJson['tour-paso9-6-abierta-inst'] || '') && /Lira AI/i.test(enJson['tour-paso9-6-abierta-inst'] || ''), 'tour-paso9-6-abierta-inst (EN) debe explicar dictado por voz y Lira AI');
  assert.ok(/carpeta/i.test(esJson['tour-paso9-7-abierto-inst'] || '') && /buscar/i.test(esJson['tour-paso9-7-abierto-inst'] || ''), 'tour-paso9-7-abierto-inst (ES) debe explicar cambiar carpeta y buscar notas');
  assert.ok(/folder/i.test(enJson['tour-paso9-7-abierto-inst'] || '') && /search/i.test(enJson['tour-paso9-7-abierto-inst'] || ''), 'tour-paso9-7-abierto-inst (EN) debe explicar cambiar carpeta y buscar notas');
});

test('Módulo 9 · Estilo, Modo Zen y Preferencias (T29)', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Orden coherente M7 (OCR/MP3) -> M8 (Cómic) -> M9 (Estilo, 4 submódulos)
  const mod7 = m.MODULOS_TUTORIAL.find((x) => x.id === 'm7');
  const mod8 = m.MODULOS_TUTORIAL.find((x) => x.id === 'm8');
  const mod9 = m.MODULOS_TUTORIAL.find((x) => x.id === 'm9');
  assert.equal(mod7?.icono, 'ocr');
  assert.equal(mod8?.icono, 'comic');
  assert.equal(mod9?.icono, 'estilo');
  assert.equal(mod9?.submodulos.length, 4);
  assert.equal(m.obtenerSiguienteModulo('m9'), null);

  // 2. 4 animaciones .tour-anim-scenes de 3 escenas sin colores hardcodeados
  for (const animId of [
    'anim-m9-temas-colores',
    'anim-modo-zen',
    'anim-m9-resaltado-palabras',
    'anim-estilo-preferencias',
  ]) {
    const html = m.renderizarAnimacionTourHtml(animId);
    assert.ok(html.includes('tour-anim-scenes'), `${animId} debe usar .tour-anim-scenes`);
    const scenes = (html.match(/tour-anim-scene(?=["'\s])/g) || []).length;
    assert.equal(scenes, 3, `${animId} debe tener 3 escenas`);
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(html), false, `${animId} no debe tener colores hex`);
  }

  // 3. Los 9 pasos de M9 tienen autoAvanzarTrasLectura: true
  const m9PasoIds = [
    'paso_m9_estilo_intro',
    'paso_m9_estilo_temas_vivo',
    'paso_estilo_zen',
    'paso_m9_botones_vivo',
    'paso_m9_resaltado_intro',
    'paso_m9_resaltado_vivo',
    'paso_m9_atajos_vivo',
    'paso_m9_rendimiento_vivo',
    'paso_estilo_temas_atajos',
  ];
  for (const id of m9PasoIds) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir el paso ${id}`);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
  }

  // 4. Pasos live de configuración mapean a tour-config-abierto y están en PASOS_CONFIG_TOUR
  const vivos = [
    'paso_m9_estilo_temas_vivo',
    'paso_m9_botones_vivo',
    'paso_m9_resaltado_vivo',
    'paso_m9_atajos_vivo',
    'paso_m9_rendimiento_vivo',
    'paso_estilo_temas_atajos',
  ];
  const limpiezaSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialLimpieza.ts'), 'utf8');
  for (const id of vivos) {
    assert.equal(m.resolverClaseModalDerechoTour(id), 'tour-config-abierto', `${id} debe resolver tour-config-abierto`);
    assert.ok(limpiezaSrc.includes(`'${id}'`), `${id} debe estar en PASOS_CONFIG_TOUR`);
  }

  // 5. Índices estables preservados
  assert.equal(m.PASOS_TOUR_GUI[0]?.id, 'paso_1_lanzador');
  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');

  // 6. Paridad i18n ES/EN
  const esJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/es.json'), 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/i18n/locales/en.json'), 'utf8'));
  for (const key of [
    'tour-mod-m9-titulo',
    'tour-sub-m9-temas-titulo',
    'tour-sub-m9-zen-titulo',
    'tour-sub-m9-resaltado-titulo',
    'tour-sub-m9-prefs-titulo',
    'tour-paso-m9-estilo-intro-titulo',
    'tour-paso-m9-idioma-titulo',
  ]) {
    assert.ok(esJson[key], `Falta ${key} en es.json`);
    assert.ok(enJson[key], `Falta ${key} en en.json`);
  }
});

test('Módulo 7 · OCR y Exportación (T31/T33)', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. Submódulos M7 con pasoIds exactos (sin paso_10s_reconocimiento_ocr redundante)
  const m7 = m.MODULOS_TUTORIAL.find((mod) => mod.id === 'm7');
  assert.ok(m7, 'Módulo m7 debe existir');
  const m7Ocr = m7.submodulos.find((s) => s.id === 'm7_ocr');
  const m7Mp3 = m7.submodulos.find((s) => s.id === 'm7_mp3');
  assert.deepEqual(m7Ocr?.pasoIds, ['paso_m7_ocr_imagen_intro', 'paso_m7_ocr_modos']);
  assert.deepEqual(m7Mp3?.pasoIds, ['paso_m7_exportar_intro', 'paso_10t_descargar_audio']);

  // 2. 3 animaciones .tour-anim-scenes con 3 escenas cada una y 0 colores hardcodeados
  const anims = ['anim-m7-ocr-escaneo', 'anim-m7-ocr-modos', 'anim-m7-exportar-audio-pdf'];
  for (const id of anims) {
    assert.ok(m.ANIMACIONES_TOUR_IDS.includes(id), `Falta animación ${id}`);
    const html = m.renderizarAnimacionTourHtml(id);
    assert.ok(html.includes('tour-anim-scenes'), `${id} debe usar .tour-anim-scenes`);
    const scenes = (html.match(/tour-anim-scene/g) || []).length;
    assert.ok(scenes >= 3, `${id} debe tener al menos 3 escenas`);
    assert.equal(/#[0-9a-fA-F]{3,8}|rgb\(|rgba\(/i.test(html), false, `${id} no debe tener colores hardcodeados`);
  }
  const htmlExp = m.renderizarAnimacionTourHtml('anim-m7-exportar-audio-pdf');
  assert.ok(htmlExp.includes('tour-anim-m7-mouse-walk'), 'anim-m7-exportar-audio-pdf debe incluir .tour-anim-m7-mouse-walk');

  // 3. Intros con autoAvanzarTrasLectura, storyboardCues >= 3 y onCueChange en pasos en vivo
  for (const id of ['paso_m7_ocr_imagen_intro', 'paso_m7_ocr_modos', 'paso_m7_exportar_intro']) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(paso.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
    assert.ok((paso.storyboardCues?.length ?? 0) >= 3, `${id} debe tener >= 3 storyboardCues`);
  }
  for (const id of ['paso_m7_ocr_modos', 'paso_10t_descargar_audio']) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id}`);
    assert.equal(typeof paso.onCueChange, 'function', `${id} debe definir onCueChange`);
    assert.ok((paso.storyboardCues?.length ?? 0) >= 2, `${id} debe definir storyboardCues`);
  }
  assert.equal(m.resolverClaseModalDerechoTour('paso_10t_descargar_audio'), 'tour-descarga-abierto');

  // 4. Copy ES/EN sin Paso 9.8/9.9, sin Audio de Estudio, sin en azul, sin Configuración en btnDescargaContinuar
  const extraccionJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/datos/extraccionEsIt.json'), 'utf8'));
  for (const lang of ['es', 'en']) {
    const cfg = extraccionJson[lang];
    assert.equal(/9\.8|9\.9/.test(cfg.tituloOCR + cfg.tituloDescarga), false, `${lang}: sin Paso 9.8/9.9`);
    assert.equal(/Audio de Estudio|Study Audio/i.test(cfg.tituloDescarga + cfg.instDescarga), false, `${lang}: sin Audio de Estudio`);
    assert.equal(/Configuración|Settings/i.test(cfg.btnDescargaContinuar), false, `${lang}: sin Configuración en btnDescargaContinuar`);
  }

  // 5. claveIconoPasoTour
  assert.equal(m.claveIconoPasoTour('paso_m7_ocr_imagen_intro'), 'buscar');
  assert.equal(m.claveIconoPasoTour('paso_m7_ocr_modos'), 'buscar');
  assert.equal(m.claveIconoPasoTour('paso_m7_exportar_intro'), 'descarga');

  // 6. Índices estables preservados
  assert.equal(m.PASOS_TOUR_GUI[0]?.id, 'paso_1_lanzador');
  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');
});

test('Módulo 8 · Modo Cómic y Manga + fix M7.2 doble narración (T35)', async () => {
  const m = await tutorialMod;
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. M7.2 paso_10t_descargar_audio no debe tener trampa de doble narración (subEtapaZenDescarga < 1)
  const navSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/tutorial/tutorialNavegacion.ts'), 'utf8');
  assert.equal(navSrc.includes('tutorialState.subEtapaZenDescarga < 1'), false, 'tutorialNavegacion.ts no debe atrapar paso_10t_descargar_audio con subEtapaZenDescarga < 1');

  // 2. 5 submódulos en m8 y 9 pasos
  const m8 = m.MODULOS_TUTORIAL.find((mod) => mod.id === 'm8');
  assert.ok(m8, 'Debe existir m8');
  assert.deepEqual(
    m8.submodulos.map((s) => s.id),
    ['m8_modo_y_direccion', 'm8_editar_vinietas', 'm8_globos_texto', 'm8_orden_lectura', 'm8_teatro_y_secuencia'],
  );
  const esperadoPasos = [
    'paso_m8_comic_porque',
    'paso_m8_comic_direccion',
    'paso_comic_vinietas',
    'paso_m8_practica_margen_vinieta',
    'paso_m8_practica_borrar_globo',
    'paso_m8_practica_crear_globo',
    'paso_m8_practica_orden',
    'paso_comic_secuencia_teatro',
    'paso_m8_practica_teatro_comic',
    'paso_m8_practica_secuencia',
  ];
  const m8Pasos = m8.submodulos.flatMap((s) => s.pasoIds);
  assert.deepEqual(m8Pasos, esperadoPasos);
  for (const id of esperadoPasos) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.ok(paso, `Debe existir ${id} en PASOS_TOUR_GUI`);
  }

  // 3. 4 animaciones .tour-anim-scenes con 3 escenas y 0 colores hardcodeados
  const anims = ['anim-m8-comic-porque', 'anim-m8-comic-direccion', 'anim-comic-vinietas', 'anim-comic-teatro'];
  for (const id of anims) {
    assert.ok(m.ANIMACIONES_TOUR_IDS.includes(id), `Falta animación ${id}`);
    const html = m.renderizarAnimacionTourHtml(id);
    assert.ok(html.includes('tour-anim-scenes'), `${id} debe usar .tour-anim-scenes`);
    const scenes = (html.match(/tour-anim-scene/g) || []).length;
    assert.ok(scenes >= 3, `${id} debe tener al menos 3 escenas`);
    assert.equal(/#[0-9a-fA-F]{3,8}|rgb\(|rgba\(/i.test(html), false, `${id} no debe tener colores hardcodeados`);
  }

  // 4. Diapositivas conceptuales con autoAvanzarTrasLectura y sin spotlight a #btn-zen-menu
  for (const id of ['paso_m8_comic_porque', 'paso_m8_comic_direccion', 'paso_comic_vinietas', 'paso_comic_secuencia_teatro']) {
    const paso = m.PASOS_TOUR_GUI.find((p) => p.id === id);
    assert.equal(paso?.autoAvanzarTrasLectura, true, `${id} debe tener autoAvanzarTrasLectura: true`);
    assert.ok((paso?.storyboardCues?.length ?? 0) >= 3, `${id} debe tener >= 3 storyboardCues`);
  }

  // 5. evaluarEjercicioComicPure valida los 4 ejercicios prácticos
  assert.equal(typeof m.evaluarEjercicioComicPure, 'function', 'Debe exportarse evaluarEjercicioComicPure');
  const layoutBase = {
    vinietas: [
      { id: 'v1', orden: 1, bbox_norm: [0.06, 0.1, 0.34, 0.44], audio_sfx: null },
      { id: 'v2', orden: 2, bbox_norm: [0.52, 0.1, 0.94, 0.44], audio_sfx: null },
    ],
    globos: [
      { id: 'g1', vinieta_id: 'v1', orden: 1, bbox_norm: [0.08, 0.12, 0.3, 0.25] },
      { id: 'g_extra', vinieta_id: 'v1', orden: 2, bbox_norm: [0.32, 0.12, 0.45, 0.2] },
    ],
  };
  assert.equal(m.evaluarEjercicioComicPure('margen_recortado', layoutBase, layoutBase), false);
  assert.equal(
    m.evaluarEjercicioComicPure('margen_recortado', layoutBase, {
      ...layoutBase,
      vinietas: [{ ...layoutBase.vinietas[0], bbox_norm: [0.06, 0.1, 0.48, 0.44] }, layoutBase.vinietas[1]],
    }),
    true,
  );
  assert.equal(
    m.evaluarEjercicioComicPure('globo_sobrante', layoutBase, {
      ...layoutBase,
      globos: [layoutBase.globos[0]],
    }),
    true,
  );
  assert.equal(
    m.evaluarEjercicioComicPure('falta_globo', layoutBase, {
      ...layoutBase,
      globos: [...layoutBase.globos, { id: 'g_new', vinieta_id: 'v2', orden: 3, bbox_norm: [0.55, 0.14, 0.85, 0.3] }],
    }),
    true,
  );
  const layoutInvertido = {
    ...layoutBase,
    globos: [
      { ...layoutBase.globos[0], orden: 2 },
      { ...layoutBase.globos[1], orden: 1 },
    ],
  };
  assert.equal(m.evaluarEjercicioComicPure('orden_invertido', layoutInvertido, layoutInvertido), false);
  assert.equal(
    m.evaluarEjercicioComicPure('orden_invertido', layoutInvertido, {
      ...layoutInvertido,
      globos: [
        { ...layoutBase.globos[0], orden: 1 },
        { ...layoutBase.globos[1], orden: 2 },
      ],
    }),
    true,
  );

  // 6. T37: comicDemoPorIdioma.json tiene p1a, p1b, p2, p3 en los 6 idiomas
  const comicJson = JSON.parse(
    fs.readFileSync(path.resolve('web/src/engines/tutorial/datos/comicDemoPorIdioma.json'), 'utf8'),
  );
  for (const lang of ['es', 'en', 'fr', 'pt', 'de', 'it']) {
    const entry = comicJson[lang];
    assert.ok(entry?.p1a && entry?.p1b && entry?.p2 && entry?.p3, `Falta diálogo en ${lang}`);
  }

  // 7. T37/T39: m8_teatro_y_secuencia termina en paso_m8_practica_secuencia y ningún paso M8 apunta a #editor-vinietas-bar
  const mod8 = m.MODULOS_TUTORIAL.find((mod) => mod.id === 'm8');
  const sub85 = mod8?.submodulos.find((s) => s.id === 'm8_teatro_y_secuencia');
  assert.deepEqual(sub85?.pasoIds, [
    'paso_comic_secuencia_teatro',
    'paso_m8_practica_teatro_comic',
    'paso_m8_practica_secuencia',
  ]);
  const pasosM8 = m.PASOS_TOUR_GUI.filter((p) => p.id.startsWith('paso_m8_') || p.id.startsWith('paso_comic_'));
  for (const p of pasosM8) {
    assert.ok(
      !(p.targetSelector || '').includes('#editor-vinietas-bar'),
      `${p.id} no debe incluir #editor-vinietas-bar en targetSelector`,
    );
  }

  // 8. T37: secuenciaVinietasEngine.ts protege RPCs con esTutorialActivoLegacy
  const seqSrc = fs.readFileSync(path.resolve('web/src/engines/audio/secuenciaVinietasEngine.ts'), 'utf8');
  assert.match(seqSrc, /esTutorialActivoLegacy/);

  // 6. Aislamiento en RAM en editorVinietasEngine.ts y karaokeControles.ts
  const editorSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/comic/editorVinietasEngine.ts'), 'utf8');
  const karaokeSrc = fs.readFileSync(path.join(process.cwd(), 'web/src/engines/audio/karaokeControles.ts'), 'utf8');
  assert.ok(editorSrc.includes('esTutorialActivoLegacy'), 'editorVinietasEngine.ts debe proteger Eel con esTutorialActivoLegacy');
  assert.ok(karaokeSrc.includes('esTutorialActivoLegacy'), 'karaokeControles.ts debe proteger Eel con esTutorialActivoLegacy');

  // 7. Posición y claveIconoPasoTour
  assert.equal(m.resolverClaseModalDerechoTour('paso_m8_practica_teatro_comic'), 'tour-teatro-abierto');
  assert.equal(m.claveIconoPasoTour('paso_m8_practica_teatro_comic'), 'teatro');
  assert.equal(m.claveIconoPasoTour('paso_m8_comic_porque'), 'imagen');

  // 8. Índices estables preservados
  assert.equal(m.PASOS_TOUR_GUI[0]?.id, 'paso_1_lanzador');
  assert.equal(m.PASOS_TOUR_GUI[6]?.id, 'paso_6_abrir_abreviaturas');
  assert.equal(m.PASOS_TOUR_GUI[m.PASOS_TOUR_GUI.length - 1]?.id, 'paso_12_final');
});

test('Módulo 8 · T39: 0-based orden (1.1 Luna, 1.2 Kai), globo_sobrante/falta_globo y cierre en secuencia', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const editorPure = await import(new URL('../../web/src/engines/comic/editorVinietasPure.ts', import.meta.url).href);

  const demosSrc = fs.readFileSync(path.resolve('web/src/engines/tutorial/demosComic.ts'), 'utf8');
  assert.match(demosSrc, /id:\s*'v1',\s*orden:\s*0/);
  assert.match(demosSrc, /id:\s*'g1',\s*vinieta_id:\s*'v1',\s*orden:\s*escenario === 'orden_invertido'\s*\?\s*1\s*:\s*0/);
  assert.match(demosSrc, /id:\s*'g2',\s*vinieta_id:\s*'v1',\s*orden:\s*escenario === 'orden_invertido'\s*\?\s*0\s*:\s*1/);

  const layoutOrden = {
    vinietas: [
      { id: 'v1', orden: 0, bbox_norm: [0.06, 0.10, 0.94, 0.40], audio_sfx: null },
      { id: 'v2', orden: 1, bbox_norm: [0.06, 0.44, 0.48, 0.90], audio_sfx: null },
      { id: 'v3', orden: 2, bbox_norm: [0.52, 0.44, 0.94, 0.90], audio_sfx: null },
    ],
    globos: [
      { id: 'g1', vinieta_id: 'v1', orden: 1, bbox_norm: [0.09, 0.12, 0.46, 0.23] },
      { id: 'g2', vinieta_id: 'v1', orden: 0, bbox_norm: [0.54, 0.12, 0.91, 0.23] },
      { id: 'g3', vinieta_id: 'v2', orden: 0, bbox_norm: [0.09, 0.47, 0.45, 0.59] },
      { id: 'g4', vinieta_id: 'v3', orden: 0, bbox_norm: [0.55, 0.47, 0.91, 0.59] },
    ],
  };
  const badges = editorPure.construirBadges(layoutOrden, 0.02);
  const badgeG2 = badges.find((b) => b.id === 'g2');
  const badgeG1 = badges.find((b) => b.id === 'g1');
  assert.equal(badgeG2?.etiqueta, '1.1', 'g2 (Luna) debe renderizar badge 1.1');
  assert.equal(badgeG1?.etiqueta, '1.2', 'g1 (Kai) debe renderizar badge 1.2');
});

test('Módulo 8 · T41: globos marcables con orden, flujo 2 etapas btn-pincel-teatro-Luna y autocierre secuencia', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  const seqSrc = fs.readFileSync(path.resolve('web/src/engines/audio/secuenciaVinietasEngine.ts'), 'utf8');
  assert.match(seqSrc, /total_paginas:\s*1/, 'secuenciaVinietasEngine.ts debe pasar total_paginas: 1 en rama tutorial RAM');

  const m8Src = fs.readFileSync(path.resolve('web/src/engines/tutorial/pasos/pasosModulos8Comic.ts'), 'utf8');
  assert.match(m8Src, /st\.estado === 'fin'/, 'paso_m8_practica_secuencia debe detectar st.estado === "fin"');
  assert.match(m8Src, /cerrarSecuenciaVinietas\(\)/, 'paso_m8_practica_secuencia debe cerrar #secuencia-vinietas-overlay al terminar');
  assert.match(m8Src, /btn-pincel-teatro-Luna/, 'paso_m8_practica_teatro_comic debe apuntar a btn-pincel-teatro-Luna');

  const marcajeSrc = fs.readFileSync(path.resolve('web/src/components/teatro/teatroMarcajeRenderer.ts'), 'utf8');
  assert.match(marcajeSrc, /etiqueta_globo/, 'dibujarOverlayMarcajeComic debe dibujar outlines y badges de orden para globos no marcados');
});


