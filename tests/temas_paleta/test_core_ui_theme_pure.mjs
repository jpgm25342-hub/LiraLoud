import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const BASE_CSS_PATH = path.join(ROOT, 'web', 'css', 'core', 'base.css');
const CONTROLS_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'controls.css');
const TOOLBAR_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'toolbar-sidebar.css');
const MENUS_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'menus-overlays.css');

function extractDarkModeBlocks(content) {
    const blocks = [];
    const regex = /(?:body\.ui-dark-mode|\.ui-dark-mode)[^{]*\{([^}]+)\}/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
        blocks.push({
            selector: match[0].split('{')[0].trim(),
            body: match[1],
        });
    }
    return blocks;
}

function parseHexColor(hexStr) {
    const clean = hexStr.trim().replace(/^#/, '');
    if (clean.length === 3) {
        const r = parseInt(clean[0] + clean[0], 16);
        const g = parseInt(clean[1] + clean[1], 16);
        const b = parseInt(clean[2] + clean[2], 16);
        return { r, g, b };
    }
    if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return { r, g, b };
    }
    return null;
}

function parseRgbColor(rgbStr) {
    const m = rgbStr.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!m) return null;
    return {
        r: parseInt(m[1], 10),
        g: parseInt(m[2], 10),
        b: parseInt(m[3], 10),
    };
}

const APPROVED_GITHUB_DARK_HEX = new Set([
    '#0d1117',
    '#161b22',
    '#1b2028',
    '#1f242c',
    '#21262d',
    '#30363d',
    '#363e48',
    '#3d444d',
    '#444c56',
    '#484f58',
    '#57606a',
    '#6e7681',
    '#768390',
    '#8b949e',
    '#adbac7',
    '#b1bac4',
    '#c9d1d9',
    '#cdd9e5',
    '#e6edf3',
    '#ffffff',
    '#000000',
    '#00000000',
    '#22272e',
    '#2d333b',
    '#373e47',
    '#1e272e',
    '#2c3e50',
    '#34495e',
    '#485460',
    '#ecf0f1',
]);

function isAchromatic(r, g, b, tolerance = 16) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return (max - min) <= tolerance;
}

function isApprovedDarkHex(hex) {
    const lower = hex.toLowerCase();
    if (APPROVED_GITHUB_DARK_HEX.has(lower)) return true;
    const rgb = parseHexColor(lower);
    if (!rgb) return true;
    return isAchromatic(rgb.r, rgb.g, rgb.b, 16);
}

