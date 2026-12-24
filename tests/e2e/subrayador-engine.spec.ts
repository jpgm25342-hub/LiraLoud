import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface SubrayadorBridgeWindow {
  datosPagina?: {
    pagina?: number;
    factor_zoom?: number;
    ancho_img?: number;
    alto_img?: number;
    imagen?: string;
    palabras?: Array<{ texto: string; bbox: [number, number, number, number] }>;
  } | null;
  modoSubrayadorActivo?: boolean;
  modoBorradorActivo?: boolean;
  colorSubrayadorActual?: string;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  toggleModoSubrayador?: (activo?: boolean) => void;
  toggleModoBorrador?: (activo?: boolean) => void;
  setSubrayadoColor?: (colorHex: string, activar?: boolean) => void;
  obtenerCursorSubrayador?: () => string;
  mostrarPanelSubrayados?: () => void;
  cerrarPanelSubrayados?: () => void;
  aplicarFiltrosSubrayados?: () => void;
  limpiarFiltrosSubrayados?: () => void;
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaMock(): Record<string, unknown> {
  const palabras = [
    { texto: 'Hola', bbox: [60, 120, 140, 150] },
    { texto: 'Mundo', bbox: [160, 120, 240, 150] },
    { texto: 'LiraLoud', bbox: [260, 120, 360, 150] },
  ];
  return {
    pagina: 0,
    total_paginas: 2,
    ancho_pagina_pdf: 600,
    alto_pagina_pdf: 800,
    factor_zoom: 1.0,
    ancho_img: 600,
    alto_img: 800,
    imagen: PNG_1X1,
    palabras,
    oraciones: [{ texto: 'Hola Mundo LiraLoud', rects: [[60, 120, 360, 150]], palabras }],
  };
}

function attachErrorListeners(page: Page): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

async function prepararEntornoSubrayador(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  const paginaMock = crearPaginaMock();
  await installEelMock(page, {
    cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, idioma_ui: 'es', modo_privacidad: false, modo_zen: false },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 2, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 600, alto_img: 800 },
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    reaplicar_filtros_desde_snapshot: paginaMock.oraciones as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    agregar_subrayados_lote: { success: true },
    obtener_todos_subrayados: {
      success: true,
      subrayados: [
        { id: 'rag_1', texto: 'Primer texto amarillo', color: '#FFFF00', pagina: 0 },
        { id: 'rag_2', texto: 'Segundo texto cian', color: '#00FFFF', pagina: 1 },
      ],
    },
    obtener_capturas_libro: { success: true, capturas: [] },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: SubrayadorBridgeWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/subrayador_v3.pdf');
  });
  await expect.poll(() =>
    page.evaluate(() => Boolean(((window as unknown as { __liraApp: SubrayadorBridgeWindow }).__liraApp).datosPagina))
  ).toBe(true);
  await page.locator('#lienzo-pdf').scrollIntoViewIfNeeded();
  await expect(page.locator('#btn-highlight')).toBeVisible();
}

async function canvasToClient(page: Page, cx: number, cy: number): Promise<{ x: number; y: number }> {
  return page.evaluate(({ cx, cy }) => {
    const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    return { x: r.left + cx * (r.width / c.width), y: r.top + cy * (r.height / c.height) };
  }, { cx, cy });
}

