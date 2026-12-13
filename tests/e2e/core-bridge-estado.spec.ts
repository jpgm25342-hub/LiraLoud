import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  installEelMock,
} from './mocks/eelMock';

interface CoreBridgeWindowView {
  eel?: {
    cargar_ajustes_lectura: () => () => Promise<Record<string, unknown>>;
    expose: (fn: (...args: unknown[]) => unknown, name?: string) => void;
    _exposed_functions?: Record<string, unknown>;
  };
  canvas?: unknown;
  panel?: unknown;
  IDIOMAS_VOCES?: unknown[];
  obtenerNombreIdioma?: (codigo: string) => string;
  notificar_inicio_ocr_pagina?: unknown;
  notificar_fin_ocr_pagina?: unknown;
  actualizar_progreso_ocr_batch?: unknown;
  finalizar_batch_ocr?: unknown;
  abrir_desde_extension?: unknown;
  __pruebaExposeE2E?: () => string;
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

test.describe('LiraLoud v3 — Core Bridge, Componentes y Estado (3.2D)', () => {
  test('arranca sin scripts core legados, inyecta componentes, inicializa eel y estado global en <1000ms', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page, {
      cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES },
      cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
      timeout: 15_000,
    });

    const estado = await page.evaluate(async () => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map(
        (s) => s.getAttribute('src') || ''
      );
      const win = (window as unknown as { __liraApp: CoreBridgeWindowView }).__liraApp;
      const rawWin = window as unknown as CoreBridgeWindowView & Record<string, unknown>;
      const tPuente = performance.now();
      const ajustes = await win.eel?.cargar_ajustes_lectura()();
      const respuestaPuenteMs = performance.now() - tPuente;

      const fnDemo = () => 'ok_expose';
      win.eel?.expose(fnDemo, '__pruebaExposeE2E');
      const exposed = win.eel?._exposed_functions ?? {};

      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      const cargaModuloMs = nav
        ? nav.domContentLoadedEventEnd - nav.domInteractive
        : 0;

      return {
        tieneWebviewBridgeJs: srcs.some((s) => s.includes('js/core/webview_bridge.js')),
        tieneComponentesJs: srcs.some((s) => s.includes('js/core/componentes.js')),
        tieneEstadoJs: srcs.some((s) => s.includes('js/core/estado.js')),
        ajustesVelocidad: ajustes?.velocidad,
        exposeFunciona:
          typeof rawWin.__pruebaExposeE2E === 'function' &&
          rawWin.__pruebaExposeE2E() === 'ok_expose' &&
          typeof exposed.__pruebaExposeE2E === 'function',
        ocrCallbacksEnWindow: [
          'notificar_inicio_ocr_pagina',
          'notificar_fin_ocr_pagina',
          'actualizar_progreso_ocr_batch',
          'finalizar_batch_ocr',
          'abrir_desde_extension',
        ].every((k) => typeof rawWin[k] === 'function'),
        ocrCallbacksExpuestos: [
          'notificar_inicio_ocr_pagina',
          'notificar_fin_ocr_pagina',
          'actualizar_progreso_ocr_batch',
          'finalizar_batch_ocr',
          'abrir_desde_extension',
        ].every((k) => typeof exposed[k] === 'function'),
        componentesRestantes: document.querySelectorAll('[data-componente]').length,
        tieneLienzoPdf: document.getElementById('lienzo-pdf') !== null,
        tieneSelectorVozLive: document.getElementById('selector-voz-live') !== null,
        tieneInputBusquedaPdf: document.getElementById('input-busqueda-pdf') !== null,
        tieneCanvasGlobal: win.canvas instanceof HTMLCanvasElement,
        tienePanelGlobal: win.panel instanceof HTMLCanvasElement,
        idiomasVocesCount: Array.isArray(win.IDIOMAS_VOCES) ? win.IDIOMAS_VOCES.length : 0,
        nombreIdiomaEs: win.obtenerNombreIdioma?.('es-MX'),
        respuestaPuenteMs,
        cargaModuloMs,
      };
    });

    expect(estado.tieneWebviewBridgeJs).toBe(false);
    expect(estado.tieneComponentesJs).toBe(false);
    expect(estado.tieneEstadoJs).toBe(false);
    expect(estado.ajustesVelocidad).toBe(1.0);
    expect(estado.exposeFunciona).toBe(true);
    expect(estado.ocrCallbacksEnWindow).toBe(true);
    expect(estado.ocrCallbacksExpuestos).toBe(true);
    expect(estado.componentesRestantes).toBe(0);
    expect(estado.tieneLienzoPdf).toBe(true);
    expect(estado.tieneSelectorVozLive).toBe(true);
    expect(estado.tieneInputBusquedaPdf).toBe(true);
    expect(estado.tieneCanvasGlobal).toBe(true);
    expect(estado.tienePanelGlobal).toBe(true);
    expect(estado.idiomasVocesCount).toBeGreaterThan(50);
    expect(estado.nombreIdiomaEs).toBe('Español');
    expect(estado.respuestaPuenteMs).toBeLessThan(1000);
    expect(estado.cargaModuloMs).toBeLessThan(1000);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
