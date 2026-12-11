import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface FiltrosSoloLecturaWindow {
  aplicarMascaraParentesis?: (
    palabras: Array<{ texto: string; yaLeida?: boolean }> | null
  ) => { listaVisual: Array<{ texto: string; yaLeida?: boolean }>; textoClean: string };
  obtenerEstadosFiltros?: () => Record<string, boolean>;
  sincronizarVolumen?: (val: number | string) => void;
  cerrarModalesAbiertos?: () => boolean;
  actualizarFiltrosSnapshot?: (resegmentar?: boolean) => Promise<void>;
  limpiarCapaTextoSoloLectura?: () => void;
  actualizarEstadoInteractivoCapaSoloLectura?: () => void;
  mostrarOverlayCargaAudio?: (mostrar: boolean) => void;
  sincronizarCapaTextoSoloLectura?: () => void;
  cargarPaginaSoloLecturaRapida?: (num: number) => Promise<boolean>;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  volumenPorcentaje?: number;
  modoSoloLecturaActivo?: boolean;
  modoSubrayadorActivo?: boolean;
  datosPagina?: {
    oraciones?: Array<{ texto: string }>;
    palabras?: Array<{ texto: string; bbox?: number[] }>;
  } | null;
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function attachListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  notFoundUrls: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const notFoundUrls: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() === 404) notFoundUrls.push(res.url());
  });
  return { consoleErrors, pageErrors, notFoundUrls };
}

async function prepararEntorno(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  const palabras = [
    { texto: 'Hola', bbox: [40, 80, 110, 110] },
    { texto: 'mundo', bbox: [120, 80, 210, 110] },
  ];
  const paginaMock = {
    pagina: 0,
    total_paginas: 3,
    ancho_pagina_pdf: 600,
    alto_pagina_pdf: 800,
    factor_zoom: 1.0,
    ancho_img: 600,
    alto_img: 800,
    imagen: PNG_1X1,
    palabras,
    oraciones: [{ texto: 'Hola mundo', rects: [[40, 80, 210, 110]], palabras }],
  };

  await installEelMock(page, {
    cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, idioma_ui: 'es', modo_zen: false },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 3, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: {
      imagen: PNG_1X1,
      ancho_img: 600,
      alto_img: 800,
      ancho_pagina_pdf: 600,
      alto_pagina_pdf: 800,
      total_paginas: 3,
      palabras_rapidas: [
        [40, 80, 110, 110, 'Hola'],
        [120, 80, 210, 110, 'mundo'],
      ],
    } as EelMockResponseMap['obtener_vista_rapida_pagina'],
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    limpiar_pasteleria: { ok: true },
    reaplicar_filtros_desde_snapshot: [
      { texto: 'Oración filtrada v3', rects: [[40, 80, 210, 110]], palabras },
    ] as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    guardar_progreso_libro: { ok: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/filtros_solo_lectura.pdf');
  });
  await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp).datosPagina))).toBe(true);
}

