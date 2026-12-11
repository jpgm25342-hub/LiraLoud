import { expect, test, type Page } from '@playwright/test';
import { installEelMock } from './mocks/eelMock';

interface DialogosBridge {
  liraAlert?: (msg: string, icono?: string, iconoTercerArg?: string) => Promise<void>;
  liraConfirm?: (msg: string, icono?: string) => Promise<boolean>;
  liraPrompt?: (msg: string, valorPorDefecto?: string, icono?: string) => Promise<string | null>;
  mostrarToast?: (mensaje: string, icono?: string, duracionMs?: number) => void;
  __dlgRes?: unknown;
  __dlgFirst?: unknown;
  __xssToast?: boolean;
}

function attachMonitors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`);
  });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Subcomponente 3.2B: Sistema de Diálogos', () => {
  test('arranca sin core/dialogos.js, opera alert/confirm/prompt/reemplazo y toast seguro', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachMonitors(page);
    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    const srcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '')
    );
    expect(srcs.some((s) => s.includes('core/dialogos.js'))).toBe(false);

    // 1. liraAlert (2 args + Escape + restauración de foco)
    await page.evaluate(() => {
      const btn = document.createElement('button');
      btn.id = 'test-dlg-trigger';
      btn.textContent = 'Disparar';
      document.body.appendChild(btn);
      btn.focus();
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      w.__dlgRes = 'pending';
      void w.liraAlert?.('Alerta de prueba', 'exito').then(() => { w.__dlgRes = 'closed'; });
    });
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await expect(page.locator('#lira-dialog-msg')).toHaveText('Alerta de prueba');
    await page.keyboard.press('Escape');
    await expect(page.locator('#lira-dialog-overlay.activo')).toHaveCount(0);
    const alert2Check = await page.evaluate(() => ({
      res: ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes,
      focusedId: document.activeElement?.id ?? '',
    }));
    expect(alert2Check).toEqual({ res: 'closed', focusedId: 'test-dlg-trigger' });

    // 2. liraAlert (3 args + Enter)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      w.__dlgRes = 'pending';
      void w.liraAlert?.('Título crítico', 'Detalle del error', 'error').then(() => { w.__dlgRes = 'ok'; });
    });
    await expect(page.locator('#lira-dialog-msg')).toHaveText('Título crítico\n\nDetalle del error');
    await expect(page.locator('#lira-dlg-ok')).toHaveClass(/lira-dialog-btn-danger/);
    await page.keyboard.press('Enter');
    await expect(page.locator('#lira-dialog-overlay.activo')).toHaveCount(0);
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe('ok');

    // 3. liraConfirm (Aceptar -> true, Cancelar -> false, Escape -> false)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      void w.liraConfirm?.('¿Continuar acción?', 'pregunta').then((v) => { w.__dlgRes = v; });
    });
    await page.locator('#lira-dlg-ok').click();
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe(true);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      void w.liraConfirm?.('¿Cancelar clic?').then((v) => { w.__dlgRes = v; });
    });
    await page.locator('#lira-dlg-cancel').click();
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe(false);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      void w.liraConfirm?.('¿Cancelar Escape?').then((v) => { w.__dlgRes = v; });
    });
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe(false);

    // 4. liraPrompt (Enter -> texto, Escape -> null)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      void w.liraPrompt?.('Nombre:', 'Inicial', 'editar').then((v) => { w.__dlgRes = v; });
    });
    await page.locator('#lira-dlg-input').fill('NuevoTexto');
    await page.locator('#lira-dlg-input').press('Enter');
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe('NuevoTexto');

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      void w.liraPrompt?.('Cancelar:', 'Defecto').then((v) => { w.__dlgRes = v; });
    });
    await expect(page.locator('#lira-dlg-input')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBeNull();

    // 5. Reemplazo seguro de diálogo abierto
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      w.__dlgFirst = 'pending';
      w.__dlgRes = 'pending';
      void w.liraConfirm?.('Primero', 'info').then((v) => { w.__dlgFirst = v; });
      void w.liraAlert?.('Segundo', 'advertencia').then(() => { w.__dlgRes = 'replaced-ok'; });
    });
    await expect(page.locator('#lira-dialog-msg')).toHaveText('Segundo');
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgFirst)).toBe(false);
    await page.locator('#lira-dlg-ok').click();
    expect(await page.evaluate(() => ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__dlgRes)).toBe('replaced-ok');

    // 6. mostrarToast con <svg> inline y <script> literal sin XSS
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: DialogosBridge }).__liraApp;
      w.mostrarToast?.('<script>window.__xssToast=true</script> Toast seguro', 'exito', 2000);
    });
    await expect(page.locator('#ia-toast.visible')).toBeVisible();
    const toastInfo = await page.evaluate(() => {
      const toast = document.getElementById('ia-toast');
      return {
        hasSvg: toast?.querySelector('.lira-toast-icon svg') !== null,
        hasScript: toast?.querySelector('script') !== null,
        msgText: toast?.querySelector('.lira-toast-msg')?.textContent ?? '',
        xssToast: ((window as unknown as { __liraApp: DialogosBridge }).__liraApp).__xssToast,
      };
    });
    expect(toastInfo.hasSvg).toBe(true);
    expect(toastInfo.hasScript).toBe(false);
    expect(toastInfo.msgText).toBe('<script>window.__xssToast=true</script> Toast seguro');
    expect(toastInfo.xssToast).toBeUndefined();

    await page.evaluate(() => document.getElementById('test-dlg-trigger')?.remove());
    expect(badResponses, `Respuestas >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones página: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
