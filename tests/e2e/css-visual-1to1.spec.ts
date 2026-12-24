import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  installEelMock,
} from './mocks/eelMock';

const MODE = (process.env.CSS_SNAPSHOT_MODE || '').toLowerCase();
const SNAP_DIR =
  process.env.CSS_SNAPSHOT_DIR ||
  path.resolve('C:/Users/PC/.gemini/antigravity-cli/brain/85b180f8-5fb4-43e9-a53e-0cbfecbce8ac/scratch/css_baseline');

const PROPS = [
  'color',
  'backgroundColor',
  'borderTopColor',
  'boxShadow',
  'zIndex',
  'display',
  'opacity',
  'overflow',
  'padding',
  'borderRadius',
  'cursor',
  'fill',
  'stroke',
];

async function captureStyleSignature(page: Page, selectors: string[]): Promise<Record<string, Record<string, string>>> {
  return page.evaluate(
    ({ sels, props }) => {
      const out: Record<string, Record<string, string>> = {};
      for (const sel of sels) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const cs = window.getComputedStyle(el);
        const rec: Record<string, string> = {};
        for (const p of props) {
          rec[p] = cs[p as keyof CSSStyleDeclaration] as string;
        }
        out[sel] = rec;
      }
      return out;
    },
    { sels: selectors, props: PROPS }
  );
}

async function checkOrSaveView(
  page: Page,
  name: string,
  selectors: string[]
): Promise<void> {
  fs.mkdirSync(SNAP_DIR, { recursive: true });
  const pngPath = path.join(SNAP_DIR, `${name}.png`);
  const jsonPath = path.join(SNAP_DIR, `${name}.styles.json`);

  const pngBuf = await page.screenshot({ animations: 'disabled' });
  const styles = await captureStyleSignature(page, selectors);

  if (MODE === 'capture') {
    fs.writeFileSync(pngPath, pngBuf);
    fs.writeFileSync(jsonPath, JSON.stringify(styles, null, 2), 'utf8');
    return;
  }

  // Compare mode: 1:1 computed styles + 1:1 pixel match
  const expectedStyles = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const styleDiffs: string[] = [];
  for (const sel of Object.keys(expectedStyles)) {
    const exp = expectedStyles[sel];
    const act = styles[sel];
    if (!act) {
      styleDiffs.push(`Missing element: ${sel}`);
      continue;
    }
    for (const prop of Object.keys(exp)) {
      if (exp[prop] !== act[prop]) {
        styleDiffs.push(`${sel} -> ${prop}: expected "${exp[prop]}" got "${act[prop]}"`);
      }
    }
  }
  expect(styleDiffs, `Computed style drift in ${name}:\n${styleDiffs.join('\n')}`).toEqual([]);

  const expectedPng = fs.readFileSync(pngPath);
  const afterPath = path.join(SNAP_DIR, `${name}.after.png`);
  if (!pngBuf.equals(expectedPng)) {
    fs.writeFileSync(afterPath, pngBuf);
  }
  expect(
    pngBuf.equals(expectedPng),
    `Pixel diff detected in ${name} (saved ${afterPath} vs ${pngPath})`
  ).toBe(true);
}

test.describe('CSS 1:1 visual & computed-style verification', () => {
  test.skip(MODE !== 'capture' && MODE !== 'compare', 'Set CSS_SNAPSHOT_MODE=capture|compare to run 1:1 visual verification');

  for (const theme of ['cafe', 'oscuro'] as const) {
    test(`1:1 visual parity in theme=${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await installEelMock(page, {
        cargar_ajustes_lectura: {
          ...DEFAULT_MOCK_AJUSTES,
          idioma_ui: 'es',
          tema: theme,
        },
        cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
      });

      await page.goto('/');
      await page.locator('#pantalla-carga').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(200);
      await page.evaluate((t) => {
        document.documentElement.setAttribute('data-theme', t);
      }, theme);
      await page.waitForTimeout(150);

      // 1. Main workspace / Lanzador
      await checkOrSaveView(page, `01-lanzador-${theme}`, [
        'body',
        '.barra-superior',
        '.lanzador-card',
        '.btn-lanzador-primario',
      ]);

      // 2. Config modal -> Audio
      await page.evaluate(() => {
        const w = window as unknown as { abrirConfiguracionEnTab?: (tab: string) => void };
        w.abrirConfiguracionEnTab?.('audio');
      });
      await page.waitForTimeout(200);
      await checkOrSaveView(page, `02-config-audio-${theme}`, [
        '.config-modal-shell',
        '.config-tab-btn.active',
        '.config-card',
        '.config-section-title',
      ]);

      // 3. Config modal -> Idioma
      await page.evaluate(() => {
        const w = window as unknown as { abrirConfiguracionEnTab?: (tab: string) => void };
        w.abrirConfiguracionEnTab?.('idioma');
      });
      await page.waitForTimeout(200);
      await checkOrSaveView(page, `03-config-idioma-${theme}`, [
        '.config-modal-shell',
        '.config-tab-btn.active',
        '.idioma-selector-card',
        '.idioma-dropdown-trigger',
      ]);
    });
  }
});
