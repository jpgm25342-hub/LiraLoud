import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestFuentesAudioWindowBridge {
  abrirModalIA?: () => void;
  cambiarTabIA?: (tabId: string) => void;
  cambiarProveedorIA?: (prov?: string) => boolean | void;
  seleccionarTodosColoresSubrayados?: (seleccionar?: boolean) => void;
  construirContextoFuentesParaIA?: () => Promise<{
    contextoExtra: string;
    ignorarPdf: boolean;
  }>;
  _registrarSnippetCitaIA?: (texto: string) => string;
  liraNavegarYResaltarFuente?: (
    pagina: number,
    textoSnippet: string,
    btnEl?: HTMLElement | null,
    paginaFin?: number | null
  ) => Promise<void>;
  liraIniciarLecturaSecuencial?: (
    contenedor: HTMLElement | null,
    bloqueInicial?: HTMLElement | null,
    btnId?: string | null,
    soloSel?: string | null
  ) => void;
  actualizarKaraokeIA?: (
    tiempo: number,
    pAudio?: Record<string, unknown> | null,
    pIdx?: number
  ) => void;
  liraDetenerLectura?: () => void;
  escucharResultadoIA?: () => void;
  ejecutarSolicitudIA?: (
    tipo: string,
    promptCustom?: string | null
  ) => Promise<void>;
  liraAIAudioState?: {
    activo: boolean;
    idxBloque: number;
    bloques: unknown[];
  };
  partituraActual?: Array<{ vIdx?: number; e?: number }>;
  hablarTexto?: (texto: string, cb?: () => void) => void;
  detenerLectura?: (resetUI?: boolean) => void;
  modoSoloLecturaActivo?: boolean;
  notificarBloqueoSoloLectura?: () => void;
  rutaPDFActual?: string;
  paginaActual?: number;
  cargarPagina?: (pag: number) => Promise<void>;
  dibujar?: () => void;
  resaltadoBusqueda?: unknown;
  resaltadoPagina?: number;
  obtenerNombreLibroActivo?: () => string;
  __spies?: {
    hablados: string[];
    dibujado: number;
    soloLecturaBloqueado: number;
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

async function prepararAppFuentesAudio(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    obtener_todos_subrayados: {
      success: true,
      subrayados: [
        { pagina: 0, texto: 'Subrayado amarillo pag 1', color: '#ffff00' },
        { pagina: 2, texto: 'Subrayado rojo pag 3', color: '#e74c3c' },
      ],
    },
    notas_listar: {
      exito: true,
      notas: [
        {
          titulo: 'Apunte clave',
          pagina: 3,
          clasificacion: 'Cardio',
          contenido: 'Contenido filtrado de cardio',
        },
        {
          titulo: 'Otra nota',
          pagina: 5,
          clasificacion: 'Neuro',
          contenido: 'No debería incluirse',
        },
      ],
    },
    rag_buscar_coordenadas_fuente: {
      exito: true,
      pagina: 3,
      rects: [[10, 40, 200, 60]],
      bbox: [10, 40, 200, 60],
    },
    rag_ejecutar_solicitud: {
      exito: true,
      respuesta: 'Resumen de prueba',
      fuentes: [],
    },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
    const spies = { hablados: [] as string[], dibujado: 0, soloLecturaBloqueado: 0 };
    win.__spies = spies;
    win.rutaPDFActual = 'C:/docs/Tratado.pdf';
    win.paginaActual = 0;
    win.obtenerNombreLibroActivo = () => 'Tratado';
    win.cargarPagina = async (pag: number) => {
      win.paginaActual = pag;
    };
    win.dibujar = () => {
      spies.dibujado += 1;
    };
    win.hablarTexto = (texto: string) => {
      spies.hablados.push(texto);
    };
    win.detenerLectura = () => {};
    win.notificarBloqueoSoloLectura = () => {
      spies.soloLecturaBloqueado += 1;
    };
  });
}

