import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
} from './mocks/eelMock';

interface BootstrapWindowView {
  guardarTodosAjustes?: (forceRamReload?: boolean) => Promise<void>;
  getCurrentLanguage?: () => string;
  nivelZoomPDF?: number;
  velocidadLectura?: number;
  modoPrivacidadEstricta?: boolean;
  ajustesInicialesCargados?: boolean;
  eel?: {
    _exposed_functions?: Record<string, unknown>;
  };
}

function attachListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  badResponses: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 404) {
      badResponses.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Núcleo Bootstrap (Arranque y Persistencia)', () => {
  test('arranca sin scripts legados, restaura ajustes, expone callbacks eel y persiste modo_privacidad', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        velocidad: 1.5,
        zoomPDF: 125,
        modo_privacidad: true,
        idioma_ui: 'fr',
      },
      cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
      timeout: 15_000,
    });

    const estadoArranque = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map(
        (s) => s.getAttribute('src') || ''
      );
      const win = (window as unknown as { __liraApp: BootstrapWindowView }).__liraApp;
      const exposed = win.eel?._exposed_functions ?? {};
      return {
        tieneInitJs: srcs.some((s) => s.includes('js/core/init.js')),
        tieneBootstrapAjustesUIJs: srcs.some((s) =>
          s.includes('js/motorAudio/bootstrapAjustesUI.js')
        ),
        tieneBootstrapInicioJs: srcs.some((s) =>
          s.includes('js/motorAudio/bootstrapInicio.js')
        ),
        tieneBootstrapJs: srcs.some((s) => s.includes('js/motorAudio/bootstrap.js')),
        expuestoLogCarga: typeof exposed.actualizar_log_carga === 'function',
        expuestoProgresoModal: typeof exposed.actualizar_progreso_modal === 'function',
        velocidadLectura: win.velocidadLectura,
        nivelZoomPDF: win.nivelZoomPDF,
        modoPrivacidadEstricta: win.modoPrivacidadEstricta,
        idiomaUI: win.getCurrentLanguage?.(),
        ajustesCargados: win.ajustesInicialesCargados,
      };
    });

    expect(estadoArranque.tieneInitJs).toBe(false);
    expect(estadoArranque.tieneBootstrapAjustesUIJs).toBe(false);
    expect(estadoArranque.tieneBootstrapInicioJs).toBe(false);
    expect(estadoArranque.tieneBootstrapJs).toBe(false);
    expect(estadoArranque.expuestoLogCarga).toBe(true);
    expect(estadoArranque.expuestoProgresoModal).toBe(true);
    expect(estadoArranque.ajustesCargados).toBe(true);
    expect(estadoArranque.velocidadLectura).toBe(1.5);
    expect(estadoArranque.nivelZoomPDF).toBe(1.25);
    expect(estadoArranque.modoPrivacidadEstricta).toBe(true);
    expect(estadoArranque.idiomaUI).toBe('fr');

    await expect(page.locator('#rng-velocidad')).toHaveValue('1.5');
    await expect(page.locator('#rng-zoom-pdf')).toHaveValue('125');
    await expect(page.locator('#chk-modo-privacidad')).toBeChecked();
    await expect(page.locator('input[name="radio-idioma"][value="fr"]')).toBeChecked();

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: BootstrapWindowView }).__liraApp;
      await win.guardarTodosAjustes?.(false);
    });

    const calls = await getEelMockCalls(page);
    const guardados = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
    expect(guardados.length).toBeGreaterThanOrEqual(1);
    const ultimoGuardado = guardados[guardados.length - 1]?.args[0] as Record<
      string,
      unknown
    >;
    expect(ultimoGuardado.modo_privacidad).toBe(true);
    expect(ultimoGuardado.velocidad).toBe(1.5);
    expect(ultimoGuardado.zoomPDF).toBe(125);
    expect(ultimoGuardado.idioma_ui).toBe('fr');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
