import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const SIDEBAR_ICONOS_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'SidebarIconos.tsx');
const ICONOS_HERRAM_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'IconosBarraHerram.tsx');
const ICONO_KOFI_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'IconoKofi.tsx');
const CONTROLS_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'controls.css');
const TOOLBAR_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'toolbar-sidebar.css');
const ZEN_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'zen-mode.css');
const SIDEBAR_IZQ_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'SidebarIzquierda.tsx');
const ICONOS_NAV_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'IconosBarraNav.tsx');
const BARRA_NAV_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'BarraNavegacion.tsx');
const KARAOKE_CONTROLES_PATH = path.join(ROOT, 'web', 'src', 'engines', 'audio', 'karaokeControles.ts');
const ES_JSON_PATH = path.join(ROOT, 'web', 'src', 'i18n', 'locales', 'es.json');
const EN_JSON_PATH = path.join(ROOT, 'web', 'src', 'i18n', 'locales', 'en.json');

test('SidebarIconos.tsx, IconosBarraHerram.tsx, and IconoKofi.tsx contain zero hardcoded chromatic fills/strokes', () => {
  const sidebarIconos = fs.readFileSync(SIDEBAR_ICONOS_PATH, 'utf8');
  const iconosHerram = fs.readFileSync(ICONOS_HERRAM_PATH, 'utf8');
  const iconoKofi = fs.readFileSync(ICONO_KOFI_PATH, 'utf8');

  // Hardcoded chromatic values named in spec
  assert.ok(!sidebarIconos.includes('#e9bb5a'), 'SidebarIconos.tsx must not contain #e9bb5a');
  assert.ok(!iconosHerram.includes('#FFFF00'), 'IconosBarraHerram.tsx must not contain #FFFF00');
  assert.ok(!iconosHerram.includes('#1C274C'), 'IconosBarraHerram.tsx must not contain #1C274C');
  assert.ok(!iconosHerram.includes('#000000'), 'IconosBarraHerram.tsx must not contain #000000 fill');
  assert.ok(!iconoKofi.includes('#FF5A16'), 'IconoKofi.tsx must not contain #FF5A16');
});

test('controls.css and toolbar-sidebar.css enforce global hover color transitions on main buttons and child SVGs', () => {
  const controlsCss = fs.readFileSync(CONTROLS_CSS_PATH, 'utf8');
  const toolbarCss = fs.readFileSync(TOOLBAR_CSS_PATH, 'utf8');
  const combined = controlsCss + '\n' + toolbarCss;

  // Hover color transitions to --ui-hover-ink on buttons & their child SVGs
  assert.ok(
    combined.includes('var(--ui-hover-ink)'),
    'controls.css or toolbar-sidebar.css must transition text/icons to var(--ui-hover-ink)'
  );
  assert.ok(
    combined.includes('var(--ui-hover-svg-main)'),
    'controls.css or toolbar-sidebar.css must transition .svg-main to var(--ui-hover-svg-main)'
  );
  assert.ok(
    combined.includes('var(--ui-hover-svg-sec)'),
    'controls.css or toolbar-sidebar.css must transition .svg-sec to var(--ui-hover-svg-sec)'
  );

  // Checks for hover on #btn-dicc, #btn-teatro, #btn-ia, #btn-solo-lectura
  assert.ok(combined.includes('#btn-teatro:hover'), 'Must have hover rules for #btn-teatro');
  assert.ok(combined.includes('#btn-ia:hover'), 'Must have hover rules for #btn-ia');
  assert.ok(combined.includes('#btn-solo-lectura:hover'), 'Must have hover rules for #btn-solo-lectura');
});

