import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_MOCK_AJUSTES, getEelMockCalls, installEelMock } from './mocks/eelMock';

interface TutorialTestWindow {
  abrirTutorial?: (pasoInicial?: number, opts?: { auto?: boolean; desdeSelectorIdioma?: boolean }) => void;
  narrarPasoTutorial?: (html: string, autoAvanzar?: boolean) => Promise<void>;
  tutorialActivo?: boolean;
  tutorialPasoActual?: number;
  tutorialAudioMuteado?: boolean;
  PASOS_TOUR_GUI?: Array<{ id: string }>;
}

const IDS_TOUR_CRITICOS = [
  '#tour-guia-overlay',
  '#tour-card',
  '#tour-step-badge',
  '#btn-tour-repeat',
  '#btn-tour-audio-toggle',
  '#tour-btn-voz-texto',
  '#btn-tour-skip',
  '#tour-card-title',
  '#tour-card-title-texto',
  '#tour-card-body',
  '#btn-tour-prev',
  '#btn-tour-next',
  '#btn-tour-next-texto',
];

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  page.on('response', (res) => { if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`); });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Sistema de tutorial tipado + TourGuia Preact (3.6)', () => {
  test('retira scripts legados y tour-guia.html, monta TourGuia Preact y valida flujo real del tour', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    // 1. Retiro efectivo de scripts legados, data-componente y handlers inline en index.html
    const indexHtml = readFileSync(resolve(process.cwd(), 'web/index.html'), 'utf-8');
    expect(indexHtml).not.toContain('js/tutorial/');
    expect(indexHtml).not.toContain('tour-guia.html');
    expect(indexHtml).not.toContain('data-componente=');
    expect(indexHtml).not.toMatch(/\bonclick\s*=/i);
    expect(existsSync(resolve(process.cwd(), 'web/componentes/herramientas/tour-guia.html'))).toBe(false);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 2. Nodos críticos del TourGuia montados una sola vez y sin IDs duplicados
    for (const sel of IDS_TOUR_CRITICOS) {
      await expect(page.locator(sel)).toHaveCount(1);
    }
    const duplicados = await page.evaluate(() => {
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1));
      return Array.from(conteo.entries()).filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(duplicados, `IDs duplicados: ${duplicados.join(', ')}`).toEqual([]);

    // 3. Apertura ágil (< 1s) y renderizado del Paso 1 con botón de libro de prueba
    const t0 = Date.now();
    await page.evaluate(() => { ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0); });
    await expect(page.locator('#tour-guia-overlay')).toBeVisible();
    await expect(page.locator('#tour-card')).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(1000);

    const estadoPaso1 = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      return {
        activo: Boolean(w.tutorialActivo),
        paso: w.tutorialPasoActual,
        total: w.PASOS_TOUR_GUI?.length ?? 0,
      };
    });
    expect(estadoPaso1.activo).toBe(true);
    expect(estadoPaso1.paso).toBe(0);
    expect(estadoPaso1.total).toBeGreaterThanOrEqual(30);
    await expect(page.locator('#btn-tour-prev')).toBeHidden();
    await expect(page.locator('#btn-tour-demo-action')).toBeVisible();

    // 4. Cargar libro de prueba desde el botón demo y avanzar automáticamente al Paso 2
    await page.locator('#btn-tour-demo-action').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialPasoActual)).toBe(1);
    await expect(page.locator('#btn-tour-prev')).toBeVisible();

    // 5. Navegación Siguiente / Anterior en controles Preact
    await page.locator('#btn-tour-next').click();
    await page.locator('#btn-tour-prev').click();
    await expect(page.locator('#tour-card')).toBeVisible();

    // 6. Toggle y Repetir voz del tutorial
    await page.locator('#btn-tour-audio-toggle').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialAudioMuteado)).toBe(true);
    await page.locator('#btn-tour-repeat').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialAudioMuteado)).toBe(false);

    // 7. Botón Saltar Guía abre diálogo de confirmación y cancelar mantiene el tour activo
    await page.locator('#btn-tour-skip').click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lira-dialog-overlay.activo')).toHaveCount(0);
    await expect(page.locator('#tour-card')).toBeVisible();

    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('modo_privacidad estricto bloquea llamadas a eel.sintetizar_audio_tutorial', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
      },
    });
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      w.abrirTutorial?.(0);
      await w.narrarPasoTutorial?.('Texto de prueba en modo offline estricto', false);
    });
    await page.waitForTimeout(300);

    const calls = await getEelMockCalls(page);
    const cloudTtsCalls = calls.filter((c) => c.method === 'sintetizar_audio_tutorial');
    expect(cloudTtsCalls).toEqual([]);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
