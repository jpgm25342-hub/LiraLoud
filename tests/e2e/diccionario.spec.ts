import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_DICCIONARIO,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestDiccionarioWindowBridge {
  abrirDiccionario?: () => void | Promise<void>;
  cerrarDiccionario?: () => void;
  abrirDiccionarioConPalabra?: (palabra: string) => void | Promise<void>;
  obtenerDiccionarioConsolidado?: () => Record<string, string>;
  liraPrompt?: (msg: string, defecto?: string, tipo?: string) => Promise<string | null>;
  liraConfirm?: (msg: string, tipo?: string) => Promise<boolean>;
  liraAlert?: (msg: string, tipo?: string) => Promise<void>;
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

async function prepararAppDiccionario(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    cargar_diccionario: DEFAULT_MOCK_DICCIONARIO,
    cargar_reglas_libro: { diccionario: {}, teatro: { actors: {}, active: true } },
    guardar_diccionario: { ok: true },
    guardar_reglas_libro: { ok: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
    win.liraAlert = async () => {};
    win.liraConfirm = async () => true;
  });
}

test.describe('LiraLoud v3 — Diccionario (Preact + TS)', () => {
  test('abre en menos de 1000 ms, inyecta Este Libro, oculta variantes auto y consolida activos', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppDiccionario(page, {
      cargar_diccionario: {
        General: {
          active: true,
          terms: {
            'p.ej.': { val: 'por ejemplo', on: true },
            'p.ej': { val: 'por ejemplo', on: true, auto: true } as unknown as {
              val: string;
              on: boolean;
            },
            apagado: { val: 'no consolidar', on: false },
          },
        },
        Inactiva: {
          active: false,
          terms: {
            'etc.': { val: 'etcétera', on: true },
          },
        },
      },
      cargar_reglas_libro: {
        diccionario: {
          active: true,
          terms: {
            Ed: { val: 'Edición', on: true },
          },
        },
      },
    });

    const inicioMs = Date.now();
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      void win.abrirDiccionario?.();
    });
    const modal = page.getByTestId('modal-diccionario');
    await expect(modal).toBeVisible();
    const duracionMs = Date.now() - inicioMs;
    expect(duracionMs).toBeLessThan(1000);

    await expect(page.locator('#lista-secciones .tab-item')).toHaveCount(3);
    await expect(page.locator('#lista-secciones .tab-item').first()).toContainText(
      'Este Libro'
    );
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(2);
    await expect(page.locator('#tabla-terminos .col-sigla')).toHaveText([
      'p.ej.',
      'apagado',
    ]);

    const consolidado = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      return win.obtenerDiccionarioConsolidado?.() ?? {};
    });
    expect(consolidado['p.ej.']).toBe('por ejemplo');
    expect(consolidado['p.ej']).toBe('por ejemplo');
    expect(consolidado.Ed).toBe('Edición');
    expect(consolidado.apagado).toBeUndefined();
    expect(consolidado['etc.']).toBeUndefined();

    // Guardar un cambio y verificar que NO serializa "Este Libro" ni variantes auto
    await page.locator('#tabla-terminos .switch-individual').nth(1).check();
    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'guardar_diccionario');
      })
      .toBe(true);
    const callsAuto = await getEelMockCalls(page);
    const ultimaGuardar = [...callsAuto]
      .reverse()
      .find((c) => c.method === 'guardar_diccionario');
    const payload = (ultimaGuardar?.args[0] ?? {}) as Record<
      string,
      { terms?: Record<string, unknown> }
    >;
    expect('Este Libro' in payload).toBe(false);
    expect('p.ej.' in (payload.General?.terms ?? {})).toBe(true);
    expect('p.ej' in (payload.General?.terms ?? {})).toBe(false);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona secciones: crear, renombrar vía #menu-contextual-tab, toggle y eliminar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppDiccionario(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      win.liraPrompt = async () => 'Ciencias';
      void win.abrirDiccionario?.();
    });
    await expect(page.getByTestId('modal-diccionario')).toBeVisible();

    await page.locator('#input-nueva-seccion').fill('Física');
    await page.locator('.btn-add-seccion').click();

    const tabFisica = page.locator('#lista-secciones .tab-item[data-nombre="Física"]');
    await expect(tabFisica).toBeVisible();
    await expect(tabFisica).toHaveClass(/active/);

    await tabFisica.click({ button: 'right' });
    await expect(page.locator('#menu-contextual-tab')).toBeVisible();
    await page.locator('#menu-contextual-tab .item-menu').first().click();

    const tabCiencias = page.locator(
      '#lista-secciones .tab-item[data-nombre="Ciencias"]'
    );
    await expect(tabCiencias).toBeVisible();

    const chkSeccion = tabCiencias.locator('input[type="checkbox"]');
    await expect(chkSeccion).toBeChecked();
    await chkSeccion.uncheck();
    await expect(chkSeccion).not.toBeChecked();

    await tabCiencias.locator('.btn-cerrar-bloque').click();
    await expect(tabCiencias).toHaveCount(0);

    const calls = await getEelMockCalls(page);
    const guardarCalls = calls.filter((c) => c.method === 'guardar_diccionario');
    expect(guardarCalls.length).toBeGreaterThan(0);
    const ultimoPayload = (guardarCalls[guardarCalls.length - 1]?.args[0] ?? {}) as Record<
      string,
      unknown
    >;
    expect('Este Libro' in ultimoPayload).toBe(false);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona términos: agregar, preparar edición, buscar, toggle individual, mover y borrar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppDiccionario(page, {
      cargar_diccionario: {
        General: { active: true, terms: {} },
        Destino: { active: true, terms: {} },
      },
    });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      void win.abrirDiccionario?.();
    });
    await expect(page.getByTestId('modal-diccionario')).toBeVisible();

    await page.locator('#input-sigla').fill('ONU');
    await page
      .locator('#input-significado')
      .fill('Organización de las Naciones Unidas');
    await page.locator('.btn-guardar-termino').click();

    await expect(page.locator('#input-sigla')).toHaveValue('');
    await expect(page.locator('#input-significado')).toHaveValue('');
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(1);

    await page.locator('#tabla-terminos .btn-editar-term').first().click();
    await expect(page.locator('#input-sigla')).toHaveValue('ONU');
    await expect(page.locator('#input-significado')).toHaveValue(
      'Organización de las Naciones Unidas'
    );
    await page.locator('#input-significado').fill('Naciones Unidas');
    await page.locator('.btn-guardar-termino').click();
    await expect(page.locator('.col-significado').first()).toHaveText('Naciones Unidas');

    const chkTerm = page.locator('#tabla-terminos .switch-individual').first();
    await chkTerm.uncheck();
    await expect(chkTerm).not.toBeChecked();

    await page.locator('#buscador-terminos').fill('zzzz');
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(0);
    await page.locator('#buscador-terminos').fill('ONU');
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(1);

    await page
      .locator('#tabla-terminos .select-mover')
      .first()
      .selectOption('Destino');
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(0);

    await page
      .locator('#lista-secciones .tab-item[data-nombre="Destino"]')
      .click();
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(1);

    await page.locator('#tabla-terminos .btn-borrar-term').first().click();
    await expect(page.locator('#tabla-terminos .fila-termino')).toHaveCount(0);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('soporta Modo Captura en DOM, abrirDiccionarioConPalabra, cierres y guardado de Este Libro', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppDiccionario(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      win.abrirDiccionarioConPalabra?.('RAE');
    });
    const modal = page.getByTestId('modal-diccionario');
    await expect(modal).toBeVisible();
    await expect(page.locator('#input-sigla')).toHaveValue('RAE');

    // Simular escritura directa en DOM tal como realiza canvasEventos.js en Modo Captura
    await page.evaluate(() => {
      const inpSig = document.getElementById('input-significado');
      if (inpSig instanceof HTMLInputElement) {
        inpSig.value = 'Real Academia Española';
      }
    });
    await page.locator('.btn-guardar-termino').click();
    await expect(page.locator('.col-sigla').first()).toHaveText('RAE');
    await expect(page.locator('.col-significado').first()).toHaveText(
      'Real Academia Española'
    );

    await modal.locator('.btn-cerrar-x').click();
    await expect(modal).toBeHidden();

    const callsDespuesBtn = await getEelMockCalls(page);
    expect(
      callsDespuesBtn.some((c) => c.method === 'guardar_reglas_libro')
    ).toBe(true);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestDiccionarioWindowBridge }).__liraApp;
      void win.abrirDiccionario?.();
      const overlay = document.getElementById('lira-dialog-overlay');
      overlay?.classList.add('activo');
    });
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();

    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.remove('activo');
    });
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
