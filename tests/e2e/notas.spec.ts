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
  cerrarModalNotas?: () => void;
  paginaActual?: number;
  rutaPDFActual?: string;
}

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
    const win = window as unknown as TestNotasWindowBridge;
    win.paginaActual = pag;
    win.rutaPDFActual = 'C:/docs/EnsayoDemo.pdf';
  }, pagina);

  const inicioMs = Date.now();
  await page.evaluate(() => {
    const win = window as unknown as TestNotasWindowBridge;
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

    await page.locator('#nota-rapida-titulo-input').fill('Idea clave');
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
      const win = window as unknown as TestNotasWindowBridge;
      win.abrirPanelNotaRapida?.();
    });
    await expect(panel).toBeVisible();

    await page.locator('#btn-nota-rapida-cuaderno').click();
    await expect(panel).toBeHidden();
    await expect(page.locator('#modal-notas')).toBeVisible();

    // Cerrar cuaderno y probar cierre por .notas-btn-close en Nota Rápida
    await page.evaluate(() => {
      const win = window as unknown as TestNotasWindowBridge;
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
