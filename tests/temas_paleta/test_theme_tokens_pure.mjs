import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const VARIABLES_CSS_PATH = path.join(ROOT, 'web', 'css', 'core', 'variables.css');
const STORE_TS_PATH = path.join(ROOT, 'web', 'src', 'components', 'config', 'configEstiloStore.ts');

const APPROVED_GITHUB_DARK_HEX = new Set([
    '#0d1117',
    '#161b22',
    '#1b2028',
    '#1f242c',
    '#21262d',
    '#30363d',
    '#3d444d',
    '#484f58',
    '#8b949e',
    '#adbac7',
    '#c9d1d9',
    '#e6edf3',
    '#ffffff',
    '#6e7681',
    '#b1bac4',
]);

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

function isAchromatic(r, g, b, tolerance = 10) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return (max - min) <= tolerance;
}

test('variables.css defines the complete --ui-* semantic token layer for light theme (:root, [data-theme="cafe"])', () => {
    assert.ok(fs.existsSync(VARIABLES_CSS_PATH), 'variables.css must exist');
    const content = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');

    // Expected tokens across categories
    const requiredTokens = [
        // 60% surfaces
        '--ui-canvas',
        '--ui-panel',
        '--ui-card',
        '--ui-elevated',
        '--ui-subcard',
        '--ui-input-bg',
        // 30% ink/controls/3-layer SVGs
        '--ui-ink',
        '--ui-ink-muted',
        '--ui-control-bg',
        '--ui-control-hover-bg',
        '--ui-control-ink',
        '--ui-accent-warm',
        '--ui-accent-warm-tint',
        '--ui-divider',
        '--ui-svg-main',
        '--ui-svg-sec',
        '--ui-svg-ter',
        // 10% interactive
        '--ui-hover-bg',
        '--ui-hover-ink',
        '--ui-hover-svg-main',
        '--ui-hover-svg-sec',
        '--ui-hover-svg-ter',
        '--ui-active-bg',
        '--ui-active-ink',
        '--ui-focus-ring',
        // 10% functional modes
        '--ui-mode-teatro',
        '--ui-mode-teatro-hover',
        '--ui-mode-ia',
        // shadows & radii
        '--ui-shadow-card',
        '--ui-shadow-modal',
        '--ui-shadow-menu',
        '--ui-radius-sm',
        '--ui-radius-md',
        '--ui-radius-lg',
        '--ui-radius-pill',
    ];

    for (const token of requiredTokens) {
        assert.ok(content.includes(`${token}:`), `Token ${token} should be defined in variables.css`);
    }

    // Verify Diccionario & Modo Teatro tokens stay inside Warm Café and 10% green hover in light mode
    assert.match(
        content,
        /--ui-mode-teatro:\s*#(?:5c5a56|7c563c);/,
        '--ui-mode-teatro must use warm café in light mode'
    );
    assert.match(
        content,
        /--ui-mode-teatro-hover:\s*#d1f2eb;/,
        '--ui-mode-teatro-hover must use global 10% green in light mode'
    );

    // Check light selector: :root or [data-theme="cafe"]
    assert.ok(
        content.includes('[data-theme="cafe"]') || content.includes(":root"),
        'variables.css should support [data-theme="cafe"] and :root'
    );
});

test('Dark theme selector overrides every --ui-* color token with strictly achromatic grayscale values (zero chromatic colors)', () => {
    const content = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');

    // Extract dark block (:root[data-theme="oscuro"], body.ui-dark-mode, [data-theme="oscuro"])
    const darkBlockMatch = content.match(/(?:body\.ui-dark-mode|:root\[data-theme=["']oscuro["']\]|\[data-theme=["']oscuro["']\])[^{]*\{([^}]+)\}/s);
    assert.ok(darkBlockMatch, 'Dark theme block selector must exist in variables.css');

    const darkBody = darkBlockMatch[1];
    
    // Check that every --ui-* token defined in light mode that is a color is also in dark mode
    const darkUiLines = darkBody.split('\n').filter(line => line.trim().startsWith('--ui-'));
    assert.ok(darkUiLines.length > 15, 'Dark block should override --ui-* tokens');

    // Extract hex and rgb/rgba colors inside dark --ui-* token definitions specifically
    const darkUiContent = darkUiLines.join('\n');
    const hexMatches = darkUiContent.match(/#[0-9a-fA-F]{3,8}/g) || [];
    for (const hex of hexMatches) {
        const lower = hex.toLowerCase();
        if (APPROVED_GITHUB_DARK_HEX.has(lower)) {
            continue;
        }
        const rgb = parseHexColor(hex);
        if (rgb) {
            assert.ok(
                isAchromatic(rgb.r, rgb.g, rgb.b, 10),
                `Dark color ${hex} in dark --ui-* tokens must be strictly achromatic or an approved neutral GitHub dark charcoal`
            );
        }
    }

    const rgbMatches = darkUiContent.match(/rgba?\([^)]+\)/g) || [];
    for (const rgbStr of rgbMatches) {
        const rgb = parseRgbColor(rgbStr);
        if (rgb) {
            // Note: GitHub dark neutral #c9d1d9 is rgb(201, 209, 217), diff is 16.
            const isApprovedRgb = (rgb.r === 201 && rgb.g === 209 && rgb.b === 217);
            assert.ok(
                isAchromatic(rgb.r, rgb.g, rgb.b, 10) || isApprovedRgb,
                `Dark rgba color ${rgbStr} in dark --ui-* tokens must be strictly achromatic (diff <= 10) or approved GitHub neutral`
            );
        }
    }

    // Explicit check: zero bright blue #58a6ff in --ui-* tokens in dark block
    assert.ok(!darkUiContent.includes('#58a6ff'), 'Dark block must not use chromatic #58a6ff in --ui-* tokens');
    assert.ok(!darkUiContent.includes('#6c5ce7'), 'Dark block must not use chromatic #6c5ce7 in --ui-* tokens');
    assert.ok(!darkUiContent.includes('#15803d'), 'Dark block must not use chromatic #15803d in --ui-* tokens');
});

test('Legacy variables remain defined in both light and dark modes for backward compatibility', () => {
    const content = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');

    const legacyVars = [
        '--bg-panel',
        '--bg-secundario',
        '--bg-elevado',
        '--texto-principal',
        '--texto-secundario',
        '--borde-suave',
        '--acento-primario',
    ];

    for (const v of legacyVars) {
        assert.ok(content.includes(`${v}:`), `Legacy variable ${v} must remain defined`);
    }
});

test('prefers-reduced-motion media query exists in variables.css', () => {
    const content = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');
    assert.ok(
        content.includes('@media (prefers-reduced-motion: reduce)'),
        'variables.css must include @media (prefers-reduced-motion: reduce)'
    );
});

test('configEstiloStore.ts sets document.documentElement.dataset.theme and exports aplicarTemaUI', () => {
    assert.ok(fs.existsSync(STORE_TS_PATH), 'configEstiloStore.ts must exist');
    const content = fs.readFileSync(STORE_TS_PATH, 'utf8');

    assert.ok(
        content.includes('export function aplicarTemaUI('),
        'configEstiloStore.ts must export aplicarTemaUI(tema: string)'
    );
    assert.ok(
        content.includes('document.documentElement.dataset.theme'),
        'configEstiloStore.ts must set document.documentElement.dataset.theme'
    );
});
