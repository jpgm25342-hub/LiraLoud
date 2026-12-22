import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface LimitesBridgeWindow {
  datosPagina?: {
    pagina?: number;
    ancho_pagina_pdf?: number;
    alto_pagina_pdf?: number;
  } | null;
  cortesV?: Array<{ x: number; yMin?: number; yMax?: number } | number>;
  limitesH?: Record<string, [number, number]>;
  zonasExcluidas?: Array<[number, number, number, number]>;
  memoriaLayout?: Record<string, { configuradaManualmente?: boolean; limitesHManual?: boolean; _autoDetectado?: boolean }>;
  autoLayoutActivo?: boolean;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  cambiarPagina?: (delta: number) => void;
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaMock(num = 0): Record<string, unknown> {
  const palabras = [
    { texto: 'Columna', bbox: [60, 120, 160, 150] },
    { texto: 'Demo', bbox: [360, 120, 440, 150] },
  ];
  return {
    pagina: num,
    total_paginas: 3,
    ancho_pagina_pdf: 600,
    alto_pagina_pdf: 800,
    factor_zoom: 1.0,
    ancho_img: 600,
    alto_img: 800,
    imagen: PNG_1X1,
    palabras,
    oraciones: [{ texto: 'Columna Demo', rects: [[60, 120, 440, 150]], palabras }],
  };
}

async function prepararAppConPdf(
  page: Page,
  {
    autoLayout,
    layoutYoloResp,
  }: {
    autoLayout: boolean;
    layoutYoloResp?: Record<string, unknown>;
  }
): Promise<void> {
  const paginaMock = crearPaginaMock(0);
  const overrides: EelMockResponseMap = {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
      modo_zen: false,
      auto_layout: autoLayout,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: {
      total_paginas: 3,
      es_escaneado: false,
      completamente_cacheado: true,
    },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 600, alto_img: 800 },
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    reaplicar_filtros_desde_snapshot:
      paginaMock.oraciones as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    guardar_progreso_libro: { ok: true },
    autodetectar_layout_pagina: (layoutYoloResp ?? {
      exito: true,
      cortesV: [{ x: 300, yMin: 0, yMax: 800 }],
      limitesH: { '0': [80, 740], '1': [80, 740] },
      zonasExcluidas: [[100, 500, 260, 650]],
    }) as EelMockResponseMap['autodetectar_layout_pagina'],
  };

  await installEelMock(page, overrides);
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/limites_demo.pdf');
  });

  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.datosPagina)
      )
    )
    .toBe(true);
}

test.describe('LiraLoud v3 — Límites (agregar, quitar, restablecer) y Auto-Layout YOLO', () => {
  test('botones + y - agregan y quitan cortes verticales marcando configuración manual', async ({
    page,
  }) => {
    await prepararAppConPdf(page, { autoLayout: false });

    const btnAgregar = page.locator('#btn-agregar-corte-v');
    const btnQuitar = page.locator('[data-i18n-title="ttl-quitar-col"]');

    await expect.poll(() =>
      page.evaluate(() => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length)
    ).toBe(0);

    // Agregar 1er y 2do corte vertical
    await btnAgregar.click();
    await expect.poll(() =>
      page.evaluate(() => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length)
    ).toBe(1);

    await btnAgregar.click();
    await expect.poll(() =>
      page.evaluate(() => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length)
    ).toBe(2);

    // Quitar uno a uno hasta volver a 0
    await btnQuitar.click();
    await expect.poll(() =>
      page.evaluate(() => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length)
    ).toBe(1);

    await btnQuitar.click();
    await expect.poll(() =>
      page.evaluate(() => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length)
    ).toBe(0);

    const esManual = await page.evaluate(
      () =>
        Boolean(
          (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.memoriaLayout?.['0']
            ?.configuradaManualmente
        )
    );
    expect(esManual).toBe(true);
  });

  test('botón ↕ restablece los límites horizontales modificados al alto completo de la página', async ({
    page,
  }) => {
    await prepararAppConPdf(page, { autoLayout: false });

    // Alterar manualmente los límites horizontales (top=150, bottom=620)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp;
      w.limitesH = { '0': [150, 620] };
    });

    const antes = await page.evaluate(
      () => (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.limitesH?.['0']
    );
    expect(antes).toEqual([150, 620]);

    // Pulsar botón ↕ Restablecer límites horizontales
    await page.locator('[data-i18n-title="ttl-reset-limites-h"]').click();

    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.limitesH?.['0']
        )
      )
      .toEqual([0, 800]);
  });

  test('con Auto-Layout ON (modo automático), YOLO analiza al abrir y marca cortes, límites y zonas excluidas', async ({
    page,
  }) => {
    await prepararAppConPdf(page, { autoLayout: true });

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'autodetectar_layout_pagina');
      })
      .toBe(true);

    const estado = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp;
      return {
        cortesCount: (w.cortesV ?? []).length,
        limitesH: w.limitesH,
        zonasCount: (w.zonasExcluidas ?? []).length,
      };
    });
    expect(estado.cortesCount).toBe(1);
    expect(estado.limitesH?.['0']).toEqual([80, 740]);
    expect(estado.zonasCount).toBe(1);
  });

  test('con Auto-Layout OFF, NO marca límites automáticamente al abrir/navegar, pero clic manual en el robot sí analiza', async ({
    page,
  }) => {
    await prepararAppConPdf(page, { autoLayout: false });

    // Verificar que al abrir NO llamó a autodetectar_layout_pagina ni marcó cortes/zonas
    const callsIniciales = await getEelMockCalls(page);
    expect(callsIniciales.some((c) => c.method === 'autodetectar_layout_pagina')).toBe(false);

    const estadoInicial = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp;
      return {
        autoLayout: w.autoLayoutActivo,
        cortesCount: (w.cortesV ?? []).length,
        zonasCount: (w.zonasExcluidas ?? []).length,
      };
    });
    expect(estadoInicial.autoLayout).toBe(false);
    expect(estadoInicial.cortesCount).toBe(0);
    expect(estadoInicial.zonasCount).toBe(0);

    // Clic derecho en #btn-auto-layout alterna el modo automático (OFF -> ON -> OFF)
    await page.locator('#btn-auto-layout').click({ button: 'right' });
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.autoLayoutActivo
        )
      )
      .toBe(true);
    await page.locator('#btn-auto-layout').click({ button: 'right' });
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.autoLayoutActivo
        )
      )
      .toBe(false);

    // Clic izquierdo manual sí dispara análisis YOLO bajo demanda
    await page.locator('#btn-auto-layout').click();
    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'autodetectar_layout_pagina');
      })
      .toBe(true);

    await expect
      .poll(() =>
        page.evaluate(
          () => ((window as unknown as { __liraApp: LimitesBridgeWindow }).__liraApp.cortesV ?? []).length
        )
      )
      .toBe(1);
  });
});
