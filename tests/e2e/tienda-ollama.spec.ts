import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestWindowBridge {
  abrirModalIA?: () => void;
  abrirTiendaOllama?: () => void | Promise<void>;
  actualizarProgresoOllama?: (
    nombre: string,
    pct: number,
    estado: string,
    completado: boolean,
    esError: boolean
  ) => void;
}

const MOCK_HARDWARE_OLLAMA: Record<string, unknown> = {
  ram_gb: 16,
  vram_gb: 8,
  gpu_nombre: 'NVIDIA RTX Mock',
  nucleos_fisicos: 8,
  hilos: 16,
  recomendado: '4B–8B (Q4_K_M)',
  especificacion: {
    modo: '100% GPU (Alta velocidad)',
    peso_max_gb: 5.5,
    rango_parametros_q4: [4, 8],
    params_q8_max: 5,
    num_thread: 8,
  },
  instalados: ['hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:latest'],
  ollama_activo: true,
};

const MOCK_MODELO_INSTALADO_ID = 'Qwen/Qwen2.5-3B-Instruct-GGUF';
const MOCK_MODELO_INSTALADO_TAG = `hf.co/${MOCK_MODELO_INSTALADO_ID}`;
const MOCK_MODELO_INSTALADO_SAFE = 'hf_co_Qwen_Qwen2_5_3B_Instruct_GGUF';

const MOCK_MODELO_NUEVO_ID = 'bartowski/Llama-3.2-3B-GGUF';
const MOCK_MODELO_NUEVO_TAG = `hf.co/${MOCK_MODELO_NUEVO_ID}`;
const MOCK_MODELO_NUEVO_SAFE = 'hf_co_bartowski_Llama_3_2_3B_GGUF';

const MOCK_CATALOGO_HF: Record<string, unknown> = {
  exito: true,
  modelos: [
    {
      id: MOCK_MODELO_INSTALADO_ID,
      hf_tag: MOCK_MODELO_INSTALADO_TAG,
      downloads: 120500,
      likes: 430,
      pipeline: 'text-generation',
      peso: '2.1 GB',
    },
    {
      id: MOCK_MODELO_NUEVO_ID,
      hf_tag: MOCK_MODELO_NUEVO_TAG,
      downloads: 84200,
      likes: 215,
      pipeline: 'text-generation',
      peso: '2.4 GB',
    },
  ],
};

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

async function prepararAppYAbrirPanelIA(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    obtener_info_hardware_ollama: MOCK_HARDWARE_OLLAMA,
    buscar_modelos_hf_gguf: MOCK_CATALOGO_HF,
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestWindowBridge }).__liraApp;
    win.abrirModalIA?.();
  });

  await expect(page.locator('#modal-ia')).toBeVisible();
  await page.locator('#btn-tab-config').click();
  await expect(page.locator('#btn-tienda-ollama')).toBeVisible();
}

