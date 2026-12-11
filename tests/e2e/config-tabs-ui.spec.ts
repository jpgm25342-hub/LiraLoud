import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestConfigTabsBridge {
  abrirConfiguracionEnTab?: (tabId: string) => void;
  __noReloadSentinel?: boolean;
}

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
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

async function prepararAppConfigTabs(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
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

test.describe('LiraLoud v3 — Pestañas Preact de Configuración Avanzada', () => {
  test('monta los 5 [data-v3-tab] en #modalConfig sin IDs duplicados', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigTabs(page);

    for (const tabAttr of ['atajos', 'audio', 'estilo', 'rendimiento', 'idioma']) {
      await expect(page.locator(`#modalConfig [data-v3-tab="${tabAttr}"]`)).toHaveCount(1);
    }

    const idsDuplicados = await page.evaluate(() => {
      const modal = document.getElementById('modalConfig');
      if (!modal) return ['NO_MODAL'];
      const conteo = new Map<string, number>();
      modal.querySelectorAll('[id]').forEach((el) => {
        if (!el.id) return;
        conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1);
      });
      return [...conteo.entries()]
        .filter(([, count]) => count > 1)
        .map(([id]) => id);
    });

    expect(idsDuplicados).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Audio: EQ personalizado, segmentación manual anti-TextNode y restablecerAudioBase sin recarga', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigTabs(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
        velocidad: 1.5,
        tono: 1.2,
        pausa: 500,
        volumen: 70,
      },
    });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp;
      win.__noReloadSentinel = true;
      win.abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await expect(page.locator('#tab-karaoke')).toBeVisible();

    await expect(page.locator('#panel-eq-piper-personalizado')).toBeHidden();
    await page.locator('#sel-eq-piper-perfil').selectOption('personalizado');
    await expect(page.locator('#panel-eq-piper-personalizado')).toBeVisible();

    await page.locator('#rng-eq-piper-graves').fill('4');
    await expect(page.locator('#lbl-eq-piper-graves-val')).toHaveText('+4 dB');
    await page.locator('#rng-eq-piper-graves').fill('-3');
    await expect(page.locator('#lbl-eq-piper-graves-val')).toHaveText('-3 dB');

    await expect(page.locator('#panel-segmentacion-manual')).toBeHidden();
    await page.locator('#chk-usar-bloques').uncheck();
    await expect(page.locator('#panel-segmentacion-manual')).toBeVisible();

    await page.locator('#rng-sensibilidad-salto').fill('1.4');
    await expect(page.locator('#lbl-sensibilidad')).toHaveText('1.4');
    await page.locator('#rng-sensibilidad-salto').fill('0.8');
    await expect(page.locator('#lbl-sensibilidad')).toHaveText('0.8');

    await page.locator('#tab-karaoke .btn-reset-sector').click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const saves = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
        const ultimo = saves[saves.length - 1]?.args[0] as Record<string, unknown> | undefined;
        return ultimo?.velocidad === 1.0 && ultimo?.pausa === 300 && ultimo?.volumen === 100;
      })
      .toBe(true);

    const calls = await getEelMockCalls(page);
    const saves = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
    const ultimoReset = saves[saves.length - 1]?.args[0] as Record<string, unknown>;
    expect(ultimoReset.modo_privacidad).toBe(true);
    expect(ultimoReset.tono).toBe(1.0);

    const sentinel = await page.evaluate(
      () => ((window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp).__noReloadSentinel
    );
    expect(sentinel).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Rendimiento e Idioma: pretraducción, privacidad estricta y persistencia de radio-idioma', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigTabs(page);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-rendimiento');
    });
    await expect(page.locator('#tab-rendimiento')).toBeVisible();

    await expect(page.locator('#panel-precarga-hojas')).toBeVisible();
    await page.locator('#chk-pretraducir-paginas').uncheck();
    await expect(page.locator('#panel-precarga-hojas')).toBeHidden();
    await page.locator('#chk-pretraducir-paginas').check();
    await expect(page.locator('#panel-precarga-hojas')).toBeVisible();

    await page.locator('#chk-modo-privacidad').check();
    await expect(page.locator('#panel-precarga-hojas')).toBeHidden();
    await expect(page.locator('#sel-traduccion-motor')).toHaveValue('offline');

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-idioma');
    });
    await expect(page.locator('#tab-idioma')).toBeVisible();

    await page.locator('#tab-idioma input[name="radio-idioma"][value="fr"]').check();
    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'guardar_ajustes_lectura' &&
            (c.args[0] as Record<string, unknown>)?.idioma_ui === 'fr'
        );
      })
      .toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Teclado y Estilo: 17 filas en #listaAtajos y actualizaciones sucesivas en padding/wordgap', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfigTabs(page);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-atajos');
    });
    await expect(page.locator('#listaAtajos[data-v3-atajos="true"] .atajo-row')).toHaveCount(17);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigTabsBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-estilo');
    });
    await expect(page.locator('#tab-estilo')).toBeVisible();

    await page.locator('#rng-pad-karaoke').fill('5');
    await expect(page.locator('#val-pad-karaoke')).toHaveText('5px');
    await page.locator('#rng-pad-karaoke').fill('8');
    await expect(page.locator('#val-pad-karaoke')).toHaveText('8px');

    await page.locator('#rng-sub-wordgap').fill('4');
    await expect(page.locator('#val-sub-wordgap')).toHaveText('4px');
    await page.locator('#rng-sub-wordgap').fill('9');
    await expect(page.locator('#val-sub-wordgap')).toHaveText('9px');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
