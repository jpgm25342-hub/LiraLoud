import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestConfigWindowBridge {
  abrirConfiguracion?: () => void;
  cerrarConfiguracion?: () => void;
  cambiarTabConfig?: (event: Event | null, tabId: string) => void;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  toggleModoPrivacidad?: (activo: boolean) => boolean;
  establecerPrecargaHojas?: (valor: number | string) => number;
  cambiarProveedorIA?: (proveedor?: string, persistir?: boolean) => boolean;
  getCurrentLanguage?: () => string;
  modoPrivacidadEstricta?: boolean;
  precargaHojas?: number;
  misAtajos?: Record<string, string>;
  configProveedores?: { proveedorActivo?: string };
  __noReloadSentinel?: boolean;
}

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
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
      traduccion_motor: 'online',
      pretraducir_paginas: true,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });
}

test.describe('LiraLoud v3 — Config Base (Privacidad, Rendimiento, Idioma y Atajos)', () => {
  test('abre #modalConfig en <1000ms, navega las 5 pestañas y cierra con cerrarConfiguracion y Escape', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    const inicioMs = Date.now();
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracion?.();
    });

    const modal = page.locator('#modalConfig');
    await expect(modal).toBeVisible();
    expect(Date.now() - inicioMs).toBeLessThan(1000);

    const tabs = [
      'tab-atajos',
      'tab-karaoke',
      'tab-estilo',
      'tab-rendimiento',
      'tab-idioma',
    ];
    for (const tabId of tabs) {
      await page.locator(`#modalConfig .tab-btn[data-tab-target="${tabId}"]`).click();
      await expect(page.locator(`#${tabId}`)).toBeVisible();
    }

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.cerrarConfiguracion?.();
    });
    await expect(modal).toBeHidden();

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-rendimiento');
    });
    await expect(modal).toBeVisible();
    await expect(page.locator('#tab-rendimiento')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Modo Privacidad Estricta fuerza offline/ollama, bloquea opciones de red y permite restaurarlas al desactivar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.cambiarProveedorIA?.('gemini', false);
      win.abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await page.locator('#chk-traduccion-activa').check();
    await page.locator('#sel-traduccion-motor').selectOption('online');

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-rendimiento');
    });

    const llamadasPrivAntes = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'establecer_modo_privacidad'
    ).length;

    const chkPriv = page.locator('#chk-modo-privacidad');
    await chkPriv.check();

    await expect(page.locator('#sel-traduccion-motor')).toHaveValue('offline');
    await expect(page.locator('#chk-pretraducir-paginas')).not.toBeChecked();
    await expect(page.locator('#panel-precarga-hojas')).toBeHidden();

    const estadoPriv = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      return {
        modoPriv: win.modoPrivacidadEstricta,
        provIA: win.configProveedores?.proveedorActivo,
      };
    });
    expect(estadoPriv.modoPriv).toBe(true);
    expect(estadoPriv.provIA).toBe('ollama');

    // Intento bloqueado de activar pre-traducción en background
    await page.locator('#chk-pretraducir-paginas').click();
    await expect(page.locator('#chk-pretraducir-paginas')).not.toBeChecked();
    await expect(page.locator('#panel-precarga-hojas')).toBeHidden();

    // Intento bloqueado de seleccionar motor online
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await page.locator('#sel-traduccion-motor').selectOption('online');
    await expect(page.locator('#sel-traduccion-motor')).toHaveValue('offline');

    // Desactivar privacidad habilita pre-traducción y ajuste de precarga de hojas (0..5)
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-rendimiento');
    });
    await chkPriv.uncheck();

    await page.locator('#chk-pretraducir-paginas').check();
    await expect(page.locator('#chk-pretraducir-paginas')).toBeChecked();
    await expect(page.locator('#panel-precarga-hojas')).toBeVisible();

    const clampeos = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      const alto = win.establecerPrecargaHojas?.(9);
      const bajo = win.establecerPrecargaHojas?.(-3);
      const medio = win.establecerPrecargaHojas?.(4);
      return { alto, bajo, medio, legacy: win.precargaHojas };
    });
    expect(clampeos).toEqual({ alto: 5, bajo: 0, medio: 4, legacy: 4 });
    await expect(page.locator('#num-precarga-hojas')).toHaveValue('4');

    const llamadasPriv = (await getEelMockCalls(page))
      .filter((c) => c.method === 'establecer_modo_privacidad')
      .slice(llamadasPrivAntes);
    expect(llamadasPriv.map((c) => c.args[0])).toEqual([true, false]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Atajos renderiza 17 filas, captura Control+Shift+K, cancela al cerrar y restablece sin recargar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.__noReloadSentinel = true;
      win.abrirConfiguracionEnTab?.('tab-atajos');
    });

    const filas = page.locator('#listaAtajos .atajo-row');
    await expect(filas).toHaveCount(17);

    const btnPlayPause = page.locator('#listaAtajos .btn-binder[data-accion="play_pause"]');
    await btnPlayPause.click();
    await expect(btnPlayPause).toHaveClass(/escuchando/);

    await page.keyboard.down('Control');
    await page.keyboard.down('Shift');
    await page.keyboard.press('k');
    await page.keyboard.up('Shift');
    await page.keyboard.up('Control');

    await expect(btnPlayPause).not.toHaveClass(/escuchando/);
    await expect(btnPlayPause).toHaveText('CTRL+SHIFT+K');

    const atajoGuardado = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      return win.misAtajos?.play_pause;
    });
    expect(atajoGuardado).toBe('control+shift+k');

    // Cancelación al cerrar modal mientras escucha
    const btnOpenPdf = page.locator('#listaAtajos .btn-binder[data-accion="open_pdf"]');
    await btnOpenPdf.click();
    await expect(btnOpenPdf).toHaveClass(/escuchando/);
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.cerrarConfiguracion?.();
    });
    await expect(btnOpenPdf).not.toHaveClass(/escuchando/);

    // Reabrir y restablecer sin location.reload()
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-atajos');
    });
    await page.locator('#tab-atajos .btn-reset-sector').click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();

    await expect(
      page.locator('#listaAtajos .btn-binder[data-accion="play_pause"]')
    ).toHaveText('ESPACIO');

    const trasReset = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      return {
        sentinel: win.__noReloadSentinel,
        playPause: win.misAtajos?.play_pause,
      };
    });
    expect(trasReset.sentinel).toBe(true);
    expect(trasReset.playPause).toBe(' ');

    const guardadosAtajos = (await getEelMockCalls(page)).filter(
      (c) => c.method === 'guardar_atajos_en_python'
    );
    expect(guardadosAtajos.length).toBeGreaterThanOrEqual(2);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Idioma cambia entre en y es en #tab-idioma sin errores', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppConfig(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      win.abrirConfiguracionEnTab?.('tab-idioma');
    });

    await page.locator('#tab-idioma input[name="radio-idioma"][value="en"]').check();
    const langEn = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      return win.getCurrentLanguage?.();
    });
    expect(langEn).toBe('en');

    await page.locator('#tab-idioma input[name="radio-idioma"][value="es"]').check();
    const langEs = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestConfigWindowBridge }).__liraApp;
      return win.getCurrentLanguage?.();
    });
    expect(langEs).toBe('es');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