test('base.css: eliminates legacy magenta #d33682 and uses var(--ui-*) tokens', () => {
    const content = fs.readFileSync(BASE_CSS_PATH, 'utf8');

    // 1. Magenta banner border #d33682 must be eliminated
    assert.ok(!content.includes('#d33682'), 'base.css must not contain legacy magenta #d33682');

    // 2. Banner container must use var(--ui-panel) or var(--ui-canvas) and var(--ui-divider)
    assert.ok(content.includes('var(--ui-panel)'), 'base.css must use var(--ui-panel)');
    assert.ok(content.includes('var(--ui-divider)'), 'base.css must use var(--ui-divider)');

    // 3. Dark mode in base.css must not have chromatic leaks
    const darkBlocks = extractDarkModeBlocks(content);
    for (const b of darkBlocks) {
        const hexMatches = b.body.match(/#[0-9a-fA-F]{3,8}/g) || [];
        for (const hex of hexMatches) {
            assert.ok(
                isApprovedDarkHex(hex),
                `base.css dark block (${b.selector}) color ${hex} should be achromatic`
            );
        }
    }
});

test('controls.css: uses var(--ui-*) tokens and has zero dark chromatic leaks', () => {
    const content = fs.readFileSync(CONTROLS_CSS_PATH, 'utf8');

    // Must use semantic tokens
    const requiredTokens = [
        'var(--ui-control-bg',
        'var(--ui-hover-bg',
        'var(--ui-hover-ink',
        'var(--ui-focus-ring',
        'var(--ui-input-bg',
    ];
    for (const token of requiredTokens) {
        assert.ok(content.includes(token), `controls.css must use ${token}`);
    }

    // Zero chromatic leaks in dark mode rules (e.g. blue #3498db, purple #8e44ad, green #27ae60)
    const darkBlocks = extractDarkModeBlocks(content);
    for (const b of darkBlocks) {
        // Exclude content/pseudo or comments
        const cleanBody = b.body.replace(/\/\*[\s\S]*?\*\//g, '');
        const hexMatches = cleanBody.match(/#[0-9a-fA-F]{3,8}/g) || [];
        for (const hex of hexMatches) {
            assert.ok(
                isApprovedDarkHex(hex),
                `controls.css dark block (${b.selector}) color ${hex} must be achromatic`
            );
        }
    }
});

test('toolbar-sidebar.css: maps .tab-btn and 3-layer SVGs onto var(--ui-*) tokens with zero dark chromatic leaks', () => {
    const content = fs.readFileSync(TOOLBAR_CSS_PATH, 'utf8');

    // Must use UI tokens for tab-btn, hovers, active, and svgs
    assert.ok(content.includes('var(--ui-elevated'), 'toolbar-sidebar.css must use var(--ui-elevated)');
    assert.ok(content.includes('var(--ui-hover-bg'), 'toolbar-sidebar.css must use var(--ui-hover-bg)');
    assert.ok(content.includes('var(--ui-hover-ink'), 'toolbar-sidebar.css must use var(--ui-hover-ink)');
    assert.ok(content.includes('var(--ui-hover-svg-main'), 'toolbar-sidebar.css must use var(--ui-hover-svg-main)');
    assert.ok(content.includes('var(--ui-hover-svg-sec'), 'toolbar-sidebar.css must use var(--ui-hover-svg-sec)');
    assert.ok(content.includes('var(--ui-hover-svg-ter'), 'toolbar-sidebar.css must use var(--ui-hover-svg-ter)');
    assert.ok(content.includes('var(--ui-active-bg'), 'toolbar-sidebar.css must use var(--ui-active-bg)');
    assert.ok(content.includes('var(--ui-active-ink'), 'toolbar-sidebar.css must use var(--ui-active-ink)');
    assert.ok(content.includes('var(--ui-mode-teatro'), 'toolbar-sidebar.css must use var(--ui-mode-teatro)');

    // Modo teatro notice button in dark mode must NOT be chromatic purple (#c084fc / rgba(168, 85, 247, ...))
    const darkBlocks = extractDarkModeBlocks(content);
    for (const b of darkBlocks) {
        const cleanBody = b.body.replace(/\/\*[\s\S]*?\*\//g, '');
        assert.ok(!cleanBody.includes('#c084fc'), 'toolbar-sidebar.css dark mode must not use purple #c084fc');
        assert.ok(!cleanBody.includes('168, 85, 247'), 'toolbar-sidebar.css dark mode must not use purple rgba(168, 85, 247)');
        assert.ok(!cleanBody.includes('192, 132, 252'), 'toolbar-sidebar.css dark mode must not use purple rgba(192, 132, 252)');
        assert.ok(!cleanBody.includes('155, 89, 182'), 'toolbar-sidebar.css dark mode must not use purple rgba(155, 89, 182)');
        assert.ok(!cleanBody.includes('#10b981'), 'toolbar-sidebar.css dark mode must not use green #10b981');
        assert.ok(!cleanBody.includes('#059669'), 'toolbar-sidebar.css dark mode must not use green #059669');
        assert.ok(!cleanBody.includes('#34d399'), 'toolbar-sidebar.css dark mode must not use green #34d399');
    }
});

test('menus-overlays.css: uses var(--ui-*) tokens for sidebar, popovers, format bar without dark chromatic leaks', () => {
    const content = fs.readFileSync(MENUS_CSS_PATH, 'utf8');

    // Must use var(--ui-panel) or var(--ui-card), var(--ui-shadow-menu)
    assert.ok(
        content.includes('var(--ui-panel)') || content.includes('var(--ui-card)'),
        'menus-overlays.css must use var(--ui-panel) or var(--ui-card)'
    );

    // Check dark mode blocks for chromatic purple/blue leaks
    const darkBlocks = extractDarkModeBlocks(content);
    for (const b of darkBlocks) {
        const cleanBody = b.body.replace(/\/\*[\s\S]*?\*\//g, '');
        assert.ok(!cleanBody.includes('155, 89, 182'), `menus-overlays.css dark block (${b.selector}) has purple rgba(155, 89, 182)`);
        assert.ok(!cleanBody.includes('#58a6ff'), `menus-overlays.css dark block (${b.selector}) has chromatic blue #58a6ff`);
        assert.ok(!cleanBody.includes('#38bdf8'), `menus-overlays.css dark block (${b.selector}) has chromatic cyan #38bdf8`);
        assert.ok(!cleanBody.includes('#1e1b2e'), `menus-overlays.css dark block (${b.selector}) has chromatic dark purple #1e1b2e`);
    }
});
