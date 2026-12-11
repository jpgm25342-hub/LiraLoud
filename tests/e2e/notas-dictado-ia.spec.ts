import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestNotasWindowBridge {
  abrirPanelNotaRapida?: () => void;
  cerrarModalNotas?: () => void;
  toggleModalNotas?: () => void;
  enviarNotaRapidaAIA?: () => Promise<boolean> | void;
  paginaActual?: number;
  rutaPDFActual?: string;
  __dictadoTrackStopped?: boolean;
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

async function prepararAppYAbrirModalNotas(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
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
    win.toggleModalNotas?.();
  });

  await expect(page.getByTestId('modal-notas')).toBeVisible();
}

async function instalarMockMediaRecorder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as { __dictadoTrackStopped?: boolean };
    win.__dictadoTrackStopped = false;

    class MockMediaRecorder {
      state = 'inactive';
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      static isTypeSupported(mime: string) {
        return mime === 'audio/webm';
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        const blob = new Blob(['mock-audio'], { type: 'audio/webm' });
        this.ondataavailable?.({ data: blob });
        this.onstop?.();
      }
    }

    (window as unknown as { MediaRecorder: unknown }).MediaRecorder =
      MockMediaRecorder;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () =>
          Promise.resolve({
            getTracks: () => [
              {
                stop: () => {
                  win.__dictadoTrackStopped = true;
                },
              },
            ],
          }),
      },
    });
  });
}

test.describe('LiraLoud v3 — Notas · Subcomponente 3 (Dictado + Acciones IA)', () => {
  test('dictado por voz graba con MediaRecorder, libera micrófono, llama transcribir_dictado_voz e inserta texto', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await instalarMockMediaRecorder(page);
    await prepararAppYAbrirModalNotas(page, {
      transcribir_dictado_voz: {
        exito: true,
        texto: 'apunte dictado por voz',
      },
    });

    await page.locator('#nota-editor-content').evaluate((el) => {
      el.innerHTML = '';
    });

    const btnDictar = page.locator('#btn-dictar-nota-general');
    // El estado .grabando ejecuta animaciones CSS infinitas (pulseMic / micWave)
    await btnDictar.click({ force: true });
    await expect(btnDictar).toHaveClass(/grabando/);
    await expect(btnDictar.locator('.btn-mic-txt')).toHaveText('Detener');

    // El estado .grabando ejecuta animaciones CSS infinitas (pulseMic / micWave)
    await btnDictar.click({ force: true });

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'transcribir_dictado_voz');
      })
      .toBe(true);

    await expect(page.locator('#nota-editor-content')).toContainText(
      'Apunte dictado por voz.'
    );
    await expect(btnDictar).not.toHaveClass(/grabando/);
    await expect(btnDictar.locator('.btn-mic-txt')).toHaveText('Dictar');

    const trackStopped = await page.evaluate(() => {
      const win = window as unknown as TestNotasWindowBridge;
      return Boolean(win.__dictadoTrackStopped);
    });
    expect(trackStopped).toBe(true);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('ejecuta acciones IA sobre la nota (notas_procesar_con_ia) y enviarNotaRapidaAIA hacia #ia-chat-input', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirModalNotas(page, {
      notas_procesar_con_ia: {
        exito: true,
        resultado: '**Texto mejorado** por IA',
      },
    });

    await page.locator('#btn-ia-nota-general').click();
    await expect(page.locator('#menu-ia-nota-general')).toBeVisible();
    await page.locator('#menu-ia-nota-general .menu-ia-nota-item').first().click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'notas_procesar_con_ia');
      })
      .toBe(true);

    await expect(page.locator('#btn-ia-nota-general')).toHaveText('✅ ¡Listo!');
    const htmlEditor = await page
      .locator('#nota-editor-content')
      .evaluate((el) => el.innerHTML);
    expect(htmlEditor).toContain('<b>Texto mejorado</b> por IA');

    // Probar enviarNotaRapidaAIA desde Nota Rápida hacia #modal-ia / #ia-chat-input
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      win.cerrarModalNotas?.();
      win.abrirPanelNotaRapida?.();
    });
    await expect(page.getByTestId('panel-nota-rapida')).toBeVisible();
    await page.locator('#nota-rapida-titulo-input').fill('Nota IA');
    await page.locator('#nota-rapida-editor-content').evaluate((el) => {
      el.textContent = 'Contenido para resumir en chat IA';
    });

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestNotasWindowBridge }).__liraApp;
      void win.enviarNotaRapidaAIA?.();
    });

    await expect(page.getByTestId('panel-nota-rapida')).toBeHidden();
    await expect(page.locator('#modal-ia')).toBeVisible();
    await expect(page.locator('#ia-chat-input')).toHaveValue(
      /Contenido para resumir en chat IA/
    );

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('modo privacidad estricto bloquea notas_procesar_con_ia cuando el proveedor activo es cloud', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppYAbrirModalNotas(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        ia_proveedor_activo: 'gemini',
      },
      notas_procesar_con_ia: {
        exito: true,
        resultado: 'No debería ejecutarse',
      },
    });

    const contenidoAntes = await page
      .locator('#nota-editor-content')
      .evaluate((el) => el.innerHTML);

    await page.locator('#btn-ia-nota-general').click();
    await expect(page.locator('#menu-ia-nota-general')).toBeVisible();
    await page.locator('#menu-ia-nota-general .menu-ia-nota-item').first().click();

    await expect(page.locator('#menu-ia-nota-general')).toBeHidden();

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'notas_procesar_con_ia')).toBe(false);

    const contenidoDespues = await page
      .locator('#nota-editor-content')
      .evaluate((el) => el.innerHTML);
    expect(contenidoDespues).toBe(contenidoAntes);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
