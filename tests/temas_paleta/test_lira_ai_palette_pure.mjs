import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const VARIABLES_CSS_PATH = path.join(ROOT, 'web', 'css', 'core', 'variables.css');
const IA_PANEL_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'ia-panel.css');

const TSX_FILES = [
    'web/src/components/liraAI/LiraAITokenGaugeCard.tsx',
    'web/src/components/liraAI/LiraAISolicitudesTab.tsx',
    'web/src/components/liraAI/LiraAICloudConfigCard.tsx',
    'web/src/components/liraAI/LiraAIOllamaCard.tsx',
    'web/src/components/liraAI/liraAIMarkdown.ts',
];

test('variables.css sets --ui-mode-ia to Warm Café in light mode and neutral gray in dark mode', () => {
    const content = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');

    // Extract light block (:root, [data-theme="cafe"])
    const lightMatch = content.match(/:root[\s\S]*?\{([\s\S]*?)\n\}/);
    assert.ok(lightMatch, 'Should find :root definition');
    const lightBlock = lightMatch[1];

    // Must be Warm Café (#5c5a56 or #7c563c), zero purple #6c5ce7
    assert.doesNotMatch(lightBlock, /--ui-mode-ia:\s*#6c5ce7/i, '--ui-mode-ia must not be purple #6c5ce7 in light mode');
    assert.match(lightBlock, /--ui-mode-ia:\s*#(?:5c5a56|7c563c);/, '--ui-mode-ia must be Warm Café (#5c5a56 or #7c563c) in light mode');

    // Extract dark block
    const darkMatch = content.match(/(?::root\[data-theme="oscuro"\]|\[data-theme="oscuro"\]|body\.ui-dark-mode)[\s\S]*?\{([\s\S]*?)\n\}/);
    assert.ok(darkMatch, 'Should find dark theme block');
    const darkBlock = darkMatch[1];

    // Must be achromatic neutral gray (#30363d)
    assert.match(darkBlock, /--ui-mode-ia:\s*#30363d;/, '--ui-mode-ia must be #30363d in dark mode');
});

test('ia-panel.css has zero hardcoded purple, blue, cold slate, or cold-white panel backgrounds', () => {
    const content = fs.readFileSync(IA_PANEL_CSS_PATH, 'utf8');

    const forbiddenColors = [
        /#6c5ce7\b/i,
        /rgba\(\s*108\s*,\s*92\s*,\s*231/i,
        /#74b9ff\b/i,
        /#4b6584\b/i,
        /#e4e7eb\b/i,
        /#2f3542\b/i,
        /#f1f2f6\b/i,
        /#57606f\b/i,
        /#dcdde1\b/i,
        /#747d8c\b/i,
    ];

    for (const pat of forbiddenColors) {
        assert.doesNotMatch(content, pat, `ia-panel.css must not contain ${pat}`);
    }

    // Panel/card backgrounds must not be cold white #ffffff/#fff
    assert.doesNotMatch(
        content,
        /(?:background|background-color)\s*:\s*(?:#ffffff|#fff)\b/i,
        'ia-panel.css must not use hardcoded #fff/#ffffff backgrounds'
    );
});

test('Lira AI TSX/TS files have zero hardcoded purple/indigo/pink/blue/red/green/cold-white inline styles', () => {
    const forbidden = [
        /#6366f1\b/i,
        /#6c5ce7\b/i,
        /#ec4899\b/i,
        /#0984e3\b/i,
        /#d63031\b/i,
        /#00b894\b/i,
        /#4338ca\b/i,
        /#eef2ff\b/i,
        /#ffffff\b/i,
        /#fff\b/i,
        /#f8f9fa\b/i,
        /#f1f2f6\b/i,
        /#dfe6e9\b/i,
        /#e4e7eb\b/i,
        /#e9ecef\b/i,
        /#2c3e50\b/i,
        /#636e72\b/i,
        /#dfe4ea\b/i,
    ];

    const violations = [];

    for (const relPath of TSX_FILES) {
        const fullPath = path.join(ROOT, relPath);
        assert.ok(fs.existsSync(fullPath), `Target file does not exist: ${relPath}`);
        const content = fs.readFileSync(fullPath, 'utf8');
        const lines = content.split('\n');

        lines.forEach((line, idx) => {
            // Allow SVG decorative avatar asset if any, but inline UI styles must be clean
            // Notice: liraAIMarkdown has construirSvgAvatarIA with #FFAC33 / #FFCC4D which are yellow star emojis
            for (const pat of forbidden) {
                if (pat.test(line)) {
                    violations.push({
                        file: relPath,
                        line: idx + 1,
                        text: line.trim(),
                        matched: pat.toString(),
                    });
                }
            }
        });
    }

    assert.deepEqual(
        violations,
        [],
        `Found hardcoded chromatic/cold-white colors in Lira AI TS/TSX files:\n${violations.map(v => `  ${v.file}:${v.line} [${v.matched}] -> ${v.text}`).join('\n')}`
    );
});
