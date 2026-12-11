import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestChatWindowBridge {
  abrirModalIA?: () => void;
  cargarHistorialChatDocumento?: (doc?: string | null) => Promise<void>;
  reiniciarChatIA?: () => Promise<void>;
  liraImportarMensajeANotas?: (msgId: string) => Promise<void>;
  rutaPDFActual?: string;
  paginaActual?: number;
  configProveedores?: { proveedorActivo: string };
  eel?: {
    _exposed_functions?: {
      recibirStreamIA?: (destino: string, texto: string) => void;
    };
  };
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

async function prepararAppChat(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    rag_obtener_historial_chat: {
      exito: true,
      historial: [
        { role: 'user', texto: 'Pregunta previa' },
        {
          role: 'ai',
          texto: 'Respuesta previa con cita [Pág. 2]',
          fuentes: [
            {
              pagina: 2,
              fragmento_num: 1,
              texto: 'Evidencia de página 2',
              distancia: 0.12,
            },
          ],
        },
      ],
    },
    rag_preguntar: {
      exito: true,
      respuesta: 'Respuesta nueva [F1]',
      fuentes: [
        {
          pagina: 3,
          fragmento_num: 1,
          texto: 'Fragmento clave pág 3',
          distancia: 0.1,
        },
      ],
    },
    rag_ejecutar_solicitud: {
      exito: true,
      respuesta: 'Síntesis personalizada lista',
      fuentes: [],
    },
    cargar_prompts_personalizados: [
      { titulo: 'Prompt Base', prompt: 'Resume capítulo 1' },
    ],
    guardar_prompts_personalizados: { ok: true },
    notas_guardar: { exito: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestChatWindowBridge }).__liraApp;
    win.rutaPDFActual = 'C:/docs/ManualV3.pdf';
    win.paginaActual = 1;
    win.abrirModalIA?.();
  });
  await expect(page.locator('#modal-ia')).toHaveCSS('display', 'flex');
}

test.describe('LiraLoud v3 — LiraAI · Subcomponente 3 (Chat RAG, Markdown & Prompts)', () => {
  test('restaura historial con citas, envía mensajes vía DOM/chip, soporta streaming y reinicia chat', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppChat(page);

    await expect(page.locator('#ia-chat-doc-nombre')).toContainText(
      'ManualV3.pdf'
    );
    await expect(page.locator('#ia-chat-historial')).toContainText(
      'Pregunta previa'
    );
    await expect(page.locator('#ia-chat-historial .ia-cite-badge').first()).toContainText(
      'Pág. 2'
    );

    // Toggle fuentes consultadas
    await page.locator('.ia-fuentes-toggle').first().click();
    await expect(page.locator('.ia-fuentes-lista').first()).toHaveCSS(
      'display',
      'flex'
    );

    // Streaming parcial simulado en burbuja de carga
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestChatWindowBridge }).__liraApp;
      const hist = document.getElementById('ia-chat-historial');
      if (!hist) return;
      const div = document.createElement('div');
      div.className = 'ia-mensaje ai';
      div.innerHTML = '<div class="ia-burbuja"></div>';
      hist.appendChild(div);
      win.eel?._exposed_functions?.recibirStreamIA?.('chat', '**Stream activo**');
    });
    await expect(page.locator('#ia-chat-historial')).toContainText('Stream activo');

    // Envío real con textarea + botón enviar
    await page.locator('#ia-chat-input').fill('¿Qué concluye el estudio?');
    await page.locator('#btn-ia-chat-enviar').click();
    await expect(page.locator('#ia-chat-historial')).toContainText(
      '¿Qué concluye el estudio?'
    );
    await expect(page.locator('#ia-chat-historial')).toContainText(
      'Respuesta nueva'
    );

    // Importar mensaje a Notas
    const msgId = await page.evaluate(() => {
      const msgs = document.querySelectorAll('#ia-chat-historial .ia-mensaje.ai[id]');
      return msgs[msgs.length - 1]?.id || '';
    });
    expect(msgId).not.toBe('');
    await page.evaluate((id) => {
      const win = (window as unknown as { __liraApp: TestChatWindowBridge }).__liraApp;
      return win.liraImportarMensajeANotas?.(id);
    }, msgId);

    // Reiniciar conversación
    await page.locator('.ia-btn-reiniciar-chat').click();
    await expect(page.locator('#ia-chat-historial')).not.toContainText(
      'Respuesta nueva'
    );

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'rag_preguntar')).toBe(true);
    expect(calls.some((c) => c.method === 'notas_guardar')).toBe(true);
    expect(calls.some((c) => c.method === 'rag_limpiar_historial_chat')).toBe(
      true
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('gestiona CRUD de prompts personalizados con escape XSS, ejecuta streaming de solicitud e importa a Notas', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppChat(page);

    await page.locator('#btn-tab-solicitudes').click();
    await expect(page.locator('#ia-lista-prompts-guardados')).toContainText(
      'Prompt Base'
    );

    // Guardar nuevo prompt con posible XSS en título
    await page.locator('#ia-prompt-titulo').fill('<img src=x onerror=alert(1)>Seguro');
    await page.locator('#ia-input-solicitud-custom').fill('Extrae métricas clave');
    await page.locator('[data-testid="btn-ia-guardar-prompt"]').click();

    await expect(page.locator('#ia-lista-prompts-guardados')).toContainText(
      '<img src=x onerror=alert(1)>Seguro'
    );
    await expect(
      page.locator('#ia-lista-prompts-guardados img')
    ).toHaveCount(0);

    // Ejecutar prompt guardado y probar streaming + importar resultado a Notas
    await page.locator('#ia-lista-prompts-guardados button[title="Ejecutar este prompt"]').first().click();
    await expect(page.locator('#ia-resultado-cuerpo')).toContainText(
      'Síntesis personalizada lista'
    );

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestChatWindowBridge }).__liraApp;
      win.eel?._exposed_functions?.recibirStreamIA?.('solicitud', 'Parcial solicitud **MD**');
    });
    await expect(page.locator('#ia-resultado-cuerpo')).toContainText(
      'Parcial solicitud MD'
    );

    await page.locator('[data-testid="btn-ia-importar-notas"]').click();

    // Editar y eliminar prompt
    await page.locator('#ia-lista-prompts-guardados button[title="Editar prompt"]').first().click();
    await expect(page.locator('#ia-input-solicitud-custom')).toHaveValue(
      'Extrae métricas clave'
    );
    await page.locator('#ia-lista-prompts-guardados button[title="Eliminar prompt"]').first().click();

    const calls = await getEelMockCalls(page);
    expect(
      calls.filter((c) => c.method === 'guardar_prompts_personalizados').length
    ).toBeGreaterThanOrEqual(2);
    expect(calls.some((c) => c.method === 'notas_guardar')).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('modo_privacidad estricto bloquea enviarMensajeChatIA cuando proveedor activo es cloud', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppChat(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        ia_proveedor_activo: 'gemini',
      },
    });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestChatWindowBridge }).__liraApp;
      if (win.configProveedores) win.configProveedores.proveedorActivo = 'gemini';
    });

    await page.locator('#ia-chat-input').fill('Consulta externa bloqueada');
    await page.locator('#btn-ia-chat-enviar').click();

    await expect(page.locator('#ia-chat-historial')).toContainText(
      'Modo privacidad activo'
    );
    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'rag_preguntar')).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
