import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const TUTORIAL_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'tutorial.css');
const CONFIG_MODAL_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'config-modal.css');
const PDF_EDITOR_OCR_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'pdf-editor-ocr.css');
const ZEN_MODE_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'zen-mode.css');

test('tutorial.css and config-modal.css consume var(--ui-*) tokens and do not hardcode slate or cyan overlay themes', () => {
    const tutorial = fs.readFileSync(TUTORIAL_CSS_PATH, 'utf8');
    const configModal = fs.readFileSync(CONFIG_MODAL_CSS_PATH, 'utf8');

    // No hardcoded slate card backgrounds in overlays
    assert.doesNotMatch(tutorial, /\.tour-card\s*\{[^}]*background:\s*#1e293b/i, 'tour-card should not hardcode #1e293b');
    assert.doesNotMatch(configModal, /\.ocr-pantalla-card\s*\{[^}]*background:\s*#1e293b/i, 'ocr-pantalla-card should not hardcode #1e293b');

    // Must consume var(--ui-*) tokens
    assert.match(tutorial, /var\(--ui-/, 'tutorial.css must consume var(--ui-*) tokens');
    assert.match(configModal, /var\(--ui-/, 'config-modal.css must consume var(--ui-*) tokens');

    // tour-card border & buttons should use tokens instead of hardcoded cyan #0284c7 / #38bdf8
    assert.doesNotMatch(tutorial, /\.tour-card\s*\{[^}]*border:[^;]*#0284c7/i, 'tour-card border should not hardcode cyan #0284c7');
});

test('pdf-editor-ocr.css maps --editor-* variables to var(--ui-*) tokens and eliminates Arial font overrides', () => {
    const editorCss = fs.readFileSync(PDF_EDITOR_OCR_CSS_PATH, 'utf8');

    // Check alias mapping
    assert.match(editorCss, /--editor-bg:\s*var\(--ui-panel\)/, '--editor-bg should map to var(--ui-panel)');
    assert.match(editorCss, /--editor-bg-focus:\s*var\(--ui-elevated\)/, '--editor-bg-focus should map to var(--ui-elevated)');
    assert.match(editorCss, /--editor-color:\s*var\(--ui-ink\)/, '--editor-color should map to var(--ui-ink)');
    assert.match(editorCss, /--editor-tooltip-bg:\s*var\(--ui-card\)/, '--editor-tooltip-bg should map to var(--ui-card)');
    assert.match(editorCss, /--editor-tooltip-color:\s*var\(--ui-ink-muted\)/, '--editor-tooltip-color should map to var(--ui-ink-muted)');

    // No hardcoded Arial overrides
    assert.doesNotMatch(editorCss, /font-family:\s*Arial/i, 'pdf-editor-ocr.css should not hardcode Arial font');
});

const APPROVED_DARK_HEX = new Set([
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
    '#768390',
    '#b1bac4',
]);

test('zen-mode.css consumes var(--ui-*) tokens and contains zero chromatic colors in body.ui-dark-mode rules', () => {
    const zenCss = fs.readFileSync(ZEN_MODE_CSS_PATH, 'utf8');

    // Consumes var(--ui-*)
    assert.match(zenCss, /var\(--ui-/, 'zen-mode.css must consume var(--ui-*) tokens');

    // Check for chromatic leaks inside dark mode blocks
    // Strip comments first to avoid matching selector strings inside comments
    const cleanCss = zenCss.replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = cleanCss.split('}');
    for (const rule of rules) {
        const parts = rule.split('{');
        if (parts.length < 2) continue;
        const selector = parts[0];
        const body = parts[1];
        if (selector.includes('body.ui-dark-mode')) {
            // Find hex colors in the body of the rule
            const hexes = body.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
            for (const hex of hexes) {
                const lower = hex.toLowerCase();
                if (APPROVED_DARK_HEX.has(lower) || lower === '#fff') continue;
                const clean = lower.slice(1);
                if (clean.length === 3 || clean.length === 6) {
                    const rStr = clean.length === 3 ? clean[0] + clean[0] : clean.slice(0, 2);
                    const gStr = clean.length === 3 ? clean[1] + clean[1] : clean.slice(2, 4);
                    const bStr = clean.length === 3 ? clean[2] + clean[2] : clean.slice(4, 6);
                    const r = parseInt(rStr, 16);
                    const g = parseInt(gStr, 16);
                    const b = parseInt(bStr, 16);
                    const max = Math.max(r, g, b);
                    const min = Math.min(r, g, b);
                    assert.ok((max - min) <= 30, `Dark mode rule body contains chromatic hex ${hex} in: ${rule}`);
                }
            }
        }
    }
});

test('tutorial.css, config-modal.css and pdf-editor-ocr.css contain zero chromatic colors in body.ui-dark-mode rules', () => {
    const files = [TUTORIAL_CSS_PATH, CONFIG_MODAL_CSS_PATH, PDF_EDITOR_OCR_CSS_PATH];
    for (const filePath of files) {
        const css = fs.readFileSync(filePath, 'utf8');
        const cleanCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
        const rules = cleanCss.split('}');
        for (const rule of rules) {
            const parts = rule.split('{');
            if (parts.length < 2) continue;
            const selector = parts[0];
            const body = parts[1];
            if (selector.includes('body.ui-dark-mode')) {
                const hexes = body.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
                for (const hex of hexes) {
                    const lower = hex.toLowerCase();
                    if (APPROVED_DARK_HEX.has(lower) || lower === '#fff') continue;
                    const clean = lower.slice(1);
                    if (clean.length === 3 || clean.length === 6) {
                        const rStr = clean.length === 3 ? clean[0] + clean[0] : clean.slice(0, 2);
                        const gStr = clean.length === 3 ? clean[1] + clean[1] : clean.slice(2, 4);
                        const bStr = clean.length === 3 ? clean[2] + clean[2] : clean.slice(4, 6);
                        const r = parseInt(rStr, 16);
                        const g = parseInt(gStr, 16);
                        const b = parseInt(bStr, 16);
                        const max = Math.max(r, g, b);
                        const min = Math.min(r, g, b);
                        assert.ok((max - min) <= 30, `Dark mode rule body contains chromatic hex ${hex} in ${path.basename(filePath)}: ${rule}`);
                    }
                }
            }
        }
    }
});
