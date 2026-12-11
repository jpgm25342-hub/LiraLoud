import { expect, test, type Page } from '@playwright/test';
import {
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestNotasWindowBridge {
  togglePanelNotaRapida?: () => void;
  abrirPanelNotaRapida?: () => void;
  cerrarPanelNotaRapida?: () => void;
  toggleModalNotas?: () => void;
  abrirModalNotas?: () => void;
  cerrarModalNotas?: () => void;
  paginaActual?: number;
  rutaPDFActual?: string;
}

const MOCK_NOTAS_INICIALES = [
  {
    id: 'nota_1',
    titulo: 'Resumen Capítulo 1',
    libro: 'EnsayoDemo',
    pagina: 2,
    clasificacion: 'Filosofía',
    contenido: '<p>Primer apunte sobre el <b>absurdo</b>.</p>',
    fecha_creacion: '2026-12-01 10:00:00',
    fecha_modificacion: '2026-12-04 18:30:00',
    ruta_relativa: 'EnsayoDemo/Filosofía/Resumen Capítulo 1.md',
    ruta_absoluta: 'C:/lira_notas/EnsayoDemo/Filosofía/Resumen Capítulo 1.md',
  },
  {
    id: 'nota_2',
    titulo: 'Citas clave',
    libro: 'EnsayoDemo',
    pagina: 5,
    clasificacion: 'Resumen',
    contenido: '<p>Segunda nota con citas.</p>',
    fecha_creacion: '2026-12-02 12:00:00',
    fecha_modificacion: '2026-12-04 19:00:00',
    ruta_relativa: 'EnsayoDemo/Resumen/Citas clave.md',
    ruta_absoluta: 'C:/lira_notas/EnsayoDemo/Resumen/Citas clave.md',
  },
];

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

async function prepararAppYAbrirNotaRapida(
  page: Page,
  overrides: EelMockResponseMap = {},
  pagina = 1
): Promise<number> {
  await installEelMock(page, {
    notas_obtener_clasificaciones_y_libros: {
      exito: true,
      clasificaciones: ['General', 'Filosofía', 'Resumen'],
      libros: ['El mito de sisifo'],
    },
    notas_guardar: {
      exito: true,
      ruta_absoluta: 'C:/lira_notas/General/Filosofía/Nota.md',
      fecha_modificacion: '2026-12-05 00:55:00',
    },
    notas_listar: {
      exito: true,
      notas: [],
      ruta_base: 'C:/lira_notas',
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate((pag) => {
    const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
    win.paginaActual = pag;
    win.rutaPDFActual = 'C:/docs/EnsayoDemo.pdf';
  }, pagina);

  const inicioMs = Date.now();
  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
    win.togglePanelNotaRapida?.();
  });

  await expect(page.getByTestId('panel-nota-rapida')).toBeVisible();
  return Date.now() - inicioMs;
}

test.describe('LiraLoud v3 — Notas · Subcomponente 1 (NotaRapidaPanel + Store)', () => {
  test('abre en menos de 1000 ms, refleja página activa y puebla #dl-clasificaciones-rapida', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    const aperturaMs = await prepararAppYAbrirNotaRapida(page, {}, 3);
    expect(aperturaMs).toBeLessThan(1000);

    await expect(page.locator('#nota-rapida-lbl-pag')).toHaveText('Pág. 3');
    await expect(page.locator('#nota-rapida-titulo-input')).toHaveValue(
      'Nota - Pág. 3'
    );
    await expect(page.locator('#nota-rapida-pagina')).toHaveValue('3');
    await expect(page.locator('#nota-rapida-editor-content')).toHaveAttribute(
      'placeholder',
      /.+/
    );

    // Verificar que #nota-rapida-pagina permite vaciar y editar manualmente sin forzar "1"
    const inpPag = page.locator('#nota-rapida-pagina');
    await inpPag.fill('');
    await expect(inpPag).toHaveValue('');
    await inpPag.fill('15');
    await expect(inpPag).toHaveValue('15');
    await expect(page.locator('#nota-rapida-lbl-pag')).toHaveText('Pág. 15');

    await expect
      .poll(async () => {
        return page.locator('#dl-clasificaciones-rapida option').count();
      })
      .toBe(3);

    const calls = await getEelMockCalls(page);
    expect(
      calls.some((c) => c.method === 'notas_obtener_clasificaciones_y_libros')
    ).toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('guarda nota rápida contra eel.notas_guardar, muestra feedback y cierra automáticamente', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirNotaRapida(page, {}, 2);

    const inpTitulo = page.locator('#nota-rapida-titulo-input');
    await inpTitulo.fill('Idea clave');
    await expect(inpTitulo).toHaveValue('Idea clave');
    await page.locator('#nota-rapida-clasif-input').fill('Filosofía');
    await page.locator('#nota-rapida-pagina').fill('4');
    await page
      .locator('#nota-rapida-editor-content')
      .evaluate((el) => {
        el.innerHTML = '<b>Concepto</b> importante del capítulo.';
      });

    const btnGuardar = page.locator('#btn-guardar-nota-rapida');
    await btnGuardar.click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'notas_guardar');
      })
      .toBe(true);

    await expect(btnGuardar).toHaveText('✅ Guardada');
    await expect(page.getByTestId('panel-nota-rapida')).toBeHidden({
      timeout: 3000,
    });

    const calls = await getEelMockCalls(page);
    const saveCall = calls.find((c) => c.method === 'notas_guardar');
    const payload = saveCall?.args[0] as Record<string, unknown> | undefined;
    expect(payload?.titulo).toBe('Idea clave');
    expect(payload?.clasificacion).toBe('Filosofía');
    expect(payload?.pagina).toBe(4);
    expect(payload?.libro).toBe('EnsayoDemo');
    expect(payload?.contenido).toBe('<b>Concepto</b> importante del capítulo.');

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('valida nota vacía sin invocar eel.notas_guardar', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirNotaRapida(page, {}, 1);

    await page.locator('#nota-rapida-titulo-input').fill('   ');
    await page.locator('#btn-guardar-nota-rapida').click();

    await expect(page.locator('#lira-dialog-overlay')).toBeVisible();
    await page.keyboard.press('Enter');

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'notas_guardar')).toBe(false);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('navega al Cuaderno desde #btn-nota-rapida-cuaderno y soporta cierres e interacción de toolbar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirNotaRapida(page, {}, 1);

    const panel = page.getByTestId('panel-nota-rapida');

    // Abrir menú IA de nota rápida y aplicar formato sin errores
    await page.locator('#btn-fmt-bold-rapida').click();
    await page.locator('#btn-ia-nota-rapida').click();
    await expect(page.locator('#menu-ia-nota-rapida')).toBeVisible();

    // Cerrar con Escape
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    // Reabrir y navegar al Cuaderno (#modal-notas)
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.abrirPanelNotaRapida?.();
    });
    await expect(panel).toBeVisible();

    await page.locator('#btn-nota-rapida-cuaderno').click();
    await expect(panel).toBeHidden();
    await expect(page.locator('#modal-notas')).toBeVisible();

    // Cerrar cuaderno y probar cierre por .notas-btn-close en Nota Rápida
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.cerrarModalNotas?.();
      win.abrirPanelNotaRapida?.();
    });
    await expect(panel).toBeVisible();
    await panel.locator('.notas-btn-close').click();
    await expect(panel).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});

