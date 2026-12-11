import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestVocesWindowBridge {
  abrirTiendaVoces?: () => void | Promise<void>;
  actualizarProgresoVozTienda?: (vozId: string, pct: number) => void;
  pywebview?: {
    api: Record<string, (...args: unknown[]) => Promise<unknown>>;
  };
  __eelMockCalls?: Array<{ method: string; args: unknown[] }>;
  __resolverDescargaVoz?: (res: Record<string, unknown>) => void;
}

const VOZ_NUEVA_ID = 'es_MX-ald-medium';
const VOZ_GATED_ID = 'es_ES-gated-high';
const VOZ_INSTALADA_ID = 'es_ES-davefx-medium';

function crearCatalogoMock(instaladaNueva = false): Array<Record<string, unknown>> {
  return [
    {
      id: VOZ_INSTALADA_ID,
      motor: 'piper',
      nombre: 'DaveFX (España - Media)',
      idioma: 'es_ES',
      peso: '~63 MB',
      instalada: true,
      descargas: 4200,
    },
    {
      id: VOZ_NUEVA_ID,
      motor: 'piper',
      nombre: 'Ald (México - Media)',
      idioma: 'es_MX',
      peso: '~63 MB',
      instalada: instaladaNueva,
      descargas: 9850,
    },
    {
      id: VOZ_GATED_ID,
      motor: 'piper',
      nombre: 'Voz Privada (España - Alta)',
      idioma: 'es_ES',
      peso: '~110 MB',
      instalada: false,
      gated: true,
      repo_url: 'https://huggingface.co/rhasspy/piper-voices',
    },
  ];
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

async function iniciarYAbrirTiendaVoces(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<number> {
  await installEelMock(page, {
    obtener_catalogo_tienda_voces:
      crearCatalogoMock(false) as unknown as Record<string, unknown>,
    obtener_token_hf_tienda: { has_token: false, usuario: '' },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  const inicioMs = Date.now();
  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
    void win.abrirTiendaVoces?.();
  });
  await expect(page.getByTestId('modal-tienda-voces')).toBeVisible();
  return Date.now() - inicioMs;
}

test.describe('LiraLoud v3 — Tienda de Voces (Preact + TS)', () => {
  test('abre en menos de 1000 ms, muestra catálogo, filtra por texto, cambia de tab y alterna ayuda', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    const aperturaMs = await iniciarYAbrirTiendaVoces(page);
    expect(aperturaMs).toBeLessThan(1000);

    await expect(page.locator('#badge-tienda-descargadas')).toHaveText('(1)');
    await expect(page.locator(`#tienda-voz-${VOZ_NUEVA_ID}`)).toBeVisible();
    await expect(page.locator(`#tienda-voz-${VOZ_GATED_ID}`)).toBeVisible();
    await expect(page.locator(`#tienda-voz-${VOZ_INSTALADA_ID}`)).toHaveCount(0);

    // Filtrar por idioma/identificador es_MX
    await page.locator('#buscar-voz-tienda').fill('es_MX');
    await expect(page.locator(`#tienda-voz-${VOZ_NUEVA_ID}`)).toBeVisible();
    await expect(page.locator(`#tienda-voz-${VOZ_GATED_ID}`)).toHaveCount(0);

    // Limpiar filtro y cambiar a tab Descargadas
    await page.locator('#buscar-voz-tienda').fill('');
    await page.locator('#tab-tienda-descargadas-btn').click();
    await expect(page.locator(`#tienda-voz-${VOZ_INSTALADA_ID}`)).toBeVisible();
    await expect(page.locator(`#tienda-voz-${VOZ_NUEVA_ID}`)).toHaveCount(0);

    // Alternar panel de ayuda de idiomas
    await page.locator('#btn-ayuda-tienda-voces').click();
    await expect(page.locator('#ayuda-tienda-voces')).toBeVisible();
    await page.locator('#btn-ayuda-tienda-voces').click();
    await expect(page.locator('#ayuda-tienda-voces')).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona token de Hugging Face: abrir panel, guardar y quitar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await iniciarYAbrirTiendaVoces(page);

    // Configurar respuesta dinámica para obtener_token_hf_tienda tras guardar/quitar
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      let tokenGuardado = '';
      if (!win.pywebview?.api) return;
      win.pywebview.api.guardar_token_hf_tienda = (...args: unknown[]) => {
        win.__eelMockCalls?.push({ method: 'guardar_token_hf_tienda', args });
        tokenGuardado = String(args[0] ?? '');
        return Promise.resolve({ ok: true });
      };
      win.pywebview.api.obtener_token_hf_tienda = (...args: unknown[]) => {
        win.__eelMockCalls?.push({ method: 'obtener_token_hf_tienda', args });
        return Promise.resolve({
          has_token: tokenGuardado.length > 0,
          usuario: tokenGuardado ? 'liraloud_user' : '',
        });
      };
    });

    await page.locator('#btn-token-hf-tienda').click();
    await expect(page.locator('#panel-token-hf-tienda')).toBeVisible();
    await expect(page.locator('#estado-token-hf-tienda')).toHaveText('Sin token');

    await page.locator('#input-token-hf-tienda').fill('hf_test_token_123');
    await page
      .locator('#panel-token-hf-tienda button.btn-tienda-descargar')
      .click();

    await expect(page.locator('#estado-token-hf-tienda')).toHaveText(
      'Configurado (@liraloud_user)'
    );
    await expect(page.locator('#aviso-token-hf-activo')).toBeVisible();
    await expect(page.locator('#input-token-hf-tienda')).toHaveValue('');

    await page
      .locator('#panel-token-hf-tienda button.btn-tienda-eliminar')
      .click();
    await expect(page.locator('#estado-token-hf-tienda')).toHaveText('Sin token');
    await expect(page.locator('#aviso-token-hf-activo')).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('ciclo de descarga con progreso, pausa, reanudación, cancelación, completado y eliminación', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await iniciarYAbrirTiendaVoces(page);

    // Interceptar descargar_voz_tienda para controlar cuándo termina la descarga
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      if (!win.pywebview?.api) return;
      win.pywebview.api.descargar_voz_tienda = (...args: unknown[]) => {
        win.__eelMockCalls?.push({ method: 'descargar_voz_tienda', args });
        return new Promise<Record<string, unknown>>((resolve) => {
          win.__resolverDescargaVoz = resolve;
        });
      };
    });

    // 1. Iniciar descarga y verificar barra de progreso + pausa + reanudación + cancelación
    await page.locator(`#btn-dl-${VOZ_NUEVA_ID}`).click();
    await expect(page.locator(`#prog-wrap-${VOZ_NUEVA_ID}`)).toBeVisible();

    await page.evaluate((vozId) => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      win.actualizarProgresoVozTienda?.(vozId, 45);
    }, VOZ_NUEVA_ID);

    await expect(page.locator(`#prog-bar-${VOZ_NUEVA_ID}`)).toHaveAttribute(
      'style',
      /width:\s*45%/
    );

    const btnPausa = page.locator(`#btn-pause-${VOZ_NUEVA_ID}`);
    await btnPausa.click();
    await expect(btnPausa).toContainText('Reanudar');

    await btnPausa.click();
    await expect(btnPausa).toContainText('Pausar');

    await page.locator(`#btn-cancel-${VOZ_NUEVA_ID}`).click();
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      win.__resolverDescargaVoz?.({ ok: false, cancelada: true });
    });
    await expect(page.locator(`#btn-dl-${VOZ_NUEVA_ID}`)).toBeVisible();

    // 2. Completar descarga y verificar recarga de catálogo + eliminación
    const catalogoActualizado = crearCatalogoMock(true);
    await page.evaluate((nuevoCatalogo) => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      if (!win.pywebview?.api) return;
      win.pywebview.api.obtener_catalogo_tienda_voces = (...args: unknown[]) => {
        win.__eelMockCalls?.push({
          method: 'obtener_catalogo_tienda_voces',
          args,
        });
        return Promise.resolve(nuevoCatalogo);
      };
    }, catalogoActualizado);

    await page.locator(`#btn-dl-${VOZ_NUEVA_ID}`).click();
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      win.__resolverDescargaVoz?.({ ok: true });
    });

    await expect(page.locator('#badge-tienda-descargadas')).toHaveText('(2)');
    await page.locator('#tab-tienda-descargadas-btn').click();
    await expect(page.locator(`#tienda-voz-${VOZ_NUEVA_ID}`)).toBeVisible();

    // Eliminar la voz recién descargada
    await page.evaluate((catalogoTrasEliminar) => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      if (!win.pywebview?.api) return;
      win.pywebview.api.obtener_catalogo_tienda_voces = (...args: unknown[]) => {
        win.__eelMockCalls?.push({
          method: 'obtener_catalogo_tienda_voces',
          args,
        });
        return Promise.resolve(catalogoTrasEliminar);
      };
    }, crearCatalogoMock(false));

    await page.locator(`#btn-del-${VOZ_NUEVA_ID}`).click();
    await expect(page.locator('#badge-tienda-descargadas')).toHaveText('(1)');

    const calls = await getEelMockCalls(page);
    const methods = new Set(calls.map((c) => c.method));
    expect(methods.has('pausar_descarga_voz_tienda')).toBe(true);
    expect(methods.has('reanudar_descarga_voz_tienda')).toBe(true);
    expect(methods.has('cancelar_descarga_voz_tienda')).toBe(true);
    expect(methods.has('obtener_voces_disponibles')).toBe(true);
    expect(methods.has('eliminar_voz_tienda')).toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('modo privacidad estricto bloquea consulta, descarga y guardado de token en Hugging Face', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await iniciarYAbrirTiendaVoces(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
      },
    });

    await expect(
      page.getByTestId('tienda-voces-privacidad-bloqueo')
    ).toBeVisible();

    await page.locator('#btn-token-hf-tienda').click();
    await expect(page.locator('#panel-token-hf-tienda')).toBeVisible();
    await page.locator('#input-token-hf-tienda').fill('hf_privacidad_test');
    await page
      .locator('#panel-token-hf-tienda button.btn-tienda-descargar')
      .click();

    const calls = await getEelMockCalls(page);
    expect(
      calls.some((c) => c.method === 'obtener_catalogo_tienda_voces')
    ).toBe(false);
    expect(calls.some((c) => c.method === 'descargar_voz_tienda')).toBe(false);
    expect(calls.some((c) => c.method === 'guardar_token_hf_tienda')).toBe(
      false
    );

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('regla de cierre: clic en backdrop no cierra el modal; .btn-cerrar-x y Escape sí lo cierran', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await iniciarYAbrirTiendaVoces(page);

    const modal = page.getByTestId('modal-tienda-voces');
    // Clic en esquina superior izquierda del backdrop (fuera de .modal-content)
    await modal.click({ position: { x: 5, y: 5 } });
    await expect(modal).toBeVisible();

    // Cierre con Escape
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Reabrir y cerrar con .btn-cerrar-x
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestVocesWindowBridge }).__liraApp;
      void win.abrirTiendaVoces?.();
    });
    await expect(modal).toBeVisible();
    await modal.locator('.btn-cerrar-x').click();
    await expect(modal).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
