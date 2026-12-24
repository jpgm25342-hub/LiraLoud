import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

const EXPECTED_I18N_KEYS = new Set([
  'lbl-trad-doc-titulo',
  'lbl-trad-doc-sub',
  'btn-trad-doc-pagina',
  'ttl-trad-doc-pagina',
  'btn-trad-doc-rango',
  'ttl-trad-doc-rango',
  'btn-trad-doc-todas',
  'ttl-trad-doc-todas',
  'btn-trad-doc-forzar',
  'ttl-trad-doc-forzar',
  'trad-doc-rango-titulo',
  'trad-doc-rango-sub',
  'trad-doc-rango-desde',
  'trad-doc-rango-hasta',
  'trad-doc-rango-iniciar',
  'trad-doc-prog-titulo',
  'trad-doc-prog-estado',
  'trad-doc-prog-cancelar',
  'trad-doc-hud-titulo',
  'trad-doc-hud-texto',
  'btn-cancelar',
]);

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function readRel(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function run() {
  // 1. Wiring in SidebarIzquierda, ZenMenuDesplegables, AppModals
  const sidebar = readRel('web/src/components/shell/SidebarIzquierda.tsx');
  assert.match(sidebar, /TraduccionDocumentoSeccion/, 'SidebarIzquierda debe usar TraduccionDocumentoSeccion');

  const zenMenu = readRel('web/src/components/zenPaneles/ZenMenuDesplegables.tsx');
  assert.match(zenMenu, /TraduccionDocumentoSeccion/, 'ZenMenuDesplegables debe usar TraduccionDocumentoSeccion');

  const appModals = readRel('web/src/AppModals.tsx');
  assert.match(appModals, /TraduccionDocModales/, 'AppModals debe montar TraduccionDocModales');

  // 2. CSS rules in menu-zen.css & ocr-editor.css
  const menuZenCss = readRel('web/css/02-generales/menu-zen.css');
  assert.match(menuZenCss, /\.trad-doc-divider\s*\{[^}]*var\(--ui-accent-warm\)/s, '.trad-doc-divider debe usar var(--ui-accent-warm)');
  assert.match(menuZenCss, /\.trad-doc-btn:hover:not\(:disabled\)[^}]*var\(--ui-hover-bg\)/s, '.trad-doc-btn:hover debe usar var(--ui-hover-bg)');
  assert.match(menuZenCss, /\.trad-doc-btn:hover:not\(:disabled\)[^}]*var\(--ui-hover-ink\)/s, '.trad-doc-btn:hover debe usar var(--ui-hover-ink)');
  assert.match(menuZenCss, /\.trad-doc-btn\.activo[^}]*var\(--ui-active-bg\)/s, '.trad-doc-btn.activo debe usar var(--ui-active-bg)');
  assert.match(menuZenCss, /\.trad-doc-btn\.activo[^}]*var\(--ui-active-ink\)/s, '.trad-doc-btn.activo debe usar var(--ui-active-ink)');

  const ocrEditorCss = readRel('web/css/04-funciones/ocr-editor.css');
  assert.match(ocrEditorCss, /#ocr-scanner-overlay\s*,\s*#trad-doc-scanner-overlay\s*\{/, 'ocr-editor.css debe compartir #ocr-scanner-overlay con #trad-doc-scanner-overlay');

  // 2b. CuerpoPrincipal mounts TraduccionScannerHud
  const cuerpoPrincipal = readRel('web/src/components/shell/CuerpoPrincipal.tsx');
  assert.match(cuerpoPrincipal, /TraduccionScannerHud/, 'CuerpoPrincipal debe montar TraduccionScannerHud');

  // 2c. Store defaults, page-load event, memory sync, and forzar export
  const storeSrc = readRel('web/src/components/traduccion/traduccionDocStore.ts');
  assert.match(storeSrc, /paginaPorPaginaActiva:\s*false/, 'traduccionDocStore debe iniciar con paginaPorPaginaActiva: false');
  assert.match(storeSrc, /\$rutaPDFActual/, 'traduccionDocStore debe suscribirse a $rutaPDFActual');
  assert.equal(/\$paginaActual\.subscribe/.test(storeSrc), false, 'traduccionDocStore no debe suscribirse a $paginaActual.subscribe');
  assert.match(storeSrc, /lira:pagina-cargada/, 'traduccionDocStore debe escuchar lira:pagina-cargada');
  assert.match(storeSrc, /obtenerMemoriaTraduccionPdfRpc/, 'traduccionDocStore debe sincronizar memoria con obtenerMemoriaTraduccionPdfRpc');
  assert.match(storeSrc, /leerEstadoOcrLegacy\(\)\.paginaActual\s*===\s*pagina0Based/, 'traduccionDocStore debe verificar paginaActual === pagina0Based antes de recargar');
  assert.match(storeSrc, /export\s+(?:async\s+)?function\s+toggleTraduccionPaginaPorPagina/, 'traduccionDocStore debe exportar toggleTraduccionPaginaPorPagina');
  assert.match(storeSrc, /export\s+(?:async\s+)?function\s+forzarTraduccionPaginaActualDoc/, 'traduccionDocStore debe exportar forzarTraduccionPaginaActualDoc');
  assert.match(storeSrc, /\$estadoTraduccion\.subscribe/, 'traduccionDocStore debe suscribirse a cambios de $estadoTraduccion');
  assert.match(storeSrc, /combinarMemoriaPaginas\(new Set\(\), res\.paginas\)/, 'sincronizarMemoriaTraduccion debe reemplazar memoria al cambiar idioma destino');

  // 2c2. SidebarIzquierda, ZenMenuDesplegables y configTraduccionStore sincronizan $estadoTraduccion
  assert.match(sidebar, /actualizarCampoTraduccion/, 'SidebarIzquierda debe actualizar $estadoTraduccion vía actualizarCampoTraduccion');
  assert.match(zenMenu, /actualizarCampoTraduccion/, 'ZenMenuDesplegables debe actualizar $estadoTraduccion vía actualizarCampoTraduccion');
  const configTradSrc = readRel('web/src/components/config/configTraduccionStore.ts');
  assert.match(configTradSrc, /main-sel-traduccion-destino/, 'configTraduccionStore debe espejar main-sel-traduccion-destino');
  assert.match(configTradSrc, /zen-sel-traduccion-destino/, 'configTraduccionStore debe espejar zen-sel-traduccion-destino');

  // 2d. pdfCargaEngine dispatches lira:pagina-cargada after bloquearControlesNavegacion(false)
  const pdfCargaSrc = readRel('web/src/engines/pdf/pdfCargaEngine.ts');
  assert.match(
    pdfCargaSrc,
    /bloquearControlesNavegacion\(false\);[\s\S]*?lira:pagina-cargada/,
    'pdfCargaEngine debe emitir lira:pagina-cargada tras bloquearControlesNavegacion(false)'
  );

  // 2e. TraduccionDocumentoSeccion includes forzar button
  const seccionSrc = readRel('web/src/components/traduccion/TraduccionDocumentoSeccion.tsx');
  assert.match(seccionSrc, /btn-trad-doc-forzar/, 'TraduccionDocumentoSeccion debe incluir botón btn-trad-doc-forzar');

  // 3. New TSX components: zero emojis, pure SVG with currentColor, valid i18n keys
  const tsxFiles = [
    'web/src/components/traduccion/TraduccionDocumentoSeccion.tsx',
    'web/src/components/traduccion/TraduccionRangoModal.tsx',
    'web/src/components/traduccion/TraduccionProgresoModal.tsx',
    'web/src/components/traduccion/TraduccionDocModales.tsx',
    'web/src/components/traduccion/TraduccionScannerHud.tsx',
  ];

  for (const file of tsxFiles) {
    const content = readRel(file);
    assert.equal(EMOJI_RE.test(content), false, `${file} no debe contener emojis`);
    if (file !== 'web/src/components/traduccion/TraduccionDocModales.tsx') {
      assert.match(content, /<svg[^>]*stroke="currentColor"/, `${file} debe usar SVG inline con stroke="currentColor"`);
    }
    const i18nMatches = [...content.matchAll(/data-i18n(?:-title)?="([^"]+)"/g)];
    for (const m of i18nMatches) {
      assert.ok(EXPECTED_I18N_KEYS.has(m[1]), `Clave i18n inesperada en ${file}: ${m[1]}`);
    }
  }

  console.log('test_traduccion_doc_ui_pure.mjs: 4/4 checks OK');
}

run();
