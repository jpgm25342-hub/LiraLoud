import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface EditorBridgeWindow {
  datosPagina?: {
    pagina?: number;
    factor_zoom?: number;
    ancho_img?: number;
    alto_img?: number;
    imagen?: string;
    palabras?: Array<{ texto: string; bbox: [number, number, number, number] }>;
  } | null;
  modoEditorTextoActivo?: boolean;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  toggleModoEditorTexto?: (activo?: boolean) => void;
  renderizarBloquesEditor?: () => Promise<void>;
  calcRectCanvas?: (bboxPdf: [number, number, number, number]) => unknown;
  pdfRectFromCanvas?: (rectVisual: { x: number; y: number; w: number; h: number }) => number[];
  toggleModoCuadroTexto?: (activo: boolean) => void;
  crearCuadroTextoEnClick?: (e: MouseEvent) => void;
  abrirEditorTexto?: (bloquePdf: unknown, rectVisual: unknown) => void;
  cerrarEditorTexto?: () => void;
  cargarCatalogoFuentesEditor?: (forzar?: boolean) => Promise<unknown[]>;
  rgbPdfToHex?: (pdfColor: unknown) => string;
  hexToRgbPdf?: (hex: string) => number[];
  getFontFamilyName?: (key?: string) => string;
  normalizarClaveFamiliaJS?: (nombre?: string) => string;
  limpiarNombreFuenteJS?: (nombreRaw?: string) => string;
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaMock(): Record<string, unknown> {
  const palabras = [
    { texto: 'Texto', bbox: [60, 120, 140, 145] },
    { texto: 'Editable', bbox: [150, 120, 260, 145] },
  ];
  return {
    pagina: 0,
    total_paginas: 2,
    ancho_pagina_pdf: 600,
    alto_pagina_pdf: 800,
    factor_zoom: 1.0,
    ancho_img: 600,
    alto_img: 800,
    imagen: PNG_1X1,
    palabras,
    oraciones: [{ texto: 'Texto Editable', rects: [[60, 120, 260, 145]], palabras }],
  };
}

function attachErrorListeners(page: Page): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

async function prepararEntornoEditor(
  page: Page,
  { modoPrivacidad = false }: { modoPrivacidad?: boolean } = {}
): Promise<void> {
  const paginaMock = crearPaginaMock();
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: modoPrivacidad,
      modo_zen: false,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 2, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 600, alto_img: 800 },
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    reaplicar_filtros_desde_snapshot: paginaMock.oraciones as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    obtener_bloques_texto_pagina: {
      success: true,
      bloques: [
        {
          id: 'bloque_1',
          bbox: [60, 120, 260, 145],
          texto: 'Texto Editable',
          fuente: 'Helvetica',
          tamano: 12,
          color: 0x000000,
          flags: 0,
        },
      ],
    } as unknown as EelMockResponseMap['obtener_bloques_texto_pagina'],
    listar_fuentes_editor: {
      success: true,
      fuentes: [
        { familia: 'Helvetica', clave: 'helvetica', instalada: true, descargable: false },
        { familia: 'Roboto', clave: 'roboto', instalada: false, descargable: true },
      ],
    } as unknown as EelMockResponseMap['listar_fuentes_editor'],
    editar_texto_pdf: { success: true },
    descargar_fuente_editor: { success: true, familia: 'Roboto' },
    confirmar_guardado_pdf_rpc: { success: true },
    descartar_cambios_pdf_rpc: { success: true, restaurado: true },
    cerrar_aplicacion_confirmado: true,
    obtener_estado_cambios_pdf: { pendiente: false, ruta: '', cantidad: 0, tipos: [] },
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: EditorBridgeWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/editor_v3.pdf');
  });
  await expect.poll(() =>
    page.evaluate(() => Boolean(((window as unknown as { __liraApp: EditorBridgeWindow }).__liraApp).datosPagina))
  ).toBe(true);
  await page.locator('#lienzo-pdf').scrollIntoViewIfNeeded();
  await expect(page.locator('#btn-text-editor')).toBeVisible();
}

