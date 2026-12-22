import { expect, test, type Page } from '@playwright/test';
import {
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestNotasWindowBridge {
  toggleModalNotas?: () => void;
  paginaActual?: number;
  rutaPDFActual?: string;
}

async function abrirEditorNotasConTexto(
  page: Page,
  textoInicial: string,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    notas_obtener_clasificaciones_y_libros: {
      exito: true,
      clasificaciones: ['General'],
      libros: ['EnsayoDemo'],
    },
    notas_listar: {
      exito: true,
      notas: [],
      ruta_base: 'C:/lira_notas',
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
    win.paginaActual = 1;
    win.rutaPDFActual = 'C:/docs/EnsayoDemo.pdf';
    win.toggleModalNotas?.();
  });

  await expect(page.getByTestId('modal-notas')).toBeVisible();
  await page.locator('#nota-editor-content').evaluate((el, txt) => {
    el.innerHTML = `<p>${txt}</p>`;
  }, textoInicial);
}

async function seleccionarPalabraEnEditor(page: Page, palabra: string): Promise<void> {
  const ok = await page.locator('#nota-editor-content').evaluate((editor, target) => {
    editor.focus();
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node: Node | null = walker.nextNode();
    while (node) {
      const val = node.nodeValue ?? '';
      const idx = val.indexOf(target);
      if (idx !== -1) {
        const range = document.createRange();
        range.setStart(node, idx);
        range.setEnd(node, idx + target.length);
        const sel = window.getSelection();
        if (!sel) return false;
        sel.removeAllRanges();
        sel.addRange(range);
        document.dispatchEvent(new Event('selectionchange'));
        return true;
      }
      node = walker.nextNode();
    }
    return false;
  }, palabra);
  expect(ok, `No se encontró la palabra "${palabra}" en el editor`).toBe(true);
}

