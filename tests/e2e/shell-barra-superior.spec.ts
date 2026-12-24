import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface BarraTestWindow {
  toggleModoZen?: (activo?: boolean) => void;
  _destruirBienvenida?: () => void;
  liraAlert?: (msg: string, icono?: string) => Promise<void>;
  modoSoloLecturaActivo?: boolean;
  colorSubrayadorActual?: string;
}

const IDS_UNICOS = [
  '#lira-dialog-overlay', '#banner-container', '#btn-solo-lectura', '#btn-pdf', '#input-pagina-actual',
  '#total-paginas-texto', '#box-limites-toolbar', '#btn-highlight', '#color-palette', '#btn-erase',
  '#btn-text-editor', '#btn-zen-voz', '#btn-zen-menu', '#barra-segmentacion-manual-main',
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

const leerFlag = (page: Page, clave: 'modoSoloLecturaActivo' | 'colorSubrayadorActual') =>
  page.evaluate((k) => ((window as unknown as { __liraApp: BarraTestWindow }).__liraApp)[k], clave);

test.describe('LiraLoud v3 — Shell principal: BarraSuperior, PantallaCarga y DialogoOverlay (3.5B)', () => {
  test('retira HTML inline, monta la barra Preact sin IDs duplicados y valida sus interacciones', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    // 1. index.html ya no contiene los fragmentos migrados
    const indexHtml = readFileSync(resolve(process.cwd(), 'web/index.html'), 'utf-8');
    expect(indexHtml).not.toContain('barra-superior.html');
    expect(indexHtml).not.toContain('id="pantalla-carga"');
    expect(indexHtml).not.toContain('id="lira-dialog-overlay"');
    expect(indexHtml).not.toContain('v3-slot-segmentacion-manual');

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 2. Nodos críticos exactamente una vez y sin IDs duplicados
    for (const selector of IDS_UNICOS) {
      await expect(page.locator(selector)).toHaveCount(1);
    }
    const duplicados = await page.evaluate(() => {
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1));
      return Array.from(conteo.entries()).filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(duplicados, `IDs duplicados: ${duplicados.join(', ')}`).toEqual([]);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: BarraTestWindow }).__liraApp;
      win._destruirBienvenida?.();
      win.toggleModoZen?.(false);
    });

    // 3. Geometría: la barra queda sobre el cuerpo principal
    const barra = await page.locator('#banner-container').boundingBox();
    const cuerpo = await page.locator('#contenedor-cuerpo-principal').boundingBox();
    expect(barra).not.toBeNull();
    expect(cuerpo).not.toBeNull();
    expect(barra!.y + barra!.height).toBeLessThanOrEqual(cuerpo!.y + 1);

    // 4. Interacciones
    const tLanzador = Date.now();
    await page.locator('#btn-pdf').click();
    await expect(page.locator('#lira-lanzador-overlay')).toHaveClass(/activo/);
    expect(Date.now() - tLanzador).toBeLessThan(1000);
    await page.evaluate(() => ((window as unknown as { __liraApp: { cerrarLanzador?: () => void } }).__liraApp).cerrarLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).not.toHaveClass(/activo/);

    const soloAntes = Boolean(await leerFlag(page, 'modoSoloLecturaActivo'));
    await page.locator('#btn-solo-lectura').click();
    await expect(page.locator('#modo-lectura-popover')).toBeVisible();
    await page.locator(`#modo-lectura-popover .modo-lectura-opcion[data-modo="${soloAntes ? 'libro' : 'sin_lectura'}"]`).click();
    await expect(page.locator('#modo-lectura-popover')).toBeHidden();
    await expect.poll(async () => Boolean(await leerFlag(page, 'modoSoloLecturaActivo'))).toBe(!soloAntes);

    await page.locator('#color-dropdown-btn').click();
    await expect(page.locator('#color-palette')).not.toHaveClass(/hidden/);
    await page.locator('#color-palette .color-swatch[data-color="#00FF00"]').click();
    await expect.poll(() => leerFlag(page, 'colorSubrayadorActual')).toBe('#00FF00');

    const guardadosAntes = (await getEelMockCalls(page)).filter((c) => c.method === 'guardar_ajustes_lectura').length;
    await page.locator('#chk-urls').click();
    await expect.poll(async () =>
      (await getEelMockCalls(page)).filter((c) => c.method === 'guardar_ajustes_lectura').length
    ).toBeGreaterThan(guardadosAntes);

    // 5. Diálogo overlay
    await page.evaluate(() => { void ((window as unknown as { __liraApp: BarraTestWindow }).__liraApp).liraAlert?.('Alerta barra', 'exito'); });
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lira-dialog-overlay.activo')).toHaveCount(0);

    // 6. Sin errores
    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
