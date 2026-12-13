import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestLiraAIUiWindowBridge {
  abrirModalIA?: () => void;
  cerrarModalIA?: () => void;
  actualizarProgresoOllama?: (
    modelo: string,
    pct: number,
    estado: string,
    finalizado?: boolean,
    esError?: boolean
  ) => void;
}

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  return { consoleErrors, pageErrors };
}

async function prepararAppLiraAIUi(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    rag_verificar_estado: {
      ollama_online: true,
      modelos_instalados: ['llama3.2', 'qwen2.5:7b'],
    },
    rag_obtener_estadisticas_tokens: {
      porcentaje_restante: 90,
      tokens_restantes: 9000,
      limite_tokens: 10000,
      tokens_usados_sesion: 1000,
      ultimo_prompt_tokens: 100,
      ultimo_completion_tokens: 200,
      detalle_api: 'Cuota mock local',
    },
    rag_preguntar: {
      exito: true,
      respuesta: 'Respuesta E2E UI',
      fuentes: [],
    },
    obtener_info_hardware_ollama: {
      ram_gb: 16,
      vram_gb: 8,
      gpu: 'Mock GPU',
      ollama_activo: true,
      instalados: ['llama3.2'],
    },
    buscar_modelos_hf_gguf: {
      modelos: [
        {
          id: 'qwen2.5:7b',
          nombre: 'Qwen 2.5 7B',
          hf_tag: 'hf.co/Qwen/Qwen2.5-7B-GGUF:Q4_K_M',
          downloads: 12000,
          likes: 100,
          pipeline: 'text-generation',
          peso: '4.2 GB',
        },
      ],
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });
}