test.describe('LiraLoud v3 — Notas · Barra de formato completa (toggle poner y quitar)', () => {
  test('negrita, cursiva, subrayado y tachado se aplican al seleccionar y se quitan al volver a pulsar', async ({
    page,
  }) => {
    await abrirEditorNotasConTexto(page, 'Texto de prueba para formato');

    const casos: Array<{ btnId: string; cmd: string; selectorTag: string }> = [
      { btnId: '#btn-fmt-bold-general', cmd: 'bold', selectorTag: ':is(b, strong)' },
      { btnId: '#btn-fmt-italic-general', cmd: 'italic', selectorTag: ':is(i, em)' },
      { btnId: '#btn-fmt-underline-general', cmd: 'underline', selectorTag: 'u' },
      { btnId: '#btn-fmt-strike-general', cmd: 'strikeThrough', selectorTag: ':is(strike, s, del)' },
    ];

    for (const c of casos) {
      await seleccionarPalabraEnEditor(page, 'prueba');
      await page.locator(c.btnId).click();

      const activoTrasPoner = await page.evaluate((cmd) => document.queryCommandState(cmd), c.cmd);
      expect(activoTrasPoner, `${c.cmd} debería activarse al primer clic`).toBe(true);
      await expect(page.locator(`#nota-editor-content ${c.selectorTag}`)).toContainText('prueba');

      // Segundo clic sobre la misma selección debe quitar el formato
      await seleccionarPalabraEnEditor(page, 'prueba');
      await page.locator(c.btnId).click();

      const activoTrasQuitar = await page.evaluate((cmd) => document.queryCommandState(cmd), c.cmd);
      expect(activoTrasQuitar, `${c.cmd} debería quitarse al segundo clic`).toBe(false);
    }
  });

  test('agrandado (H1, H2, H3) y listas (viñetas • y numerada 1.) se activan y desactivan con toggle', async ({
    page,
  }) => {
    await abrirEditorNotasConTexto(page, 'Bloque de encabezado y lista');

    // H1 -> toggle de vuelta a P -> H2 -> H3
    await seleccionarPalabraEnEditor(page, 'Bloque');
    await page.locator('#btn-fmt-h1-general').click();
    await expect(page.locator('#nota-editor-content h1')).toContainText('Bloque de encabezado y lista');

    await seleccionarPalabraEnEditor(page, 'Bloque');
    await page.locator('#btn-fmt-h1-general').click();
    await expect(page.locator('#nota-editor-content h1')).toHaveCount(0);
    await expect(page.locator('#nota-editor-content p')).toContainText('Bloque de encabezado y lista');

    await seleccionarPalabraEnEditor(page, 'Bloque');
    await page.locator('#btn-fmt-h2-general').click();
    await expect(page.locator('#nota-editor-content h2')).toContainText('Bloque');

    await seleccionarPalabraEnEditor(page, 'Bloque');
    await page.locator('#btn-fmt-h3-general').click();
    await expect(page.locator('#nota-editor-content h3')).toContainText('Bloque');

    // Volver a párrafo antes de probar listas
    await seleccionarPalabraEnEditor(page, 'Bloque');
    await page.locator('#btn-fmt-h3-general').click();

    // Lista con puntos / viñetas (•): poner y quitar
    const btnBullets = page.locator('[data-i18n-title="ttl-lista-vinetas"]');
    await seleccionarPalabraEnEditor(page, 'Bloque');
    await btnBullets.click();
    await expect(page.locator('#nota-editor-content ul li')).toContainText('Bloque');

    await seleccionarPalabraEnEditor(page, 'Bloque');
    await btnBullets.click();
    await expect(page.locator('#nota-editor-content ul')).toHaveCount(0);

    // Lista numerada (1.): poner y quitar
    const btnOrdered = page.locator('[data-i18n-title="ttl-lista-numerada"]');
    await seleccionarPalabraEnEditor(page, 'Bloque');
    await btnOrdered.click();
    await expect(page.locator('#nota-editor-content ol li')).toContainText('Bloque');

    await seleccionarPalabraEnEditor(page, 'Bloque');
    await btnOrdered.click();
    await expect(page.locator('#nota-editor-content ol')).toHaveCount(0);
  });

  test('marcatextos pone color al seleccionar, lo quita al volver a pulsar y permite volver a pintar', async ({
    page,
  }) => {
    await abrirEditorNotasConTexto(page, 'Palabra clave para resaltar');
    const btnAmarillo = page.locator('[data-i18n-title="ttl-resaltado-amarillo"]');

    const leerBgPalabra = async (): Promise<string> =>
      page.locator('#nota-editor-content').evaluate((editor) => {
        const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          if ((node.nodeValue ?? '').includes('clave')) {
            const parent = node.parentElement;
            return parent ? getComputedStyle(parent).backgroundColor : '';
          }
          node = walker.nextNode();
        }
        return '';
      });

    // 1. Poner marcatextos amarillo
    await seleccionarPalabraEnEditor(page, 'clave');
    await btnAmarillo.click();
    const bgPuesto = await leerBgPalabra();
    expect(bgPuesto).toBe('rgb(255, 243, 205)');

    // 2. Quitar marcatextos seleccionando la misma área
    await seleccionarPalabraEnEditor(page, 'clave');
    await btnAmarillo.click();
    const bgQuitado = await leerBgPalabra();
    expect(bgQuitado === 'rgba(0, 0, 0, 0)' || bgQuitado === 'transparent').toBe(true);

    // 3. Volver a poner marcatextos (verifica que no quede atrapado en "transparent")
    await seleccionarPalabraEnEditor(page, 'clave');
    await btnAmarillo.click();
    const bgRepintado = await leerBgPalabra();
    expect(bgRepintado).toBe('rgb(255, 243, 205)');
  });

  test('menú IA y botón de dictado están operativos dentro de la barra de formato', async ({
    page,
  }) => {
    await abrirEditorNotasConTexto(page, 'Borrador de apunte para mejorar', {
      notas_procesar_con_ia: {
        exito: true,
        resultado: 'Apunte pulido con IA.',
      },
    });

    await expect(page.locator('#btn-dictar-nota-general')).toBeVisible();
    await page.locator('#btn-ia-nota-general').click();
    await expect(page.locator('#menu-ia-nota-general')).toBeVisible();
    await page.locator('#menu-ia-nota-general .menu-ia-nota-item').first().click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'notas_procesar_con_ia');
      })
      .toBe(true);

    await expect(page.locator('#nota-editor-content')).toContainText('Apunte pulido con IA.');
  });

  test('cuaderno: al cambiar de carpeta actualiza la ruta mostrada y recarga notas filtradas por categoría', async ({
    page,
  }) => {
    const rutaInicial = 'C:/lira_notas_A';
    const rutaNueva = 'D:/VaultNotasB';

    await installEelMock(page, {
      notas_obtener_clasificaciones_y_libros: {
        exito: true,
        clasificaciones: ['General', 'Filosofía', 'Resumen'],
        libros: ['EnsayoDemo'],
      },
      notas_listar: {
        exito: true,
        notas: [
          {
            id: 'n_a',
            titulo: 'Nota Inicial A',
            libro: 'EnsayoDemo',
            pagina: 1,
            clasificacion: 'Filosofía',
            contenido: '<p>A</p>',
            fecha_creacion: '2026-12-01 10:00:00',
            fecha_modificacion: '2026-12-01 10:00:00',
            ruta_relativa: 'EnsayoDemo/Filosofía/Nota Inicial A.md',
            ruta_absoluta: `${rutaInicial}/EnsayoDemo/Filosofía/Nota Inicial A.md`,
          },
        ],
        ruta_base: rutaInicial,
      },
      notas_seleccionar_carpeta_dialogo: {
        exito: true,
        ruta: rutaNueva,
      } as unknown as EelMockResponseMap['notas_seleccionar_carpeta_dialogo'],
    });

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.paginaActual = 1;
      win.rutaPDFActual = 'C:/docs/EnsayoDemo.pdf';
      win.toggleModalNotas?.();
    });

    const modal = page.getByTestId('modal-notas');
    await expect(modal).toBeVisible();
    await expect(page.locator('#notas-ruta-carpeta-lbl')).toContainText(rutaInicial);

    // Simular que el backend ahora responde con el contenido de la carpeta B
    await page.evaluate((nuevaRuta) => {
      const eelObj = (window as unknown as { eel: Record<string, (...args: unknown[]) => () => Promise<unknown>> }).eel;
      eelObj.notas_listar = (_ruta?: unknown, _libro?: unknown, _pag?: unknown, clasif?: unknown) => () => {
        const todas = [
          {
            id: 'n_b1',
            titulo: 'Nota B Filosofía',
            libro: 'EnsayoDemo',
            pagina: 1,
            clasificacion: 'Filosofía',
            contenido: '<p>Solo Filosofía</p>',
            fecha_creacion: '2026-12-02 10:00:00',
            fecha_modificacion: '2026-12-02 10:00:00',
            ruta_relativa: 'EnsayoDemo/Filosofía/Nota B Filosofía.md',
            ruta_absoluta: `${nuevaRuta}/EnsayoDemo/Filosofía/Nota B Filosofía.md`,
          },
          {
            id: 'n_b2',
            titulo: 'Nota B Resumen',
            libro: 'EnsayoDemo',
            pagina: 2,
            clasificacion: 'Resumen',
            contenido: '<p>Solo Resumen</p>',
            fecha_creacion: '2026-12-02 11:00:00',
            fecha_modificacion: '2026-12-02 11:00:00',
            ruta_relativa: 'EnsayoDemo/Resumen/Nota B Resumen.md',
            ruta_absoluta: `${nuevaRuta}/EnsayoDemo/Resumen/Nota B Resumen.md`,
          },
        ];
        const filtradas =
          clasif && clasif !== 'TODAS' ? todas.filter((n) => n.clasificacion === clasif) : todas;
        return Promise.resolve({ exito: true, notas: filtradas, ruta_base: nuevaRuta });
      };
    }, rutaNueva);

    // Pulsar botón de cambiar carpeta en el header del Cuaderno
    await modal.locator('.notas-header-acciones button').nth(1).click();

    await expect(page.locator('#notas-ruta-carpeta-lbl')).toContainText(rutaNueva);
    await expect(modal.locator('.nota-card')).toHaveCount(2);

    // Filtrar por categoría "Filosofía" -> debe aparecer solo la nota de esa categoría
    await page
      .locator('#notas-clasif-lista .notas-clasif-item', { hasText: 'Filosofía' })
      .click();
    await expect(modal.locator('.nota-card')).toHaveCount(1);
    await expect(modal.locator('.nota-card').first()).toContainText('Nota B Filosofía');
  });
});