async function prepararAppYAbrirModalNotas(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<number> {
  await installEelMock(page, {
    notas_obtener_clasificaciones_y_libros: {
      exito: true,
      clasificaciones: ['General', 'Filosofía', 'Resumen'],
      libros: ['EnsayoDemo'],
    },
    notas_listar: {
      exito: true,
      notas: MOCK_NOTAS_INICIALES,
      ruta_base: 'C:/lira_notas',
    },
    notas_guardar: {
      exito: true,
      ruta_absoluta: 'C:/lira_notas/EnsayoDemo/General/Nota Nueva.md',
      fecha_modificacion: '2026-12-05 01:05:00',
    },
    notas_eliminar: { exito: true },
    notas_seleccionar_carpeta_dialogo: {
      exito: true,
      ruta: 'D:/ObsidianVault/LiraLoud',
    } as unknown as string,
    notas_abrir_carpeta_explorador: { exito: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
    win.paginaActual = 2;
    win.rutaPDFActual = 'C:/docs/EnsayoDemo.pdf';
  });

  const inicioMs = Date.now();
  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
    win.toggleModalNotas?.();
  });

  await expect(page.getByTestId('modal-notas')).toBeVisible();
  return Date.now() - inicioMs;
}

test.describe('LiraLoud v3 — Notas · Subcomponente 2 (NotasModal 3 columnas)', () => {
  test('abre en menos de 1000 ms, lista tarjetas, selecciona nota y filtra por modo, clasificación y búsqueda', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    const aperturaMs = await prepararAppYAbrirModalNotas(page);
    expect(aperturaMs).toBeLessThan(1000);

    await expect(page.locator('#notas-header-libro-badge')).toContainText(
      'EnsayoDemo'
    );
    await expect(page.locator('#notas-ruta-carpeta-lbl')).toHaveText(
      'C:/lira_notas'
    );
    await expect(page.locator('#notas-cards-container .nota-card')).toHaveCount(
      2
    );
    await expect(page.locator('#nota-editor-titulo')).toHaveValue(
      'Resumen Capítulo 1'
    );
    await expect(page.locator('#nota-editor-content')).toHaveAttribute(
      'placeholder',
      /.+/
    );

    // Seleccionar la segunda tarjeta
    await page.locator('#notas-cards-container .nota-card').nth(1).click();
    await expect(page.locator('#nota-editor-titulo')).toHaveValue('Citas clave');
    await expect(page.locator('#nota-editor-pagina')).toHaveValue('5');

    // Cambiar modo de visualización a todo_libro y global
    await page.locator('.notas-scope-btn[data-modo="todo_libro"]').click();
    await page.locator('.notas-scope-btn[data-modo="global"]').click();

    // Filtrar por clasificación Filosofía y buscar texto (debounce 250ms)
    await page
      .locator('#notas-clasif-lista .notas-clasif-item', { hasText: 'Filosofía' })
      .click();
    await page.locator('#modal-notas .notas-search-input').fill('absurdo');

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'notas_listar' &&
            c.args[1] === null &&
            c.args[2] === null &&
            c.args[3] === 'Filosofía' &&
            c.args[4] === 'absurdo'
        );
      })
      .toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('crea nota nueva, edita página manualmente, aplica formato, guarda y elimina con confirmación', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirModalNotas(page);

    await page.locator('.notas-search-bar .notas-btn-crear').click();
    await expect(page.locator('#nota-editor-titulo')).toHaveValue(
      'Nota - Pág. 2'
    );

    await page.locator('#nota-editor-titulo').fill('Nota Editada E2E');
    await page.locator('#nota-editor-clasif').fill('Resumen');

    // Verificar edición manual intermedia de #nota-editor-pagina sin forzar "1"
    const inpPag = page.locator('#nota-editor-pagina');
    await inpPag.fill('');
    await expect(inpPag).toHaveValue('');
    await inpPag.fill('7');
    await expect(inpPag).toHaveValue('7');

    await page.locator('#nota-editor-content').evaluate((el) => {
      el.innerHTML = 'Texto base para formatear';
    });
    await page.locator('#btn-fmt-h1-general').click();
    await page.locator('#btn-fmt-bold-general').click();

    const btnGuardar = page.locator('.notas-editor-footer .notas-btn-save');
    await btnGuardar.click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'notas_guardar');
      })
      .toBe(true);

    await expect(btnGuardar).toHaveText('✅ Guardada');

    const callsSave = await getEelMockCalls(page);
    const saveCall = callsSave.find((c) => c.method === 'notas_guardar');
    const payload = saveCall?.args[0] as Record<string, unknown> | undefined;
    expect(payload?.titulo).toBe('Nota Editada E2E');
    expect(payload?.clasificacion).toBe('Resumen');
    expect(payload?.pagina).toBe(7);

    // Seleccionar primera nota guardada en disco y eliminarla confirmando diálogo
    await page.locator('#notas-cards-container .nota-card').first().click();
    await page.locator('.notas-editor-footer .notas-btn-delete').click();
    await expect(page.locator('#lira-dialog-overlay')).toBeVisible();
    await page.keyboard.press('Enter');

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'notas_eliminar');
      })
      .toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona carpeta de notas, persiste filtros al cerrar y soporta backdrop, .notas-btn-close y Escape', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirModalNotas(page);

    const modal = page.getByTestId('modal-notas');

    // Abrir carpeta en explorador y cambiar carpeta personalizada
    await modal
      .locator('.notas-header-acciones button')
      .nth(0)
      .click();
    await modal
      .locator('.notas-header-acciones button')
      .nth(1)
      .click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return (
          calls.some((c) => c.method === 'notas_abrir_carpeta_explorador') &&
          calls.some((c) => c.method === 'notas_seleccionar_carpeta_dialogo') &&
          calls.some((c) => {
            if (c.method !== 'guardar_ajustes_lectura') return false;
            const p = c.args[0] as Record<string, unknown> | undefined;
            return p?.ruta_carpeta_notas === 'D:/ObsidianVault/LiraLoud';
          })
        );
      })
      .toBe(true);

    // Cambiar modo y cerrar con Escape
    await page.locator('.notas-scope-btn[data-modo="global"]').click();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Reabrir y cerrar haciendo clic en backdrop
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.abrirModalNotas?.();
    });
    await expect(modal).toBeVisible();
    await modal.click({ position: { x: 5, y: 5 } });
    await expect(modal).toBeHidden();

    // Reabrir y cerrar con .notas-btn-close
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.abrirModalNotas?.();
    });
    await expect(modal).toBeVisible();
    await modal.locator('.notas-btn-close').click();
    await expect(modal).toBeHidden();

    const calls = await getEelMockCalls(page);
    expect(
      calls.some((c) => {
        if (c.method !== 'guardar_ajustes_lectura') return false;
        const p = c.args[0] as Record<string, unknown> | undefined;
        return p?.notas_filtro_modo === 'global';
      })
    ).toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
