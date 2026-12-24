import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const CSS_ROOT = path.join(ROOT, 'web', 'css');

/**
 * Per-file !important ratchet baseline.
 * Goal: drive every entry down to 0 across CSS cleanup waves and remove it from this map.
 * Any CSS file NOT listed here has a strict budget of 0 !important declarations.
 */
const IMPORTANT_BUDGET_BY_FILE = {
  // WCAG prefers-reduced-motion global reset only (4 declarations)
  'web/css/01-core/variables.css': 4,
};

const MAX_TOTAL_IMPORTANT = Object.values(IMPORTANT_BUDGET_BY_FILE).reduce((a, b) => a + b, 0);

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

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

test('No CSS file introduces new !important declarations beyond its ratchet budget', () => {
  const files = walkCss(CSS_ROOT);
  const violations = [];
  let total = 0;

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const clean = stripComments(fs.readFileSync(file, 'utf8'));
    const count = (clean.match(/!important\b/gi) || []).length;
    total += count;
    const maxAllowed = IMPORTANT_BUDGET_BY_FILE[rel] ?? 0;
    if (count > maxAllowed) {
      violations.push(`${rel}: ${count} !important (max allowed: ${maxAllowed})`);
    }
  }

  assert.equal(
    violations.length,
    0,
    `New !important declarations detected (use @layer or cleaner specificity instead):\n${violations.join('\n')}`
  );
  assert.ok(
    total <= MAX_TOTAL_IMPORTANT,
    `Total !important count ${total} exceeds global ratchet ceiling ${MAX_TOTAL_IMPORTANT}`
  );
});

test('Every file in IMPORTANT_BUDGET_BY_FILE exists and has a positive budget', () => {
  for (const [rel, budget] of Object.entries(IMPORTANT_BUDGET_BY_FILE)) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Stale entry in IMPORTANT_BUDGET_BY_FILE: ${rel}`);
    assert.ok(budget > 0, `Remove ${rel} from IMPORTANT_BUDGET_BY_FILE once its budget reaches 0`);
  }
});