test.describe('LiraLoud v3 — Filtros de lectura y Solo Lectura rápida en TS puro', () => {
  test('retira scripts legados del DOM y valida volumen, máscara, snapshot, solo lectura y cierre ESC', async ({ page }) => {
    const { consoleErrors, pageErrors, notFoundUrls } = attachListeners(page);
    await prepararEntorno(page);

    const estadoScripts = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
      return {
        tieneFiltrosLegacy: srcs.some((s) => s.includes('filtrosLectura.js')),
        tieneSoloLecturaLegacy: srcs.some((s) => s.includes('soloLecturaRapida.js')),
        puenteOk:
          typeof w.aplicarMascaraParentesis === 'function' &&
          typeof w.obtenerEstadosFiltros === 'function' &&
          typeof w.sincronizarVolumen === 'function' &&
          typeof w.cerrarModalesAbiertos === 'function' &&
          typeof w.actualizarFiltrosSnapshot === 'function' &&
          typeof w.cargarPaginaSoloLecturaRapida === 'function' &&
          typeof w.mostrarOverlayCargaAudio === 'function' &&
          typeof w.actualizarEstadoInteractivoCapaSoloLectura === 'function',
      };
    });
    expect(estadoScripts.tieneFiltrosLegacy).toBe(false);
    expect(estadoScripts.tieneSoloLecturaLegacy).toBe(false);
    expect(estadoScripts.puenteOk).toBe(true);

    const volYMask = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
      w.sincronizarVolumen?.(65);
      const rng = document.getElementById('rng-volumen-master') as HTMLInputElement | null;
      const num = document.getElementById('num-volumen-master') as HTMLInputElement | null;
      const estados = w.obtenerEstadosFiltros?.() ?? {};
      const mascara = w.aplicarMascaraParentesis?.([
        { texto: 'Texto', yaLeida: false },
        { texto: '(oculto)', yaLeida: false },
        { texto: 'https://ejemplo.com', yaLeida: false },
        { texto: 'final', yaLeida: false },
      ]);
      return {
        volumenPorcentaje: w.volumenPorcentaje,
        rngVal: rng?.value,
        numVal: num?.value,
        estados,
        mascara,
      };
    });
    expect(volYMask.volumenPorcentaje).toBe(65);
    expect(volYMask.rngVal).toBe('65');
    expect(volYMask.numVal).toBe('65');
    expect(typeof volYMask.estados['chk-urls']).toBe('boolean');
    expect(volYMask.mascara?.textoClean).toBe('Texto final');

    const snapInfo = await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
      const t0 = performance.now();
      await w.actualizarFiltrosSnapshot?.(false);
      return {
        duracionMs: performance.now() - t0,
        oracionTexto: w.datosPagina?.oraciones?.[0]?.texto ?? '',
      };
    });
    expect(snapInfo.duracionMs).toBeLessThan(1000);
    expect(snapInfo.oracionTexto).toBe('Oración filtrada v3');

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'limpiar_pasteleria')).toBe(true);
    expect(calls.some((c) => c.method === 'reaplicar_filtros_desde_snapshot')).toBe(true);

    const soloLecturaInfo = await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
      w.mostrarOverlayCargaAudio?.(true);
      const overlayVisible = Boolean(document.getElementById('lira-overlay-carga-audio'));
      w.mostrarOverlayCargaAudio?.(false);
      const overlayOculto = !document.getElementById('lira-overlay-carga-audio');

      w.modoSoloLecturaActivo = true;
      const cargada = await w.cargarPaginaSoloLecturaRapida?.(0);
      const capa = document.getElementById('lira-solo-lectura-text-layer');
      const spansCount = capa?.querySelectorAll('span').length ?? 0;

      w.modoSubrayadorActivo = true;
      w.actualizarEstadoInteractivoCapaSoloLectura?.();
      const displayConHerramienta = capa?.style.display ?? '';

      w.modoSubrayadorActivo = false;
      w.actualizarEstadoInteractivoCapaSoloLectura?.();
      const displaySinHerramienta = capa?.style.display ?? '';

      return {
        overlayVisible,
        overlayOculto,
        cargada,
        spansCount,
        displayConHerramienta,
        displaySinHerramienta,
      };
    });
    expect(soloLecturaInfo.overlayVisible).toBe(true);
    expect(soloLecturaInfo.overlayOculto).toBe(true);
    expect(soloLecturaInfo.cargada).toBe(true);
    expect(soloLecturaInfo.spansCount).toBe(2);
    expect(soloLecturaInfo.displayConHerramienta).toBe('none');
    expect(soloLecturaInfo.displaySinHerramienta).toBe('block');

    const escInfo = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: FiltrosSoloLecturaWindow }).__liraApp;
      const modalCfg = document.getElementById('modalConfig');
      const dlgOverlay = document.getElementById('lira-dialog-overlay');
      if (!modalCfg || !dlgOverlay) return null;

      modalCfg.style.display = 'flex';
      dlgOverlay.classList.add('activo');
      const conDialogoActivo = w.cerrarModalesAbiertos?.();
      const displayTrasDialogo = modalCfg.style.display;

      dlgOverlay.classList.remove('activo');
      const cerradoModalCfg = w.cerrarModalesAbiertos?.();
      const displayTrasCerrar = modalCfg.style.display;
      return {
        conDialogoActivo,
        displayTrasDialogo,
        cerradoModalCfg,
        displayTrasCerrar,
      };
    });
    expect(escInfo).toEqual({
      conDialogoActivo: true,
      displayTrasDialogo: 'flex',
      cerradoModalCfg: true,
      displayTrasCerrar: 'none',
    });

    expect(notFoundUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
