import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const MENUS_OVERLAYS_CSS = path.join(ROOT, 'web', 'css', 'ui', 'menus-overlays.css');
const CARD_TSX = path.join(ROOT, 'web', 'src', 'components', 'tiendaVoces', 'TiendaVocesCard.tsx');
const MODAL_TSX = path.join(ROOT, 'web', 'src', 'components', 'tiendaVoces', 'TiendaVocesModal.tsx');
const TOKEN_TSX = path.join(ROOT, 'web', 'src', 'components', 'tiendaVoces', 'TiendaVocesTokenPanel.tsx');

const TIENDA_BUTTON_CLASSES = [
  '.btn-tienda-ayuda',
  '.btn-tienda-descargar',
  '.btn-tienda-eliminar',
  '.btn-tienda-pausar',
  '.btn-tienda-cancelar',
  '.btn-tienda-hf-link',
  '.btn-tienda-token',
  '.btn-tienda-voces'
];

test('menus-overlays.css defines all Tienda de Voces buttons using exclusively var(--ui-*) tokens and global hover', () => {
  const content = fs.readFileSync(MENUS_OVERLAYS_CSS, 'utf8');

  for (const cls of TIENDA_BUTTON_CLASSES) {
    assert.ok(
      content.includes(cls),
      `menus-overlays.css must include definition for ${cls}`
    );
  }

  // Tienda button section in menus-overlays.css
  const startIdx = content.indexOf('/* ===== BOTONES TIENDA DE VOCES ===== */');
  assert.ok(startIdx !== -1, 'menus-overlays.css must have Tienda de Voces section');
  const endIdx = content.indexOf('/* ==========================================================================\n   MODALES DE CAPTURA', startIdx) !== -1
    ? content.indexOf('/* ==========================================================================\n   MODALES DE CAPTURA', startIdx)
    : content.indexOf('/* ==========================================================================\r\n   MODALES DE CAPTURA', startIdx);
  assert.ok(endIdx !== -1, 'menus-overlays.css must terminate Tienda section before Modales de Captura');
  const tiendaSection = content.slice(startIdx, endIdx);

  // Check no forbidden chromatic / cold-white hexes in tienda buttons section
  const forbiddenHexes = [
    /#27ae60/i, /#22c55e/i, /#e74c3c/i, /#ef4444/i, /#3498db/i, /#2980b9/i,
    /#6c5ce7/i, /#7d54c4/i, /#f59e0b/i, /#d97706/i, /#fcd34d/i, /#fde68a/i,
    /#fef3c7/i, /#86efac/i, /#dcfce7/i, /#bbf7d0/i, /#4ade80/i, /#166534/i,
    /#fee2e2/i, /#fecaca/i, /#f87171/i, /#b91c1c/i, /#f8fafc/i, /#cbd5e1/i,
    /#334155/i, /#475569/i, /#92400e/i, /#ffffff/i, /#fff\b/i
  ];

  for (const regex of forbiddenHexes) {
    assert.doesNotMatch(
      tiendaSection,
      regex,
      `menus-overlays.css tienda section must not contain hardcoded chromatic or cold-white hex matching ${regex}`
    );
  }

  // Check all button hover rules have background: var(--ui-hover-bg) and color: var(--ui-hover-ink)
  for (const cls of TIENDA_BUTTON_CLASSES) {
    const hoverRegex = new RegExp(`${cls.replace('.', '\\.')}:hover[^\\{]*\\{([^\\}]+)\\}`, 'g');
    const match = hoverRegex.exec(content);
    assert.ok(match, `menus-overlays.css must contain explicit :hover rule for ${cls}`);
    const body = match[1];
    assert.ok(
      body.includes('var(--ui-hover-bg)'),
      `${cls}:hover must use background: var(--ui-hover-bg)`
    );
    assert.ok(
      body.includes('var(--ui-hover-ink)'),
      `${cls}:hover must use color: var(--ui-hover-ink)`
    );
  }

  // Check no redundant body.ui-dark-mode rules for Tienda buttons
  assert.doesNotMatch(
    tiendaSection,
    /body\.ui-dark-mode\s+\.btn-tienda/i,
    'menus-overlays.css should not have redundant body.ui-dark-mode .btn-tienda-* rules when handled by var(--ui-*)'
  );
});

test('TiendaVoces components contain ZERO hardcoded chromatic or cold-white button/input/icon colors', () => {
  const cardContent = fs.readFileSync(CARD_TSX, 'utf8');
  const modalContent = fs.readFileSync(MODAL_TSX, 'utf8');
  const tokenContent = fs.readFileSync(TOKEN_TSX, 'utf8');

  const forbiddenColors = [
    '#27ae60', '#22c55e', '#e74c3c', '#ef4444', '#3498db', '#2980b9',
    '#6c5ce7', '#7d54c4', '#f59e0b', '#d97706', '#ffffff', '#fff',
    '#1e293b', '#64748b'
  ];

  for (const color of forbiddenColors) {
    const regex = new RegExp(`(?:"|'|\\b)${color}(?:\\b|"|')`, 'i');
    assert.doesNotMatch(cardContent, regex, `TiendaVocesCard.tsx should not contain ${color}`);
    assert.doesNotMatch(modalContent, regex, `TiendaVocesModal.tsx should not contain ${color}`);
    assert.doesNotMatch(tokenContent, regex, `TiendaVocesTokenPanel.tsx should not contain ${color}`);
  }
});
