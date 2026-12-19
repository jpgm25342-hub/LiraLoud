import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const TOOLBAR_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'toolbar-sidebar.css');
const ZEN_CSS_PATH = path.join(ROOT, 'web', 'css', 'ui', 'zen-mode.css');
const SIDEBAR_TSX_PATH = path.join(ROOT, 'web', 'src', 'components', 'shell', 'SidebarIzquierda.tsx');
const ZEN_MENU_TSX_PATH = path.join(ROOT, 'web', 'src', 'components', 'zenPaneles', 'ZenMenuDesplegables.tsx');
const ZEN_VOZ_TSX_PATH = path.join(ROOT, 'web', 'src', 'components', 'zenPaneles', 'ZenPanelVoz.tsx');

test('toolbar-sidebar.css eliminates hardcoded blues, neon greens, yellows, and cold whites on panels/buttons', () => {
  const content = fs.readFileSync(TOOLBAR_CSS_PATH, 'utf8');

  // Hardcoded blues
  const prohibitedBlues = ['#3498db', '#2980b9', '#2c8ac7', '#3fa1df', '#eaf4fb', '#2475a8', '#658cb2', '#4a6a8a'];
  for (const blue of prohibitedBlues) {
    assert.ok(!content.toLowerCase().includes(blue.toLowerCase()), `toolbar-sidebar.css must not contain blue ${blue}`);
  }

  // Neon green / yellow
  const prohibitedChroma = ['#10b981', '#059669', '#f1c40f', '#fef08a'];
  for (const chroma of prohibitedChroma) {
    assert.ok(!content.toLowerCase().includes(chroma.toLowerCase()), `toolbar-sidebar.css must not contain ${chroma}`);
  }

  // Cold white panels/buttons (background: #ffffff or background-color: #ffffff or #fff)
  // Should consume var(--ui-panel), var(--ui-card), var(--ui-elevated), var(--ui-input-bg)
  assert.doesNotMatch(
    content,
    /(?:background|background-color):\s*(?:#ffffff|#fff)\b/i,
    'toolbar-sidebar.css must not use hardcoded #ffffff or #fff background on panels/buttons'
  );

  // Must consume core semantic tokens
  assert.ok(content.includes('var(--ui-panel)'), 'toolbar-sidebar.css must use var(--ui-panel)');
  assert.ok(content.includes('var(--ui-hover-bg)'), 'toolbar-sidebar.css must use var(--ui-hover-bg)');
  assert.ok(content.includes('var(--ui-active-bg)'), 'toolbar-sidebar.css must use var(--ui-active-bg)');
});

test('zen-mode.css eliminates hardcoded blue, slate background, and cold white panel/button backgrounds', () => {
  const content = fs.readFileSync(ZEN_CSS_PATH, 'utf8');

  assert.ok(!content.includes('#3498db'), 'zen-mode.css must not contain #3498db');
  assert.ok(!content.includes('#2980b9'), 'zen-mode.css must not contain #2980b9');
  assert.ok(!content.includes('rgba(44, 62, 80,'), 'zen-mode.css must not contain rgba(44, 62, 80,');
  assert.doesNotMatch(
    content,
    /(?:background|background-color):\s*#1e293b\b/i,
    'zen-mode.css must not use hardcoded #1e293b background'
  );

  // Must consume var(--ui-*) tokens
  assert.ok(content.includes('var(--ui-panel)'), 'zen-mode.css must use var(--ui-panel)');
  assert.ok(content.includes('var(--ui-hover-bg)'), 'zen-mode.css must use var(--ui-hover-bg)');
});

test('SidebarIzquierda.tsx eliminates hardcoded color inline styles', () => {
  const content = fs.readFileSync(SIDEBAR_TSX_PATH, 'utf8');

  const prohibitedColors = [
    '#2980b9', '#e67e22', '#6c5ce7', '#4834d4',
    '#7f8c8d', '#34495e', '#bdc3c7', '#334155'
  ];

  for (const color of prohibitedColors) {
    assert.ok(!content.toLowerCase().includes(color.toLowerCase()), `SidebarIzquierda.tsx must not contain ${color}`);
  }

  // Must use semantic tokens
  assert.ok(content.includes('var(--ui-mode-teatro)'), 'SidebarIzquierda.tsx must use var(--ui-mode-teatro)');
  assert.ok(content.includes('var(--ui-mode-ia)'), 'SidebarIzquierda.tsx must use var(--ui-mode-ia)');
});

test('ZenMenuDesplegables.tsx eliminates JS onMouseEnter/onMouseLeave color mutations and hardcoded button colors', () => {
  const content = fs.readFileSync(ZEN_MENU_TSX_PATH, 'utf8');

  assert.ok(!content.includes('#dfe6e9'), 'ZenMenuDesplegables.tsx must not contain #dfe6e9');
  assert.ok(!content.includes('#f1f2f6'), 'ZenMenuDesplegables.tsx must not contain #f1f2f6');
  assert.ok(!content.includes('onMouseEnter'), 'ZenMenuDesplegables.tsx must not use inline onMouseEnter hover handlers');
  assert.ok(!content.includes('onMouseLeave'), 'ZenMenuDesplegables.tsx must not use inline onMouseLeave hover handlers');
});

test('ZenPanelVoz.tsx eliminates hardcoded blue color inline styles', () => {
  const content = fs.readFileSync(ZEN_VOZ_TSX_PATH, 'utf8');

  assert.ok(!content.includes('#2980b9'), 'ZenPanelVoz.tsx must not contain #2980b9');
  assert.ok(!content.includes('#34495e'), 'ZenPanelVoz.tsx must not contain #34495e');
});
