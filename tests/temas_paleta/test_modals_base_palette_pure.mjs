import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const CONFIG_MODAL_CSS = path.join(ROOT, 'web', 'css', 'features', 'config-modal.css');
const MODALS_CSS = path.join(ROOT, 'web', 'css', 'features', 'modals.css');
const TUTORIAL_CSS = path.join(ROOT, 'web', 'css', 'features', 'tutorial.css');
const ANIMATIONS_CSS = path.join(ROOT, 'web', 'css', 'core', 'animations.css');
const BASE_CSS = path.join(ROOT, 'web', 'css', 'core', 'base.css');
const MENUS_OVERLAYS_CSS = path.join(ROOT, 'web', 'css', 'ui', 'menus-overlays.css');

test('config-modal.css has zero hardcoded cyan, purple, red, amber, green, or blue', () => {
    const content = fs.readFileSync(CONFIG_MODAL_CSS, 'utf8');

    // Cyan laser beam / glow
    assert.doesNotMatch(content, /rgba\(\s*0\s*,\s*210\s*,\s*255/i, 'config-modal.css should not have cyan rgba(0, 210, 255)');

    // Purple dialog borders / buttons / outlines
    assert.doesNotMatch(content, /#7d54c4/i, 'config-modal.css should not have #7d54c4');
    assert.doesNotMatch(content, /#5b3ea8/i, 'config-modal.css should not have #5b3ea8');

    // Red dialog alert / danger buttons
    assert.doesNotMatch(content, /#e11d48/i, 'config-modal.css should not have #e11d48');
    assert.doesNotMatch(content, /#be123c/i, 'config-modal.css should not have #be123c');
    assert.doesNotMatch(content, /#b91c1c/i, 'config-modal.css should not have #b91c1c');

    // Amber / orange warnings
    assert.doesNotMatch(content, /#b45309/i, 'config-modal.css should not have #b45309');

    // Hardcoded green instead of var(--ui-active-bg)
    assert.doesNotMatch(content, /#15803d(?!\s*\))/i, 'config-modal.css should not hardcode #15803d without var() fallback');
    assert.doesNotMatch(content, /color:\s*#15803d/i, 'config-modal.css should not hardcode color: #15803d');

    // Blue dialog info / question
    assert.doesNotMatch(content, /#1d4ed8/i, 'config-modal.css should not have #1d4ed8');
});

test('modals.css has zero hardcoded yellow/orange notices, red/green/blue/purple buttons, or cold white backgrounds', () => {
    const content = fs.readFileSync(MODALS_CSS, 'utf8');

    // Yellow / orange notices
    assert.doesNotMatch(content, /#ffeaa7/i, 'modals.css should not have #ffeaa7');
    assert.doesNotMatch(content, /#d35400/i, 'modals.css should not have #d35400');

    // Red buttons / labels
    assert.doesNotMatch(content, /#e74c3c/i, 'modals.css should not have #e74c3c');
    assert.doesNotMatch(content, /#c0392b/i, 'modals.css should not have #c0392b');

    // Green buttons
    assert.doesNotMatch(content, /#27ae60/i, 'modals.css should not have #27ae60');
    assert.doesNotMatch(content, /#219653/i, 'modals.css should not have #219653');

    // Blue buttons
    assert.doesNotMatch(content, /#3498db/i, 'modals.css should not have #3498db');
    assert.doesNotMatch(content, /#2980b9/i, 'modals.css should not have #2980b9');

    // Purple buttons / accents
    assert.doesNotMatch(content, /#7d54c4/i, 'modals.css should not have #7d54c4');

    // Cold white panel / card / popup backgrounds (e.g. background: #ffffff;)
    assert.doesNotMatch(content, /background(?:-color)?:\s*#ffffff\s*;/i, 'modals.css should not have background: #ffffff;');
});

test('tutorial.css has zero hardcoded sky/cyan or chromatic button colors', () => {
    const content = fs.readFileSync(TUTORIAL_CSS, 'utf8');

    // Sky / cyan
    assert.doesNotMatch(content, /#0284c7/i, 'tutorial.css should not have #0284c7');
    assert.doesNotMatch(content, /#38bdf8/i, 'tutorial.css should not have #38bdf8');
    assert.doesNotMatch(content, /rgba\(\s*2\s*,\s*132\s*,\s*199/i, 'tutorial.css should not have rgba(2, 132, 199)');
});

test('animations.css replaces log indicators with semantic --ui-* tokens', () => {
    const content = fs.readFileSync(ANIMATIONS_CSS, 'utf8');

    // Check old hardcoded colors are eliminated
    assert.doesNotMatch(content, /#f1c40f/i, 'animations.css should not have #f1c40f');
    assert.doesNotMatch(content, /#2ecc71/i, 'animations.css should not have #2ecc71');
    assert.doesNotMatch(content, /#e74c3c/i, 'animations.css should not have #e74c3c');
    assert.doesNotMatch(content, /#3498db/i, 'animations.css should not have #3498db');

    // Must use semantic tokens
    assert.match(content, /\.log-cargando\s*\{[^}]*var\(--ui-ink-muted\)/, '.log-cargando should use var(--ui-ink-muted)');
    assert.match(content, /\.log-exito\s*\{[^}]*var\(--ui-hover-ink\)/, '.log-exito should use var(--ui-hover-ink)');
    assert.match(content, /\.log-error\s*\{[^}]*var\(--ui-accent-warm\)/, '.log-error should use var(--ui-accent-warm)');
    assert.match(content, /\.log-info\s*\{[^}]*var\(--ui-ink\)/, '.log-info should use var(--ui-ink)');
});

test('base.css and menus-overlays.css eliminate hardcoded chromatic button/hover colors preserving sepia canvas filter', () => {
    const baseContent = fs.readFileSync(BASE_CSS, 'utf8');
    const menusContent = fs.readFileSync(MENUS_OVERLAYS_CSS, 'utf8');

    // base.css subtitulo hardcoded colors
    assert.doesNotMatch(baseContent, /#a29bfe/i, 'base.css should not have #a29bfe');
    assert.doesNotMatch(baseContent, /#fdcb6e/i, 'base.css should not have #fdcb6e');
    assert.doesNotMatch(baseContent, /#ff7675/i, 'base.css should not have #ff7675');
    assert.doesNotMatch(baseContent, /#fff37a/i, 'base.css should not have #fff37a');

    // menus-overlays.css hardcoded colors
    assert.doesNotMatch(menusContent, /#3498db/i, 'menus-overlays.css should not have #3498db');
    assert.doesNotMatch(menusContent, /#2980b9/i, 'menus-overlays.css should not have #2980b9');
    assert.doesNotMatch(menusContent, /#7d54c4/i, 'menus-overlays.css should not have #7d54c4');
    assert.doesNotMatch(menusContent, /#5b3ea8/i, 'menus-overlays.css should not have #5b3ea8');
    assert.doesNotMatch(menusContent, /#e74c3c/i, 'menus-overlays.css should not have #e74c3c');
    assert.doesNotMatch(menusContent, /#c0392b/i, 'menus-overlays.css should not have #c0392b');
    assert.doesNotMatch(menusContent, /#38bdf8/i, 'menus-overlays.css should not have #38bdf8');

    // Preserves sepia canvas filter in base.css
    assert.match(baseContent, /sepia\(/i, 'base.css should preserve sepia reading filter');
});