test('SidebarIzquierda.tsx removes inline background/color styles on #btn-teatro, #details-traduccion-main summary, and #btn-ia', () => {
  const sidebar = fs.readFileSync(SIDEBAR_IZQ_PATH, 'utf8');

  // #btn-teatro must not have inline style background: var(--ui-mode-teatro)
  assert.doesNotMatch(
    sidebar,
    /id="btn-teatro"[^>]*style=\{\{[^}]*background:\s*'var\(--ui-mode-teatro\)'/i,
    'SidebarIzquierda.tsx #btn-teatro must not have inline background: var(--ui-mode-teatro)'
  );

  // #details-traduccion-main > summary must not have inline background
  assert.doesNotMatch(
    sidebar,
    /<summary[^>]*style=\{\{[^}]*background:\s*'var\(--ui-control-bg\)'/i,
    'SidebarIzquierda.tsx summary must not have inline background: var(--ui-control-bg)'
  );

  // #btn-ia must not have inline style background: var(--ui-mode-ia)
  assert.doesNotMatch(
    sidebar,
    /id="btn-ia"[^>]*style=\{\{[^}]*background:\s*'var\(--ui-mode-ia\)'/i,
    'SidebarIzquierda.tsx #btn-ia must not have inline background: var(--ui-mode-ia)'
  );
});

test('toolbar-sidebar.css and zen-mode.css remove residual purple and deduplicate redundant dark overrides', () => {
  const toolbarCss = fs.readFileSync(TOOLBAR_CSS_PATH, 'utf8');
  const zenCss = fs.readFileSync(ZEN_CSS_PATH, 'utf8');

  // No residual purple rgba(142, 68, 173 or fallback #5b4db8 on #btn-zen-teatro-aviso
  assert.ok(!zenCss.includes('rgba(142, 68, 173'), 'zen-mode.css must not contain rgba(142, 68, 173');
  assert.ok(!toolbarCss.includes('#5b4db8'), 'toolbar-sidebar.css must not hardcode #5b4db8 fallback on aviso');
});

test('Modo Solo Lectura toggles Sin lectura + speaker-with-cross SVG', () => {
  const iconosNav = fs.readFileSync(ICONOS_NAV_PATH, 'utf8');
  const barraNav = fs.readFileSync(BARRA_NAV_PATH, 'utf8');
  const karaokeControles = fs.readFileSync(KARAOKE_CONTROLES_PATH, 'utf8');
  const toolbarCss = fs.readFileSync(TOOLBAR_CSS_PATH, 'utf8');
  const esJson = JSON.parse(fs.readFileSync(ES_JSON_PATH, 'utf8'));
  const enJson = JSON.parse(fs.readFileSync(EN_JSON_PATH, 'utf8'));

  // IconoBocinaTache exported
  assert.ok(iconosNav.includes('export function IconoBocinaTache'), 'IconosBarraNav.tsx must export IconoBocinaTache');

  // i18n tokens
  assert.equal(esJson['btn-sin-lectura'], 'Sin lectura', 'es.json must have btn-sin-lectura: Sin lectura');
  assert.equal(enJson['btn-sin-lectura'], 'No reading', 'en.json must have btn-sin-lectura: No reading');

  // karaokeControles updates label and SVG cleanly
  assert.ok(
    karaokeControles.includes('btn-sin-lectura'),
    'karaokeControles.ts must reference btn-sin-lectura on toggle'
  );

  // BarraNavegacion includes IconoBocinaTache or renders appropriate structure
  assert.ok(
    barraNav.includes('IconoBocinaTache'),
    'BarraNavegacion.tsx must import and use IconoBocinaTache'
  );

  // IconoBocinaTache has fill: none style to prevent svg-icon fill: currentColor solid blob
  assert.ok(
    iconosNav.includes("fill: 'none'"),
    'IconoBocinaTache must have explicit fill: none in style'
  );

  // karaokeControles fixes instanceof HTMLElement -> Element
  assert.ok(
    karaokeControles.includes('iconOn instanceof Element'),
    'karaokeControles.ts must use instanceof Element to match SVGElement'
  );

  // toolbar-sidebar.css pure CSS toggle rules for #btn-solo-lectura
  assert.ok(
    toolbarCss.includes('#btn-solo-lectura .icon-voz-off { display: none !important; }'),
    'toolbar-sidebar.css must have pure CSS display toggling for #btn-solo-lectura'
  );
  assert.ok(
    toolbarCss.includes('#btn-solo-lectura.activo .icon-voz-off { display: inline-block !important; }'),
    'toolbar-sidebar.css must display icon-voz-off when #btn-solo-lectura is active'
  );
});

test('Zen panel icons, buttons, and menu have zero hardcoded colors and use semantic tokens', () => {
  const zenIconos = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'zenPaneles', 'ZenPanelMenuIconos.tsx'), 'utf8');
  const zenMenu = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'zenPaneles', 'ZenPanelMenu.tsx'), 'utf8');
  const zenCss = fs.readFileSync(ZEN_CSS_PATH, 'utf8');

  assert.ok(!zenIconos.includes('#080341'), 'ZenPanelMenuIconos.tsx must not contain #080341');
  assert.ok(!zenIconos.includes('#2c3e50'), 'ZenPanelMenuIconos.tsx must not contain #2c3e50');

  assert.ok(!zenMenu.includes('#34495e'), 'ZenPanelMenu.tsx must not contain #34495e');
  assert.ok(!zenMenu.includes('#eee'), 'ZenPanelMenu.tsx must not contain #eee');

  assert.ok(zenCss.includes('#btn-zen-menu:hover'), 'zen-mode.css must have hover rules for #btn-zen-menu');
  assert.ok(zenCss.includes('#btn-zen-summary-edicion:hover'), 'zen-mode.css must have hover rules for #btn-zen-summary-edicion');
  assert.ok(zenCss.includes('#btn-zen-dicc:hover'), 'zen-mode.css must have hover rules for #btn-zen-dicc');
});

