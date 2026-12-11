import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface CierreSpaWindow {
  obtenerTraduccionOptimizada?: (
    texto: string,
    origen: string,
    destino: string,
    motor?: string
  ) => Promise<{ texto_traducido?: string }>;
  mostrarSubtituloTraduccion?: (texto: string, origen?: string, destino?: string) => void;
  cerrarSubtituloTraduccion?: () => void;
  lanzarCaptura?: () => Promise<void>;
  eel?: {
    traducir_texto_backend?: (
      texto: string,
      origen: string,
      destino: string,
      motor?: string
    ) => () => Promise<{ texto_traducido: string; origen_detectado?: string }>;
    iniciar_captura_pantalla?: () => () => Promise<{ cancelado?: boolean; exito?: boolean }>;
  };
}

function attachNetworkAndErrorListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  const legacyRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (/\/(?:js|componentes)\//i.test(pathname)) {
      legacyRequests.push(`${req.method()} ${pathname}`);
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`);
  });

  return { consoleErrors, pageErrors, badResponses, legacyRequests };
}

test.describe('LiraLoud v3 — Cierre SPA Bloque 1: sin web/js, sin web/componentes y regresiones portadas (3.7)', () => {
  test('arranca con 0 peticiones a /js/* y /componentes/*, sin legados en disco/dist y sirve estáticos SPA', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses, legacyRequests } = attachNetworkAndErrorListeners(page);

    // 1. Verificación en disco y en build dist/
    expect(existsSync(resolve(process.cwd(), 'web/js'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/componentes'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/src/compat'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/src/bootstrapPuentes.ts'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/dist/js'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/dist/componentes'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), 'web/dist/assets/v3-main.js'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'web/dist/CREDITS.txt'))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'web/dist/LiraLoud.ico'))).toBe(true);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1b. Sin funciones/propiedades legadas sueltas en window.* (solo eel + __liraApp en E2E)
    const globalsCheck = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      const legacyKeys = [
        'abrirTutorial',
        'toggleModoZen',
        'datosPagina',
        'cargarPagina',
        'dibujar',
        'liraAlert',
        'obtenerTraduccionOptimizada',
      ];
      return {
        eelPresent: typeof w.eel === 'object' && w.eel !== null,
        liraAppPresent: typeof w.__liraApp === 'object' && w.__liraApp !== null,
        leaked: legacyKeys.filter((k) => w[k] !== undefined),
      };
    });
    expect(globalsCheck).toEqual({ eelPresent: true, liraAppPresent: true, leaked: [] });

    // 2. Validar carga de estático SPA (CREDITS.txt) sin 404
    const creditsStatus = await page.evaluate(async () => {
      const res = await fetch('CREDITS.txt');
      return res.status;
    });
    expect(creditsStatus).toBe(200);

    expect(legacyRequests, `Peticiones legadas detectadas: ${legacyRequests.join('\n')}`).toEqual([]);
    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('regresiones portadas: deduplicación de obtenerTraduccionOptimizada, subtítulo flotante y anti-reentrada en captura', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses, legacyRequests } = attachNetworkAndErrorListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // A. Deduplicación en vuelo + caché en memoria para obtenerTraduccionOptimizada
    const resTrad = await page.evaluate(async () => {
      const app = (window as unknown as { __liraApp: CierreSpaWindow }).__liraApp;
      let llamadas = 0;
      if (app.eel) {
        app.eel.traducir_texto_backend = (txt: string) => () =>
          new Promise((res) => {
            llamadas += 1;
            setTimeout(() => res({ texto_traducido: `TR:${txt}`, origen_detectado: 'en' }), 20);
          });
      }
      const [r1, r2] = await Promise.all([
        app.obtenerTraduccionOptimizada?.('Unique concurrent text 37', 'en', 'es', 'online'),
        app.obtenerTraduccionOptimizada?.('Unique concurrent text 37', 'en', 'es', 'online'),
      ]);
      const r3 = await app.obtenerTraduccionOptimizada?.('Unique concurrent text 37', 'en', 'es', 'online');
      return { llamadas, t1: r1?.texto_traducido, t2: r2?.texto_traducido, t3: r3?.texto_traducido };
    });

    expect(resTrad.llamadas).toBe(1);
    expect(resTrad.t1).toBe('TR:Unique concurrent text 37');
    expect(resTrad.t2).toBe('TR:Unique concurrent text 37');
    expect(resTrad.t3).toBe('TR:Unique concurrent text 37');

    // B. Subtítulo flotante de traducción: mostrar y cerrar
    await page.evaluate(() => {
      const app = (window as unknown as { __liraApp: CierreSpaWindow }).__liraApp;
      app.mostrarSubtituloTraduccion?.('Subtítulo de prueba SPA', 'EN', 'ES');
    });
    const subtitulo = page.locator('#subtitulo-traduccion-flotante');
    await expect(subtitulo).toBeVisible();
    await expect(page.locator('#subtitulo-texto-traducido span')).toHaveText(['Subtítulo', 'de', 'prueba', 'SPA']);
    await expect(page.locator('#subtitulo-idiomas-tag')).toContainText('EN');

    await page.evaluate(() => {
      (window as unknown as { __liraApp: CierreSpaWindow }).__liraApp.mostrarSubtituloTraduccion?.('');
    });
    await expect(page.locator('#subtitulo-texto-traducido')).toHaveText('...');

    await page.evaluate(() => {
      (window as unknown as { __liraApp: CierreSpaWindow }).__liraApp.cerrarSubtituloTraduccion?.();
    });
    await expect(subtitulo).toBeHidden();

    // C. Anti-reentrada en lanzarCaptura: dos llamadas simultáneas -> 1 sola llamada backend
    const capturasDisparadas = await page.evaluate(async () => {
      const app = (window as unknown as { __liraApp: CierreSpaWindow }).__liraApp;
      let calls = 0;
      if (app.eel) {
        app.eel.iniciar_captura_pantalla = () => () =>
          new Promise((res) => {
            calls += 1;
            setTimeout(() => res({ cancelado: true }), 40);
          });
      }
      await Promise.all([app.lanzarCaptura?.(), app.lanzarCaptura?.()]);
      return calls;
    });
    expect(capturasDisparadas).toBe(1);

    const mockCalls = await getEelMockCalls(page);
    expect(Array.isArray(mockCalls)).toBe(true);
    expect(legacyRequests).toEqual([]);
    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