test.describe('LiraLoud v3 — LiraAI · Subcomponente 2 (Fuentes & Motor Audio IA)', () => {
  test('filtra fuentes por checkboxes/color/rango, actualiza resumen y construye contextoExtra sin PDF', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppFuentesAudio(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      win.abrirModalIA?.();
    });
    await page.locator('#btn-tab-fuentes').click();

    await page.locator('#chk-ia-fuente-pdf').uncheck();
    await page.locator('#chk-ia-fuente-subrayados').check();
    await page.locator('#chk-ia-fuente-notas').check();
    await expect(page.locator('#ia-sub-opciones-subrayados')).toBeVisible();
    await expect(page.locator('#ia-sub-opciones-notas')).toBeVisible();

    await page.evaluate(() => {
      const win = (window as unknown as {
        __liraApp: TestFuentesAudioWindowBridge & { guardarTodosAjustes?: () => void };
      }).__liraApp;
      win.__spies = win.__spies || { hablados: [], dibujado: 0, soloLecturaBloqueado: 0 };
      let guardados = 0;
      const origGuardar = win.guardarTodosAjustes;
      win.guardarTodosAjustes = () => {
        guardados += 1;
        origGuardar?.();
      };
      (win.__spies as Record<string, unknown>).getGuardados = () => guardados;
      win.seleccionarTodosColoresSubrayados?.(false);
    });
    const guardoColores = await page.evaluate(() => {
      const win = (window as unknown as {
        __liraApp: { __spies?: { getGuardados?: () => number } };
      }).__liraApp;
      return (win.__spies?.getGuardados?.() || 0) > 0;
    });
    expect(guardoColores).toBe(true);
    await page.locator('#chk-ia-sub-amarillo').check();
    await page.locator('#txt-ia-sub-paginas').fill('1-2');
    await page.locator('#txt-ia-notas-paginas').fill('3');
    await page.locator('#txt-ia-notas-clasif').fill('Cardio');
    await page.locator('#txt-ia-notas-clasif').dispatchEvent('input');

    await expect(page.locator('#ia-fuentes-resumen-texto')).toContainText(
      'Subrayados + Apuntes (Sin PDF)'
    );
    await expect(page.locator('#ia-badge-fuentes-activas')).toContainText(
      'Subrayados + Apuntes (Sin PDF)'
    );

    const ctx = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      return win.construirContextoFuentesParaIA?.();
    });
    expect(ctx?.ignorarPdf).toBe(true);
    expect(ctx?.contextoExtra).toContain('Subrayado amarillo pag 1');
    expect(ctx?.contextoExtra).not.toContain('Subrayado rojo pag 3');
    expect(ctx?.contextoExtra).toContain('Contenido filtrado de cardio');
    expect(ctx?.contextoExtra).not.toContain('No debería incluirse');

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      win.seleccionarTodosColoresSubrayados?.(true);
    });
    await page.locator('#txt-ia-sub-paginas').fill('');
    await page.locator('#txt-ia-notas-paginas').fill('');
    await page.locator('#txt-ia-notas-clasif').fill('');
    await page.locator('#txt-ia-notas-clasif').dispatchEvent('input');

    const ctxSinFiltros = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      return win.construirContextoFuentesParaIA?.();
    });
    expect(ctxSinFiltros?.contextoExtra).toContain('Subrayado rojo pag 3');
    expect(ctxSinFiltros?.contextoExtra).toContain('No debería incluirse');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('liraNavegarYResaltarFuente navega a página objetivo y resalta coordenadas en visor', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppFuentesAudio(page);

    const nav = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      win.abrirModalIA?.();
      const key = win._registrarSnippetCitaIA?.('Fragmento de prueba') || '';
      await win.liraNavegarYResaltarFuente?.(3, key);
      return {
        paginaActual: win.paginaActual,
        resaltadoPagina: win.resaltadoPagina,
        resaltadoBusqueda: win.resaltadoBusqueda,
        dibujado: win.__spies?.dibujado,
      };
    });

    expect(nav.paginaActual).toBe(2);
    expect(nav.resaltadoPagina).toBe(2);
    expect(nav.resaltadoBusqueda).toEqual([[10, 40, 200, 60]]);
    expect(nav.dibujado).toBeGreaterThanOrEqual(1);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('motor audio reproduce bloques, actualiza karaoke 60fps, limpia DOM al detener y respeta solo lectura', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppFuentesAudio(page);

    const estadoLectura = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestFuentesAudioWindowBridge }).__liraApp;
      win.abrirModalIA?.();
      const cuerpo = document.getElementById('ia-resultado-cuerpo');
      if (!cuerpo) return null;

      cuerpo.innerHTML =
        '<p class="ia-bloque-texto">Primera oración clara. Segunda.</p><p class="ia-bloque-texto">Segundo párrafo completo.</p>';
      win.partituraActual = [{ vIdx: 0 }, { vIdx: 1 }, { vIdx: 2 }];

      win.liraIniciarLecturaSecuencial?.(cuerpo, null, 'btn-ia-escuchar-solicitud');
      win.actualizarKaraokeIA?.(0.3, { vIdx: 1 }, 1);

      const activas = cuerpo.querySelectorAll('.ia-k-palabra-activa').length;
      const leidas = cuerpo.querySelectorAll('.ia-k-palabra-leida').length;
      const habladosAntesDetener = [...(win.__spies?.hablados || [])];

      win.liraDetenerLectura?.();
      const spansRestantes = cuerpo.querySelectorAll('.ia-k-palabra').length;
      const attrOrig = cuerpo.getAttribute('data-k-orig-html');

      win.modoSoloLecturaActivo = true;
      win.escucharResultadoIA?.();

      return {
        activas,
        leidas,
        habladosAntesDetener,
        spansRestantes,
        attrOrig,
        soloLecturaBloqueado: win.__spies?.soloLecturaBloqueado,
        activoDespues: win.liraAIAudioState?.activo,
      };
    });

    expect(estadoLectura?.activas).toBe(1);
    expect(estadoLectura?.leidas).toBe(1);
    expect(estadoLectura?.habladosAntesDetener[0]).toBe('Primera oración clara.');
    expect(estadoLectura?.spansRestantes).toBe(0);
    expect(estadoLectura?.attrOrig).toBeNull();
    expect(estadoLectura?.soloLecturaBloqueado).toBe(1);
    expect(estadoLectura?.activoDespues).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('modo_privacidad estricto bloquea ejecutarSolicitudIA cuando proveedor activo es cloud', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppFuentesAudio(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        ia_proveedor_activo: 'gemini',
      },
    });

    await page.evaluate(async () => {
      const win = window as unknown as TestFuentesAudioWindowBridge & {
        configProveedores?: { proveedorActivo: string };
      };
      win.abrirModalIA?.();
      if (win.configProveedores) {
        win.configProveedores.proveedorActivo = 'gemini';
      }
      await win.ejecutarSolicitudIA?.('resumen');
    });

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'rag_ejecutar_solicitud')).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