test.describe('LiraLoud v3 — LiraAI · Subcomponente 4 (Shell Preact, IME, Escape & Sincronización)', () => {
  test('monta #modal-ia permanentemente en #v3-spa-root sin placeholder legado, abre < 1000 ms y navega por las 4 pestañas', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAIUi(page);

    await expect(
      page.locator('[data-componente="componentes/modales/lira-ai.html"]')
    ).toHaveCount(0);

    const modalEnRoot = page.locator('#v3-spa-root #modal-ia');
    await expect(modalEnRoot).toHaveCount(1);
    await expect(modalEnRoot).toHaveCSS('display', 'none');

    const duracionMs = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestLiraAIUiWindowBridge }).__liraApp;
      const t0 = performance.now();
      win.abrirModalIA?.();
      return performance.now() - t0;
    });
    expect(duracionMs).toBeLessThan(1000);
    await expect(modalEnRoot).toHaveCSS('display', 'flex');

    await page.locator('#btn-tab-solicitudes').click();
    await expect(page.locator('#ia-tab-solicitudes')).toHaveClass(/active/);

    await page.locator('#btn-tab-fuentes').click();
    await expect(page.locator('#ia-tab-fuentes')).toHaveClass(/active/);

    await page.locator('#btn-tab-config').click();
    await expect(page.locator('#ia-tab-config')).toHaveClass(/active/);

    await page.locator('#btn-tab-chat').click();
    await expect(page.locator('#ia-tab-chat')).toHaveClass(/active/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('#ia-chat-input no controlado conserva escritura externa tras re-renders, ignora Enter con IME isComposing y envía Enter normal', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAIUi(page);

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestLiraAIUiWindowBridge }).__liraApp).abrirModalIA?.();
    });
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');

    const chatInput = page.getByTestId('ia-chat-input');
    await page.evaluate(() => {
      const el = document.getElementById('ia-chat-input') as HTMLTextAreaElement | null;
      if (el) el.value = 'Texto inyectado externamente';
    });

    // Disparar re-renders en LiraAIChatTab cambiando modo de salida y cambiando de pestaña
    await page.locator('#sel-ia-modo-salida').selectOption('prosa');
    await page.locator('#btn-tab-fuentes').click();
    await page.locator('#btn-tab-chat').click();

    await expect(chatInput).toHaveValue('Texto inyectado externamente');

    // Enter con isComposing: true NO debe enviar
    await chatInput.evaluate((el) => {
      const ev = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
        isComposing: true,
      });
      el.dispatchEvent(ev);
    });
    await expect(chatInput).toHaveValue('Texto inyectado externamente');
    const callsTrasIme = await getEelMockCalls(page);
    expect(callsTrasIme.some((c) => c.method === 'rag_preguntar')).toBe(false);

    // Enter normal sí envía y limpia el textarea
    await chatInput.press('Enter');
    await expect(chatInput).toHaveValue('');
    await expect(page.locator('#ia-chat-historial')).toContainText(
      'Respuesta E2E UI'
    );

    const callsFinales = await getEelMockCalls(page);
    expect(callsFinales.some((c) => c.method === 'rag_preguntar')).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('<OllamaDescargasPanel /> reacciona embebido y Escape respeta prioridad de overlays y restaura foco', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAIUi(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_zen: false,
      },
    });

    const btnIa = page.locator('#btn-ia');
    await btnIa.focus();
    await btnIa.click();
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');

    await page.locator('#btn-tab-config').click();
    const panelDescargas = page.locator(
      '#ia-card-local-ollama #ollama-descargas-panel'
    );
    await expect(panelDescargas).toHaveCount(1);
    await expect(panelDescargas).toContainText(
      'No hay modelos con descarga pendiente'
    );

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestLiraAIUiWindowBridge }).__liraApp;
      win.actualizarProgresoOllama?.(
        'hf.co/Qwen/Qwen2.5-7B-GGUF:Q4_K_M',
        45,
        'Descargando',
        false,
        false
      );
    });
    await expect(panelDescargas).toContainText('Descargando (45%)');

    // Abrir tienda Ollama sobre LiraAI y validar que Escape solo cierra la tienda
    await page.locator('#btn-tienda-ollama').click();
    await expect(page.getByTestId('modal-tienda-ollama')).toHaveCSS(
      'display',
      'flex'
    );

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('modal-tienda-ollama')).toHaveCSS(
      'display',
      'none'
    );
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');

    // Con #lira-dialog-overlay.activo, Escape NO cierra #modal-ia
    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.add('activo');
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');

    // Sin overlays superiores, Escape cierra #modal-ia y restaura el foco en #btn-ia
    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.remove('activo');
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'none');
    await expect(btnIa).toBeFocused();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('sincroniza bidireccionalmente #chk-ia-leer-bloque <-> #chk-ia-leer-bloque-config y bloquea cloud en modo_privacidad', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppLiraAIUi(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        ia_proveedor_activo: 'gemini',
      },
    });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TestLiraAIUiWindowBridge }).__liraApp).abrirModalIA?.();
    });
    await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');

    const chkHeader = page.locator('#chk-ia-leer-bloque');
    const chkConfig = page.locator('#chk-ia-leer-bloque-config');

    await chkHeader.uncheck();
    await expect(chkConfig).not.toBeChecked();

    await page.locator('#btn-tab-config').click();
    await chkConfig.check();
    await expect(chkHeader).toBeChecked();

    // Intentar seleccionar proveedor cloud con modo_privacidad: true
    await page.locator('#sel-ia-proveedor').selectOption('gemini');
    await expect(page.locator('#sel-ia-proveedor')).toHaveValue('ollama');
    await expect(page.locator('#ia-card-cloud-config')).toHaveCSS(
      'display',
      'none'
    );
    await expect(page.locator('#ia-card-local-ollama')).toHaveCSS(
      'display',
      'block'
    );
    await expect(page.locator('#ia-status-texto')).toContainText('Local');

    const calls = await getEelMockCalls(page);
    const guardados = calls.filter(
      (c) => c.method === 'guardar_ajustes_lectura'
    );
    expect(guardados.length).toBeGreaterThanOrEqual(2);
    const ultimoGuardado = guardados[guardados.length - 1].args[0] as Record<
      string,
      unknown
    >;
    expect(ultimoGuardado.ia_leer_bloque_clic).toBe(true);

    const metodosCloud = calls.filter((c) =>
      [
        'rag_obtener_modelos_proveedor',
        'rag_verificar_conexion_cloud',
        'rag_sincronizar_tokens_api',
        'abrir_enlace_externo',
      ].includes(c.method)
    );
    expect(metodosCloud).toEqual([]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
