import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface PdfBridgeWindow {
  _promesaCargaPaginaActual?: unknown;
  rutaPDFActual?: string;
  paginaActual?: number;
  totalPaginas?: number;
  datosPagina?: { pagina?: number; oraciones?: unknown[] } | null;
  cortesV?: Array<{ x: number; yMin?: number; yMax?: number }>;
  limitesH?: Record<string, [number, number]>;
  zonasExcluidas?: Array<[number, number, number, number]>;
  memoriaLayout?: Record<string, Record<string, unknown>>;
  abrirDocumentoDesdeRuta?: (ruta: string, esTemporal?: boolean, esCaptura?: boolean) => Promise<void>;
  cargarPagina?: (num: number) => Promise<void>;
  esperarCargaPaginaActual?: () => Promise<void>;
  agregarCorteV?: () => void;
  eliminarCorteVPorIndice?: (idx: number) => boolean;
  restablecerLimitesHorizontales?: () => void;
  limpiarZonasExcluidas?: () => void;
  autoDetectarLayoutActual?: () => Promise<void>;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  pywebview?: { api: Record<string, (...args: unknown[]) => Promise<unknown>> };
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaMock(pagina: number, totalPaginas = 4): Record<string, unknown> {
  return {
    pagina,
    total_paginas: totalPaginas,
    ancho_pagina_pdf: 600,
    alto_pagina_pdf: 800,
    factor_zoom: 1.5,
    ancho_img: 900,
    alto_img: 1200,
    imagen: PNG_1X1,
    oraciones: [{ texto: `Oración página ${pagina}`, rects: [[10, 10, 100, 30]], palabras: [] }],
  };
}

function attachErrorListeners(page: Page): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  return { consoleErrors, pageErrors };
}

