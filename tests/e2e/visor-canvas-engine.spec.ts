import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES, DEFAULT_MOCK_ATAJOS, installEelMock, type EelMockResponseMap,
} from './mocks/eelMock';

interface VisorBridgeWindow {
  datosPagina?: {
    pagina?: number; ancho_pagina_pdf?: number; alto_pagina_pdf?: number;
    factor_zoom?: number; ancho_img?: number; alto_img?: number; imagen?: string;
    oraciones?: Array<{ texto: string; rects: number[][]; palabras: unknown[] }>;
    palabras?: Array<{ texto: string; bbox: [number, number, number, number] }>;
  } | null;
  nivelZoomPDF?: number;
  cortesV?: Array<{ x: number; yMin?: number; yMax?: number } | number>;
  limitesH?: Record<string, [number, number]>;
  zonasExcluidas?: Array<[number, number, number, number]>;
  memoriaLayout?: Record<string, { configuradaManualmente?: boolean; limitesHManual?: boolean }>;
  paginaActual?: number;
  currentReadingSession?: number;
  leyendo?: boolean;
  dibujar?: () => void;
  hexToRGBA?: (hex: string, alpha: number) => string;
  dibujarRecuadroExclusion?: (...args: unknown[]) => void;
  obtenerInteraccionZonaExcluida?: (...args: unknown[]) => unknown;
  dibujarLinea?: (...args: unknown[]) => void;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  abrirConfiguracionEnTab?: (tabId: string) => void;
  aplicarZoomDinamico?: (z: number) => number;
  abrirDiccionario?: () => Promise<void> | void;
  cerrarDiccionario?: () => void;
  abrirTeatro?: () => Promise<void> | void;
  cerrarTeatro?: () => void;
  reproducirSecuencia?: (idx: number) => void;
  empezarDesdePalabra?: (p: unknown) => void;
  abrirDiccionarioConPalabra?: (txt: string) => void;
  recalcularLayoutPaginaActual?: () => Promise<void> | void;
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaConPalabras(): Record<string, unknown> {
  const palabras = [
    { texto: 'Hola', bbox: [60, 120, 140, 150] },
    { texto: 'Dr.', bbox: [160, 120, 220, 150] },
    { texto: 'MARIA', bbox: [240, 120, 320, 150] },
  ];
  return {
    pagina: 0, total_paginas: 2, ancho_pagina_pdf: 600, alto_pagina_pdf: 800,
    factor_zoom: 1.0, ancho_img: 600, alto_img: 800, imagen: PNG_1X1, palabras,
    oraciones: [{ texto: 'Hola Dr. MARIA', rects: [[60, 120, 320, 150]], palabras }],
  };
}

function attachErrorListeners(page: Page): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  return { consoleErrors, pageErrors };
}

async function prepararVisorCanvas(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  const paginaMock = crearPaginaConPalabras();
  await installEelMock(page, {
    cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, idioma_ui: 'es', modo_privacidad: false, padGuia: 4, padKaraoke: 6 },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 2, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 600, alto_img: 800 },
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    reaplicar_filtros_desde_snapshot: paginaMock.oraciones as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    guardar_progreso_libro: { ok: true },
    ...overrides,
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/visor_v3.pdf');
  });
  await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).datosPagina))).toBe(true);
  await expect.poll(() => page.evaluate(() => {
    const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
    const r = c?.getBoundingClientRect();
    return Boolean(c && c.width > 0 && c.height > 0 && r && r.width > 0 && r.height > 0);
  })).toBe(true);
  await page.locator('#lienzo-pdf').scrollIntoViewIfNeeded();
}

async function canvasToClient(page: Page, cx: number, cy: number): Promise<{ x: number; y: number }> {
  return page.evaluate(({ cx, cy }) => {
    const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    return { x: r.left + cx * (r.width / c.width), y: r.top + cy * (r.height / c.height) };
  }, { cx, cy });
}

