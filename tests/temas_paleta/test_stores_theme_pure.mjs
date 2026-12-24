import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const THEME_DARK_CSS_PATH = path.join(ROOT, 'web', 'css', 'core', 'theme-dark.css');
const MODALS_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'modals.css');
const CREDITOS_CSS_PATH = path.join(ROOT, 'web', 'css', 'features', 'creditos-modal.css');
const TIENDA_VOCES_MODAL_PATH = path.join(ROOT, 'web', 'src', 'components', 'tiendaVoces', 'TiendaVocesModal.tsx');
const TIENDA_VOCES_CARD_PATH = path.join(ROOT, 'web', 'src', 'components', 'tiendaVoces', 'TiendaVocesCard.tsx');
const TIENDA_OLLAMA_MODAL_PATH = path.join(ROOT, 'web', 'src', 'components', 'tiendaOllama', 'TiendaOllamaModal.tsx');
const OLLAMA_HW_BANNER_PATH = path.join(ROOT, 'web', 'src', 'components', 'tiendaOllama', 'OllamaHardwareBanner.tsx');

test('theme-dark.css has no hardcoded chromatic or cold-white store colors', () => {
    const content = fs.readFileSync(THEME_DARK_CSS_PATH, 'utf8');

    // Forbidden hardcoded chromatic colors in theme-dark.css:
    // neon green: #dcfce7, #86efac, #166534, rgba(34, 197, 94
    assert.doesNotMatch(content, /#dcfce7/i, 'theme-dark.css should not contain #dcfce7');
    assert.doesNotMatch(content, /#86efac/i, 'theme-dark.css should not contain #86efac');
    assert.doesNotMatch(content, /#166534/i, 'theme-dark.css should not contain #166534');
    assert.doesNotMatch(content, /rgba\(\s*34\s*,\s*197\s*,\s*94/i, 'theme-dark.css should not contain green rgba');

    // orange: #d97706, #f59e0b
    assert.doesNotMatch(content, /#d97706/i, 'theme-dark.css should not contain #d97706');
    assert.doesNotMatch(content, /#f59e0b/i, 'theme-dark.css should not contain #f59e0b');

    // blue/sky: #58a6ff (legacy chromatic top-border or focus), #eff6ff, #bfdbfe, #1e3a8a
    assert.doesNotMatch(content, /#eff6ff/i, 'theme-dark.css should not contain #eff6ff');
    assert.doesNotMatch(content, /#bfdbfe/i, 'theme-dark.css should not contain #bfdbfe');
    assert.doesNotMatch(content, /#1e3a8a/i, 'theme-dark.css should not contain #1e3a8a');
    assert.doesNotMatch(content, /#58a6ff/i, 'theme-dark.css should not contain chromatic #58a6ff');

    // cold white / light slate: #f8fafc in store backgrounds
    assert.doesNotMatch(content, /#f8fafc/i, 'theme-dark.css should not contain #f8fafc');

    // purple top border on store modals
    assert.doesNotMatch(content, /#7d54c4/i, 'theme-dark.css should not contain #7d54c4');
});

test('creditos-modal.css uses --ui-* tokens and removes dark-mode chromatic #d9a982 / #e5c3a6', () => {
    const content = fs.readFileSync(CREDITOS_CSS_PATH, 'utf8');

    // No chromatic warm tan in dark mode
    assert.doesNotMatch(content, /#d9a982/i, 'creditos-modal.css should not have #d9a982');
    assert.doesNotMatch(content, /#e5c3a6/i, 'creditos-modal.css should not have #e5c3a6');

    // Uses --ui-* tokens
    assert.ok(content.includes('var(--ui-card)'), 'creditos-modal.css should use var(--ui-card)');
    assert.ok(content.includes('var(--ui-ink)'), 'creditos-modal.css should use var(--ui-ink)');
});

test('modals.css uses --ui-* tokens for modal surfaces and cards without hardcoded white modal backgrounds', () => {
    const content = fs.readFileSync(MODALS_CSS_PATH, 'utf8');

    assert.ok(content.includes('var(--ui-panel)'), 'modals.css should use var(--ui-panel)');
    assert.ok(content.includes('var(--ui-card)') || content.includes('var(--ui-canvas)'), 'modals.css should use --ui-* surface tokens');
});

test('TiendaVoces and TiendaOllama components do not hardcode inline color styles', () => {
    const vocesModal = fs.readFileSync(TIENDA_VOCES_MODAL_PATH, 'utf8');
    const vocesCard = fs.readFileSync(TIENDA_VOCES_CARD_PATH, 'utf8');
    const ollamaModal = fs.readFileSync(TIENDA_OLLAMA_MODAL_PATH, 'utf8');
    const ollamaHw = fs.readFileSync(OLLAMA_HW_BANNER_PATH, 'utf8');

    // No hardcoded orange alerts in inline styles
    assert.doesNotMatch(vocesModal, /#d97706|rgba\(245,\s*158,\s*11|rgba\(217,\s*119,\s*6/i);
    assert.doesNotMatch(ollamaModal, /#d97706|rgba\(245,\s*158,\s*11|rgba\(217,\s*119,\s*6/i);

    // No hardcoded #1e293b or #ffffff in card / select styles
    assert.doesNotMatch(vocesModal, /#1e293b/i);
    assert.doesNotMatch(vocesCard, /#1e293b/i);
    assert.doesNotMatch(vocesCard, /background:\s*#fff(?:fff)?/i);
    assert.doesNotMatch(ollamaHw, /#1e293b/i);
    assert.doesNotMatch(ollamaHw, /#f8fafc/i);
});
