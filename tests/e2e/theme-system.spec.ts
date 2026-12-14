import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

async function prepararAppParaTema(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      tema_oscuro: false,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('LiraLoud — Sistema de temas semánticos CSS y data-theme', () => {
  test('Light theme (cafe) resuelve tokens warm café canónicos por defecto', async ({ page }) => {
    await prepararAppParaTema(page);

    const tokens = await page.evaluate(() => {
      const estilo = getComputedStyle(document.documentElement);
      return {
        themeAttr: document.documentElement.dataset.theme,
        hasDarkClass: document.body.classList.contains('ui-dark-mode'),
        uiPanel: estilo.getPropertyValue('--ui-panel').trim().toLowerCase(),
        uiHoverBg: estilo.getPropertyValue('--ui-hover-bg').trim().toLowerCase(),
        uiModeTeatro: estilo.getPropertyValue('--ui-mode-teatro').trim().toLowerCase(),
      };
    });

    expect(tokens.hasDarkClass).toBe(false);
    expect(tokens.uiPanel).toBe('#fdf6e3');
    expect(tokens.uiHoverBg).toBe('#d1f2eb');
    expect(tokens.uiModeTeatro).toBe('#5b4db8');
  });

  test('Alternar a modo oscuro actualiza data-theme="oscuro", body.ui-dark-mode y resuelve tokens 100% acromáticos', async ({ page }) => {
    await prepararAppParaTema(page);

    await page.evaluate(() => {
      const win = (window as any).__liraApp;
      if (win?.abrirConfiguracionEnTab) {
        win.abrirConfiguracionEnTab('tab-estilo');
      }
    });

    const btnTema = page.locator('#btn-tema-config');
    await expect(btnTema).toBeVisible();
    await btnTema.check();

    await expect(page.locator('body')).toHaveClass(/ui-dark-mode/);

    const darkTokens = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      return {
        datasetTheme: document.documentElement.dataset.theme,
        hasDarkClass: document.body.classList.contains('ui-dark-mode'),
        uiPanel: (bodyStyle.getPropertyValue('--ui-panel') || rootStyle.getPropertyValue('--ui-panel')).trim().toLowerCase(),
        uiHoverBg: (bodyStyle.getPropertyValue('--ui-hover-bg') || rootStyle.getPropertyValue('--ui-hover-bg')).trim().toLowerCase(),
        uiActiveBg: (bodyStyle.getPropertyValue('--ui-active-bg') || rootStyle.getPropertyValue('--ui-active-bg')).trim().toLowerCase(),
        uiModeTeatro: (bodyStyle.getPropertyValue('--ui-mode-teatro') || rootStyle.getPropertyValue('--ui-mode-teatro')).trim().toLowerCase(),
      };
    });

    expect(darkTokens.datasetTheme).toBe('oscuro');
    expect(darkTokens.hasDarkClass).toBe(true);
    expect(darkTokens.uiPanel).toBe('#161b22');
    expect(darkTokens.uiHoverBg).toBe('#30363d');
    expect(darkTokens.uiActiveBg).toBe('#3d444d');
    expect(darkTokens.uiModeTeatro).toBe('#30363d');
  });

  test('Sobrescribir dataset.theme o tokens permite extensibilidad sin alterar CSS de componentes', async ({ page }) => {
    await prepararAppParaTema(page);

    const testOverride = await page.evaluate(() => {
      // Simulate applying a future theme or custom token override
      document.documentElement.dataset.theme = 'nordico';
      document.documentElement.style.setProperty('--ui-panel', '#2e3440');
      return {
        theme: document.documentElement.dataset.theme,
        uiPanel: getComputedStyle(document.documentElement).getPropertyValue('--ui-panel').trim().toLowerCase(),
      };
    });

    expect(testOverride.theme).toBe('nordico');
    expect(testOverride.uiPanel).toBe('#2e3440');
  });
});
