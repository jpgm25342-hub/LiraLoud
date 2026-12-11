import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES, DEFAULT_MOCK_ATAJOS, getEelMockCalls, installEelMock, type EelMockResponseMap,
} from './mocks/eelMock';

interface UiControlesWindow {
  sincronizarSlider?: (tipo: string) => void;
  sincronizarInput?: (tipo: string) => void;
  cambiarValorInput?: (idSlider: string, delta: number) => void;
  cambiarVozLive?: () => Promise<void>;
  toggleSidebarIzquierda?: (colapsar?: boolean) => void;
  toggleOpcionesSegmentacion?: () => void;
  buscarEnPDF?: () => void;
  toggleMediaFondoPlayPause?: () => void;
  abrirLegalExterno?: (nombreArchivo: string, forzarExterno?: boolean) => void;
  restaurarOracionesRecortadas?: () => void;
  buscarOracionPorGeometria?: (palabra: { texto: string; bbox?: number[] }) => number;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  velocidadLectura?: number;
  vozPredeterminada?: string;
  palabraContextual?: { texto: string; bbox?: number[] } | null;
  datosPagina?: {
    oraciones?: Array<{
      texto: string; _textoOriginal?: string; rects?: number[][];
      palabras?: Array<{ texto: string; bbox?: number[] }>;
      _palabrasOriginales?: Array<{ texto: string; bbox?: number[] }>;
    }>;
    palabras?: Array<{ texto: string; bbox?: number[] }>;
  } | null;
}

const PNG_1X1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function attachListeners(page: Page) {
  const consoleErrors: string[] = []; const pageErrors: string[] = []; const notFoundUrls: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => { if (res.status() === 404) notFoundUrls.push(res.url()); });
  return { consoleErrors, pageErrors, notFoundUrls };
}

async function prepararEntorno(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  const palabras = [{ texto: 'Lira', bbox: [40, 80, 100, 110] }, { texto: 'Loud', bbox: [110, 80, 190, 110] }];
  const paginaMock = {
    pagina: 0, total_paginas: 2, ancho_pagina_pdf: 600, alto_pagina_pdf: 800, factor_zoom: 1.0,
    ancho_img: 600, alto_img: 800, imagen: PNG_1X1, palabras,
    oraciones: [{ texto: 'Lira Loud', rects: [[40, 80, 190, 110]], palabras }],
  };
  await installEelMock(page, {
    cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, idioma_ui: 'es', modo_zen: false },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 2, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: {
      imagen: PNG_1X1, ancho_img: 600, alto_img: 800, ancho_pagina_pdf: 600, alto_pagina_pdf: 800,
      total_paginas: 2, palabras_rapidas: [[40, 80, 100, 110, 'Lira'], [110, 80, 190, 110, 'Loud']],
    } as EelMockResponseMap['obtener_vista_rapida_pagina'],
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    limpiar_pasteleria: { ok: true },
    reaplicar_filtros_desde_snapshot: [
      { texto: 'Oración voz live v3', rects: [[40, 80, 190, 110]], palabras },
    ] as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    guardar_progreso_libro: { ok: true },
    abrir_documento_legal: { ok: true },
    system_media_play_pause: true,
    system_media_status: { available: true, playing: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: UiControlesWindow }).__liraApp;
    w._destruirBienvenida?.(); w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/ui_controles.pdf');
  });
  await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: UiControlesWindow }).__liraApp).datosPagina))).toBe(true);
}

