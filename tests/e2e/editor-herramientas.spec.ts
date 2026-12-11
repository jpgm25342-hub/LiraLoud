import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface EditorHerramientasWin {
  _destruirBienvenida?: () => void;
  rutaPDFActual?: string;
  paginaActual?: number;
  pdfRectFromCanvas?: (rect: { x: number; y: number; w: number; h: number }) => [number, number, number, number];
  forzarRenderizadoPDF?: (pag: number) => void;
  LiraEditorCursores?: {
    resolverCursorEditor: (h: string) => string;
    estaEnBordeElemento: (x: number, y: number, r: { left: number; right: number; top: number; bottom: number }, m?: number) => boolean;
    resolverCursorElementoEditable: (x: number, y: number, r: { left: number; right: number; top: number; bottom: number }, m?: number) => string;
  };
  activarModoCuadroTexto?: (activo?: boolean) => void;
  abrirMenuContextualElemento?: (el: { tipo: 'imagen' | 'figura' | 'freetext'; [k: string]: unknown }, x: number, y: number) => void;
  cerrarMenuContextualElementos?: () => void;
  obtenerElementoContextualActual?: () => { tipo: string } | null;
  abrirPopoverEstiloFigura?: (el: unknown) => void;
  reemplazarImagenElementoMover?: (el: unknown) => void;
  rotarImagenElementoMover?: (el: unknown, deg: number, absoluto?: boolean) => void;
  restablecerRotacionImagenMover?: (el: unknown) => void;
  cambiarCapaElementoMover?: (el: unknown, accion: string) => void;
  eliminarElementoMover?: (el: unknown) => void;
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

test.describe('LiraLoud v3 — Cursores, Cuadro de Texto y Menú Contextual de Elementos (3.4D)', () => {
  test('retira scripts/HTML legados, valida LiraEditorCursores, cuadro de texto flotante y menú contextual', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);
    await installEelMock(page, {
      agregar_anotacion_freetext: { success: true },
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    const domCheck = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const hasLegacyScripts = [
        'js/modulos/pdfEditorCursores.js',
        'js/navegacion/cuadroTexto.js',
        'js/navegacion/menuContextualElementos.js',
      ].filter((j) => srcs.some((s) => s.includes(j)));
      const hasLegacyHtml = document.querySelectorAll('[data-componente*="toolbar-formato.html"]').length > 0;
      const w = (window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp;
      const rect = { left: 100, top: 100, right: 260, bottom: 160 };
      return {
        hasLegacyScripts,
        hasLegacyHtml,
        tieneCursores: typeof w.LiraEditorCursores?.resolverCursorEditor === 'function',
        cursorBorde: w.LiraEditorCursores?.resolverCursorElementoEditable(102, 130, rect, 8),
        cursorCentro: w.LiraEditorCursores?.resolverCursorElementoEditable(180, 130, rect, 8),
      };
    });

    expect(domCheck.hasLegacyScripts).toEqual([]);
    expect(domCheck.hasLegacyHtml).toBe(false);
    expect(domCheck.tieneCursores).toBe(true);
    expect(domCheck.cursorBorde).toBe('move');
    expect(domCheck.cursorCentro).toBe('text');

    await expect(page.locator('#v3-spa-root #toolbar-formato-texto')).toHaveCount(1);
    await expect(page.locator('#v3-spa-root #menu-contextual-elementos')).toHaveCount(1);

    // 1. Crear cuadro de texto flotante, aplicar formato y guardar vía eel.agregar_anotacion_freetext
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp;
      w.rutaPDFActual = '/libros/demo.pdf';
      w.paginaActual = 0;
      w.pdfRectFromCanvas = (r) => [r.x, r.y, r.x + r.w, r.y + r.h];
      w.forzarRenderizadoPDF = () => {};
      w._destruirBienvenida?.();
      document.getElementById('pantalla-bienvenida')?.remove();
      const canvas = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (canvas) { canvas.width = 600; canvas.height = 800; canvas.style.width = '600px'; canvas.style.height = '800px'; }
      const wrapper = document.getElementById('pdf-crop-wrapper') as HTMLElement | null;
      if (wrapper) { wrapper.style.width = '600px'; wrapper.style.height = '800px'; }
      w.activarModoCuadroTexto?.(true);
    });

    await page.locator('#pdf-crop-wrapper').click({ position: { x: 140, y: 140 } });
    const caja = page.locator('#visor-container .caja-texto-flotante').first();
    await expect(caja).toBeVisible();
    await expect(page.locator('#toolbar-formato-texto')).not.toHaveClass(/oculto/);

    await caja.click();
    await page.keyboard.type('Nota flotante v3');
    await page.locator('#btn-fmt-bold').click();
    await expect(page.locator('#btn-fmt-bold')).toHaveClass(/activo/);
    await page.locator('#toolbar-formato-texto .fmt-save-btn').click();

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.filter((c) => c.method === 'agregar_anotacion_freetext').length;
    }).toBe(1);

    const calls = await getEelMockCalls(page);
    const saveCall = calls.find((c) => c.method === 'agregar_anotacion_freetext');
    expect(saveCall?.args[3]).toBe('Nota flotante v3');
    expect((saveCall?.args[4] as { negrita?: boolean })?.negrita).toBe(true);
    await expect(page.locator('#visor-container .caja-texto-flotante')).toHaveCount(0);

    // Crear segunda caja y eliminarla con botón eliminar
    await page.locator('#pdf-crop-wrapper').click({ position: { x: 160, y: 180 } });
    await expect(page.locator('#visor-container .caja-texto-flotante')).toHaveCount(1);
    await page.locator('#toolbar-formato-texto .fmt-action-btn').first().click();
    await expect(page.locator('#visor-container .caja-texto-flotante')).toHaveCount(0);
    await page.evaluate(() => ((window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp).activarModoCuadroTexto?.(false));

    // 2. Menú contextual para imagen, figura y freetext + submenús + Escape + mousedown fuera
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: EditorHerramientasWin & { _ctxLog?: string[] } }).__liraApp;
      w._ctxLog = [];
      w.restablecerRotacionImagenMover = () => w._ctxLog?.push('reset-0');
      w.cambiarCapaElementoMover = (_el, acc) => w._ctxLog?.push(`capa:${acc}`);
      w.abrirPopoverEstiloFigura = () => w._ctxLog?.push('estilo');
      w.eliminarElementoMover = () => w._ctxLog?.push('eliminar');
    });

    const tMenu = Date.now();
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp).abrirMenuContextualElemento?.({ tipo: 'imagen', id: 'img1' }, 180, 180);
    });
    const menu = page.locator('#menu-contextual-elementos');
    await expect(menu).toHaveCSS('display', 'block');
    expect(Date.now() - tMenu).toBeLessThan(1000);
    await expect(menu.locator('[data-accion="reemplazar"]')).toHaveCount(1);
    await expect(menu.locator('#submenu-rotar-elementos')).toHaveCount(1);
    await expect(menu.locator('#submenu-capas-elementos')).toHaveCount(1);

    await menu.locator('[data-accion="rotar"]').click();
    await menu.locator('[data-accion="restablecer-0"]').click();
    await expect(menu).toHaveCSS('display', 'none');

    // Figura + Escape
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp).abrirMenuContextualElemento?.({ tipo: 'figura', id: 'fig1' }, 200, 200);
    });
    await expect(menu.locator('[data-accion="estilo"]')).toHaveCount(1);
    await expect(menu.locator('[data-accion="reemplazar"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCSS('display', 'none');

    // FreeText + mousedown fuera
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: EditorHerramientasWin }).__liraApp).abrirMenuContextualElemento?.({ tipo: 'freetext', id: 'ft1' }, 220, 220);
    });
    await expect(menu.locator('#submenu-capas-elementos')).toHaveCount(1);
    await expect(menu.locator('[data-accion="eliminar"]')).toHaveCount(1);
    await page.mouse.click(10, 10);
    await expect(menu).toHaveCSS('display', 'none');

    const ctxLog = await page.evaluate(() => ((window as unknown as { __liraApp: { _ctxLog?: string[] } }).__liraApp)._ctxLog ?? []);
    expect(ctxLog).toEqual(['reset-0']);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
