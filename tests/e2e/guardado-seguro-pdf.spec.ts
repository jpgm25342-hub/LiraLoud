import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface GuardadoSeguroApp {
  _destruirBienvenida?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  abrirBuscador?: () => Promise<boolean>;
  rutaPDFActual?: string;
}

interface GuardadoSeguroWin {
  __liraApp?: GuardadoSeguroApp;
  __estadoPendiente?: boolean;
  eel?: {
    obtener_estado_cambios_pdf?: () => () => Promise<unknown>;
    confirmar_guardado_pdf_rpc?: () => () => Promise<unknown>;
    descartar_cambios_pdf_rpc?: () => () => Promise<unknown>;
    cerrar_aplicacion_confirmado?: () => () => Promise<unknown>;
    _exposed_functions?: Record<string, (arg: unknown) => void>;
  };
}

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  return { consoleErrors, pageErrors };
}

test.describe('LiraLoud v3 — Guardado Seguro PDF (modal visible y cambio de archivo)', () => {
  test('muestra el modal visible tras editar/crear figura, permite cancelar, guardar, descartar y cerrar app', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);
    await installEelMock(page, {
      seleccionar_archivo: 'C:/docs/docC.pdf',
      confirmar_guardado_pdf_rpc: { success: true },
      descartar_cambios_pdf_rpc: { success: true, restaurado: true },
      cerrar_aplicacion_confirmado: true,
      obtener_estado_cambios_pdf: {
        pendiente: true,
        ruta: 'C:/docs/docA.pdf',
        cantidad: 2,
        tipos: ['figura', 'texto'],
      },
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      const w = window as unknown as GuardadoSeguroWin;
      const app = w.__liraApp;
      app?._destruirBienvenida?.();
      if (app) app.rutaPDFActual = 'C:/docs/docA.pdf';
      w.__estadoPendiente = true;

      if (w.eel) {
        const origConfirm = w.eel.confirmar_guardado_pdf_rpc;
        const origDiscard = w.eel.descartar_cambios_pdf_rpc;
        w.eel.obtener_estado_cambios_pdf = () => async () => ({
          pendiente: Boolean(w.__estadoPendiente),
          ruta: app?.rutaPDFActual || 'C:/docs/docA.pdf',
          cantidad: w.__estadoPendiente ? 2 : 0,
          tipos: w.__estadoPendiente ? ['figura', 'texto'] : [],
        });
        w.eel.confirmar_guardado_pdf_rpc = () => async () => {
          w.__estadoPendiente = false;
          return origConfirm ? origConfirm()() : { success: true };
        };
        w.eel.descartar_cambios_pdf_rpc = () => async () => {
          w.__estadoPendiente = false;
          return origDiscard ? origDiscard()() : { success: true, restaurado: true };
        };
      }
    });

    // 1. Intentar cambiar de PDF abre el modal VISIBLE (display: flex)
    await page.evaluate(() => {
      const w = window as unknown as GuardadoSeguroWin;
      void w.__liraApp?.abrirDocumentoDesdeRuta?.('C:/docs/docB.pdf');
    });

    const modal = page.locator('#modal-guardar-cambios-pdf');
    await expect(modal).toBeVisible();
    const displayCss = await modal.evaluate((el) => getComputedStyle(el).display);
    expect(displayCss).toBe('flex');

    // 2. Cancelar cierra el modal y mantiene el documento actual sin bloquear futuros intentos
    await page.click('#btn-pdf-guard-cancelar');
    await expect(modal).toBeHidden();

    // 3. Reintentar cambiar de archivo y elegir "Guardar cambios" desbloquea y carga docB.pdf
    await page.evaluate(() => {
      const w = window as unknown as GuardadoSeguroWin;
      void w.__liraApp?.abrirDocumentoDesdeRuta?.('C:/docs/docB.pdf');
    });
    await expect(modal).toBeVisible();
    await page.click('#btn-pdf-guard-guardar');
    await expect(modal).toBeHidden();

    await page.waitForFunction(() => (window as unknown as GuardadoSeguroWin).__liraApp?.rutaPDFActual === 'C:/docs/docB.pdf');

    // 4. Simular nuevo cambio pendiente y cambiar vía abrirBuscador eligiendo "Descartar cambios"
    await page.evaluate(() => {
      const w = window as unknown as GuardadoSeguroWin;
      w.__estadoPendiente = true;
      void w.__liraApp?.abrirBuscador?.();
    });
    await expect(modal).toBeVisible();
    await page.click('#btn-pdf-guard-descartar');
    await expect(modal).toBeHidden();

    await page.waitForFunction(() => (window as unknown as GuardadoSeguroWin).__liraApp?.rutaPDFActual === 'C:/docs/docC.pdf');

    // 5. Escenario de cierre de aplicación: abre modal visible en modo cerrar y descarta antes de cerrar
    await page.evaluate(() => {
      const w = window as unknown as GuardadoSeguroWin;
      w.__estadoPendiente = true;
      const fnCierre = w.eel?._exposed_functions?.solicitar_confirmacion_cierre_pdf;
      fnCierre?.({
        pendiente: true,
        ruta: 'C:/docs/docC.pdf',
        cantidad: 1,
        tipos: ['traduccion'],
      });
    });
    await expect(modal).toBeVisible();
    await page.click('#btn-pdf-guard-descartar');
    await expect(modal).toBeHidden();

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'confirmar_guardado_pdf_rpc')).toBe(true);
    expect(calls.some((c) => c.method === 'descartar_cambios_pdf_rpc')).toBe(true);
    expect(calls.some((c) => c.method === 'cerrar_aplicacion_confirmado')).toBe(true);
    expect(calls.some((c) => c.method === 'cargar_documento' && c.args[0] === 'C:/docs/docB.pdf')).toBe(true);
    expect(calls.some((c) => c.method === 'cargar_documento' && c.args[0] === 'C:/docs/docC.pdf')).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((e) => !e.includes('favicon'))).toEqual([]);
  });
});
