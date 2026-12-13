import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface BuscadorOcrWindowView {
  eel?: { _exposed_functions?: Record<string, unknown> };
  pywebview?: { api?: Record<string, (...args: unknown[]) => Promise<unknown>> };
  __eelMockCalls?: Array<{ method: string; args: unknown[] }>;
  totalPaginas?: number;
  resaltadoBusqueda?: unknown;
  resaltadoPagina?: number | null;
  busquedaResultadosPorPagina?: unknown;
  navegarBusquedaPDF?: (delta: number) => void;
  abrirModalOCRDecision?: () => void;
  cambiarIdiomaOCR?: (idioma: string, guardar?: boolean) => void;
  toggleOcrAltaPrecision?: (activo?: boolean, guardar?: boolean) => void;
  abrirModalRangoOCR?: () => void;
  actualizar_progreso_ocr_batch?: (a: number, t: number, p: number, eta?: string) => void;
  cancelarBatchOCRYLeer?: () => void;
}

const MINIATURA_PNG =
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

async function prepararBuscadorOcrApp(page: Page) {
  await installEelMock(page, {
    obtener_miniatura_pagina: MINIATURA_PNG,
    ejecutar_batch_ocr: { ok: true },
    cancelar_batch_ocr: { ok: true },
  });
  await page.addInitScript(() => {
    const win = window as unknown as BuscadorOcrWindowView;
    const api = win.pywebview?.api;
    if (!api) return;
    api.buscar_texto_avanzado = async (query: unknown, pagIni: unknown, offIni: unknown) => {
      win.__eelMockCalls?.push({ method: 'buscar_texto_avanzado', args: [query, pagIni, offIni] });
      if (pagIni === 0) {
        return {
          resultados: [
            { pagina: 1, frase: '...uno...', coords: [10, 20, 40, 30] },
            { pagina: 2, frase: '...dos...', coords: [15, 25, 45, 35] },
          ],
          hay_mas: true, siguiente_pagina: 2, siguiente_offset: 0,
        };
      }
      return {
        resultados: [
          { pagina: 2, frase: '...dos...', coords: [15, 25, 45, 35] },
          { pagina: 3, frase: '...tres...', coords: [20, 30, 50, 40] },
        ],
        hay_mas: false, siguiente_pagina: null, siguiente_offset: 0,
      };
    };
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('LiraLoud v3 — Buscador PDF y Modales OCR (3.4B)', () => {
  test('retira scripts/html legados, valida Buscador PDF y flujo completo de OCR', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);
    await prepararBuscadorOcrApp(page);

    const estadoDom = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const spa = document.getElementById('v3-spa-root');
      const idsSpa = new Set<string>();
      spa?.querySelectorAll('[id]').forEach((el) => { if (el.id) idsSpa.add(el.id); });
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.id && idsSpa.has(el.id)) conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1);
      });
      return {
        tieneBuscadorJs: srcs.some((s) => s.includes('js/navegacion/buscadorPDF.js')),
        tieneOcrJs: srcs.some((s) => s.includes('js/modulos/ocrManager.js')),
        placeholdersRestantes: ['buscador.html', 'ocr-decision.html', 'ocr-rango.html', 'ocr-progreso.html']
          .filter((h) => document.querySelectorAll(`[data-componente*="${h}"]`).length > 0),
        idsDuplicados: [...conteo.entries()].filter(([, n]) => n > 1).map(([id]) => id),
      };
    });
    expect(estadoDom.tieneBuscadorJs).toBe(false);
    expect(estadoDom.tieneOcrJs).toBe(false);
    expect(estadoDom.placeholdersRestantes).toEqual([]);
    expect(estadoDom.idsDuplicados).toEqual([]);

    for (const sel of [
      '#v3-spa-root > #panel-busqueda[data-v3-modal="true"]',
      '#v3-spa-root > #modal-ocr-decision[data-v3-modal="true"]',
      '#v3-spa-root > #modal-ocr-rango[data-v3-modal="true"]',
      '#v3-spa-root > #modal-ocr-progreso[data-v3-modal="true"]',
    ]) {
      await expect(page.locator(sel)).toHaveCount(1);
    }

    // --- Flujo Buscador PDF ---
    const tBusq = Date.now();
    await page.keyboard.press('Control+f');
    await expect(page.locator('#panel-busqueda')).toHaveCSS('display', 'block');
    expect(Date.now() - tBusq).toBeLessThan(1000);

    await page.locator('#input-busqueda-pdf').fill('liraloud');
    await page.locator('#input-busqueda-pdf').press('Enter');
    await expect(page.locator('#resultados-busqueda .buscador-resultado-item')).toHaveCount(2);
    await expect(page.locator('#btn-buscar-mas-pdf')).toBeVisible();
    await expect(page.locator('#busqueda-contador')).toHaveText('1/2+');

    await page.locator('#btn-buscar-mas-pdf').click();
    await expect(page.locator('#resultados-busqueda .buscador-resultado-item')).toHaveCount(3);
    await expect(page.locator('#btn-buscar-mas-pdf')).toHaveCount(0);
    await expect(page.locator('#busqueda-contador')).toHaveText('1/3');

    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).navegarBusquedaPDF?.(1));
    await expect(page.locator('#busqueda-contador')).toHaveText('2/3');
    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).navegarBusquedaPDF?.(-1));
    await expect(page.locator('#busqueda-contador')).toHaveText('1/3');
    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).navegarBusquedaPDF?.(-1));
    await expect(page.locator('#busqueda-contador')).toHaveText('3/3');

    await page.keyboard.press('Escape');
    await expect(page.locator('#panel-busqueda')).toHaveCSS('display', 'none');
    const postBusq = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp;
      return { res: w.resaltadoBusqueda, pag: w.resaltadoPagina, mapa: w.busquedaResultadosPorPagina };
    });
    expect(postBusq).toEqual({ res: null, pag: null, mapa: null });

    // --- Flujo OCR ---
    const callbacksOk = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      const exp = ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).eel?._exposed_functions ?? {};
      const keys = [
        'notificar_inicio_ocr_pagina', 'notificar_fin_ocr_pagina',
        'actualizar_progreso_ocr_batch', 'finalizar_batch_ocr', 'abrir_desde_extension',
      ];
      return keys.every((k) => typeof w[k] === 'function' && typeof exp[k] === 'function');
    });
    expect(callbacksOk).toBe(true);

    const tOcr = Date.now();
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp;
      w.totalPaginas = 5;
      w.abrirModalOCRDecision?.();
    });
    await expect(page.locator('#modal-ocr-decision')).toHaveCSS('display', 'flex');
    expect(Date.now() - tOcr).toBeLessThan(1000);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp;
      w.cambiarIdiomaOCR?.('chinese');
      w.toggleOcrAltaPrecision?.(true);
    });
    await expect(page.locator('#sel-ocr-idioma-decision')).toHaveValue('chinese');
    await expect(page.locator('#chk-ocr-alta-precision-decision')).toBeChecked();

    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).abrirModalRangoOCR?.());
    await expect(page.locator('#modal-ocr-rango')).toHaveCSS('display', 'flex');
    await expect(page.locator('#ocr-rango-img-desde')).toHaveAttribute('src', MINIATURA_PNG, { timeout: 3000 });
    await expect(page.locator('#ocr-rango-img-hasta')).toHaveAttribute('src', MINIATURA_PNG, { timeout: 3000 });
    await expect(page.locator('#ocr-rango-resumen')).toContainText('5 páginas (Págs. 1 a 5)');

    await page.locator('#btn-ocr-rango-confirmar').click();
    await expect(page.locator('#modal-ocr-progreso')).toHaveCSS('display', 'flex');

    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).actualizar_progreso_ocr_batch?.(2, 5, 40, '10s'));
    await expect(page.locator('#barra-ocr-progreso-fill')).toHaveAttribute('style', /width:\s*40%/);
    await expect(page.locator('#ocr-progreso-contador')).toHaveText('Página 2 de 5');
    await expect(page.locator('#ocr-progreso-porcentaje')).toHaveText('40%');
    await expect(page.locator('#ocr-progreso-tiempo-texto')).toHaveText('Tiempo estimado: 10s');

    await page.evaluate(() => ((window as unknown as { __liraApp: BuscadorOcrWindowView }).__liraApp).cancelarBatchOCRYLeer?.());
    await expect(page.locator('#modal-ocr-progreso')).toHaveCSS('display', 'none');

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'buscar_texto_avanzado')).toBe(true);
    expect(calls.some((c) => c.method === 'establecer_idioma_ocr_rpc' && c.args[0] === 'chinese')).toBe(true);
    expect(calls.some((c) => c.method === 'establecer_modo_ocr_precision' && c.args[0] === true)).toBe(true);
    expect(calls.some((c) => c.method === 'obtener_miniatura_pagina')).toBe(true);
    expect(calls.some((c) => c.method === 'ejecutar_batch_ocr' && c.args[0] === 0 && c.args[1] === 5)).toBe(true);
    expect(calls.some((c) => c.method === 'cancelar_batch_ocr')).toBe(true);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
