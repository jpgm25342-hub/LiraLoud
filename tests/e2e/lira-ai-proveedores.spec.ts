import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestLiraAIWindowBridge {
  abrirModalIA?: () => void;
  cerrarModalIA?: () => void;
  cambiarProveedorIA?: (prov?: string) => boolean | void;
  validarProveedorIA?: (selectEl: HTMLSelectElement) => boolean;
  actualizarApiKeyProveedorActual?: (val: string) => void;
  actualizarModeloCloudActual?: (val: string) => Promise<void>;
  refrescarModelosProveedorActual?: (notificar?: boolean) => Promise<void>;
  abrirConsolaProveedorActual?: () => void;
  probarConexionCloudIA?: () => Promise<void>;
  actualizarGaugeTokensUI?: (forzarSyncAPI?: boolean) => Promise<void>;
  verificarEstadoIA?: () => Promise<void>;
  configProveedores?: {
    proveedorActivo: string;
    keys: Record<string, string>;
    modelos: Record<string, string>;
  };
  modoSalidaIA?: string;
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

async function prepararAppLiraAI(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    rag_verificar_estado: {
      ollama_online: true,
      modelos_instalados: ['llama3.2', 'gemma3:4b'],
    },
    rag_obtener_estadisticas_tokens: {
      porcentaje_restante: 80,
      tokens_restantes: 8000,
      limite_tokens: 10000,
      tokens_usados_sesion: 2000,
      ultimo_prompt_tokens: 150,
      ultimo_completion_tokens: 350,
      detalle_api: 'Cuota mock local',
    },
    rag_sincronizar_tokens_api: {
      porcentaje_restante: 65,
      tokens_restantes: 6500,
      limite_tokens: 10000,
      tokens_usados_sesion: 3500,
      ultimo_prompt_tokens: 200,
      ultimo_completion_tokens: 400,
      detalle_api: 'Cuota cloud sincronizada',
    },
    rag_obtener_modelos_proveedor: {
      origen: 'live',
      modelos: [
        { id: 'gemini-2.0-flash', nombre: 'Gemini 2.0 Flash' },
        { id: 'gemini-1.5-pro', nombre: 'Gemini 1.5 Pro' },
      ],
    },
    rag_verificar_conexion_cloud: {
      exito: true,
      mensaje: 'Conexión verificada en vivo',
    },
    rag_indexar_documento_actual: {
      exito: true,
      doc_id: 'demo.pdf',
      total_chunks: 18,
      total_paginas: 4,
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });
}