test('BotonesGlobales and IconoKofi use semantic tokens and hover without hardcoded colors', () => {
  const botonesGlobales = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'BotonesGlobales.tsx'), 'utf8');
  const iconoKofi = fs.readFileSync(ICONO_KOFI_PATH, 'utf8');

  assert.ok(!botonesGlobales.includes('#ff5e5b'), 'BotonesGlobales.tsx must not contain #ff5e5b');
  assert.ok(!botonesGlobales.includes('#ff3b38'), 'BotonesGlobales.tsx must not contain #ff3b38');
  assert.ok(!iconoKofi.includes('#202020'), 'IconoKofi.tsx must not contain #202020');
});

test('ControlesLectura, HerramientasEdicion, FiltrosLectura, PantallaCarga, and controls.css have zero cold white panels or legacy hardcoded colors', () => {
  const controlesLectura = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'ControlesLectura.tsx'), 'utf8');
  const herramientasEdicion = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'HerramientasEdicion.tsx'), 'utf8');
  const filtrosLectura = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'barraSuperior', 'FiltrosLectura.tsx'), 'utf8');
  const pantallaCarga = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'PantallaCarga.tsx'), 'utf8');
  const controlsCss = fs.readFileSync(CONTROLS_CSS_PATH, 'utf8');

  assert.ok(!controlesLectura.includes('background:white'), 'ControlesLectura.tsx must not contain background:white');
  assert.ok(!controlesLectura.includes('#3498db'), 'ControlesLectura.tsx must not contain #3498db');
  assert.ok(!controlesLectura.includes('#f4f7f6'), 'ControlesLectura.tsx must not contain #f4f7f6');
  assert.ok(!controlesLectura.includes('#dfe6e9'), 'ControlesLectura.tsx must not contain #dfe6e9');
  assert.ok(!controlesLectura.includes('#bdc3c7'), 'ControlesLectura.tsx must not contain #bdc3c7');

  assert.ok(!herramientasEdicion.includes('background:white'), 'HerramientasEdicion.tsx must not contain background:white');
  assert.ok(!herramientasEdicion.includes('#34495e'), 'HerramientasEdicion.tsx must not contain #34495e');

  assert.ok(!filtrosLectura.includes('#555'), 'FiltrosLectura.tsx must not contain #555');

  assert.ok(!pantallaCarga.includes('#2c3e50'), 'PantallaCarga.tsx must not contain #2c3e50');

  assert.ok(!controlsCss.includes('background: white;'), 'controls.css must not contain background: white;');
});

test('Lanzador icons, cards, PantallaBienvenida, LanzadorModal, and lanzador.css use Warm Café semantic tokens', () => {
  const lanzadorIconos = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'LanzadorIconos.tsx'), 'utf8');
  const bienvenida = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'PantallaBienvenida.tsx'), 'utf8');
  const modal = fs.readFileSync(path.join(ROOT, 'web', 'src', 'components', 'shell', 'LanzadorModal.tsx'), 'utf8');
  const lanzadorCss = fs.readFileSync(path.join(ROOT, 'web', 'css', 'features', 'lanzador.css'), 'utf8');

  assert.ok(!lanzadorIconos.includes('#27323A'), 'LanzadorIconos.tsx must not contain #27323A');
  assert.ok(!lanzadorIconos.includes('#F4CE73'), 'LanzadorIconos.tsx must not contain #F4CE73');
  assert.ok(!lanzadorIconos.includes('#79CCBF'), 'LanzadorIconos.tsx must not contain #79CCBF');

  assert.ok(!bienvenida.includes('#f4f6f8'), 'PantallaBienvenida.tsx must not contain #f4f6f8');
  assert.ok(!bienvenida.includes('#2c3e50'), 'PantallaBienvenida.tsx must not contain #2c3e50');
  assert.ok(!bienvenida.includes('#7f8c8d'), 'PantallaBienvenida.tsx must not contain #7f8c8d');

  assert.ok(!modal.includes('#3d2d6b'), 'LanzadorModal.tsx must not contain #3d2d6b');

  assert.ok(lanzadorCss.includes('.lanzador-card:hover .svg-main'), 'lanzador.css must transition .svg-main on card hover');
  assert.ok(!lanzadorCss.includes('#484f58'), 'lanzador.css must not contain #484f58');
  assert.ok(!lanzadorCss.includes('border-top-color: #fff;'), 'lanzador.css must not contain border-top-color: #fff');
});
