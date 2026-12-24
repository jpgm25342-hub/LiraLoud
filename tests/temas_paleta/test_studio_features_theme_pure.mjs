import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const FILES = {
    diccionario: path.join(ROOT, 'web', 'css', 'features', 'diccionario-teatro.css'),
    iaPanel: path.join(ROOT, 'web', 'css', 'features', 'ia-panel.css'),
    notas: path.join(ROOT, 'web', 'css', 'features', 'notas.css'),
    lanzador: path.join(ROOT, 'web', 'css', 'features', 'lanzador.css'),
};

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
    '#111827',
    '#f0f6fc',
    '#f1f2f6',
    '#e2e8f0',
    '#cbd5e1',
    '#263042',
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

function isAchromatic(r, g, b, tolerance = 15) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return (max - min) <= tolerance;
}

function extractDarkModeBlocks(cssContent) {
    const blocks = [];
    const regex = /body\.ui-dark-mode[^{]*\{([^}]+)\}/g;
    let match;
    while ((match = regex.exec(cssContent)) !== null) {
        blocks.push({
            selector: match[0].split('{')[0].trim(),
            body: match[1],
        });
    }
    return blocks;
}

test('T4 Contract: Feature stylesheets consume var(--ui-*) tokens', () => {
    for (const [name, filePath] of Object.entries(FILES)) {
        assert.ok(fs.existsSync(filePath), `${name} must exist at ${filePath}`);
        const content = fs.readFileSync(filePath, 'utf8');
        assert.ok(
            content.includes('var(--ui-'),
            `${name} should consume semantic var(--ui-*) tokens`
        );
    }
});

test('T4 Contract: diccionario-teatro.css uses Modo Teatro tokens and has no hardcoded Arial or chromatic dark leaks', () => {
    const content = fs.readFileSync(FILES.diccionario, 'utf8');

    // No hardcoded Arial, sans-serif
    assert.ok(
        !content.includes('Arial, sans-serif'),
        'diccionario-teatro.css must not contain hardcoded Arial, sans-serif font override'
    );

    // Header / accent of Teatro consumes var(--ui-mode-teatro) / var(--ui-mode-teatro-hover)
    assert.ok(
        content.includes('var(--ui-mode-teatro)'),
        'diccionario-teatro.css must consume var(--ui-mode-teatro)'
    );

    // Dark mode blocks should have zero chromatic colors
    const darkBlocks = extractDarkModeBlocks(content);
    for (const block of darkBlocks) {
        const hexes = block.body.match(/#[0-9a-fA-F]{3,8}/g) || [];
        for (const hex of hexes) {
            const lower = hex.toLowerCase();
            if (APPROVED_GITHUB_DARK_HEX.has(lower)) continue;
            const rgb = parseHexColor(hex);
            if (rgb) {
                assert.ok(
                    isAchromatic(rgb.r, rgb.g, rgb.b),
                    `Chromatic color ${hex} found in dark mode block "${block.selector}": ${block.body.trim()}`
                );
            }
        }
        const rgbs = block.body.match(/rgba?\([^)]+\)/g) || [];
        for (const rgbStr of rgbs) {
            const rgb = parseRgbColor(rgbStr);
            if (rgb) {
                assert.ok(
                    isAchromatic(rgb.r, rgb.g, rgb.b),
                    `Chromatic color ${rgbStr} found in dark mode block "${block.selector}": ${block.body.trim()}`
                );
            }
        }
    }
});

test('T4 Contract: ia-panel.css consumes var(--ui-mode-ia) and var(--ui-*) tokens with zero chromatic dark leaks', () => {
    const content = fs.readFileSync(FILES.iaPanel, 'utf8');

    assert.ok(
        content.includes('var(--ui-mode-ia)'),
        'ia-panel.css must consume var(--ui-mode-ia) for its 10% accent'
    );
    assert.ok(
        content.includes('var(--ui-panel)'),
        'ia-panel.css must consume var(--ui-panel) for its panel surface'
    );

    const darkBlocks = extractDarkModeBlocks(content);
    for (const block of darkBlocks) {
        const hexes = block.body.match(/#[0-9a-fA-F]{3,8}/g) || [];
        for (const hex of hexes) {
            const lower = hex.toLowerCase();
            if (APPROVED_GITHUB_DARK_HEX.has(lower)) continue;
            const rgb = parseHexColor(hex);
            if (rgb) {
                assert.ok(
                    isAchromatic(rgb.r, rgb.g, rgb.b),
                    `Chromatic color ${hex} found in dark mode block "${block.selector}": ${block.body.trim()}`
                );
            }
        }
        const rgbs = block.body.match(/rgba?\([^)]+\)/g) || [];
        for (const rgbStr of rgbs) {
            const rgb = parseRgbColor(rgbStr);
            if (rgb) {
                assert.ok(
                    isAchromatic(rgb.r, rgb.g, rgb.b),
                    `Chromatic color ${rgbStr} found in dark mode block "${block.selector}": ${block.body.trim()}`
                );
            }
        }
    }
});

test('T4 Contract: notas.css and lanzador.css consume var(--ui-*) tokens with zero chromatic dark leaks', () => {
    for (const fileKey of ['notas', 'lanzador']) {
        const content = fs.readFileSync(FILES[fileKey], 'utf8');

        assert.ok(
            content.includes('var(--ui-panel)') || content.includes('var(--ui-card)') || content.includes('var(--ui-canvas)'),
            `${fileKey}.css must consume core surface tokens`
        );

        const darkBlocks = extractDarkModeBlocks(content);
        for (const block of darkBlocks) {
            const hexes = block.body.match(/#[0-9a-fA-F]{3,8}/g) || [];
            for (const hex of hexes) {
                const lower = hex.toLowerCase();
                if (APPROVED_GITHUB_DARK_HEX.has(lower)) continue;
                const rgb = parseHexColor(hex);
                if (rgb) {
                    assert.ok(
                        isAchromatic(rgb.r, rgb.g, rgb.b),
                        `Chromatic color ${hex} found in dark mode block "${block.selector}": ${block.body.trim()}`
                    );
                }
            }
            const rgbs = block.body.match(/rgba?\([^)]+\)/g) || [];
            for (const rgbStr of rgbs) {
                const rgb = parseRgbColor(rgbStr);
                if (rgb) {
                    assert.ok(
                        isAchromatic(rgb.r, rgb.g, rgb.b),
                        `Chromatic color ${rgbStr} found in dark mode block "${block.selector}": ${block.body.trim()}`
                    );
                }
            }
        }
    }
});