test.describe('LiraLoud v3 — LiraAI · Subcomponente 1 (Proveedores, Tokens & Ollama)', () => {
  test('abre modal < 1000 ms, opera controles DOM reales de proveedor/key/test/modo y sincroniza gauge de tokens', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAI(page);

    const duracionAperturaMs = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestLiraAIWindowBridge }).__liraApp;
      const inicio = performance.now();
      win.abrirModalIA?.();
      return performance.now() - inicio;
    });
    expect(duracionAperturaMs).toBeLessThan(1000);

    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');
    await page.locator('#btn-tab-config').click();
    await expect(page.locator('#ia-tab-config')).toHaveClass(/active/);
    await expect(page.locator('#ia-config-ollama-status')).toContainText(
      'Conectado'
    );

    await page.locator('#sel-ia-proveedor').selectOption('gemini');
    await expect(page.locator('#ia-card-cloud-config')).toHaveCSS(
      'display',
      'block'
    );
    await expect(page.locator('#ia-card-local-ollama')).toHaveCSS(
      'display',
      'none'
    );
    await expect(page.locator('#ia-status-texto')).toHaveText('Gemini');
    await expect(page.locator('#ia-gauge-percent')).toHaveText('65.0%');
    await expect(page.locator('#ia-mini-tokens-texto')).toHaveText(
      'Tokens: 65%'
    );

    await page.locator('#txt-ia-api-key').fill('AIzaSyDemoKey1234567890');
    await page.locator('#txt-ia-api-key').dispatchEvent('change');
    await page.locator('#btn-ia-test-cloud').click();
    await expect(page.locator('#ia-cloud-test-status')).toContainText(
      'Conexión verificada en vivo'
    );

    await page.locator('#sel-ia-modelo-cloud').selectOption('gemini-1.5-pro');
    await page.locator('#sel-ia-modo-salida-config').selectOption('prosa');

    const estadoCompat = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestLiraAIWindowBridge }).__liraApp;
      return {
        prov: win.configProveedores?.proveedorActivo,
        key: win.configProveedores?.keys.gemini,
        modelo: win.configProveedores?.modelos.gemini,
        modo: win.modoSalidaIA,
        selectChatModo: (
          document.getElementById(
            'sel-ia-modo-salida'
          ) as HTMLSelectElement | null
        )?.value,
      };
    });
    expect(estadoCompat.prov).toBe('gemini');
    expect(estadoCompat.key).toBe('AIzaSyDemoKey1234567890');
    expect(estadoCompat.modelo).toBe('gemini-1.5-pro');
    expect(estadoCompat.modo).toBe('prosa');
    expect(estadoCompat.selectChatModo).toBe('prosa');

    const calls = await getEelMockCalls(page);
    const guardados = calls.filter(
      (c) => c.method === 'guardar_ajustes_lectura'
    );
    expect(guardados.length).toBeGreaterThan(0);
    const ultimoGuardado = guardados[guardados.length - 1].args[0] as Record<
      string,
      unknown
    >;
    expect(ultimoGuardado.ia_proveedor_activo).toBe('gemini');
    expect(ultimoGuardado.zoomPDF).toBe(DEFAULT_MOCK_AJUSTES.zoomPDF);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('modo_privacidad estricto fuerza Ollama y bloquea cualquier proveedor/key/modelo/RPC/enlace cloud', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAI(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        ia_proveedor_activo: 'gemini',
        ia_cloud_keys: { gemini: 'AIzaSySecret' },
      },
      cargar_api_keys_json: {
        proveedorActivo: 'gemini',
        keys: { gemini: 'AIzaSySecret' },
        modelos: { gemini: 'gemini-2.0-flash' },
      },
    });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestLiraAIWindowBridge }).__liraApp;
      win.abrirModalIA?.();
    });
    await page.locator('#btn-tab-config').click();
    await page.locator('#sel-ia-proveedor').selectOption('gemini');

    const resultadoBloqueos = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestLiraAIWindowBridge }).__liraApp;
      const selProv = document.getElementById(
        'sel-ia-proveedor'
      ) as HTMLSelectElement;
      selProv.value = 'gemini';
      const valido = win.validarProveedorIA?.(selProv);
      const cambioPermitido = win.cambiarProveedorIA?.('gemini');
      win.actualizarApiKeyProveedorActual?.('AIzaSyBlockedKey');
      await win.actualizarModeloCloudActual?.('gemini-1.5-pro');
      await win.refrescarModelosProveedorActual?.(true);
      await win.probarConexionCloudIA?.();
      win.abrirConsolaProveedorActual?.();
      await win.actualizarGaugeTokensUI?.(true);
      return {
        valido,
        cambioPermitido,
        provActivo: win.configProveedores?.proveedorActivo,
      };
    });

    expect(resultadoBloqueos.valido).toBe(false);
    expect(resultadoBloqueos.cambioPermitido).toBe(false);
    expect(resultadoBloqueos.provActivo).toBe('ollama');
    await expect(page.locator('#sel-ia-proveedor')).toHaveValue('ollama');

    const calls = await getEelMockCalls(page);
    const metodosCloud = calls.filter((c) =>
      [
        'rag_obtener_modelos_proveedor',
        'rag_verificar_conexion_cloud',
        'rag_sincronizar_tokens_api',
        'abrir_enlace_externo',
      ].includes(c.method)
    );
    expect(metodosCloud).toEqual([]);

    const configProvCloud = calls.filter(
      (c) =>
        c.method === 'rag_configurar_proveedor' && c.args[0] !== 'ollama'
    );
    expect(configProvCloud).toEqual([]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('indexa documento actual vía #btn-ia-indexar, puebla modelos de Ollama y cierra con .btn-cerrar-ia', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAI(page);

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestLiraAIWindowBridge }).__liraApp;
      win.abrirModalIA?.();
      await win.verificarEstadoIA?.();
    });

    await page.locator('#btn-tab-config').click();
    await page.locator('#btn-ia-indexar').click();
    await expect(page.locator('#ia-select-modelo-chat option')).toHaveCount(2);
    await expect(page.locator('#ia-txt-progreso-index')).toContainText(
      '18 fragmentos'
    );

    await page.locator('#modal-ia .btn-cerrar-ia').click();
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'none');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
