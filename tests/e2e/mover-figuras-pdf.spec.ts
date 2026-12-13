import { expect, test, type Page } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface MoverFigurasWin {
  _destruirBienvenida?: () => void;
  rutaPDFActual?: string;
  paginaActual?: number;
  datosPagina?: {
    factor_zoom?: number;
    ancho_pagina_pdf?: number;
    alto_pagina_pdf?: number;
    ancho_img?: number;
    alto_img?: number;
  };
  cargarPagina?: (pag: number) => Promise<void>;
  LiraPdfEditorUtils?: {
    proyectarPdfACanvas?: (bbox: [number, number, number, number]) => { x: number; y: number; w: number; h: number };
    proyectarCanvasAPdf?: (rect: { x: number; y: number; w: number; h: number }) => [number, number, number, number];
  };
  toggleModoMoverElementos?: (activo?: boolean) => void;
  toggleModoFiguras?: (activo?: boolean) => void;
  abrirPopoverEstiloFigura?: (el: unknown, anchor?: HTMLElement | null) => void;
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

test.describe('LiraLoud v3 — Mover Elementos y Figuras PDF (3.4E Etapa B)', () => {
  test('retira los 5 scripts legados y valida flujos completos de Mover Elementos y Figuras PDF', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);
    await installEelMock(page, {
      obtener_elementos_pagina: {
        success: true,
        elementos: [{ id: 'img-101', tipo: 'imagen', xref: 101, bbox: [40, 40, 140, 140], angulo_rotacion: 0 }],
      },
      rotar_imagen_pdf: { success: true, xref: 101, bbox: [40, 40, 140, 140] },
      cambiar_capa_elemento_rpc: { success: true, xref: 101, bbox: [40, 40, 140, 140] },
      eliminar_elemento_pdf: { success: true },
      deshacer_edicion_pdf: { success: true, pagina_idx: 0 },
      crear_figura_pdf_rpc: {
        success: true,
        xref: 202,
        tipo_figura: 'rect',
        bbox: [80, 110, 160, 180],
        color_borde: '#e74c3c',
        color_relleno: null,
        grosor: 2,
      },
      editar_figura_pdf_rpc: {
        success: true,
        xref: 203,
        bbox: [80, 110, 160, 180],
        color_borde: '#10b981',
        color_relleno: null,
        grosor: 4,
      },
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    const domCheck = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '');
      const legacyPresentes = [
        'js/navegacion/pdfEditorUtils.js',
        'js/navegacion/moverElementos.js',
        'js/navegacion/moverElementosAcciones.js',
        'js/navegacion/figurasPdf.js',
        'js/navegacion/figurasPdfDibujo.js',
      ].filter((j) => srcs.some((s) => s.includes(j)));
      const w = (window as unknown as { __liraApp: MoverFigurasWin }).__liraApp;
      return {
        legacyPresentes,
        tieneUtils: typeof w.LiraPdfEditorUtils?.proyectarPdfACanvas === 'function',
        tieneMover: typeof w.toggleModoMoverElementos === 'function',
        tieneFiguras: typeof w.toggleModoFiguras === 'function',
        tienePopover: typeof w.abrirPopoverEstiloFigura === 'function',
      };
    });

    expect(domCheck.legacyPresentes).toEqual([]);
    expect(domCheck.tieneUtils).toBe(true);
    expect(domCheck.tieneMover).toBe(true);
    expect(domCheck.tieneFiguras).toBe(true);
    expect(domCheck.tienePopover).toBe(true);

    await expect(page.locator('#v3-spa-root #toolbar-figuras-pdf')).toHaveCount(1);
    await expect(page.locator('#v3-spa-root #popover-estilo-figura')).toHaveCount(1);

    // Preparar escena del visor PDF
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: MoverFigurasWin }).__liraApp;
      w.rutaPDFActual = '/libros/demo.pdf';
      w.paginaActual = 0;
      w.datosPagina = {
        factor_zoom: 1.5,
        ancho_pagina_pdf: 400,
        alto_pagina_pdf: 600,
        ancho_img: 600,
        alto_img: 800,
      };
      w.cargarPagina = async () => {};
      w._destruirBienvenida?.();
      document.getElementById('pantalla-bienvenida')?.remove();
      const visor = document.getElementById('visor-container') as HTMLElement | null;
      if (visor) { visor.style.position = 'relative'; visor.style.width = '600px'; visor.style.height = '800px'; }
      const canvas = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (canvas) { canvas.width = 600; canvas.height = 800; canvas.style.width = '600px'; canvas.style.height = '800px'; }
      const wrapper = document.getElementById('pdf-crop-wrapper') as HTMLElement | null;
      if (wrapper) { wrapper.style.width = '600px'; wrapper.style.height = '800px'; }
    });

    // 1. Flujo Mover Elementos
    await page.evaluate(() => ((window as unknown as { __liraApp: MoverFigurasWin }).__liraApp).toggleModoMoverElementos?.(true));
    const cajaMover = page.locator('#lira-mover-elementos-layer .mover-el-box').first();
    await expect(cajaMover).toBeVisible();

    await cajaMover.click();
    await expect(cajaMover.locator('.mover-handle')).toHaveCount(8);

    // Acciones contextuales: rotar, capas, eliminar
    await cajaMover.click({ button: 'right' });
    const menu = page.locator('#menu-contextual-elementos');
    await expect(menu).toBeVisible();
    await menu.locator('[data-accion="rotar"]').click();
    await menu.locator('[data-angulo="90"]').click();

    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'rotar_imagen_pdf').length).toBe(1);

    await cajaMover.click({ button: 'right' });
    await menu.locator('[data-accion="capas"]').click();
    await menu.locator('[data-capa="subir"]').click();

    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'cambiar_capa_elemento_rpc').length).toBe(1);

    // Deshacer con Ctrl+Z
    await page.keyboard.press('Control+z');
    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'deshacer_edicion_pdf').length).toBe(1);

    await cajaMover.click({ button: 'right' });
    await menu.locator('[data-accion="eliminar"]').click();
    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'eliminar_elemento_pdf').length).toBe(1);

    await page.evaluate(() => ((window as unknown as { __liraApp: MoverFigurasWin }).__liraApp).toggleModoMoverElementos?.(false));
    await expect(page.locator('#lira-mover-elementos-layer .mover-el-box')).toHaveCount(0);

    // 2. Flujo Figuras PDF
    const tFiguras = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: MoverFigurasWin }).__liraApp).toggleModoFiguras?.(true));
    const toolbarFig = page.locator('#toolbar-figuras-pdf');
    await expect(toolbarFig).toBeVisible();
    expect(Date.now() - tFiguras).toBeLessThan(1000);

    // Cambio a Flecha oculta relleno; volver a Rectángulo lo muestra
    await toolbarFig.locator('.btn-figura-tipo[data-tipo="arrow"]').click();
    await expect(page.locator('#toolbar-item-relleno')).toBeHidden();
    await toolbarFig.locator('.btn-figura-tipo[data-tipo="rect"]').click();
    await expect(page.locator('#toolbar-item-relleno')).toBeVisible();

    // Dibujo interactivo sobre #visor-container
    const visorBox = await page.locator('#visor-container').boundingBox();
    expect(visorBox).not.toBeNull();
    const sx = (visorBox?.x ?? 0) + 120;
    const sy = (visorBox?.y ?? 0) + 160;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + 120, sy + 90);
    await page.mouse.up();

    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'crear_figura_pdf_rpc').length).toBe(1);
    await expect(page.locator('#figura-recien-creada-box')).toBeVisible();
    await expect(page.locator('#popover-estilo-figura')).toBeVisible();

    // Cambio de color/grosor en popover
    await page.locator('#pop-color-borde-fig').fill('#10b981');
    await page.locator('#pop-select-grosor-fig').selectOption('4');
    await expect.poll(async () => (await getEelMockCalls(page)).filter((c) => c.method === 'editar_figura_pdf_rpc').length).toBeGreaterThanOrEqual(2);

    // Escape limpia selección y cierra popover
    await page.keyboard.press('Escape');
    await expect(page.locator('#figura-recien-creada-box')).toHaveCount(0);
    await expect(page.locator('#popover-estilo-figura')).toBeHidden();

    // Desactivar modo figuras limpia toolbar y clase
    await page.evaluate(() => ((window as unknown as { __liraApp: MoverFigurasWin }).__liraApp).toggleModoFiguras?.(false));
    await expect(toolbarFig).toBeHidden();
    await expect(page.locator('#visor-container')).not.toHaveClass(/modo-figuras-activo/);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
