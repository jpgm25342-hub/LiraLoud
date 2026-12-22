import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const CSS_ROOT = path.join(ROOT, 'web', 'css');
const VARIABLES_CSS_PATH = path.join(CSS_ROOT, '01-core', 'variables.css');

const NAMED_COLORS = [
    'white', 'black', 'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink',
    'gray', 'grey', 'silver', 'navy', 'teal', 'aqua', 'maroon', 'olive', 'lime',
    'fuchsia', 'cyan', 'magenta', 'gold', 'coral', 'crimson', 'indigo', 'violet',
    'brown', 'beige', 'ivory', 'wheat', 'tan', 'khaki', 'salmon', 'tomato', 'plum',
    'orchid', 'turquoise', 'skyblue', 'steelblue', 'slategray', 'dimgray', 'darkgray',
    'lightgray', 'whitesmoke', 'ghostwhite', 'aliceblue', 'snow', 'linen', 'seashell',
    'oldlace', 'cornsilk',
];

const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;
const FUNC_COLOR_RE = /\b(?:rgba?|hsla?)\s*\([^)]*\)/gi;
const NAMED_COLOR_RE = new RegExp(`\\b(?:${NAMED_COLORS.join('|')})\\b`, 'gi');

const NON_COLOR_PROPS = new Set([
    'white-space',
    'font-family',
    'content',
    'animation',
    'animation-name',
    'transition',
    'transition-property',
    'grid-area',
    'grid-template-areas',
    'cursor',
    'display',
    'position',
]);

function walkCss(dir) {
    let out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            out = out.concat(walkCss(full));
        } else if (entry.name.endsWith('.css')) {
            out.push(full);
        }
    }
    return out.sort();
}

function stripCommentsPreservingLines(css) {
    return css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function extractDeclarations(css) {
    const clean = stripCommentsPreservingLines(css);
    const declarations = [];
    let braceDepth = 0;
    let inAtBlockWithoutDecls = false;
    let atBlockDepth = 0;
    let currentLine = 1;
    let buf = '';
    let bufStartLine = 1;

    for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        if (ch === '\n') {
            currentLine++;
        }
        if (ch === '{') {
            const header = buf.trim();
            if (/^@(?:media|supports|keyframes|-webkit-keyframes|layer|container)\b/i.test(header)) {
                if (!inAtBlockWithoutDecls) {
                    inAtBlockWithoutDecls = true;
                    atBlockDepth = braceDepth + 1;
                }
            }
            braceDepth++;
            buf = '';
            bufStartLine = currentLine;
            continue;
        }
        if (ch === '}') {
            if (braceDepth > 0) {
                const insideRule = !inAtBlockWithoutDecls || braceDepth > atBlockDepth;
                if (insideRule && buf.includes(':')) {
                    declarations.push({ text: buf.trim(), line: bufStartLine });
                }
                if (inAtBlockWithoutDecls && braceDepth === atBlockDepth) {
                    inAtBlockWithoutDecls = false;
                    atBlockDepth = 0;
                }
                braceDepth--;
            }
            buf = '';
            bufStartLine = currentLine;
            continue;
        }
        if (ch === ';') {
            const insideRule = braceDepth > 0 && (!inAtBlockWithoutDecls || braceDepth > atBlockDepth);
            if (insideRule && buf.includes(':')) {
                declarations.push({ text: buf.trim(), line: bufStartLine });
            }
            buf = '';
            bufStartLine = currentLine;
            continue;
        }
        if (buf.length === 0 && /\s/.test(ch)) {
            bufStartLine = currentLine;
            continue;
        }
        buf += ch;
    }

    return declarations;
}

function extractBlockTokens(css, selectorPattern) {
    const clean = stripCommentsPreservingLines(css);
    const match = clean.match(selectorPattern);
    assert.ok(match, `Expected theme block matching ${selectorPattern} in variables.css`);
    const body = match[1];
    const tokens = new Set();
    for (const m of body.matchAll(/(--ui-[a-z0-9-]+)\s*:/gi)) {
        tokens.add(m[1]);
    }
    return tokens;
}

test('No CSS file outside web/css/01-core/variables.css contains hardcoded color values', () => {
    const files = walkCss(CSS_ROOT).filter((f) => path.resolve(f) !== path.resolve(VARIABLES_CSS_PATH));
    const violations = [];

    for (const file of files) {
        const rel = path.relative(ROOT, file).replace(/\\/g, '/');
        const content = fs.readFileSync(file, 'utf8');
        const declarations = extractDeclarations(content);

        for (const decl of declarations) {
            const colonIdx = decl.text.indexOf(':');
            if (colonIdx === -1) continue;
            const prop = decl.text.slice(0, colonIdx).trim().toLowerCase();
            const val = decl.text.slice(colonIdx + 1).trim();

            const hexHits = val.match(HEX_RE) || [];
            const funcHits = val.match(FUNC_COLOR_RE) || [];
            const namedHits = NON_COLOR_PROPS.has(prop) ? [] : (val.match(NAMED_COLOR_RE) || []);

            const allHits = [...hexHits, ...funcHits, ...namedHits];
            if (allHits.length > 0) {
                violations.push(`${rel}:${decl.line} -> ${prop}: ${val} [${allHits.join(', ')}]`);
            }
        }
    }

    assert.equal(
        violations.length,
        0,
        `Found ${violations.length} hardcoded color declarations outside variables.css:\n${violations.slice(0, 40).join('\n')}`
    );
});

test('Every var(--ui-*) referenced in web/css/** is defined in both light and dark blocks of variables.css', () => {
    const variablesCss = fs.readFileSync(VARIABLES_CSS_PATH, 'utf8');
    const lightTokens = extractBlockTokens(
        variablesCss,
        /:root\s*,\s*\[data-theme="cafe"\]\s*\{([^}]+)\}/s
    );
    const darkTokens = extractBlockTokens(
        variablesCss,
        /:root\[data-theme="oscuro"\][^{]*\{([^}]+)\}/s
    );

    for (const token of lightTokens) {
        assert.ok(darkTokens.has(token), `Token ${token} defined in light block must also be defined in dark block`);
    }
    for (const token of darkTokens) {
        assert.ok(lightTokens.has(token), `Token ${token} defined in dark block must also be defined in light block`);
    }

    const files = walkCss(CSS_ROOT);
    const missing = [];
    for (const file of files) {
        const rel = path.relative(ROOT, file).replace(/\\/g, '/');
        const clean = stripCommentsPreservingLines(fs.readFileSync(file, 'utf8'));
        for (const m of clean.matchAll(/var\(\s*(--ui-[a-z0-9-]+)/gi)) {
            const token = m[1];
            if (!lightTokens.has(token) || !darkTokens.has(token)) {
                missing.push(`${rel} references undefined token ${token}`);
            }
        }
    }

    assert.equal(missing.length, 0, `Undefined --ui-* references:\n${missing.join('\n')}`);
});