test.describe('LiraLoud v3 — Motor Subrayador en TypeScript puro', () => {
  test('ausencia de script legado subrayador.js y símbolos puente registrados', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoSubrayador(page);

    const info = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: SubrayadorBridgeWindow }).__liraApp;
      return {
        tieneLegacy: scripts.some((s) => s.includes('navegacion/subrayador.js')),
        toggleSub: typeof w.toggleModoSubrayador === 'function',
        toggleBor: typeof w.toggleModoBorrador === 'function',
        setColor: typeof w.setSubrayadoColor === 'function',
        cursor: typeof w.obtenerCursorSubrayador === 'function',
        mostrar: typeof w.mostrarPanelSubrayados === 'function',
        cerrar: typeof w.cerrarPanelSubrayados === 'function',
        aplicarFiltros: typeof w.aplicarFiltrosSubrayados === 'function',
        limpiarFiltros: typeof w.limpiarFiltrosSubrayados === 'function',
      };
    });

    expect(info.tieneLegacy).toBe(false);
    expect(info.toggleSub).toBe(true);
    expect(info.toggleBor).toBe(true);
    expect(info.setColor).toBe(true);
    expect(info.cursor).toBe(true);
    expect(info.mostrar).toBe(true);
    expect(info.cerrar).toBe(true);
    expect(info.aplicarFiltros).toBe(true);
    expect(info.limpiarFiltros).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('toggle subrayador/borrador con exclusividad y selección de color con cursor SVG sanitizado', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoSubrayador(page);

    await page.locator('#btn-highlight').click();
    await expect(page.locator('#group-highlight')).toHaveClass(/active/);

    await page.locator('#btn-erase').click();
    await expect(page.locator('#group-erase')).toHaveClass(/active/);
    await expect(page.locator('#group-highlight')).not.toHaveClass(/active/);

    await page.locator('#color-dropdown-btn').click();
    await page.locator('#color-palette .color-swatch[data-color="#00FFFF"]').click();

    const estadoColor = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: SubrayadorBridgeWindow }).__liraApp;
      const ink = document.querySelector('#btn-highlight .dynamic-ink')?.getAttribute('fill') ?? '';
      const cursorValido = w.obtenerCursorSubrayador?.() ?? '';
      w.setSubrayadoColor?.('#FF0000" onclick="alert(1)', false);
      const cursorSanitizado = w.obtenerCursorSubrayador?.() ?? '';
      return {
        activo: Boolean(w.modoSubrayadorActivo),
        borrador: Boolean(w.modoBorradorActivo),
        color: w.colorSubrayadorActual,
        ink,
        cursorValido,
        cursorSanitizado,
      };
    });

    expect(estadoColor.activo).toBe(true);
    expect(estadoColor.borrador).toBe(false);
    expect(estadoColor.ink).toBe('#00FFFF');
    expect(estadoColor.cursorValido).toContain('%2300FFFF');
    expect(estadoColor.color).toBe('#FFFF00');
    expect(estadoColor.cursorSanitizado).toContain('%23FFFF00');
    expect(estadoColor.cursorSanitizado).not.toContain('onclick');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('trazo de subrayado sobre el canvas invoca eel.agregar_subrayados_lote', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoSubrayador(page);

    await page.locator('#btn-highlight').click();
    const pInicio = await canvasToClient(page, 90, 135);
    const pFin = await canvasToClient(page, 210, 135);

    await page.mouse.move(pInicio.x, pInicio.y);
    await page.mouse.down();
    await page.mouse.move(pFin.x, pFin.y);
    await page.mouse.up();

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.filter((c) => c.method === 'agregar_subrayados_lote').length;
    }).toBe(1);

    const calls = await getEelMockCalls(page);
    const loteCall = calls.find((c) => c.method === 'agregar_subrayados_lote');
    expect(loteCall?.args[5]).toBe('Hola Mundo');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('panel #modal-subrayados: apertura, filtrado, copia y cierre sin errores', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoSubrayador(page);

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.resolve() },
      });
    });

    await page.locator('#btn-gestor-extraccion').click();
    await expect(page.locator('#modal-subrayados')).toBeVisible();
    await expect(page.locator('#extracted-texts .text-card')).toHaveCount(2);

    await page.locator('#filter-color').selectOption('#00FFFF');
    const visCian = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#extracted-texts .text-card'))
        .filter((el) => (el as HTMLElement).style.display !== 'none').length
    );
    expect(visCian).toBe(1);

    await page.locator('#modal-subrayados .subrayador-limpiar-btn').click();
    const visTodas = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#extracted-texts .text-card'))
        .filter((el) => (el as HTMLElement).style.display !== 'none').length
    );
    expect(visTodas).toBe(2);

    const firstCopyBtn = page.locator('#extracted-texts .text-card .text-card-copy-btn').first();
    await firstCopyBtn.click();
    await expect(firstCopyBtn).toHaveText('¡Copiado!');

    await page.locator('#modal-subrayados .btn-cerrar-ia').click();
    await expect(page.locator('#modal-subrayados')).toBeHidden({ timeout: 2000 });
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('clic con borrador sobre el canvas invoca eel.eliminar_subrayado_punto y quita la tarjeta borrada', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoSubrayador(page, {
      eliminar_subrayado_punto: { success: true, id_borrado: 'rag_1' },
    });

    // Abrir y cerrar el panel para que las tarjetas (#rag_1, #rag_2) existan en el DOM
    await page.locator('#btn-gestor-extraccion').click();
    await expect(page.locator('#extracted-texts .text-card')).toHaveCount(2);
    await page.locator('#modal-subrayados .btn-cerrar-ia').click();
    await expect(page.locator('#modal-subrayados')).toBeHidden({ timeout: 2000 });

    await page.locator('#btn-erase').click();
    await expect(page.locator('#group-erase')).toHaveClass(/active/);

    const pClick = await canvasToClient(page, 100, 135);
    await page.mouse.click(pClick.x, pClick.y);

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.filter((c) => c.method === 'eliminar_subrayado_punto').length;
    }).toBe(1);

    const calls = await getEelMockCalls(page);
    const delCall = calls.find((c) => c.method === 'eliminar_subrayado_punto');
    expect(delCall?.args[0]).toBe('C:/libros/subrayador_v3.pdf');
    expect(delCall?.args[1]).toBe(0);
    expect(typeof delCall?.args[2]).toBe('number');
    expect(typeof delCall?.args[3]).toBe('number');

    await expect(page.locator('#rag_1')).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
