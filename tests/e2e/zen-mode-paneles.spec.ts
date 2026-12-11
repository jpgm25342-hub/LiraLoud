import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface ZenTestWindow {
  toggleModoZen?: (activo: boolean) => void;
  toggleZenVoz?: () => void;
  toggleZenMenu?: (forceClose?: boolean) => void;
  toggleEtiquetasZen?: (mostrar: boolean) => void;
  toggleUnirSoloLecturaZen?: (unir: boolean) => void;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  nivelZoomPDF?: number;
  _destruirBienvenida?: () => void;
}

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  page.on('response', (res) => { if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`); });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Zen Mode y Paneles Satélites (3.4F)', () => {
  test('retira fragmentos y script legado, monta paneles Preact y valida todos los flujos Zen', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);
    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Retiro de script legado y data-componentes en index.html
    const retiroCheck = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const compAttr = Array.from(document.querySelectorAll('[data-componente]')).map((el) => el.getAttribute('data-componente') ?? '');
      return {
        zenScriptPresente: srcs.some((s) => s.includes('js/zen-mode.js')),
        componentesLegadosPresentes: compAttr.filter((c) =>
          ['subrayador.html', 'ducking.html', 'panel-voz.html', 'panel-menu.html', 'segmentacion-manual.html']
            .some((h) => c.includes(h))
        ),
      };
    });
    expect(retiroCheck.zenScriptPresente).toBe(false);
    expect(retiroCheck.componentesLegadosPresentes).toEqual([]);

    // 2. Montaje único en #v3-spa-root y dentro de .fila-filtros (BarraSuperior; en Zen se reparenta a #zen-filtros-container)
    await expect(page.locator('#v3-spa-root #modal-subrayados')).toHaveCount(1);
    await expect(page.locator('#v3-spa-root #panel-ducking-flotante')).toHaveCount(1);
    await expect(page.locator('#v3-spa-root #zen-panel-voz')).toHaveCount(1);
    await expect(page.locator('#v3-spa-root #zen-panel-menu')).toHaveCount(1);
    await expect(page.locator('.fila-filtros #barra-segmentacion-manual-main')).toHaveCount(1);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp)._destruirBienvenida?.();
      document.getElementById('pantalla-bienvenida')?.remove();
    });

    // 3. Reparentado en toggleModoZen(true / false)
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleModoZen?.(false));
    await expect(page.locator('body')).not.toHaveClass(/modo-minimalista/);
    await expect(page.locator('#banner-container .fila-filtros')).toHaveCount(1);
    await expect(page.locator('.fila-top .box-columnas')).toHaveCount(1);
    await expect(page.locator('.fila-ajustes #busqueda-idioma-live')).toHaveCount(1);

    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleModoZen?.(true));
    await expect(page.locator('body')).toHaveClass(/modo-minimalista/);
    await expect(page.locator('#zen-filtros-container .fila-filtros')).toHaveCount(1);
    await expect(page.locator('#zen-limites-container .box-columnas')).toHaveCount(1);
    await expect(page.locator('#zen-voz-select-container #busqueda-idioma-live')).toHaveCount(1);
    await expect(page.locator('#zen-velocidad-container #rng-velocidad')).toHaveCount(1);

    // 4. toggleZenVoz y toggleZenMenu (< 1000 ms) + clic fuera
    const tVoz = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleZenVoz?.());
    await expect(page.locator('#zen-panel-voz')).toBeVisible();
    expect(Date.now() - tVoz).toBeLessThan(1000);

    const tMenu = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleZenMenu?.());
    await expect(page.locator('#zen-panel-menu')).toBeVisible();
    await expect(page.locator('#zen-panel-voz')).toBeHidden();
    expect(Date.now() - tMenu).toBeLessThan(1000);

    // 5. Exclusividad <details> dentro de #zen-panel-menu
    await page.locator('#btn-zen-summary-ocr').click();
    await expect(page.locator('#zen-details-ocr')).toHaveAttribute('open', '');
    await expect(page.locator('#zen-sel-ocr-idioma option')).not.toHaveCount(1);

    await page.locator('#zen-details-traduccion summary').click();
    await expect(page.locator('#zen-details-traduccion')).toHaveAttribute('open', '');
    await expect(page.locator('#zen-details-ocr')).not.toHaveAttribute('open', '');

    // Clic fuera con <details> abierto primero cierra el details y luego cierra el panel
    await page.locator('#visor-container').click({ position: { x: 20, y: 20 } });
    await expect(page.locator('#zen-details-traduccion')).not.toHaveAttribute('open', '');
    await expect(page.locator('#zen-panel-menu')).toBeVisible();
    await page.locator('#visor-container').click({ position: { x: 20, y: 20 } });
    await expect(page.locator('#zen-panel-menu')).toBeHidden();

    // 6. toggleEtiquetasZen y toggleUnirSoloLecturaZen
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleEtiquetasZen?.(false));
    await expect(page.locator('#zen-panel-menu')).toHaveClass(/zen-sin-etiquetas/);
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleEtiquetasZen?.(true));
    await expect(page.locator('#zen-panel-menu')).not.toHaveClass(/zen-sin-etiquetas/);

    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleUnirSoloLecturaZen?.(true));
    await expect(page.locator('body')).toHaveClass(/zen-unir-solo-lectura/);
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleUnirSoloLecturaZen?.(false));
    await expect(page.locator('body')).not.toHaveClass(/zen-unir-solo-lectura/);

    // 7. Zoom desde #zen-details-zoom
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleZenMenu?.());
    await page.locator('#btn-zen-summary-zoom').click();
    await expect(page.locator('#zen-details-zoom')).toHaveAttribute('open', '');
    await page.locator('#zen-details-zoom button[data-i18n-title="ttl-zoom-in"]').click();
    await expect(page.locator('#btn-zen-zoom-reset')).toHaveText('115%');
    await page.locator('#zen-details-zoom button[data-i18n-title="ttl-zoom-out"]').click();
    await expect(page.locator('#btn-zen-zoom-reset')).toHaveText('100%');
    await page.locator('#zen-details-zoom button[data-i18n-title="ttl-zoom-out"]').click();
    await expect(page.locator('#btn-zen-zoom-reset')).toHaveText('85%');
    await page.locator('#btn-zen-zoom-reset').click();
    await expect(page.locator('#btn-zen-zoom-reset')).toHaveText('100%');
    await page.evaluate(() => ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleZenMenu?.(true));

    // 8. Sincronización #rng-sensibilidad-salto-main
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).toggleModoZen?.(false);
      ((window as unknown as { __liraApp: ZenTestWindow }).__liraApp).abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await expect(page.locator('#chk-usar-bloques')).toBeVisible();
    await page.locator('#chk-usar-bloques').uncheck();
    await expect(page.locator('#barra-segmentacion-manual-main')).toBeVisible();

    const rngMain = page.locator('#rng-sensibilidad-salto-main');
    await rngMain.fill('1.4');
    await rngMain.dispatchEvent('change');
    await expect(page.locator('#lbl-sensibilidad-main')).toHaveText('1.4');
    await expect(page.locator('#lbl-sensibilidad')).toHaveText('1.4');
    await expect(page.locator('#rng-sensibilidad-salto')).toHaveValue('1.4');

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.some(
        (c) =>
          c.method === 'guardar_ajustes_lectura' &&
          Number((c.args[0] as Record<string, unknown>)?.sensibilidadSalto) === 1.4
      );
    }).toBe(true);

    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