test.describe('LiraLoud v3 — Motor Visor Canvas en TypeScript puro', () => {
  test('index.html sin los 3 scripts legados y puente visor expuesto', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorCanvas(page);

    const info = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp;
      return {
        tieneRendererLegacy: scripts.some((s) => s.includes('canvasRenderer.js')),
        tieneZonasLegacy: scripts.some((s) => s.includes('zonasExcluidas.js')),
        tieneEventosLegacy: scripts.some((s) => s.includes('canvasEventos.js')),
        dibujar: typeof w.dibujar === 'function',
        hexToRGBA: w.hexToRGBA?.('#00b4ff', 0.5),
        dibujarRecuadroExclusion: typeof w.dibujarRecuadroExclusion === 'function',
        obtenerInteraccionZonaExcluida: typeof w.obtenerInteraccionZonaExcluida === 'function',
        dibujarLinea: typeof w.dibujarLinea === 'function',
      };
    });

    expect(info.tieneRendererLegacy).toBe(false);
    expect(info.tieneZonasLegacy).toBe(false);
    expect(info.tieneEventosLegacy).toBe(false);
    expect(info.dibujar).toBe(true);
    expect(info.hexToRGBA).toBe('rgba(0, 180, 255, 0.5)');
    expect(info.dibujarRecuadroExclusion).toBe(true);
    expect(info.obtenerInteraccionZonaExcluida).toBe(true);
    expect(info.dibujarLinea).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('renderiza en #lienzo-pdf, escala con nivelZoomPDF y no corrompe #val-pad-* en [data-v3-tab="estilo"]', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorCanvas(page);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp;
      w.abrirConfiguracionEnTab?.('tab-estilo');
      w.aplicarZoomDinamico?.(125);
      w.dibujar?.();
    });

    await expect(page.locator('[data-v3-tab="estilo"] #val-pad-karaoke')).toHaveText('6px');
    await expect(page.locator('[data-v3-tab="estilo"] #val-pad-guia')).toHaveText('4px');

    const dims = await page.evaluate(() => {
      const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement;
      return { w: c.width, h: c.height, sw: c.style.width, sh: c.style.height };
    });
    expect(dims).toEqual({ w: 600, h: 800, sw: '750px', sh: '1000px' });
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Alt+drag crea zona excluida y contextmenu la elimina', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorCanvas(page);

    const p0 = await canvasToClient(page, 80, 200);
    const p1 = await canvasToClient(page, 220, 320);
    await page.keyboard.down('Alt');
    await page.mouse.move(p0.x, p0.y);
    await page.mouse.down();
    await page.mouse.move(p1.x, p1.y);
    await page.mouse.up();
    await page.keyboard.up('Alt');

    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).zonasExcluidas?.length ?? 0)).toBe(1);

    const pMid = await canvasToClient(page, 150, 260);
    await page.mouse.move(pMid.x, pMid.y);
    await page.mouse.click(pMid.x, pMid.y, { button: 'right' });

    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).zonasExcluidas?.length ?? -1)).toBe(0);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('arrastre de corte V y límite H actualiza memoriaLayout y dispara recálculo', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorCanvas(page);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: VisorBridgeWindow & { __recalcCount?: number } }).__liraApp;
      w.cortesV = [{ x: 300, yMin: 0, yMax: 800 }];
      w.limitesH = { '0': [60, 740], '1': [60, 740] };
      w.__recalcCount = 0;
      w.recalcularLayoutPaginaActual = async () => { w.__recalcCount = (w.__recalcCount ?? 0) + 1; };
      w.dibujar?.();
    });

    const vStart = await canvasToClient(page, 300, 300);
    const vEnd = await canvasToClient(page, 340, 300);
    await page.mouse.move(vStart.x, vStart.y); await page.mouse.down();
    await page.mouse.move(vEnd.x, vEnd.y); await page.mouse.up();

    const hStart = await canvasToClient(page, 120, 60);
    const hEnd = await canvasToClient(page, 120, 110);
    await page.mouse.move(hStart.x, hStart.y); await page.mouse.down();
    await page.mouse.move(hEnd.x, hEnd.y); await page.mouse.up();

    await expect.poll(() => page.evaluate(() => {
      const w = (window as unknown as { __liraApp: VisorBridgeWindow & { __recalcCount?: number } }).__liraApp;
      return {
        configurada: Boolean(w.memoriaLayout?.['0']?.configuradaManualmente),
        limitesH: Boolean(w.memoriaLayout?.['0']?.limitesHManual),
        recalc: w.__recalcCount ?? 0,
      };
    })).toEqual({ configurada: true, limitesH: true, recalc: 2 });
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('captura en Diccionario/Teatro, lectura normal y menú contextual funcionan sobre palabras', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararVisorCanvas(page);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: VisorBridgeWindow & Record<string, unknown> }).__liraApp;
      w.__repro = []; w.__empezar = []; w.__dicc = [];
      w.reproducirSecuencia = (idx: number) => { (w.__repro as number[]).push(idx); };
      w.empezarDesdePalabra = (p: unknown) => { (w.__empezar as unknown[]).push(p); };
      w.abrirDiccionarioConPalabra = (txt: string) => { (w.__dicc as string[]).push(txt); };
    });

    await page.evaluate(() => { void ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).abrirDiccionario?.(); });
    await expect(page.locator('#modal-diccionario')).toBeVisible();
    const pDr = await canvasToClient(page, 190, 135);
    await page.mouse.move(pDr.x, pDr.y); await page.mouse.click(pDr.x, pDr.y);
    await expect(page.locator('#input-sigla')).toHaveValue('Dr.');
    await page.evaluate(() => ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).cerrarDiccionario?.());
    await expect(page.locator('#modal-diccionario')).toBeHidden();

    await page.evaluate(() => { void ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).abrirTeatro?.(); });
    await expect(page.locator('#modal-teatro')).toBeVisible();
    const pMaria = await canvasToClient(page, 280, 135);
    await page.mouse.move(pMaria.x, pMaria.y); await page.mouse.click(pMaria.x, pMaria.y);
    await expect(page.locator('#input-personaje')).toHaveValue('MARIA:');
    await page.evaluate(() => ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).cerrarTeatro?.());
    await expect(page.locator('#modal-teatro')).toBeHidden();

    const sesionAntes = await page.evaluate(() => ((window as unknown as { __liraApp: VisorBridgeWindow }).__liraApp).currentReadingSession ?? 0);
    const pHola = await canvasToClient(page, 100, 135);
    await page.mouse.move(pHola.x, pHola.y); await page.mouse.click(pHola.x, pHola.y);

    await expect.poll(() => page.evaluate(() => {
      const w = (window as unknown as { __liraApp: VisorBridgeWindow & { __repro?: number[] } }).__liraApp;
      return { sesion: w.currentReadingSession ?? 0, repro: w.__repro ?? [], leyendo: Boolean(w.leyendo) };
    })).toEqual({ sesion: sesionAntes + 1, repro: [0], leyendo: true });

    await page.mouse.move(pHola.x, pHola.y);
    await page.mouse.click(pHola.x, pHola.y, { button: 'right' });
    await expect(page.locator('#menu-contextual')).toBeVisible();
    await page.locator('#opcion-leer').click();

    await page.mouse.move(pDr.x, pDr.y);
    await page.mouse.click(pDr.x, pDr.y, { button: 'right' });
    await expect(page.locator('#menu-contextual')).toBeVisible();
    await page.locator('#opcion-agregar-dicc').click();

    await expect.poll(() => page.evaluate(() => {
      const w = (window as unknown as { __liraApp: { __empezar?: Array<{ texto: string }>; __dicc?: string[] } }).__liraApp;
      return { empezar: (w.__empezar ?? []).map((p) => p.texto), dicc: w.__dicc ?? [] };
    })).toEqual({ empezar: ['Hola'], dicc: ['Dr.'] });
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
