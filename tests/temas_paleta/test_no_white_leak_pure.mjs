import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const MENUS_OVERLAYS_CSS = path.join(ROOT, 'web', 'css', 'ui', 'menus-overlays.css');
const MODALS_CSS = path.join(ROOT, 'web', 'css', 'features', 'modals.css');

test('menus-overlays.css has no hardcoded cold-white or grayish-white background leaks', () => {
    const content = fs.readFileSync(MENUS_OVERLAYS_CSS, 'utf8');

    // Cold white or grayish-white background declarations
    assert.doesNotMatch(content, /background(?:-color)?:\s*#ffffff\b/i, 'menus-overlays.css should not have background: #ffffff');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#fff\b/i, 'menus-overlays.css should not have background: #fff');
    assert.doesNotMatch(content, /background(?:-color)?:\s*white\b/i, 'menus-overlays.css should not have background: white');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#f8f9fa\b/i, 'menus-overlays.css should not have background: #f8f9fa');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#f8fafc\b/i, 'menus-overlays.css should not have background: #f8fafc');
});

test('modals.css has no hardcoded cold-white or grayish-white background leaks', () => {
    const content = fs.readFileSync(MODALS_CSS, 'utf8');

    // Cold white or grayish-white background declarations
    assert.doesNotMatch(content, /background(?:-color)?:\s*#ffffff\b/i, 'modals.css should not have background: #ffffff');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#fff\b/i, 'modals.css should not have background: #fff');
    assert.doesNotMatch(content, /background(?:-color)?:\s*white\b/i, 'modals.css should not have background: white');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#f8f9fa\b/i, 'modals.css should not have background: #f8f9fa');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#f8fafc\b/i, 'modals.css should not have background: #f8fafc');
    assert.doesNotMatch(content, /background(?:-color)?:\s*#eff6ff\b/i, 'modals.css should not have background: #eff6ff');
});

test('menus-overlays.css uses semantic tokens for floating toolbar, selects, inputs, and previews', () => {
    const content = fs.readFileSync(MENUS_OVERLAYS_CSS, 'utf8');

    assert.match(content, /#toolbar-formato-texto\s*\{[^}]*background:\s*var\(--ui-card\)/, '#toolbar-formato-texto should use var(--ui-card)');
    assert.match(content, /\.fmt-select\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, '.fmt-select should use var(--ui-input-bg)');
    assert.match(content, /\.fmt-input-num\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, '.fmt-input-num should use var(--ui-input-bg)');
    assert.match(content, /\.modal-captura-preview-box\s*\{[^}]*background:\s*var\(--ui-card\)/, '.modal-captura-preview-box should use var(--ui-card)');
    assert.match(content, /\.modal-captura-input\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, '.modal-captura-input should use var(--ui-input-bg)');
    assert.match(content, /\.modal-ver-captura-body\s*\{[^}]*background:\s*var\(--ui-panel\)/, '.modal-ver-captura-body should use var(--ui-panel)');
});

test('modals.css uses semantic tokens for tabs, inputs, search boxes, lang selects, and preview boxes', () => {
    const content = fs.readFileSync(MODALS_CSS, 'utf8');

    assert.match(content, /\.tabs-secciones,\s*\n#lista-obras-teatro\s*\{[^}]*background:\s*var\(--ui-panel\)/, 'tabs should use var(--ui-panel)');
    assert.match(content, /\.seccion-input-group\s+input,\s*\n\.teatro-input-group\s+input\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, 'inputs should use var(--ui-input-bg)');
    assert.match(content, /#buscador-terminos,\s*\n#buscador-actores\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, 'search inputs should use var(--ui-input-bg)');
    assert.match(content, /\.ocr-lang-select\s*\{[^}]*background:\s*var\(--ui-input-bg\)/, '.ocr-lang-select should use var(--ui-input-bg)');
    assert.match(content, /\.ocr-rango-img-box\s*\{[^}]*background:\s*var\(--ui-card\)/, '.ocr-rango-img-box should use var(--ui-card)');
    assert.match(content, /\.btn-tienda-voces\s*\{[^}]*background:\s*var\(--ui-card\)/, '.btn-tienda-voces should use var(--ui-card)');
});
