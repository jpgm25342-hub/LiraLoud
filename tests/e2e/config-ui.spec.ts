import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestConfigUiWindowBridge {
  asegurarModalConfigAbiertoEnTab?: (tabId: string) => void;
  cargarYRenderizarMezclasKokoroUI?: () => Promise<unknown>;
  abrirLegalExterno?: (archivo: string, forzarExterno?: boolean) => void;
  abrirTutorial?: (pasoInicial?: number) => void;
  PASOS_HERR_OCR_CONFIG?: Array<{ id: string; getTargets?: () => Element[] }>;
  misAtajos?: Record<string, string>;
  __legalCalls?: string[];
  __tutorialCalls?: number[];
}

function attachErrorListeners(page: Page): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

async function prepararAppConfigUi(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
      traduccion_motor: 'online',
      pretraducir_paginas: true,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('LiraLoud v3 — Shell completo de #modalConfig', () => {
  test('monta #modalConfig[data-v3-modal="true"] en #v3-spa-root sin HTML legado ni IDs duplicados y abre <1000ms', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page);

    const indexHtml = fs.readFileSync(path.resolve('web/index.html'), 'utf8');
    expect(indexHtml).not.toContain('data-componente="componentes/modales/configuracion-avanzada.html"');

    const modal = page.locator('#v3-spa-root > #modalConfig[data-v3-modal="true"][data-testid="modal-config"]');
    await expect(modal).toHaveCount(1);
    await expect(modal).toHaveCSS('display', 'none');

    const idsDuplicados = await page.evaluate(() => {
      const spaRoot = document.getElementById('v3-spa-root');
      if (!spaRoot) return ['NO_V3_SPA_ROOT'];
      const idsEnSpa = new Set<string>();
      spaRoot.querySelectorAll('[id]').forEach((el) => {
        if (el.id) idsEnSpa.add(el.id);
      });
      const conteoGlobal = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.id && idsEnSpa.has(el.id)) {
          conteoGlobal.set(el.id, (conteoGlobal.get(el.id) ?? 0) + 1);
        }
      });
      return [...conteoGlobal.entries()].filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(idsDuplicados).toEqual([]);

    const inicioMs = Date.now();
    await page.locator('#btn-config').click();
    await expect(modal).toHaveCSS('display', 'flex');
    expect(Date.now() - inicioMs).toBeLessThan(1000);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('navega las 5 pestañas y mantiene #tab-karaoke visible tras re-render interno', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page);

    await page.locator('#btn-config').click();
    await expect(page.locator('#modalConfig')).toBeVisible();

    for (const tabId of ['tab-atajos', 'tab-karaoke', 'tab-estilo', 'tab-rendimiento', 'tab-idioma']) {
      const btn = tabId === 'tab-idioma'
        ? page.locator('#tab-idioma-btn')
        : page.locator(`#modalConfig .tab-btn[data-tab-target="${tabId}"]`);
      await btn.click();
      await expect(btn).toHaveClass(/\bactive\b/);
      const panel = page.locator(`#${tabId}`);
      await expect(panel).toBeVisible();
      await expect(panel).toHaveClass(/\bactive\b/);
    }

    await page.locator('#modalConfig .tab-btn[data-tab-target="tab-karaoke"]').click();
    await expect(page.locator('#tab-karaoke')).toBeVisible();
    await page.evaluate(async () => {
      await ((window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp).cargarYRenderizarMezclasKokoroUI?.();
    });
    await page.locator('#sel-eq-piper-perfil').selectOption('personalizado');
    await expect(page.locator('#tab-karaoke')).toBeVisible();
    await expect(page.locator('#tab-karaoke')).toHaveCSS('display', 'block');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('ConfigFooter invoca abrirLegalExterno, Tutorial y Calibración, y cierra con Listo y .btn-cerrar-x', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp;
      win.__legalCalls = [];
      win.__tutorialCalls = [];
      win.abrirLegalExterno = (archivo: string) => { win.__legalCalls?.push(archivo); };
      win.abrirTutorial = (paso = 0) => { win.__tutorialCalls?.push(paso); };
    });

    await page.locator('#btn-config').click();
    await expect(page.locator('#modalConfig')).toBeVisible();

    await page.locator('#modalConfig .link-footer-config:has([data-i18n="lbl-credits"])').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp).__legalCalls)).toEqual(['CREDITS.txt']);

    await page.locator('#modalConfig .btn-listo-config').click();
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'none');

    await page.locator('#btn-config').click();
    await page.locator('#modalConfig .link-footer-config:has([data-i18n="btn-tutorial-open"])').click();
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'none');
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp).__tutorialCalls)).toEqual([0]);

    await page.locator('#btn-config').click();
    await page.locator('#modalConfig .btn-cerrar-x').click();
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'none');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('blindaje de Escape (dialog overlay y captura de atajo) y restauración de foco en #btn-config', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page);

    const btnConfig = page.locator('#btn-config');
    await btnConfig.focus();
    await btnConfig.click();
    await expect(page.locator('#modalConfig')).toBeVisible();

    await page.evaluate(() => document.getElementById('lira-dialog-overlay')?.classList.add('activo'));
    await page.keyboard.press('Escape');
    await expect(page.locator('#modalConfig')).toBeVisible();
    await page.evaluate(() => document.getElementById('lira-dialog-overlay')?.classList.remove('activo'));

    const btnBinder = page.locator('#listaAtajos .btn-binder[data-accion="play_pause"]');
    const textoAntes = await btnBinder.textContent();
    await btnBinder.click();
    await expect(btnBinder).toHaveClass(/\bescuchando\b/);

    await page.keyboard.press('Escape');
    await expect(btnBinder).not.toHaveClass(/\bescuchando\b/);
    await expect(btnBinder).toHaveText(textoAntes ?? 'ESPACIO');
    await expect(page.locator('#modalConfig')).toBeVisible();
    const atajoTrasEscape = await page.evaluate(
      () => ((window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp).misAtajos?.play_pause
    );
    expect(atajoTrasEscape).not.toBe('escape');

    await page.keyboard.press('Escape');
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'none');
    await expect(btnConfig).toBeFocused();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('tutorial: asegurarModalConfigAbiertoEnTab y PASOS_HERR_OCR_CONFIG (paso_11b..paso_11f) resuelven targets válidos', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page);

    const bodyTourClass = await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp).asegurarModalConfigAbiertoEnTab?.('tab-estilo');
      return document.body.classList.contains('tour-config-abierto');
    });
    expect(bodyTourClass).toBe(true);
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'flex');
    await expect(page.locator('#tab-estilo')).toHaveCSS('display', 'block');
    await expect(page.locator('#tab-estilo')).toHaveClass(/\bactive\b/);

    const targets = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigUiWindowBridge }).__liraApp;
      const modal = document.getElementById('modalConfig');
      const idsPasos = [
        'paso_11b_tab_teclado',
        'paso_11c_tab_audio',
        'paso_11d_tab_estilo',
        'paso_11e_tab_rendimiento',
        'paso_11f_tab_idioma',
      ];
      const pasos = win.PASOS_HERR_OCR_CONFIG ?? [];
      return idsPasos.map((id) => {
        const list = pasos.find((p) => p.id === id)?.getTargets?.() ?? [];
        const first = list[0] as HTMLElement | undefined;
        return { id, count: list.length, enModal: Boolean(first && modal?.contains(first)) };
      });
    });

    expect(targets).toEqual([
      { id: 'paso_11b_tab_teclado', count: 1, enModal: true },
      { id: 'paso_11c_tab_audio', count: 1, enModal: true },
      { id: 'paso_11d_tab_estilo', count: 1, enModal: true },
      { id: 'paso_11e_tab_rendimiento', count: 1, enModal: true },
      { id: 'paso_11f_tab_idioma', count: 1, enModal: true },
    ]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('preserva modo_privacidad e hidratación de ajustes al cerrar #modalConfig', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigUi(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
        traduccion_motor: 'offline',
        pretraducir_paginas: false,
      },
    });

    await page.locator('#btn-config').click();
    await page.locator('#modalConfig .tab-btn[data-tab-target="tab-rendimiento"]').click();
    await expect(page.locator('#chk-modo-privacidad')).toBeChecked();

    await page.locator('#modalConfig .btn-listo-config').click();
    await expect(page.locator('#modalConfig')).toHaveCSS('display', 'none');

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const saves = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
        const ultimo = saves[saves.length - 1]?.args[0] as Record<string, unknown> | undefined;
        return ultimo?.modo_privacidad === true;
      })
      .toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
