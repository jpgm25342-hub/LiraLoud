import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(ROOT, 'web');

function walkHtml(dir, out = []) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) walkHtml(full, out);
        else if (ent.isFile() && ent.name.endsWith('.html')) out.push(full);
    }
    return out;
}

const JS_BUILTINS = new Set([
    'if', 'else', 'for', 'while', 'return', 'typeof', 'new', 'delete', 'void',
    'true', 'false', 'null', 'undefined', 'this', 'event', 'e', 'el', 'btn',
    'document', 'window', 'console', 'Math', 'Number', 'String', 'Boolean',
    'Array', 'Object', 'JSON', 'Date', 'Promise', 'Set', 'Map', 'RegExp',
    'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent',
    'decodeURIComponent', 'setTimeout', 'clearTimeout', 'setInterval',
    'clearInterval', 'requestAnimationFrame', 'alert', 'confirm', 'prompt',
    'localStorage', 'navigator', 'location', 'history', 'fetch', 'URL',
    'stopPropagation', 'preventDefault', 'focus', 'blur', 'click', 'select',
    'closest', 'querySelector', 'querySelectorAll', 'getElementById', 'classList',
    'toggle', 'add', 'remove', 'contains', 'trim', 'toLowerCase', 'toUpperCase',
    'push', 'pop', 'splice', 'slice', 'map', 'filter', 'forEach', 'find',
    'indexOf', 'includes', 'startsWith', 'endsWith', 'replace', 'split', 'join',
    'value', 'checked', 'disabled', 'style', 'dataset', 'files', 'reload',
    'scrollIntoView', 'scrollTo', 'play', 'pause', 'showPicker', 'setAttribute',
    'getAttribute', 'removeAttribute', 'dispatchEvent', 'CustomEvent', 'Event'
]);

test('index.html: todos los <script src="..."> existen en disco y sin scripts legados js/', () => {
    const indexHtml = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
    const srcs = [...indexHtml.matchAll(/<script\s+[^>]*src=["']([^"']+)["']/gi)].map(m => m[1]);
    assert.ok(srcs.length >= 1, `Se esperaba al menos el bundle SPA en index.html, hallados ${srcs.length}`);
    assert.ok(srcs.some((s) => s.includes('v3-main.js')), 'index.html debe cargar dist/assets/v3-main.js');
    const legados = srcs.filter((s) => s.startsWith('js/'));
    assert.deepEqual(legados, [], `index.html no debe cargar scripts legados en js/: ${legados.join(', ')}`);

    const faltantes = [];
    for (const s of srcs) {
        const clean = s.split('?')[0];
        const abs = path.join(WEB_DIR, clean);
        if (!fs.existsSync(abs)) {
            faltantes.push(clean);
        }
    }
    assert.deepEqual(faltantes, [], `Scripts referenciados en index.html no existen en disco: ${faltantes.join(', ')}`);
});

test('Cableado UI: todos los handlers inline (onclick/onchange/oninput/onsubmit) existen en los scripts de index.html', () => {
    const indexHtml = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
    const srcs = [...indexHtml.matchAll(/<script\s+[^>]*src=["']([^"']+)["']/gi)]
        .map(m => m[1].split('?')[0]);

    // Recolectar todos los símbolos globales definidos en los scripts cargados por index.html
    const definidos = new Set();
    const bridgePath = path.join(WEB_DIR, 'src', 'compat', 'tutorialBridge.ts');
    const usaV3Bundle = srcs.some((s) => s.includes('v3-main.js'));
    if (usaV3Bundle && fs.existsSync(bridgePath)) {
        const bridgeCode = fs.readFileSync(bridgePath, 'utf8');
        for (const m of bridgeCode.matchAll(/\bwin\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)) {
            definidos.add(m[1]);
        }
        for (const m of bridgeCode.matchAll(/\bwin\[['"]([^'"]+)['"]\]\s*=/g)) {
            definidos.add(m[1]);
        }
        for (const block of bridgeCode.matchAll(/Object\.assign\s*\(\s*win\s*,\s*\{([\s\S]*?)\}\s*\)/g)) {
            for (const line of block[1].split(/\r?\n/)) {
                const km = line.match(/^\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*(?::|,|$)/);
                if (km) definidos.add(km[1]);
            }
        }
    }

    for (const rel of srcs) {
        const abs = path.join(WEB_DIR, rel);
        if (!fs.existsSync(abs)) continue;
        const code = fs.readFileSync(abs, 'utf8');

        for (const m of code.matchAll(/\b(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
            definidos.add(m[1]);
        }
        for (const m of code.matchAll(/\bwindow\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)) {
            definidos.add(m[1]);
        }
        for (const m of code.matchAll(/\beel\.expose\s*\(\s*([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
            definidos.add(m[1]);
        }
        for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>/g)) {
            definidos.add(m[1]);
        }
        for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?function\b/g)) {
            definidos.add(m[1]);
        }
    }

    const htmlFiles = [path.join(WEB_DIR, 'index.html')];
    const compDir = path.join(WEB_DIR, 'componentes');
    if (fs.existsSync(compDir)) {
        walkHtml(compDir, htmlFiles);
    }

    const rotos = [];
    for (const htmlPath of htmlFiles) {
        const relHtml = path.relative(ROOT, htmlPath).replaceAll('\\', '/');
        const content = fs.readFileSync(htmlPath, 'utf8');
        const attrRegex = /\b(?:onclick|onchange|oninput|onsubmit)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
        for (const m of content.matchAll(attrRegex)) {
            const expr = (m[1] ?? m[2] ?? '').trim();
            if (!expr) continue;
            // Extraer llamadas tipo foo(...) o window.foo(...), ignorando métodos obj.foo(...) y guardas typeof fn === 'function'
            for (const cm of expr.matchAll(/(?<![.\w$])(?:window\.)?([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/g)) {
                const fnName = cm[1];
                if (JS_BUILTINS.has(fnName)) continue;
                if (new RegExp(`typeof\\s+(?:window\\.)?${fnName}\\s*===\\s*['"]function['"]`).test(expr)) continue;
                if (!definidos.has(fnName)) {
                    rotos.push(`${relHtml}: ${fnName}() en "${expr}"`);
                }
            }
        }
    }

    assert.deepEqual(
        rotos,
        [],
        `Se encontraron ${rotos.length} handlers inline rotos o huérfanos:\n  - ${rotos.join('\n  - ')}`
    );
});