test.describe('LiraLoud v3 — Tienda Ollama (Preact + TS)', () => {
  test('abre el modal desde #btn-tienda-ollama, muestra hardware, panel de recomendación y filtra por Q4_K_M', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirPanelIA(page);

    await page.locator('#btn-tienda-ollama').click();

    const modal = page.getByTestId('modal-tienda-ollama');
    await expect(modal).toBeVisible();

    const hwBanner = page.locator('#tienda-ollama-hw');
    await expect(hwBanner).toContainText('RAM: 16 GB');
    await expect(hwBanner).toContainText('VRAM: 8 GB');
    await expect(hwBanner).toContainText('Instalados: 1');

    const recomPanel = page.locator('#tienda-ollama-recom-panel');
    await expect(recomPanel).toBeHidden();

    await page.locator('#btn-consultar-modelos-hw').click();
    await expect(recomPanel).toBeVisible();
    await expect(recomPanel).toContainText('NVIDIA RTX Mock');

    await page.getByTestId('btn-filtro-q4').click();
    await expect(page.locator('#txt-hf-buscar')).toHaveValue('Q4_K_M');

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'buscar_modelos_hf_gguf' &&
            c.args[0] === 'Q4_K_M' &&
            c.args[1] === 15
        );
      })
      .toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('seleccionar un modelo ya instalado persiste ia_proveedor_activo y ia_modelo_chat', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirPanelIA(page);

    await page.locator('#btn-tienda-ollama').click();
    const modal = page.getByTestId('modal-tienda-ollama');
    await expect(modal).toBeVisible();

    const btnUsar = page.locator(`#btn-ollama-${MOCK_MODELO_INSTALADO_SAFE}`);
    await expect(btnUsar).toHaveText('Usar modelo');
    await btnUsar.click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const saveCalls = calls.filter(
          (c) => c.method === 'guardar_ajustes_lectura'
        );
        return saveCalls.some((c) => {
          const payload = c.args[0] as Record<string, unknown> | undefined;
          return (
            payload?.ia_proveedor_activo === 'ollama' &&
            payload?.ia_modelo_chat === MOCK_MODELO_INSTALADO_TAG
          );
        });
      })
      .toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('ciclo completo de descarga: progreso, pausa con descarte de evento rezagado, reanudación y completado', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirPanelIA(page);

    await page.locator('#btn-tienda-ollama').click();
    await expect(page.getByTestId('modal-tienda-ollama')).toBeVisible();

    const btnInstalar = page.locator(`#btn-ollama-${MOCK_MODELO_NUEVO_SAFE}`);
    const progTarjeta = page.locator(`#ollama-prog-${MOCK_MODELO_NUEVO_SAFE}`);
    const panelDescargas = page.locator('#ollama-descargas-panel');
    const panelStatus = page.locator(
      `#ollama-panel-status-${MOCK_MODELO_NUEVO_SAFE}`
    );

    await expect(btnInstalar).toHaveText('Instalar y Usar');
    await btnInstalar.click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'descargar_modelo_ollama' &&
            c.args[0] === MOCK_MODELO_NUEVO_TAG
        );
      })
      .toBe(true);

    await page.evaluate((tag) => {
      const win = (window as unknown as { __liraApp: TestWindowBridge }).__liraApp;
      win.actualizarProgresoOllama?.(tag, 40, 'Descargando', false, false);
    }, MOCK_MODELO_NUEVO_TAG);

    await expect(progTarjeta).toBeVisible();
    await expect(progTarjeta).toHaveText('Descargando (40%)');
    await expect(panelStatus).toHaveText('Descargando (40%)');

    // Pausar descarga desde los controles de la tarjeta
    await page
      .locator(`#btn-ollama-card-${MOCK_MODELO_NUEVO_SAFE}-pausa`)
      .click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'pausar_descarga_ollama' &&
            c.args[0] === MOCK_MODELO_NUEVO_TAG
        );
      })
      .toBe(true);

    await expect(progTarjeta).toHaveText('Pausado (40%)');
    await expect(panelStatus).toHaveText('Pausado (40%)');
    await expect(btnInstalar).toBeDisabled();
    await expect(btnInstalar).toHaveText('Pausado');

    // Inyectar evento rezagado (55%) mientras está pausado: debe descartarse
    await page.evaluate((tag) => {
      const win = (window as unknown as { __liraApp: TestWindowBridge }).__liraApp;
      win.actualizarProgresoOllama?.(tag, 55, 'Descargando', false, false);
    }, MOCK_MODELO_NUEVO_TAG);

    await expect(progTarjeta).toHaveText('Pausado (40%)');
    await expect(panelStatus).toHaveText('Pausado (40%)');

    // Reanudar descarga
    await page
      .locator(`#btn-ollama-card-${MOCK_MODELO_NUEVO_SAFE}-pausa`)
      .click();
    await expect(btnInstalar).toHaveText('Descargando...');

    // Completar descarga al 100%
    await page.evaluate((tag) => {
      const win = (window as unknown as { __liraApp: TestWindowBridge }).__liraApp;
      win.actualizarProgresoOllama?.(tag, 100, 'Completado', true, false);
    }, MOCK_MODELO_NUEVO_TAG);

    await expect(btnInstalar).toBeEnabled();
    await expect(btnInstalar).toHaveText('Usar modelo');
    await expect(panelDescargas).toHaveText(
      'No hay modelos con descarga pendiente'
    );

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const saveCalls = calls.filter(
          (c) => c.method === 'guardar_ajustes_lectura'
        );
        return saveCalls.some((c) => {
          const payload = c.args[0] as Record<string, unknown> | undefined;
          return (
            payload?.ia_proveedor_activo === 'ollama' &&
            payload?.ia_modelo_chat === MOCK_MODELO_NUEVO_TAG
          );
        });
      })
      .toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('cancelación de descarga y cierre del modal con Escape y botón .btn-cerrar-x', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirPanelIA(page);

    await page.locator('#btn-tienda-ollama').click();
    const modal = page.getByTestId('modal-tienda-ollama');
    await expect(modal).toBeVisible();

    const btnInstalar = page.locator(`#btn-ollama-${MOCK_MODELO_NUEVO_SAFE}`);
    const progTarjeta = page.locator(`#ollama-prog-${MOCK_MODELO_NUEVO_SAFE}`);
    const panelDescargas = page.locator('#ollama-descargas-panel');

    await btnInstalar.click();
    await page
      .locator(`#btn-ollama-card-${MOCK_MODELO_NUEVO_SAFE}-cancelar`)
      .click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) =>
            c.method === 'cancelar_descarga_ollama' &&
            c.args[0] === MOCK_MODELO_NUEVO_TAG
        );
      })
      .toBe(true);

    await expect(progTarjeta).toHaveText('Cancelado');
    await expect(btnInstalar).toBeEnabled();
    await expect(btnInstalar).toHaveText('Instalar y Usar');
    await expect(panelDescargas).toHaveText(
      'No hay modelos con descarga pendiente'
    );

    // Cerrar con Escape
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Reabrir y cerrar con botón .btn-cerrar-x
    await page.locator('#btn-tienda-ollama').click();
    await expect(modal).toBeVisible();
    await modal.locator('.btn-cerrar-x').click();
    await expect(modal).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('modo privacidad estricto bloquea buscar_modelos_hf_gguf y muestra aviso offline', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirPanelIA(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
      },
    });

    await page.locator('#btn-tienda-ollama').click();
    const modal = page.getByTestId('modal-tienda-ollama');
    await expect(modal).toBeVisible();

    const avisoOffline = page.getByTestId('ollama-privacidad-bloqueo');
    await expect(avisoOffline).toBeVisible();
    await expect(avisoOffline).toContainText('Modo privacidad activo');

    const calls = await getEelMockCalls(page);
    const hfCalls = calls.filter((c) => c.method === 'buscar_modelos_hf_gguf');
    expect(hfCalls).toEqual([]);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
