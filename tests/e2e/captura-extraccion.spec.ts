import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface CapturaWindowView {
  rutaPDFActual?: string;
  toggleModoRecorteExtraccion?: (forzar?: boolean) => void;
  abrirModalGuardarCaptura?: (dataUrl: string, paginaIdx: number) => void;
  confirmarGuardarCaptura?: () => Promise<void>;
  cargarExtraccionesCompletas?: () => Promise<void>;
  cambiarTabExtraccion?: (tab: 'todas' | 'textos' | 'capturas') => void;
  mostrarPanelSubrayados?: () => void;
}

const PNG_DEMO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  page.on('response', (res) => { if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`); });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Captura de Recortes y Menú Contextual (3.4C)', () => {
  test('retira capturaExtraccion.js/HTMLs, valida recorte, modales guardar/ver, tabs y eliminación', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);
    await installEelMock(page, {
      guardar_captura_extraccion: { success: true },
      eliminar_captura_extraccion: { success: true },
      obtener_todos_subrayados: {
        success: true,
        subrayados: [{ id: 'sub_1', texto: 'Texto resaltado demo', color: '#FFFF00', pagina: 0 }],
      },
      obtener_capturas_libro: {
        success: true,
        capturas: [{ id: 'cap_1', titulo: 'Diagrama de Flujo', pagina: 1, data_url: PNG_DEMO }],
      },
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    const domCheck = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const spa = document.getElementById('v3-spa-root');
      const idsSpa = new Set<string>();
      spa?.querySelectorAll('[id]').forEach((el) => { if (el.id) idsSpa.add(el.id); });
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.id && idsSpa.has(el.id)) conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1);
      });
      return {
        tieneCapturaJs: srcs.some((s) => s.includes('js/navegacion/capturaExtraccion.js')),
        placeholders: ['captura-guardar.html', 'captura-ver.html', 'menus-contextuales.html']
          .filter((h) => document.querySelectorAll(`[data-componente*="${h}"]`).length > 0),
        idsDuplicados: [...conteo.entries()].filter(([, n]) => n > 1).map(([id]) => id),
      };
    });
    expect(domCheck.tieneCapturaJs).toBe(false);
    expect(domCheck.placeholders).toEqual([]);
    expect(domCheck.idsDuplicados).toEqual([]);

    for (const sel of [
      '#v3-spa-root > #modal-guardar-captura[data-v3-modal="true"]',
      '#v3-spa-root > #modal-ver-captura[data-v3-modal="true"]',
      '#v3-spa-root > #menu-contextual',
      '#menu-contextual #opcion-leer',
      '#menu-contextual #opcion-copiar',
      '#menu-contextual #opcion-buscar',
      '#menu-contextual #opcion-agregar-dicc',
    ]) {
      await expect(page.locator(sel)).toHaveCount(1);
    }

    // 1. Modo recorte + Escape
    await page.evaluate(() => ((window as unknown as { __liraApp: CapturaWindowView }).__liraApp).toggleModoRecorteExtraccion?.(true));
    await expect(page.locator('#capa-seleccion-recorte')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#capa-seleccion-recorte')).toHaveCount(0);

    // 2. Modal guardar captura + edición + confirmarGuardarCaptura
    const tGuardar = Date.now();
    await page.evaluate((img) => {
      const w = (window as unknown as { __liraApp: CapturaWindowView }).__liraApp;
      w.rutaPDFActual = '/libros/demo.pdf';
      w.abrirModalGuardarCaptura?.(img, 2);
    }, PNG_DEMO);
    await expect(page.locator('#modal-guardar-captura')).toHaveCSS('display', 'flex');
    expect(Date.now() - tGuardar).toBeLessThan(1000);
    await expect(page.locator('#lbl-captura-pagina')).toHaveText('Página 3');

    await page.locator('#input-titulo-captura').fill('Algoritmo Dijkstra');
    await page.evaluate(() => ((window as unknown as { __liraApp: CapturaWindowView }).__liraApp).confirmarGuardarCaptura?.());
    await expect(page.locator('#modal-guardar-captura')).toHaveCSS('display', 'none');

    // 3. Cargar extracciones + contadores + pestañas + lightbox + eliminar
    await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: CapturaWindowView }).__liraApp;
      w.mostrarPanelSubrayados?.();
      await w.cargarExtraccionesCompletas?.();
    });
    await expect(page.locator('#count-ext-todas')).toHaveText('(2)');
    await expect(page.locator('#count-ext-textos')).toHaveText('(1)');
    await expect(page.locator('#count-ext-capturas')).toHaveText('(1)');

    await page.evaluate(() => ((window as unknown as { __liraApp: CapturaWindowView }).__liraApp).cambiarTabExtraccion?.('textos'));
    await expect(page.locator('#card_cap_1')).toHaveCSS('display', 'none');
    await page.evaluate(() => ((window as unknown as { __liraApp: CapturaWindowView }).__liraApp).cambiarTabExtraccion?.('capturas'));
    await expect(page.locator('#card_cap_1')).toHaveCSS('display', 'flex');
    await page.evaluate(() => ((window as unknown as { __liraApp: CapturaWindowView }).__liraApp).cambiarTabExtraccion?.('todas'));

    // Lightbox #modal-ver-captura + Escape
    const tVer = Date.now();
    await page.locator('#card_cap_1 img').click();
    await expect(page.locator('#modal-ver-captura')).toHaveCSS('display', 'flex');
    expect(Date.now() - tVer).toBeLessThan(1000);
    await expect(page.locator('#lightbox-titulo-captura')).toHaveText('Diagrama de Flujo');
    await expect(page.locator('#lightbox-pag-captura')).toHaveText('Página 2');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-ver-captura')).toHaveCSS('display', 'none');

    // Eliminar captura vía confirmación
    await page.locator('#card_cap_1 .capture-delete-btn').click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();
    await expect(page.locator('#card_cap_1')).toHaveCount(0);

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'guardar_captura_extraccion' && c.args[2] === 'Algoritmo Dijkstra')).toBe(true);
    expect(calls.some((c) => c.method === 'eliminar_captura_extraccion' && c.args[0] === 'cap_1')).toBe(true);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
