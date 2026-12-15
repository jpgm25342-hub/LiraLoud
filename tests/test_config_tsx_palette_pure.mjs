import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const TARGET_FILES = [
  'web/src/components/config/ConfigAudioLecturaTradCard.tsx',
  'web/src/components/config/ConfigRendimientoTab.tsx',
  'web/src/components/config/ConfigPocketCloneCard.tsx',
  'web/src/components/config/ConfigEstiloTemaZenCard.tsx',
  'web/src/components/config/ConfigAudioEqCard.tsx',
  'web/src/components/config/configTraduccionStore.ts',
  'web/src/components/config/configDuckingStore.ts',
];

const PROHIBITED_HEX_PATTERNS = [
  { name: '#e74c3c', regex: /#e74c3c/i },
  { name: '#27ae60', regex: /#27ae60/i },
  { name: '#e67e22', regex: /#e67e22/i },
  { name: '#34495e', regex: /#34495e/i },
  { name: '#7f8c8d', regex: /#7f8c8d/i },
  { name: '#576574', regex: /#576574/i },
  { name: '#2c3e50', regex: /#2c3e50/i },
  { name: '#5c5a56', regex: /#5c5a56/i },
  { name: '#d3cec2', regex: /#d3cec2/i },
  { name: '#ffffff', regex: /#ffffff/i },
  { name: '#3498db', regex: /#3498db/i },
  { name: '#2980b9', regex: /#2980b9/i },
  { name: '#f39c12', regex: /#f39c12/i },
];

test('Config TSX & Store files must not contain prohibited hardcoded hex colors', () => {
  const violations = [];

  for (const file of TARGET_FILES) {
    const content = readFileSync(file, 'utf-8');
    const lines = content.split('\n');

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;

      for (const { name, regex } of PROHIBITED_HEX_PATTERNS) {
        if (regex.test(line)) {
          violations.push(`${file}:${idx + 1}: ${line.trim()} (matched ${name})`);
        }
      }
    });
  }

  assert.equal(
    violations.length,
    0,
    `Found hardcoded hex color violations in config TSX/Store files:\n${violations.join('\n')}`
  );
});

test('Target files inline styles must use semantic var(--ui-*) tokens for theme consistency', () => {
  let totalTokens = 0;
  for (const file of TARGET_FILES) {
    const content = readFileSync(file, 'utf-8');
    const tokenMatches = content.match(/var\(--ui-[a-z0-9-]+\)/g);
    assert.ok(
      tokenMatches && tokenMatches.length > 0,
      `${file} should use semantic var(--ui-*) tokens`
    );
    totalTokens += tokenMatches.length;
  }
  assert.ok(
    totalTokens >= 15,
    `Expected at least 15 var(--ui-*) tokens across target files, got ${totalTokens}`
  );
});
