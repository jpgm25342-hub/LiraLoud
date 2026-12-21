import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

const PNG_MOCK =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';

const LAYOUT_MOCK = {
  ok: true,
  num_pagina: 0,
  direccion: 'rtl',
  solo_globos: true,
  tiene_override: false,
  vinietas: [
    { id: 'v1', orden: 0, bbox_norm: [0.52, 0.05, 0.95, 0.45] },
    { id: 'v2', orden: 1, bbox_norm: [0.05, 0.05, 0.48, 0.45] },
  ],
  globos: [
    { id: 'g1', orden: 0, bbox_norm: [0.6, 0.1, 0.85, 0.25], vinieta_id: 'v1', label: 'text_bubble' },
  ],
};

async function prepararApp(page: Page, modoZen = false, overrides: EelMockResponseMap = {}): Promise<string[]> {
  const errores: string[] = [];
  page.on('pageerror', (err) => errores.push(err.message));

  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
      tema_oscuro: false,
      mostrarKofi: true,
      modo_zen: modoZen,
      comic_solo_globos: true,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    obtener_layout_editable_comic: LAYOUT_MOCK,
    guardar_layout_editable_comic: {
      ...LAYOUT_MOCK,
      tiene_override: true,
    },
    restaurar_layout_editable_comic: LAYOUT_MOCK,
    obtener_escenas_vinietas_pagina: {
      ok: true,
      direccion: 'rtl',
      num_pagina: 0,
      total_paginas: 1,
      imagen: PNG_MOCK,
      ancho: 600,
      alto: 900,
      escenas: [
        {
          indice: 0,
          bbox_norm: [0.52, 0.05, 0.95, 0.45],
          tiene_texto: false,
          textos: [],
          texto: '',
          espera_silencio_ms: 3000,
        },
      ],
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  return errores;
}

async function seleccionarModoEnPopover(page: Page, modo: 'libro' | 'sin_lectura' | 'comic'): Promise<void> {
  await page.locator('#btn-solo-lectura').click();
  const popover = page.locator('#modo-lectura-popover');
  await expect(popover).toBeVisible();
  await popover.locator(`.modo-lectura-opcion[data-modo="${modo}"]`).click();
  await expect(popover).toBeHidden();
}

async function cambiarAModoComic(page: Page): Promise<void> {
  await seleccionarModoEnPopover(page, 'comic');
  await expect(page.locator('#btn-solo-lectura')).toHaveAttribute('data-modo-lectura', 'comic');
}

test.describe('Editor visual de viñetas/globos y filtro Solo Globos', () => {
  test('S5 — Botón Editar viñetas visible solo en modo Cómic (normal y modo Zen)', async ({ page }) => {
    const errores = await prepararApp(page, true);
    const btnEditar = page.locator('#btn-editar-vinietas');

    await expect(btnEditar).toBeHidden();
    await seleccionarModoEnPopover(page, 'sin_lectura');
    await expect(btnEditar).toBeHidden();
    await seleccionarModoEnPopover(page, 'comic');
    await expect(btnEditar).toBeVisible();

    const box = await btnEditar.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(50);
    expect(box!.height).toBeGreaterThan(20);
    expect(errores).toEqual([]);
  });

  test('S2, S3, S4 — Abrir editor, dibujar nueva viñeta sin ReferenceError, guardar, restaurar y auto-ocultar en secuencia', async ({
    page,
  }) => {
    const errores = await prepararApp(page, false);
    await cambiarAModoComic(page);

    const btnEditar = page.locator('#btn-editar-vinietas');
    await expect(btnEditar).toBeVisible();
    await btnEditar.click();

    const bar = page.locator('#editor-vinietas-bar');
    await expect(bar).toBeVisible();
    await expect(btnEditar).toHaveAttribute('aria-pressed', 'true');
    await expect(bar.locator('.editor-vinietas-conteo')).toContainText('2 viñetas · 1 globos');

    // Despejar pantalla de bienvenida y dar dimensiones visibles al canvas dentro del viewport
    await page.evaluate(() => {
      const bienvenida = document.getElementById('lira-bienvenida');
      if (bienvenida) bienvenida.style.display = 'none';
      const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (c) {
        c.width = 500;
        c.height = 420;
        c.style.width = '500px';
        c.style.height = '420px';
        c.style.display = 'block';
      }
    });

    await page.locator('#btn-ed-tool-vinieta').click();
    await expect(page.locator('#btn-ed-tool-vinieta')).toHaveAttribute('aria-pressed', 'true');
    const canvas = page.locator('#lienzo-pdf');
    const cBox = await canvas.boundingBox();
    expect(cBox).not.toBeNull();

    const startX = cBox!.x + 60;
    const startY = cBox!.y + 80;
    const hitId = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return el ? `${el.tagName}#${el.id}.${el.className}` : 'null';
    }, [startX, startY]);
    expect(hitId).toContain('CANVAS#lienzo-pdf');

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(cBox!.x + 340, cBox!.y + 240);
    await page.mouse.up();

    await expect(bar.locator('.editor-vinietas-conteo')).toContainText('3 viñetas · 1 globos');

    // Guardar invoca guardar_layout_editable_comic con 3 viñetas
    await page.locator('#btn-ed-guardar').click();
    const callsPostGuardar = await getEelMockCalls(page);
    const llamadasGuardar = callsPostGuardar.filter((c) => c.method === 'guardar_layout_editable_comic');
    expect(llamadasGuardar.length).toBeGreaterThanOrEqual(1);
    const argsGuardar = llamadasGuardar[llamadasGuardar.length - 1].args;
    expect(Array.isArray(argsGuardar[1]) && argsGuardar[1].length).toBe(3);

    // Restaurar invoca restaurar_layout_editable_comic
    await page.locator('#btn-ed-restaurar').click();
    const callsPostRestaurar = await getEelMockCalls(page);
    const llamadasRestaurar = callsPostRestaurar.filter((c) => c.method === 'restaurar_layout_editable_comic');
    expect(llamadasRestaurar.length).toBeGreaterThanOrEqual(1);

    // S4: Al iniciar Reproducir secuencia, la barra del editor se auto-oculta y al cerrar vuelve
    await page.locator('#btn-reproducir-secuencia').click();
    await expect(page.locator('#secuencia-vinietas-overlay')).toBeVisible();
    await expect(bar).toBeHidden();

    await page.locator('#btn-secuencia-cerrar').click();
    await expect(bar).toBeVisible();

    await page.locator('#btn-ed-cerrar').click();
    await expect(bar).toBeHidden();
    expect(errores).toEqual([]);
  });

  test('S1 — Filtro Solo globos activo por defecto y sincronizado al backend al cambiarlo', async ({ page }) => {
    const errores = await prepararApp(page, false);
    const chk = page.locator('#chk-solo-globos');
    await expect(chk).toBeChecked();

    await chk.uncheck();
    await expect(chk).not.toBeChecked();

    const calls = await getEelMockCalls(page);
    const llamadas = calls.filter((c) => c.method === 'establecer_comic_solo_globos');
    expect(llamadas.some((c) => c.args[0] === false)).toBe(true);
    expect(errores).toEqual([]);
  });

  test('S6 — Guardar bloqueante antes de cambiar de página sin regresar a la página anterior', async ({ page }) => {
    const errores = await prepararApp(page, false, {
      cargar_documento: { ok: true, success: true },
      detectar_si_documento_es_escaneado: { total_paginas: 3, es_escaneado: false, completamente_cacheado: true },
      obtener_vista_rapida_pagina: { imagen: PNG_MOCK, ancho_img: 500, alto_img: 420 },
      obtener_pagina_data: {
        imagen: PNG_MOCK,
        ancho_img: 500,
        alto_img: 420,
        ancho_pagina_pdf: 500,
        alto_pagina_pdf: 420,
        factor_zoom: 1,
        total_paginas: 3,
        palabras: [],
        oraciones: [],
      } as unknown as EelMockResponseMap['obtener_pagina_data'],
    });
    await cambiarAModoComic(page);
    await page.locator('#btn-editar-vinietas').click();
    const bar = page.locator('#editor-vinietas-bar');
    await expect(bar).toBeVisible();
    await expect(bar.locator('.editor-vinietas-conteo')).toContainText('2 viñetas · 1 globos');

    await page.evaluate(() => {
      const bienvenida = document.getElementById('lira-bienvenida');
      if (bienvenida) bienvenida.style.display = 'none';
      const w = window as unknown as Record<string, unknown>;
      const app = (w.__liraApp ?? w) as Record<string, unknown>;
      app.rutaPDFActual = 'C:/mock/manga.pdf';
      app.totalPaginas = 3;
      app.paginaActual = 0;
      const wrap = document.getElementById('pdf-crop-wrapper');
      if (wrap) { wrap.style.transition = 'none'; wrap.style.width = '500px'; wrap.style.height = '420px'; }
      const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (c) { c.width = 500; c.height = 420; c.style.width = '500px'; c.style.height = '420px'; c.style.display = 'block'; }
    });

    // Crear una nueva viñeta para marcar sucio: true
    const canvas = page.locator('#lienzo-pdf');
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();
    await page.locator('#btn-ed-tool-vinieta').click();
    await page.mouse.move(box!.x + box!.width * 0.1, box!.y + box!.height * 0.55);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.4, box!.y + box!.height * 0.85, { steps: 4 });
    await page.mouse.up();
    await expect(bar.locator('.editor-vinietas-conteo')).toContainText('3 viñetas · 1 globos');

    // Retrasar guardar_layout_editable_comic y registrar orden estricto de eventos sobre pywebview.api
    await page.evaluate(() => {
      const w = window as unknown as {
        pywebview: { api: Record<string, (...args: unknown[]) => Promise<unknown>> };
        __ordenEventosS6?: string[];
      };
      w.__ordenEventosS6 = [];
      const api = w.pywebview.api;
      const origGuardar = api.guardar_layout_editable_comic;
      api.guardar_layout_editable_comic = async (...args: unknown[]) => {
        w.__ordenEventosS6!.push(`guardar:${args[0]}:inicio`);
        await new Promise((r) => setTimeout(r, 120));
        const res = await origGuardar(...args);
        w.__ordenEventosS6!.push(`guardar:${args[0]}:fin`);
        return res;
      };
      const origObtener = api.obtener_layout_editable_comic;
      api.obtener_layout_editable_comic = async (num: unknown, ...rest: unknown[]) => {
        w.__ordenEventosS6!.push(`obtener_layout:${num}`);
        return origObtener(num, ...rest);
      };
      const origPag = api.obtener_pagina_data;
      api.obtener_pagina_data = async (num: unknown, ...rest: unknown[]) => {
        w.__ordenEventosS6!.push(`obtener_pagina:${num}`);
        return origPag(num, ...rest);
      };
    });

    // Invocar la navegación real del motor PDF hacia página 1
    await page.evaluate(async () => {
      const app = (window as unknown as { __liraApp?: { cargarPagina?: (n: number) => Promise<void> } }).__liraApp;
      await app?.cargarPagina?.(1);
    });

    await expect.poll(async () => page.evaluate(() => {
      const w = window as unknown as { __ordenEventosS6?: string[] };
      return w.__ordenEventosS6 ?? [];
    })).toContain('obtener_layout:1');

    const eventos = await page.evaluate(() => {
      const w = window as unknown as { __ordenEventosS6?: string[] };
      return w.__ordenEventosS6 ?? [];
    });
    const idxGuardarFin = eventos.indexOf('guardar:0:fin');
    const idxPag1 = eventos.indexOf('obtener_pagina:1');
    const idxObtener1 = eventos.indexOf('obtener_layout:1');
    expect(idxGuardarFin).toBeGreaterThanOrEqual(0);
    expect(idxPag1).toBeGreaterThan(idxGuardarFin);
    expect(idxObtener1).toBeGreaterThan(idxGuardarFin);
    // Jamás debe volver a recargar página 0 después de guardar
    expect(eventos.slice(idxGuardarFin + 1)).not.toContain('obtener_pagina:0');
    expect(eventos.slice(idxGuardarFin + 1)).not.toContain('obtener_layout:0');
    expect(errores).toEqual([]);
  });

  test('S7 — Arrastrar esquina c1 de viñeta genera puntos_norm diagonal en el guardado', async ({ page }) => {
    const errores = await prepararApp(page, false);
    await cambiarAModoComic(page);
    await page.locator('#btn-editar-vinietas').click();
    const bar = page.locator('#editor-vinietas-bar');
    await expect(bar).toBeVisible();
    await expect(bar.locator('.editor-vinietas-conteo')).toContainText('2 viñetas · 1 globos');

    await page.evaluate(() => {
      const bienvenida = document.getElementById('lira-bienvenida');
      if (bienvenida) bienvenida.style.display = 'none';
      const wrap = document.getElementById('pdf-crop-wrapper');
      if (wrap) { wrap.style.transition = 'none'; wrap.style.width = '500px'; wrap.style.height = '420px'; }
      const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (c) { c.width = 500; c.height = 420; c.style.width = '500px'; c.style.height = '420px'; c.style.display = 'block'; }
    });

    const canvas = page.locator('#lienzo-pdf');
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();

    // Seleccionar viñeta 1 (v1: [0.52, 0.05, 0.95, 0.45]) haciendo clic en su interior (lejos de g1)
    await page.mouse.click(box!.x + box!.width * 0.70, box!.y + box!.height * 0.35);

    // Arrastrar esquina c1 (TR: 0.95, 0.05) hacia (0.85, 0.15) para crear corte diagonal
    await page.mouse.move(box!.x + box!.width * 0.95, box!.y + box!.height * 0.05);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height * 0.15, { steps: 5 });
    await page.mouse.up();

    await page.locator('#btn-ed-guardar').click();
    const calls = await getEelMockCalls(page);
    const llamadasGuardar = calls.filter((c) => c.method === 'guardar_layout_editable_comic');
    expect(llamadasGuardar.length).toBeGreaterThanOrEqual(1);
    const vinietasGuardadas = llamadasGuardar[llamadasGuardar.length - 1].args[1] as Array<{
      id: string;
      puntos_norm?: Array<[number, number]>;
    }>;
    const v1 = vinietasGuardadas.find((v) => v.id === 'v1');
    expect(v1?.puntos_norm?.length).toBe(4);
    // c1 (índice 1) debe tener x < 0.90 y y > 0.10 (no rectangular)
    expect(v1!.puntos_norm![1][0]).toBeLessThan(0.90);
    expect(v1!.puntos_norm![1][1]).toBeGreaterThan(0.10);
    expect(errores).toEqual([]);
  });
});
