import { expect, test, type Page } from '@playwright/test';
import { installEelMock } from './mocks/eelMock';

interface ShellTestWindow {
  abrirLanzador?: () => void;
  cerrarLanzador?: () => void;
  lanzarAbrirURL?: () => void;
  lanzarAbrirTexto?: () => void;
  mostrarVistaGrid?: () => void;
  toggleModoZen?: (activo?: boolean) => void;
  _destruirBienvenida?: () => void;
}

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedAssets: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  page.on('response', (res) => { if (res.status() >= 404) failedAssets.push(`${res.status()} ${res.url()}`); });
  return { consoleErrors, pageErrors, failedAssets };
}

test.describe('LiraLoud v3 — Shell principal: Bienvenida, Lanzador y CuerpoPrincipal (3.5A)', () => {
  test('retira HTML legados, monta shell Preact con geometría intacta y flujos interactivos', async ({ page }) => {
    const { consoleErrors, pageErrors, failedAssets } = attachListeners(page);
    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Ausencia de data-componente legados en DOM
    const compLegados = await page.evaluate(() => {
      const attrs = Array.from(document.querySelectorAll('[data-componente]'))
        .map((el) => el.getAttribute('data-componente') ?? '');
      return attrs.filter((c) =>
        ['pantalla-bienvenida.html', 'cuerpo-principal.html', 'lanzador.html'].some((h) => c.includes(h))
      );
    });
    expect(compLegados).toEqual([]);

    // 2. Montaje único de todos los nodos críticos del shell
    const idsCriticos = [
      '#lira-bienvenida',
      '#contenedor-cuerpo-principal',
      '#sidebar-izquierda',
      '#visor-container',
      '#pdf-crop-wrapper',
      '#lienzo-pdf',
      '#lira-pdf-text-editor-layer',
      '#ocr-scanner-overlay',
      '#subtitulo-traduccion-flotante',
      '#lira-lanzador-overlay',
    ];
    for (const selector of idsCriticos) {
      await expect(page.locator(selector)).toHaveCount(1);
    }

    // 3. Geometría flex intacta bajo #banner-container
    const barraSuperiorBox = await page.locator('#banner-container').boundingBox();
    const cuerpoBox = await page.locator('#contenedor-cuerpo-principal').boundingBox();
    expect(barraSuperiorBox).not.toBeNull();
    expect(cuerpoBox).not.toBeNull();
    expect(barraSuperiorBox!.height).toBeGreaterThan(0);
    expect(cuerpoBox!.height).toBeGreaterThan(200);
    expect(cuerpoBox!.y).toBeGreaterThanOrEqual(barraSuperiorBox!.y + barraSuperiorBox!.height - 1);

    // 4. Lanzador interactivo (< 1000 ms)
    const tLanzador = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: ShellTestWindow }).__liraApp).abrirLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).toHaveClass(/activo/);
    await expect(page.locator('#lanzador-vista-grid')).toBeVisible();
    expect(Date.now() - tLanzador).toBeLessThan(1000);

    await page.evaluate(() => ((window as unknown as { __liraApp: ShellTestWindow }).__liraApp).lanzarAbrirURL?.());
    await expect(page.locator('#lira-url-submodal')).toHaveClass(/activo/);
    await expect(page.locator('#lira-url-input')).toBeVisible();

    await page.evaluate(() => ((window as unknown as { __liraApp: ShellTestWindow }).__liraApp).mostrarVistaGrid?.());
    await expect(page.locator('#lanzador-vista-grid')).toBeVisible();
    await expect(page.locator('#lira-url-submodal')).not.toHaveClass(/activo/);

    await page.evaluate(() => ((window as unknown as { __liraApp: ShellTestWindow }).__liraApp).lanzarAbrirTexto?.());
    await expect(page.locator('#lira-texto-submodal')).toHaveClass(/activo/);
    await expect(page.locator('#lira-texto-input')).toBeVisible();

    await page.evaluate(() => ((window as unknown as { __liraApp: ShellTestWindow }).__liraApp).cerrarLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).not.toHaveClass(/activo/);

    // Ocultar bienvenida y salir de modo Zen para interactuar con el sidebar clásico
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: ShellTestWindow }).__liraApp;
      win._destruirBienvenida?.();
      win.toggleModoZen?.(false);
    });
    await expect(page.locator('#lira-bienvenida')).toBeHidden();
    await expect(page.locator('#sidebar-izquierda')).toBeVisible();

    // 5. Interacciones del sidebar
    const estabaColapsado = await page.locator('#sidebar-izquierda').evaluate((el) =>
      el.classList.contains('colapsado')
    );
    await page.locator('#btn-toggle-sidebar').click();
    if (estabaColapsado) {
      await expect(page.locator('#sidebar-izquierda')).not.toHaveClass(/colapsado/);
    } else {
      await expect(page.locator('#sidebar-izquierda')).toHaveClass(/colapsado/);
    }
    await page.locator('#btn-toggle-sidebar').click();

    await page.locator('#btn-menu-ocr').click();
    await expect(page.locator('#dropdown-ocr-menu')).toHaveClass(/activo/);
    await page.locator('#btn-menu-ocr').click();
    await expect(page.locator('#dropdown-ocr-menu')).not.toHaveClass(/activo/);

    await page.locator('#details-traduccion-main summary').click();
    await expect(page.locator('#details-traduccion-main')).toHaveAttribute('open', '');

    const mainChk = page.locator('#main-chk-traduccion-activa');
    const estabaActivo = await mainChk.isChecked();
    await mainChk.click();
    if (estabaActivo) {
      await expect(page.locator('#chk-traduccion-activa')).not.toBeChecked();
    } else {
      await expect(page.locator('#chk-traduccion-activa')).toBeChecked();
    }

    expect(failedAssets, `Respuestas HTTP >= 404: ${failedAssets.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
