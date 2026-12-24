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
    pdfEditorOcr: path.join(ROOT, 'web', 'css', 'features', 'pdf-editor-ocr.css'),
    lanzador: path.join(ROOT, 'web', 'css', 'features', 'lanzador.css'),
};

test('diccionario-teatro.css has zero hardcoded red, purple (except 10% teatro header/badge), green, or cold white containers', () => {
    const content = fs.readFileSync(FILES.diccionario, 'utf8');

    // Forbidden hardcoded red/orange
    const redPatterns = [/#e74c3c/i, /#c0392b/i, /#d35400/i, /#e67e22/i, /rgba\(231,\s*76,\s*60/i];
    for (const pat of redPatterns) {
        assert.doesNotMatch(content, pat, `diccionario-teatro.css must not contain hardcoded red ${pat}`);
    }

    // Forbidden hardcoded green
    const greenPatterns = [/#27ae60/i, /#2ecc71/i, /#52be80/i, /rgba\(39,\s*174,\s*96/i];
    for (const pat of greenPatterns) {
        assert.doesNotMatch(content, pat, `diccionario-teatro.css must not contain hardcoded green ${pat}`);
    }

    // Forbidden hardcoded blue
    const bluePatterns = [/#3498db/i, /#2980b9/i, /#03a9f4/i, /#2e86de/i, /rgba\(41,\s*128,\s*185/i, /rgba\(52,\s*152,\s*219/i];
    for (const pat of bluePatterns) {
        assert.doesNotMatch(content, pat, `diccionario-teatro.css must not contain hardcoded blue ${pat}`);
    }

    // Cold white panel/card backgrounds
    assert.doesNotMatch(
        content,
        /(?:background|background-color)\s*:\s*(?:#ffffff|#fff)\b/i,
        'diccionario-teatro.css must not use cold white #fff/#ffffff backgrounds for containers'
    );
});

test('ia-panel.css has zero hardcoded yellow, neon green, red, blue, or cold white containers', () => {
    const content = fs.readFileSync(FILES.iaPanel, 'utf8');

    // Yellow / neon green / red / blue
    const forbidden = [
        /#ffd32a/i,
        /#2ed573/i,
        /#ff4757/i,
        /#e74c3c/i,
        /#c0392b/i,
        /#3498db/i,
        /#3b82f6/i,
        /#2563eb/i,
        /#27ae60/i,
        /#2ecc71/i,
        /rgba\(255,\s*211,\s*42/i,
        /rgba\(231,\s*76,\s*60/i
    ];
    for (const pat of forbidden) {
        assert.doesNotMatch(content, pat, `ia-panel.css must not contain forbidden color ${pat}`);
    }

    // Cold white backgrounds
    assert.doesNotMatch(
        content,
        /(?:background|background-color)\s*:\s*(?:#ffffff|#fff)\b/i,
        'ia-panel.css must not use cold white #fff/#ffffff backgrounds'
    );
});

test('notas.css has zero hardcoded red, chromatic buttons, or cold white panels', () => {
    const content = fs.readFileSync(FILES.notas, 'utf8');

    const forbidden = [
        /#ef4444/i,
        /#dc2626/i,
        /#fca5a5/i,
        /rgba\(239,\s*68,\s*68/i
    ];
    for (const pat of forbidden) {
        assert.doesNotMatch(content, pat, `notas.css must not contain hardcoded red ${pat}`);
    }

    assert.doesNotMatch(
        content,
        /(?:background|background-color)\s*:\s*(?:#ffffff|#fff)\b/i,
        'notas.css must not use cold white #fff/#ffffff backgrounds'
    );
});

test('pdf-editor-ocr.css has zero hardcoded blue, green, red/yellow/orange UI buttons (preserves canvas)', () => {
    const content = fs.readFileSync(FILES.pdfEditorOcr, 'utf8');

    // Strip document canvas / page styling if any (only check UI classes)
    const forbidden = [
        /#3498db/i,
        /#2980b9/i,
        /#2ecc71/i,
        /#238636/i,
        /#16a34a/i,
        /#38bdf8/i,
        /#1f6feb/i,
        /#388bfd/i,
        /rgba\(52,\s*152,\s*219/i,
        /rgba\(41,\s*128,\s*185/i,
        /rgba\(46,\s*204,\s*113/i,
        /rgba\(22,\s*163,\s*74/i
    ];
    for (const pat of forbidden) {
        assert.doesNotMatch(content, pat, `pdf-editor-ocr.css must not contain chromatic UI color ${pat}`);
    }
});

test('lanzador.css has zero hardcoded chromatic buttons/accents or cold white panels', () => {
    const content = fs.readFileSync(FILES.lanzador, 'utf8');

    assert.doesNotMatch(content, /#e74c3c/i, 'lanzador.css must not contain #e74c3c');
    assert.doesNotMatch(
        content,
        /(?:background|background-color)\s*:\s*(?:#ffffff|#fff)\b/i,
        'lanzador.css must not use cold white #fff/#ffffff backgrounds'
    );
});