async function prepararVisorPdf(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, idioma_ui: 'es', modo_privacidad: false },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 4, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 900, alto_img: 1200 },
    obtener_pagina_data: crearPaginaMock(0, 4) as EelMockResponseMap['obtener_pagina_data'],
    guardar_progreso_libro: { ok: true },
    ...overrides,
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('LiraLoud v3 — Motor PDF en TypeScript puro', () => {
  test('index.html sin scripts legados y sin window._promesaCargaPaginaActual', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorPdf(page);

    const estado = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      return {
        tieneLegacyPdfManager: scripts.some((s) => s.includes('pdfManager.js')),
        tieneLegacyPdfCarga: scripts.some((s) => s.includes('pdfCargaPagina.js')),
        tieneLegacyPdfLayout: scripts.some((s) => s.includes('pdfLayoutCortes.js')),
        promesaLegacy: win._promesaCargaPaginaActual,
        tieneCargarPagina: typeof win.cargarPagina === 'function',
        tieneEsperar: typeof win.esperarCargaPaginaActual === 'function',
      };
    });

    expect(estado.tieneLegacyPdfManager).toBe(false);
    expect(estado.tieneLegacyPdfCarga).toBe(false);
    expect(estado.tieneLegacyPdfLayout).toBe(false);
    expect(estado.promesaLegacy).toBeUndefined();
    expect(estado.tieneCargarPagina).toBe(true);
    expect(estado.tieneEsperar).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('abrirDocumentoDesdeRuta limpia editor con replaceChildren(), restaura progreso sin dañar #lbl-sensibilidad en <1000ms', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorPdf(page, {
      cargar_progreso_libro: {
        ultima_pagina: 2,
        layouts: { '2': { cortesV: [{ x: 300, yMin: 0, yMax: 800 }], limitesH: { '0': [20, 780] }, zonasExcluidas: [[5, 5, 40, 40]] } },
        segmentacion: { usarBloquesNativos: false, sensibilidadSalto: 1.3, detectarSangria: false },
      } as EelMockResponseMap['cargar_progreso_libro'],
      obtener_pagina_data: crearPaginaMock(2, 4) as EelMockResponseMap['obtener_pagina_data'],
    });

    const duracionMs = await page.evaluate(async () => {
      const capa = document.getElementById('lira-pdf-text-editor-layer');
      if (capa) {
        const span = document.createElement('span');
        span.id = 'nodo-huerfano-previo';
        span.textContent = 'previo';
        capa.appendChild(span);
      }
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      const t0 = performance.now();
      await win.abrirDocumentoDesdeRuta?.('C:/libros/prueba_v3.pdf');
      return performance.now() - t0;
    });

    expect(duracionMs).toBeLessThan(1000);
    await expect(page.locator('#lira-pdf-text-editor-layer > *')).toHaveCount(0);
    await expect(page.locator('#input-pagina-actual')).toHaveValue('3');
    await expect(page.locator('#total-paginas-texto')).toHaveText('/ 4');

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp).abrirConfiguracionEnTab?.('tab-karaoke');
    });
    await expect(page.locator('#lbl-sensibilidad')).toHaveText('1.3');
    await page.locator('#rng-sensibilidad-salto').fill('1.7');
    await expect(page.locator('#lbl-sensibilidad')).toHaveText('1.7');

    const estadoWin = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      return { ruta: win.rutaPDFActual, pag: win.paginaActual };
    });
    expect(estadoWin).toEqual({ ruta: 'C:/libros/prueba_v3.pdf', pag: 2 });
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('concurrencia + Promise.withResolvers(): descarta pág. 0 rezagada y resuelve esperarCargaPaginaActual()', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorPdf(page);

    const resultado = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      win.rutaPDFActual = 'C:/libros/concurrencia.pdf';
      win.totalPaginas = 4;

      let resolverPag0!: (val: unknown) => void;
      const promesaPag0 = new Promise((r) => { resolverPag0 = r; });

      if (win.pywebview?.api) {
        win.pywebview.api.obtener_pagina_data = (num: unknown) => {
          if (num === 0) return promesaPag0;
          return Promise.resolve({
            pagina: 1, total_paginas: 4, ancho_pagina_pdf: 600, alto_pagina_pdf: 800,
            factor_zoom: 1.5, ancho_img: 900, alto_img: 1200,
            imagen: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
            oraciones: [{ texto: 'Página 1 vigente', rects: [[10, 10, 80, 30]], palabras: [] }],
          });
        };
      }

      const carga0 = win.cargarPagina?.(0);
      const carga1 = win.cargarPagina?.(1);
      const esperaActiva = win.esperarCargaPaginaActual?.();
      await carga1;
      await esperaActiva;

      resolverPag0({
        pagina: 0, total_paginas: 4, ancho_pagina_pdf: 600, alto_pagina_pdf: 800,
        factor_zoom: 1.5, ancho_img: 900, alto_img: 1200,
        imagen: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        oraciones: [{ texto: 'Página 0 rezagada', rects: [[10, 10, 80, 30]], palabras: [] }],
      });
      await carga0;
      await win.esperarCargaPaginaActual?.();

      const btnNext = document.getElementById('btn-next');
      return {
        paginaDatos: win.datosPagina?.pagina,
        paginaActual: win.paginaActual,
        promesaLegacy: win._promesaCargaPaginaActual,
        btnNextBloqueado: btnNext?.classList.contains('nav-bloqueado-cargando') ?? false,
      };
    });

    expect(resultado.paginaDatos).toBe(1);
    expect(resultado.paginaActual).toBe(1);
    expect(resultado.promesaLegacy).toBeUndefined();
    expect(resultado.btnNextBloqueado).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('cortesV / límitesH / zonasExcluidas / autoDetectarLayoutActual con aislamiento structuredClone', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorPdf(page, {
      autodetectar_layout_pagina: {
        exito: true,
        cortesV: [280],
        limitesH: { '0': [30, 770], '1': [40, 760] },
        zonasExcluidas: [[12, 24, 96, 120]],
      } as EelMockResponseMap['autodetectar_layout_pagina'],
    });

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      await win.abrirDocumentoDesdeRuta?.('C:/libros/cortes.pdf');
      win.agregarCorteV?.();
      win.eliminarCorteVPorIndice?.(0);
      win.restablecerLimitesHorizontales?.();
      win.limpiarZonasExcluidas?.();
      await win.autoDetectarLayoutActual?.();

      if (win.limitesH?.['0']) win.limitesH['0'][0] = 999;
      if (win.zonasExcluidas?.[0]) win.zonasExcluidas[0][0] = 888;
    });

    const aislamiento = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      const mem0 = win.memoriaLayout?.['0'] as {
        limitesH?: Record<string, [number, number]>;
        zonasExcluidas?: Array<[number, number, number, number]>;
      } | undefined;
      return {
        memLim0: mem0?.limitesH?.['0']?.[0],
        memZona0: mem0?.zonasExcluidas?.[0]?.[0],
      };
    });

    expect(aislamiento.memLim0).toBe(30);
    expect(aislamiento.memZona0).toBe(12);

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'guardar_progreso_libro')).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('modo_privacidad bloquea pretraducir_bloque_paginas y fuerza motor offline en pre_renderizar_bloque_paginas', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorPdf(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
        alto_rendimiento: true,
        traduccion_activa: true,
        traduccion_motor: 'online',
        pretraducir_paginas: true,
      },
    });

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: PdfBridgeWindow }).__liraApp;
      await win.abrirDocumentoDesdeRuta?.('C:/libros/privacidad.pdf');
    });

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'pre_renderizar_bloque_paginas');
      })
      .toBe(true);

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'pretraducir_bloque_paginas')).toBe(false);
    const preRenderCall = calls.find((c) => c.method === 'pre_renderizar_bloque_paginas');
    const tradCfg = preRenderCall?.args[4] as { motor?: string } | null;
    expect(tradCfg?.motor).toBe('offline');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
