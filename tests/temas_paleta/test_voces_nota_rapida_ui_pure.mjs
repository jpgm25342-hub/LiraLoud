import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const GESTOR_VOCES_PATH = path.join(ROOT, 'web', 'src', 'engines', 'audio', 'gestorVocesEngine.ts');
const CONTROLES_LECTURA_PATH = path.join(ROOT, 'web', 'src', 'engines', 'audio', 'controlesLecturaEngine.ts');
const ABREVIATURAS_CSS_PATH = path.join(ROOT, 'web', 'css', '04-funciones', 'abreviaturas-teatro.css');
const NOTA_RAPIDA_PATH = path.join(ROOT, 'web', 'src', 'components', 'notas', 'NotaRapidaPanel.tsx');
const NOTAS_TOOLBAR_CONFIG_PATH = path.join(ROOT, 'web', 'src', 'components', 'notas', 'notasToolbarConfig.tsx');
const LOCALES_DIR = path.join(ROOT, 'web', 'src', 'i18n', 'locales');

test('voice <option> builders do not set inline color or fontWeight styles', () => {
  const gestorVoces = fs.readFileSync(GESTOR_VOCES_PATH, 'utf8');
  const controlesLectura = fs.readFileSync(CONTROLES_LECTURA_PATH, 'utf8');

  assert.doesNotMatch(
    gestorVoces,
    /opt\.style\.(color|fontWeight)\s*=/,
    'gestorVocesEngine.ts must not hardcode inline opt.style.color or opt.style.fontWeight'
  );
  assert.doesNotMatch(
    controlesLectura,
    /opt\.style\.(color|fontWeight)\s*=/,
    'controlesLecturaEngine.ts must not hardcode inline opt.style.color or opt.style.fontWeight'
  );
  assert.match(
    gestorVoces,
    /setAttribute\(['"]data-favorita['"],\s*['"]true['"]\)/,
    'gestorVocesEngine.ts should mark favorite voice options with data-favorita="true"'
  );
  assert.match(
    controlesLectura,
    /setAttribute\(['"]data-tipo['"],\s*['"]local['"]\)/,
    'controlesLecturaEngine.ts should mark local voice options with data-tipo="local"'
  );
});

test('abreviaturas-teatro.css styles piper/local and favorite voice options via low-specificity CSS before hover/checked', () => {
  const css = fs.readFileSync(ABREVIATURAS_CSS_PATH, 'utf8');

  const baseIdx = css.indexOf('select option {');
  const piperIdx = css.indexOf('select option:where([data-origen="piper"], [data-tipo="local"])');
  const favIdx = css.indexOf('select option:where([data-favorita="true"])');
  const hoverIdx = css.indexOf('select option:hover,');

  assert.ok(baseIdx !== -1, 'base select option rule must exist');
  assert.ok(piperIdx !== -1, 'CSS must style piper/local options with :where(...)');
  assert.ok(favIdx !== -1, 'CSS must style favorite options with :where(...)');
  assert.ok(hoverIdx !== -1, 'select option:hover rule must exist');
  assert.ok(
    baseIdx < piperIdx && piperIdx < favIdx && favIdx < hoverIdx,
    'voice option rules must appear after base select option and before :hover/:focus/:checked'
  );
});

test('NotaRapidaPanel uses IconoModoLibro SVG and tag SVG without emojis for Cuaderno and Area', () => {
  const tsx = fs.readFileSync(NOTA_RAPIDA_PATH, 'utf8');

  assert.match(
    tsx,
    /import\s*\{[^}]*\bIconoModoLibro\b[^}]*\}\s*from\s*['"]\.\.\/shell\/barraSuperior\/SelectorModoLecturaPopover['"]/,
    'NotaRapidaPanel.tsx should reuse IconoModoLibro from SelectorModoLecturaPopover'
  );
  assert.match(
    tsx,
    /<IconoModoLibro\b/,
    'NotaRapidaPanel.tsx should render <IconoModoLibro /> inside the Cuaderno button'
  );
  assert.ok(
    tsx.includes('M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z'),
    'NotaRapidaPanel.tsx should use the tag SVG path from NotasEditor for Área'
  );
  assert.ok(!tsx.includes('📖'), 'NotaRapidaPanel.tsx must not contain the 📖 emoji');
  assert.ok(!tsx.includes('🏷'), 'NotaRapidaPanel.tsx must not contain the 🏷️ emoji');
});

test('MenuIANotas uses the sparkle SVG instead of ✨ emoji for both rapida and general', () => {
  const toolbarConfig = fs.readFileSync(NOTAS_TOOLBAR_CONFIG_PATH, 'utf8');
  assert.ok(!toolbarConfig.includes('✨'), 'notasToolbarConfig.tsx must not contain the ✨ emoji');
  assert.ok(
    toolbarConfig.includes('M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17'),
    'notasToolbarConfig.tsx must render the sparkle SVG icon for IA buttons'
  );
});

test('all i18n locale files omit emojis from nota-rapida-btn-cuaderno and notas-lbl-area', () => {
  const localeFiles = fs.readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json'));
  assert.ok(localeFiles.length >= 10, 'expected at least 10 locale JSON files');

  for (const file of localeFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8'));
    assert.ok(
      typeof data['nota-rapida-btn-cuaderno'] === 'string' && !data['nota-rapida-btn-cuaderno'].includes('📖'),
      `${file}: nota-rapida-btn-cuaderno must not include 📖`
    );
    assert.ok(
      typeof data['notas-lbl-area'] === 'string' && !data['notas-lbl-area'].includes('🏷'),
      `${file}: notas-lbl-area must not include 🏷️`
    );
  }
});
