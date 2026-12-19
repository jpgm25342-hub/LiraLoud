import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const TARGET_FILES = [
    'web/src/components/liraAI/LiraAIChatTab.tsx',
    'web/src/components/liraAI/LiraAIConfigTab.tsx',
    'web/src/components/liraAI/LiraAIFuenteSubrayadosCard.tsx',
    'web/src/components/liraAI/LiraAIFuenteNotasCard.tsx',
    'web/src/components/liraAI/liraAIOllamaTokensStore.ts',
    'web/src/components/liraAI/liraAISolicitudesStore.ts',
    'web/src/components/tiendaOllama/OllamaModelCard.tsx',
    'web/src/components/tiendaOllama/OllamaHardwareBanner.tsx',
    'web/src/components/tiendaOllama/TiendaOllamaModal.tsx',
    'web/src/components/teatro/TeatroAvisoZen.tsx',
    'web/src/components/teatro/TeatroModal.tsx',
    'web/src/components/teatro/TeatroActores.tsx',
    'web/src/components/diccionario/DiccionarioTerminos.tsx',
    'web/src/engines/tutorial/pasos/pasosHerrCuaderno.ts',
    'web/src/engines/tutorial/pasos/pasosHerrEdicion.ts',
];

// Forbidden chromatic and cold white colors in UI components
const FORBIDDEN_COLORS_REGEX = /#(?:e74c3c|d63031|c0392b|ef4444|27ae60|10b981|059669|e67e22|f39c12|d97706|f59e0b|0984e3|3498db|2980b9|0284c7|2563eb|2b6cb0|6c5ce7|6366f1|4338ca|ec4899|eef2ff|ffffff|ced6e0|2f3542|636e72)\b|#fff\b/gi;

// Intentional content colors outside UI theme contract (PDF highlight swatch catalog for reading documents)
function isDocumentContentColor(file, text) {
    if (file.includes('LiraAIFuenteSubrayadosCard.tsx')) {
        // COLORES_MARCATEXTOS document highlight color swatches:
        // id: 'rojo', bg: '#e74c3c', border: '#c0392b'
        if (text.includes("'#e74c3c'") || text.includes("'#c0392b'")) {
            return true;
        }
    }
    return false;
}

test('None of the 15 target components contain hardcoded chromatic or cold-white inline UI styles', () => {
    const violations = [];

    for (const relPath of TARGET_FILES) {
        const fullPath = path.join(ROOT, relPath);
        assert.ok(fs.existsSync(fullPath), `Target file does not exist: ${relPath}`);
        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.split('\n');

        lines.forEach((line, idx) => {
            if (isDocumentContentColor(relPath, line)) return;
            // Check for forbidden color matches
            const matches = line.match(FORBIDDEN_COLORS_REGEX);
            if (matches) {
                violations.push({
                    file: relPath,
                    line: idx + 1,
                    text: line.trim(),
                    colors: matches,
                });
            }
        });
    }

    assert.deepEqual(
        violations,
        [],
        `Found hardcoded chromatic/cold-white colors in target components:\n${violations.map((v) => `  ${v.file}:${v.line} [${v.colors.join(', ')}] -> ${v.text}`).join('\n')}`
    );
});

test('Target components use semantic var(--ui-*) tokens for UI styling', () => {
    let uiTokenCount = 0;
    for (const relPath of TARGET_FILES) {
        const fullPath = path.join(ROOT, relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        const tokenMatches = content.match(/var\(--ui-[a-z0-9-]+\)/g);
        if (tokenMatches) {
            uiTokenCount += tokenMatches.length;
        }
    }
    assert.ok(uiTokenCount >= 10, `Expected semantic var(--ui-*) tokens in target files, found ${uiTokenCount}`);
});
