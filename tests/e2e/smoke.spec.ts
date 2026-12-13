import { expect, test } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

test.describe('LiraLoud v3 — Harness de verificación inicial', () => {
  test('carga la aplicación contra el mock de window.eel sin errores de consola', async ({
    page,
  }) => {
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

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });

    // Esperar a que la pantalla de carga se retire tras completar el arranque determinista
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
      timeout: 15_000,
    });

    // Verificar contenedor reservado para la migración v3 y puente window.eel activo
    await expect(page.getByTestId('v3-spa-root')).toBeAttached();

    const eelReady = await page.evaluate(() => {
      return (
        typeof window.eel === 'object' &&
        typeof window.eel.expose === 'function' &&
        typeof window.eel.cargar_ajustes_lectura === 'function'
      );
    });
    expect(eelReady).toBe(true);

    // Verificar que las llamadas de arranque se ejecutaron contra el mock determinista
    const calls = await getEelMockCalls(page);
    const calledMethods = new Set(calls.map((c) => c.method));
    expect(calledMethods.has('obtener_voces_disponibles')).toBe(true);
    expect(calledMethods.has('cargar_ajustes_lectura')).toBe(true);

    // Criterio obligatorio: cero errores de consola y cero excepciones no capturadas
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
