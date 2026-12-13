import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestConfigEstiloBridge {
  abrirConfiguracionEnTab?: (tabId: string) => void;
  restablecerEstiloBase?: () => Promise<boolean>;
  toggleModoPrivacidad?: (activo: boolean) => boolean;
  mostrarSubtituloTraduccion?: (texto: string, origen?: string, destino?: string) => void;
  actualizarKaraokeSubtitulos?: (
    tiempoAudioActual: number,
    pAudio?: { vIdx?: number } | null,
    pIdx?: number
  ) => void;
  aplicarSubtituloEspaciado?: () => { lineHeight: string; wordGap: string };
  cerrarSubtituloTraduccion?: () => void;
  dispararPretraduccionEntorno?: () => boolean;
  limpiarCacheTraduccionFrontend?: () => Promise<boolean>;
  nivelZoomPDF?: number;
  paginaActual?: number;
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

async function prepararAppConfig(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
      tema_oscuro: false,
      traduccion_motor: 'online',
      pretraducir_paginas: true,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('LiraLoud v3 — Config Estilo, Ducking y Traducción UI', () => {
  test('Estilo: modo oscuro, zoom, margen, visibilidad y restablecerEstiloBase sin recarga', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      win.__noReloadSentinel = true;
      win.abrirConfiguracionEnTab?.('tab-estilo');
    });
    await expect(page.locator('#tab-estilo')).toBeVisible();

    await page.locator('#btn-tema-config').check();
    await expect(page.locator('body')).toHaveClass(/ui-dark-mode/);
    await expect(page.locator('#lienzo-pdf')).toHaveClass(/canvas-dark-mode/);

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.filter((c) => c.method === 'guardar_ajustes_lectura').length;
      })
      .toBeGreaterThanOrEqual(1);

    const llamadasDark = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'guardar_ajustes_lectura'
    );
    const ultimoDark = llamadasDark[llamadasDark.length - 1]?.args[0] as Record<string, unknown>;
    expect(ultimoDark?.tema_oscuro).toBe(true);
    expect(ultimoDark?.modo_privacidad).toBe(false);

    await page.locator('#rng-zoom-pdf').fill('140');
    await expect(page.locator('#val-zoom-pdf')).toHaveText('140%');
    const zoomWin = await page.evaluate(
      () => ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).nivelZoomPDF
    );
    expect(zoomWin).toBe(1.4);

    await page.locator('#rng-margen-pdf').fill('60');
    await expect(page.locator('#visor-container')).toHaveCSS('padding-left', '60px');

    await page.locator('#chk-kofi').uncheck();
    await expect(page.locator('#btn-kofi-global')).toBeHidden();

    await page.locator('#chk-hide-dicc').check();
    await expect(page.locator('#btn-dicc')).toBeHidden();

    await page.locator('#color-resaltado').fill('#ff0000');

    const resetPromise = page.evaluate(() =>
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).restablecerEstiloBase?.()
    );
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();
    expect(await resetPromise).toBe(true);

    await expect(page.locator('#color-resaltado')).toHaveValue('#ffff00');
    await expect(page.locator('#val-zoom-pdf')).toHaveText('100%');
    await expect(page.locator('#val-margen-pdf')).toHaveText('20px');
    await expect(page.locator('#val-recorte-pdf')).toHaveText('0%');
    await expect(page.locator('#visor-container')).toHaveCSS('padding-left', '20px');

    const trasReset = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      return {
        zoom: win.nivelZoomPDF,
        sentinel: win.__noReloadSentinel,
      };
    });
    expect(trasReset).toEqual({ zoom: 1, sentinel: true });

    const llamadasFinal = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'guardar_ajustes_lectura'
    );
    const ultimoReset = llamadasFinal[llamadasFinal.length - 1]?.args[0] as Record<string, unknown>;
    expect(ultimoReset?.modo_privacidad).toBe(false);
    expect(ultimoReset?.zoomPDF).toBe(100);
    expect(ultimoReset?.margenPDF).toBe(20);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Ducking: sincronización bidireccional, iconos por umbral y llamadas RPC', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await expect(page.locator('#tab-karaoke')).toBeVisible();

    await page.locator('#chk-ducking-volumen').check();
    await expect(page.locator('#panel-ducking-flotante')).toBeVisible();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'set_persistent_duck' && c.args[0] === true && Number(c.args[1]) === 20
        );
      })
      .toBe(true);

    await page.locator('#rng-ducking-nivel').fill('0');
    await expect(page.locator('#lbl-ducking-nivel')).toHaveText('0%');
    await expect(page.locator('#lbl-ducking-flotante-nivel')).toHaveText('0%');
    await expect(page.locator('#ducking-icono-mute')).toBeVisible();
    await expect(page.locator('#ducking-onda-baja')).toBeHidden();
    await expect(page.locator('#ducking-onda-media')).toBeHidden();
    await expect(page.locator('#ducking-onda-alta')).toBeHidden();

    await page.locator('#rng-ducking-nivel').fill('75');
    await expect(page.locator('#lbl-ducking-nivel')).toHaveText('75%');
    await expect(page.locator('#lbl-ducking-flotante-nivel')).toHaveText('75%');
    await expect(page.locator('#rng-ducking-flotante')).toHaveValue('75');
    await expect(page.locator('#ducking-icono-mute')).toBeHidden();
    await expect(page.locator('#ducking-onda-baja')).toBeVisible();
    await expect(page.locator('#ducking-onda-media')).toBeVisible();
    await expect(page.locator('#ducking-onda-alta')).toBeVisible();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const tieneDuck = calls.some(
          (c) =>
            c.method === 'set_persistent_duck' && c.args[0] === true && Number(c.args[1]) === 75
        );
        const tieneSave = calls.some(
          (c) =>
            c.method === 'guardar_ajustes_lectura' &&
            (c.args[0] as Record<string, unknown>)?.ducking_nivel === 75
        );
        return tieneDuck && tieneSave;
      })
      .toBe(true);

    await page.locator('#chk-ducking-volumen').uncheck();
    await expect(page.locator('#panel-ducking-flotante')).toBeHidden();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Traducción UI: menú, subtítulos anti-XSS, karaoke, espaciado y limpieza de caché', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page, { limpiar_cache_traducciones: true });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-karaoke');
    });

    await page.locator('#chk-traduccion-activa').check();
    await expect(page.locator('#panel-ajustes-traduccion')).toBeVisible();

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      win.mostrarSubtituloTraduccion?.('<img src=x onerror=alert(1)> Hola mundo', 'en', 'es');
    });

    const flotante = page.locator('#subtitulo-traduccion-flotante');
    const cuerpo = page.locator('#subtitulo-texto-traducido');
    await expect(flotante).toBeVisible();
    await expect(cuerpo.locator('img')).toHaveCount(0);
    await expect(cuerpo.locator('.sub-palabra')).toHaveCount(5);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).actualizarKaraokeSubtitulos?.(0, null, 2);
    });
    await expect(cuerpo.locator('.sub-palabra.sub-leida')).toHaveCount(2);
    await expect(cuerpo.locator('.sub-palabra.sub-activa')).toHaveCount(1);

    await page.locator('#modalConfig .tab-btn[data-tab-target="tab-estilo"]').click();
    await expect(page.locator('#tab-estilo')).toBeVisible();

    await page.locator('#rng-sub-lineheight').fill('16');
    await page.locator('#rng-sub-wordgap').fill('6');
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).aplicarSubtituloEspaciado?.();
    });
    await expect(page.locator('#val-sub-lineheight')).toHaveText('1.6');
    await expect(page.locator('#val-sub-wordgap')).toHaveText('6px');

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).cerrarSubtituloTraduccion?.();
    });
    await expect(flotante).toBeHidden();

    const cleanPromise = page.evaluate(() =>
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).limpiarCacheTraduccionFrontend?.()
    );
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();
    expect(await cleanPromise).toBe(true);

    const llamadasCache = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'limpiar_cache_traducciones'
    );
    expect(llamadasCache.length).toBeGreaterThanOrEqual(1);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Privacidad estricta bloquea dispararPretraduccionEntorno y permite tras desactivarla', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
        traduccion_activa: true,
        pretraducir_paginas: true,
      },
    });

    const bloqueado = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      win.paginaActual = 2;
      return win.dispararPretraduccionEntorno?.();
    });
    expect(bloqueado).toBe(false);

    const llamadasBloq = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'pretraducir_bloque_paginas'
    );
    expect(llamadasBloq).toHaveLength(0);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-karaoke');
      win.toggleModoPrivacidad?.(false);
    });
    await page.locator('#chk-traduccion-activa').check();
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp).abrirConfiguracionEnTab?.('tab-rendimiento');
    });
    await page.locator('#chk-pretraducir-paginas').check();

    const permitido = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigEstiloBridge }).__liraApp;
      win.paginaActual = 2;
      return win.dispararPretraduccionEntorno?.();
    });
    expect(permitido).toBe(true);

    const llamadasPerm = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'pretraducir_bloque_paginas'
    );
    expect(llamadasPerm.length).toBeGreaterThanOrEqual(1);
    const ultima = llamadasPerm[llamadasPerm.length - 1];
    expect(ultima.args[0]).toBe(2);
    expect(ultima.args[4]).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
