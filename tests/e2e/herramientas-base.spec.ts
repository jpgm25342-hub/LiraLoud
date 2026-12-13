import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface HerramientasWindowView {
  abrirModalCreditos?: () => Promise<void> | void;
  cerrarModalCreditos?: () => void;
  abrirLanzador?: () => void;
  cerrarLanzador?: () => void;
  lanzarAbrirURL?: () => void;
  ejecutarImportarURL?: () => Promise<void>;
  lanzarAbrirTexto?: () => void;
  ejecutarImportarTexto?: () => Promise<void>;
  aplicarAtajosAlNavegador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string, temp?: boolean, cap?: boolean, opts?: unknown) => Promise<void>;
  textoEditandoActivo?: boolean;
}

function attachPageMonitors(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  badResponses: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`);
  });
  return { consoleErrors, pageErrors, badResponses };
}

async function prepararAppHerramientas(page: Page): Promise<void> {
  await installEelMock(page, {
    abrir_documento_legal: { ok: true },
    importar_url_como_pdf: { ok: true, ruta: 'C:/tmp/web-import.pdf' },
    importar_texto_como_pdf: { ok: true, ruta: 'C:/tmp/texto-import.pdf' },
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: HerramientasWindowView }).__liraApp;
    win.abrirDocumentoDesdeRuta = async () => {};
  });
}

test.describe('LiraLoud v3 — Herramientas Base, Créditos, WebReader y Atajos', () => {
  test('retira scripts/fragmentos legados y valida Modal Créditos', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachPageMonitors(page);
    await prepararAppHerramientas(page);

    const estadoDom = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const spaRoot = document.getElementById('v3-spa-root');
      const idsSpa = new Set<string>();
      spaRoot?.querySelectorAll('[id]').forEach((el) => { if (el.id) idsSpa.add(el.id); });
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.id && idsSpa.has(el.id)) conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1);
      });
      return {
        tieneAtajosJs: srcs.some((s) => s.includes('js/navegacion/atajos.js')),
        tieneCreditosJs: srcs.some((s) => s.includes('js/modulos/creditosModal.js')),
        tieneWebReaderJs: srcs.some((s) => s.includes('js/navegacion/webReader.js')),
        tieneFragmentoCreditos: document.querySelectorAll('[data-componente="componentes/modales/creditos.html"]').length > 0,
        idsDuplicados: [...conteo.entries()].filter(([, n]) => n > 1).map(([id]) => id),
      };
    });
    expect(estadoDom.tieneAtajosJs).toBe(false);
    expect(estadoDom.tieneCreditosJs).toBe(false);
    expect(estadoDom.tieneWebReaderJs).toBe(false);
    expect(estadoDom.tieneFragmentoCreditos).toBe(false);
    expect(estadoDom.idsDuplicados).toEqual([]);

    const modal = page.locator('#v3-spa-root > #modal-creditos[data-v3-modal="true"]');
    await expect(modal).toHaveCount(1);
    await expect(modal).toHaveCSS('display', 'none');

    const t0 = Date.now();
    await page.evaluate(() => { void ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).abrirModalCreditos?.(); });
    await expect(modal).toHaveCSS('display', 'flex');
    expect(Date.now() - t0).toBeLessThan(1000);

    await expect(page.locator('#creditos-contenido .creditos-banner').first()).toContainText('LIRALOUD');
    await expect(page.locator('#creditos-contenido .creditos-link').first()).toHaveAttribute('href', /^https?:\/\//);

    await page.locator('#modal-creditos .modal-creditos-btn-sec').click();
    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'abrir_documento_legal' && c.args[0] === 'CREDITS.txt')).toBe(true);

    await page.locator('#modal-creditos .modal-creditos-close').click();
    await expect(modal).toHaveCSS('display', 'none');

    await page.evaluate(() => { void ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).abrirModalCreditos?.(); });
    await expect(modal).toHaveCSS('display', 'flex');
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCSS('display', 'none');

    await page.evaluate(() => { void ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).abrirModalCreditos?.(); });
    await expect(modal).toHaveCSS('display', 'flex');
    await modal.click({ position: { x: 4, y: 4 } });
    await expect(modal).toHaveCSS('display', 'none');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Lanzador WebReader importa URL/texto y valida campo vacío', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachPageMonitors(page);
    await prepararAppHerramientas(page);

    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).abrirLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).toHaveClass(/activo/);

    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).lanzarAbrirURL?.());
    await expect(page.locator('#lira-url-submodal')).toHaveClass(/activo/);
    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).ejecutarImportarURL?.());
    await expect(page.locator('#lira-url-estado')).toHaveClass(/error/);

    await page.locator('#lira-url-input').fill('https://example.com/articulo');
    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).ejecutarImportarURL?.());
    await expect(page.locator('#lira-lanzador-overlay')).not.toHaveClass(/activo/);

    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).lanzarAbrirTexto?.());
    await expect(page.locator('#lira-texto-submodal')).toHaveClass(/activo/);
    await page.locator('#lira-texto-input').fill('Texto de prueba para lectura');
    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).ejecutarImportarTexto?.());
    await expect(page.locator('#lira-lanzador-overlay')).not.toHaveClass(/activo/);

    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).abrirLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).toHaveClass(/activo/);
    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).cerrarLanzador?.());
    await expect(page.locator('#lira-lanzador-overlay')).not.toHaveClass(/activo/);

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'importar_url_como_pdf' && c.args[0] === 'https://example.com/articulo')).toBe(true);
    expect(calls.some((c) => c.method === 'importar_texto_como_pdf' && c.args[0] === 'Texto de prueba para lectura')).toBe(true);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Atajos de teclado despachan en foco normal e ignoran inputs y textoEditandoActivo', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachPageMonitors(page);
    await prepararAppHerramientas(page);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).aplicarAtajosAlNavegador?.();
      (document.activeElement as HTMLElement | null)?.blur?.();
    });

    await page.keyboard.press('Tab');
    await expect(page.locator('#modal-diccionario')).toHaveCSS('display', 'flex');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-diccionario')).toHaveCSS('display', 'none');

    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).lanzarAbrirURL?.());
    await page.locator('#lira-url-input').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#modal-diccionario')).toHaveCSS('display', 'none');
    await page.evaluate(() => ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).cerrarLanzador?.());

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: HerramientasWindowView }).__liraApp).textoEditandoActivo = true;
      (document.activeElement as HTMLElement | null)?.blur?.();
    });
    await page.keyboard.press('Tab');
    await expect(page.locator('#modal-diccionario')).toHaveCSS('display', 'none');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