test.describe('LiraLoud v3 — Controles de Lectura y UI en TS puro', () => {
  test('retira ui.js del DOM y valida sliders, voz live, sidebar, segmentacion, buscador, media, legal y geometria', async ({ page }) => {
    const { consoleErrors, pageErrors, notFoundUrls } = attachListeners(page);
    await prepararEntorno(page);

    const estadoScripts = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: UiControlesWindow }).__liraApp;
      return {
        tieneUiLegacy: srcs.some((s) => s.includes('js/modulos/ui.js')),
        puenteOk: [
          'sincronizarSlider', 'sincronizarInput', 'cambiarValorInput', 'cambiarVozLive',
          'toggleSidebarIzquierda', 'toggleOpcionesSegmentacion', 'buscarEnPDF',
          'toggleMediaFondoPlayPause', 'abrirLegalExterno', 'restaurarOracionesRecortadas', 'buscarOracionPorGeometria',
        ].every((k) => typeof (w as Record<string, unknown>)[k] === 'function'),
      };
    });
    expect(estadoScripts.tieneUiLegacy).toBe(false);
    expect(estadoScripts.puenteOk).toBe(true);

    const sliders = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: UiControlesWindow }).__liraApp;
      const rng = document.getElementById('rng-velocidad') as HTMLInputElement;
      const num = document.getElementById('num-velocidad') as HTMLInputElement;
      rng.value = '1.4'; w.sincronizarSlider?.('velocidad');
      const trasSlider = { numVal: num.value, vel: w.velocidadLectura };
      num.value = '1.8'; w.sincronizarInput?.('velocidad');
      const trasInput = { rngVal: rng.value, vel: w.velocidadLectura };
      w.cambiarValorInput?.('rng-velocidad', 0.1);
      return { trasSlider, trasInput, trasDelta: { numVal: num.value, rngVal: rng.value, vel: w.velocidadLectura } };
    });
    expect(sliders.trasSlider).toEqual({ numVal: '1.4', vel: 1.4 });
    expect(sliders.trasInput).toEqual({ rngVal: '1.8', vel: 1.8 });
    expect(sliders.trasDelta).toEqual({ numVal: '1.9', rngVal: '1.9', vel: 1.9 });

    const vozLive = await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: UiControlesWindow }).__liraApp;
      const sel = document.getElementById('selector-voz-live') as HTMLSelectElement;
      if (sel.options.length === 0) {
        const opt = document.createElement('option');
        opt.value = 'Local-es_ES-davefx-medium'; opt.textContent = 'DaveFX';
        sel.appendChild(opt);
      }
      sel.selectedIndex = 0;
      const t0 = performance.now();
      await w.cambiarVozLive?.();
      return { duracionMs: performance.now() - t0, voz: w.vozPredeterminada, oracion: w.datosPagina?.oraciones?.[0]?.texto ?? '' };
    });
    expect(vozLive.duracionMs).toBeLessThan(1000);
    expect(vozLive.oracion).toBe('Oración voz live v3');

    const uiControles = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: UiControlesWindow }).__liraApp;
      const sidebar = document.getElementById('sidebar-izquierda');
      w.toggleSidebarIzquierda?.(true);
      const colapsado = Boolean(sidebar?.classList.contains('colapsado'));
      w.toggleSidebarIzquierda?.(false);
      const expandido = !sidebar?.classList.contains('colapsado');

      const chkBloques = document.getElementById('chk-usar-bloques') as HTMLInputElement | null;
      const panelSeg = document.getElementById('panel-segmentacion-manual');
      if (chkBloques) chkBloques.checked = false;
      w.toggleOpcionesSegmentacion?.();
      const segVisible = panelSeg?.style.display === 'block';

      w.palabraContextual = { texto: 'Lira', bbox: [40, 80, 100, 110] };
      w.buscarEnPDF?.();
      const buscadorVal = (document.getElementById('input-busqueda-pdf') as HTMLInputElement | null)?.value ?? '';
      const buscadorDisp = document.getElementById('panel-busqueda')?.style.display ?? '';

      w.toggleMediaFondoPlayPause?.();
      const svgPathD = document.querySelector('#icono-fondo-play path')?.getAttribute('d') ?? '';
      w.abrirLegalExterno?.('LICENSE');

      const orac = w.datosPagina?.oraciones?.[0];
      if (orac) { orac._textoOriginal = 'Original restaurado'; orac.texto = 'Recortado'; }
      w.restaurarOracionesRecortadas?.();
      const textoRestaurado = w.datosPagina?.oraciones?.[0]?.texto ?? '';
      const idxGeo = w.buscarOracionPorGeometria?.({ texto: 'Lira', bbox: [45, 85, 95, 105] }) ?? -1;
      return { colapsado, expandido, segVisible, buscadorVal, buscadorDisp, svgPathD, textoRestaurado, idxGeo };
    });

    expect(uiControles).toEqual({
      colapsado: true, expandido: true, segVisible: true, buscadorVal: 'Lira',
      buscadorDisp: 'block', svgPathD: expect.stringContaining('M6 19'),
      textoRestaurado: 'Original restaurado', idxGeo: 0,
    });

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'guardar_voz_default')).toBe(true);
    expect(calls.some((c) => c.method === 'limpiar_pasteleria')).toBe(true);
    expect(calls.some((c) => c.method === 'reaplicar_filtros_desde_snapshot')).toBe(true);
    expect(calls.some((c) => c.method === 'abrir_documento_legal' && c.args[0] === 'LICENSE')).toBe(true);
    expect(notFoundUrls).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