test.describe('LiraLoud v3 — Motor Editor de Texto PDF en TypeScript puro', () => {
  test('ausencia de scripts legados del editor y símbolos puente registrados', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoEditor(page);

    const info = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: EditorBridgeWindow }).__liraApp;
      const simbolos = [
        'toggleModoEditorTexto',
        'renderizarBloquesEditor',
        'calcRectCanvas',
        'pdfRectFromCanvas',
        'toggleModoCuadroTexto',
        'crearCuadroTextoEnClick',
        'abrirEditorTexto',
        'cerrarEditorTexto',
        'cargarCatalogoFuentesEditor',
        'rgbPdfToHex',
        'hexToRgbPdf',
        'getFontFamilyName',
        'normalizarClaveFamiliaJS',
        'limpiarNombreFuenteJS',
      ] as const;

      return {
        tieneLegacyEditor: scripts.some((s) => s.includes('navegacion/editorTexto.js')),
        tieneLegacyFuentes: scripts.some((s) => s.includes('navegacion/editorTextoFuentes.js')),
        tieneLegacyPopup: scripts.some((s) => s.includes('navegacion/editorTextoPopup.js')),
        tieneCuadroTexto: scripts.some((s) => s.includes('navegacion/cuadroTexto.js')),
        puenteCompleto: simbolos.every((k) => typeof w[k] === 'function'),
      };
    });

    expect(info.tieneLegacyEditor).toBe(false);
    expect(info.tieneLegacyFuentes).toBe(false);
    expect(info.tieneLegacyPopup).toBe(false);
    expect(info.tieneCuadroTexto).toBe(false);
    expect(info.puenteCompleto).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('activar modo editor, renderizar bloques, abrir popup, editar y guardar en eel.editar_texto_pdf', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoEditor(page);

    await page.locator('#btn-text-editor').click();
    await expect(page.locator('#btn-text-editor')).toHaveClass(/activo/);

    const bloque = page.locator('#lira-pdf-text-editor-layer .bloque-editable-pdf').first();
    await expect(bloque).toBeVisible();
    await bloque.click();

    const popup = page.locator('#lira-editor-popup');
    await expect(popup).toBeVisible();

    const editorArea = popup.locator('#editor-contenteditable');
    await expect(editorArea).toContainText('Texto Editable');
    await editorArea.click();
    await page.keyboard.type(' v3');

    await expect(popup.locator('.btn-guardar')).toHaveText('Guardar cambios');
    await popup.locator('.btn-guardar').click();

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.filter((c) => c.method === 'editar_texto_pdf').length;
    }).toBe(1);

    const calls = await getEelMockCalls(page);
    const editCall = calls.find((c) => c.method === 'editar_texto_pdf');
    expect((editCall?.args[2] as { texto?: string })?.texto).toContain('v3');
    await expect(popup).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('modo_privacidad estricto oculta/bloquea descarga de fuente y nunca llama eel.descargar_fuente_editor', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoEditor(page, { modoPrivacidad: true });

    await page.locator('#btn-text-editor').click();
    const bloque = page.locator('#lira-pdf-text-editor-layer .bloque-editable-pdf').first();
    await expect(bloque).toBeVisible();
    await bloque.click();

    const popup = page.locator('#lira-editor-popup');
    await expect(popup).toBeVisible();

    const selFuente = popup.locator('.editor-font-family');
    await expect(selFuente.locator('option[value="Roboto"]')).toHaveCount(1);
    await selFuente.selectOption('Roboto');

    const btnDescargar = popup.locator('.editor-font-download-btn');
    await expect(btnDescargar).toBeHidden();
    await expect(btnDescargar).toBeDisabled();

    await page.evaluate(() => {
      const btn = document.querySelector('#lira-editor-popup .editor-font-download-btn') as HTMLButtonElement | null;
      if (btn) {
        btn.disabled = false;
        btn.click();
      }
    });

    const calls = await getEelMockCalls(page);
    expect(calls.filter((c) => c.method === 'descargar_fuente_editor')).toHaveLength(0);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Escape blindado respeta #lira-dialog-overlay.activo y cierra limpio cuando no hay diálogo', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoEditor(page);

    await page.locator('#btn-text-editor').click();
    const bloque = page.locator('#lira-pdf-text-editor-layer .bloque-editable-pdf').first();
    await expect(bloque).toBeVisible();
    await bloque.click();
    await expect(page.locator('#lira-editor-popup')).toBeVisible();

    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.add('activo');
    });
    await page.keyboard.press('Escape');

    await expect(page.locator('#lira-editor-popup')).toBeVisible();
    const activoConOverlay = await page.evaluate(
      () => Boolean(((window as unknown as { __liraApp: EditorBridgeWindow }).__liraApp).modoEditorTextoActivo)
    );
    expect(activoConOverlay).toBe(true);

    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.remove('activo');
    });
    await page.keyboard.press('Escape');
    await expect(page.locator('#lira-editor-popup')).toHaveCount(0);

    await page.keyboard.press('Escape');
    const activoSinOverlay = await page.evaluate(
      () => Boolean(((window as unknown as { __liraApp: EditorBridgeWindow }).__liraApp).modoEditorTextoActivo)
    );
    expect(activoSinOverlay).toBe(false);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('editar texto en el popup y cambiar de PDF o cerrar app levanta #modal-guardar-cambios-pdf', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararEntornoEditor(page);

    // Conectar estado pendiente reactivo cuando se invoca editar_texto_pdf
    await page.evaluate(() => {
      const w = window as unknown as {
        __pendienteEdicion?: boolean;
        __liraApp?: EditorBridgeWindow & { rutaPDFActual?: string };
        eel?: {
          editar_texto_pdf?: (...args: unknown[]) => () => Promise<unknown>;
          obtener_estado_cambios_pdf?: () => () => Promise<unknown>;
          confirmar_guardado_pdf_rpc?: () => () => Promise<unknown>;
          descartar_cambios_pdf_rpc?: () => () => Promise<unknown>;
          cerrar_aplicacion_confirmado?: () => () => Promise<unknown>;
          _exposed_functions?: Record<string, (arg: unknown) => void>;
        };
      };
      w.__pendienteEdicion = false;
      if (!w.eel) return;
      const origEdit = w.eel.editar_texto_pdf;
      const origConfirm = w.eel.confirmar_guardado_pdf_rpc;
      const origDiscard = w.eel.descartar_cambios_pdf_rpc;

      w.eel.editar_texto_pdf = (...args: unknown[]) => async () => {
        w.__pendienteEdicion = true;
        return origEdit ? origEdit(...args)() : { success: true };
      };
      w.eel.obtener_estado_cambios_pdf = () => async () => ({
        pendiente: Boolean(w.__pendienteEdicion),
        ruta: w.__liraApp?.rutaPDFActual || 'C:/libros/editor_v3.pdf',
        cantidad: w.__pendienteEdicion ? 1 : 0,
        tipos: w.__pendienteEdicion ? ['texto'] : [],
      });
      w.eel.confirmar_guardado_pdf_rpc = () => async () => {
        w.__pendienteEdicion = false;
        return origConfirm ? origConfirm()() : { success: true };
      };
      w.eel.descartar_cambios_pdf_rpc = () => async () => {
        w.__pendienteEdicion = false;
        return origDiscard ? origDiscard()() : { success: true, restaurado: true };
      };
    });

    // 1. Editar texto desde el popup real
    await page.locator('#btn-text-editor').click();
    const bloque = page.locator('#lira-pdf-text-editor-layer .bloque-editable-pdf').first();
    await expect(bloque).toBeVisible();
    await bloque.click();

    const popup = page.locator('#lira-editor-popup');
    await expect(popup).toBeVisible();
    await popup.locator('#editor-contenteditable').click();
    await page.keyboard.type(' editado');
    await popup.locator('.btn-guardar').click();
    await expect(popup).toHaveCount(0);

    // 2. Intentar cambiar de PDF debe levantar la advertencia de Guardado Seguro
    await page.evaluate(() => {
      const w = window as unknown as { __liraApp?: EditorBridgeWindow };
      void w.__liraApp?.abrirDocumentoDesdeRuta?.('C:/libros/otro_documento.pdf');
    });

    const modal = page.locator('#modal-guardar-cambios-pdf');
    await expect(modal).toBeVisible();

    // 3. Elegir "Guardar cambios" confirma el guardado y carga el nuevo PDF
    await page.click('#btn-pdf-guard-guardar');
    await expect(modal).toBeHidden();
    await page.waitForFunction(
      () => (window as unknown as { __liraApp?: { rutaPDFActual?: string } }).__liraApp?.rutaPDFActual === 'C:/libros/otro_documento.pdf'
    );

    // 4. Simular nueva edición pendiente y cerrar app -> levanta advertencia y permite descartar
    await page.evaluate(() => {
      const w = window as unknown as {
        __pendienteEdicion?: boolean;
        eel?: { _exposed_functions?: Record<string, (arg: unknown) => void> };
      };
      w.__pendienteEdicion = true;
      w.eel?._exposed_functions?.solicitar_confirmacion_cierre_pdf?.({
        pendiente: true,
        ruta: 'C:/libros/otro_documento.pdf',
        cantidad: 1,
        tipos: ['texto'],
      });
    });
    await expect(modal).toBeVisible();
    await page.click('#btn-pdf-guard-descartar');
    await expect(modal).toBeHidden();

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'editar_texto_pdf')).toBe(true);
    expect(calls.some((c) => c.method === 'confirmar_guardado_pdf_rpc')).toBe(true);
    expect(calls.some((c) => c.method === 'descartar_cambios_pdf_rpc')).toBe(true);
    expect(calls.some((c) => c.method === 'cerrar_aplicacion_confirmado')).toBe(true);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
