import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_VOICES,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface VocesCombosExportWindowView {
  totalPaginas?: number;
  liraAlert?: (msg: string, tipo?: string) => Promise<void>;
  abrirModalDescarga?: (tab?: 'mp3' | 'pdf') => void;
  cargarVocesSistemaMp3?: () => void;
  recolectarVocesDisponibles?: (langFilter?: string) => Array<{ id: string; nombre: string; origen: string }>;
  actualizarListaVocesUI?: () => void;
  togglePinVoz?: () => Promise<void>;
  abrirComboLive?: (tipo: string) => void;
  filtrarComboLive?: (tipo: string) => void;
  seleccionarComboLive?: (tipo: string) => void;
  modoPrivacidadEstricta?: boolean;
}

const PIXEL_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
  badResponses: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`);
  });
  return { consoleErrors, pageErrors, badResponses };
}

async function prepararAppExportador(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  await installEelMock(page, {
    obtener_voces_disponibles: [
      ...DEFAULT_MOCK_VOICES,
      { id: 'es-ES-AlvaroNeural', nombre: 'Alvaro (ES)', idioma: 'Español', motor: 'edge', local: false },
    ],
    obtener_vista_rapida_pagina: { imagen: PIXEL_PNG },
    descargar_audio_dedicado: { ok: true, mensaje: 'MP3 generado' },
    exportar_pdf_configurado: { ok: true, mensaje: 'PDF guardado con éxito.' },
    cancelar_exportacion_mp3: { ok: true },
    ...overrides,
  });
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: VocesCombosExportWindowView }).__liraApp;
    win.totalPaginas = 6;
    win.liraAlert = async () => {};
  });
}

async function abrirDescargaDesdeUI(page: Page): Promise<void> {
  await page.locator('#btn-zen-menu').click();
  await page.locator('#btn-zen-descarga-mp3').click();
}

test.describe('LiraLoud v3 — Voces, Combos y Exportador MP3/PDF', () => {
  test('monta #modal-descarga en #v3-spa-root sin legado, abre <1000ms, previsualiza y envia MP3/PDF', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachErrorListeners(page);
    await prepararAppExportador(page);

    const estadoDom = await page.evaluate(() => {
      const srcs = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const spaRoot = document.getElementById('v3-spa-root');
      const idsSpa = new Set<string>();
      spaRoot?.querySelectorAll('[id]').forEach((el) => { if (el.id) idsSpa.add(el.id); });
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => {
        if (el.id && idsSpa.has(el.id)) conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1);
      });
      return {
        tieneGestorVocesJs: srcs.some((s) => s.includes('js/audio/gestorVoces.js')),
        tieneCombosLiveJs: srcs.some((s) => s.includes('js/modulos/combosLive.js')),
        tieneExportadorMp3Js: srcs.some((s) => s.includes('js/modulos/exportadorMP3.js')),
        tieneFragmentoHtml: document.querySelectorAll('[data-componente="componentes/modales/descarga-mp3.html"]').length > 0,
        idsDuplicados: [...conteo.entries()].filter(([, n]) => n > 1).map(([id]) => id),
      };
    });
    expect(estadoDom.tieneGestorVocesJs).toBe(false);
    expect(estadoDom.tieneCombosLiveJs).toBe(false);
    expect(estadoDom.tieneExportadorMp3Js).toBe(false);
    expect(estadoDom.tieneFragmentoHtml).toBe(false);
    expect(estadoDom.idsDuplicados).toEqual([]);

    const modal = page.locator('#v3-spa-root > #modal-descarga[data-v3-modal="true"]');
    await expect(modal).toHaveCount(1);
    await expect(modal).toHaveCSS('display', 'none');

    const t0 = Date.now();
    await abrirDescargaDesdeUI(page);
    await expect(modal).toHaveCSS('display', 'flex');
    expect(Date.now() - t0).toBeLessThan(1000);

    await expect(page.locator('#img-preview-mp3-ini')).toHaveCSS('display', 'block');
    await expect(page.locator('#img-preview-mp3-fin')).toHaveCSS('display', 'block');

    await page.locator('#tab-btn-export-pdf').click();
    await expect(page.locator('#tab-content-export-pdf')).toBeVisible();
    await expect(page.locator('#img-preview-pdf-ini')).toHaveCSS('display', 'block');
    await expect(page.locator('#img-preview-pdf-fin')).toHaveCSS('display', 'block');

    await page.locator('#pdf-corte-modo').selectOption('pagina');
    await expect(page.locator('#pdf-corte-pag-wrap')).toBeVisible();
    await page.locator('#btn-iniciar-export-pdf').click();
    await expect(modal).toHaveCSS('display', 'none');

    await abrirDescargaDesdeUI(page);
    await expect(modal).toHaveCSS('display', 'flex');
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: VocesCombosExportWindowView }).__liraApp).cargarVocesSistemaMp3?.();
    });
    await page.locator('#mp3-corte-modo').selectOption('duracion');
    await expect(page.locator('#mp3-corte-min-wrap')).toBeVisible();
    await page.locator('#btn-iniciar-descarga').click();

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return {
        pdf: calls.some((c) => c.method === 'exportar_pdf_configurado'),
        mp3: calls.some((c) => c.method === 'descargar_audio_dedicado'),
      };
    }).toEqual({ pdf: true, mp3: true });

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('backdrop no cierra #modal-descarga, .btn-cerrar-x y Escape si cierran e invocan cancelar_exportacion_mp3', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachErrorListeners(page);
    await prepararAppExportador(page);

    const modal = page.locator('#modal-descarga');
    await abrirDescargaDesdeUI(page);
    await expect(modal).toHaveCSS('display', 'flex');

    await modal.click({ position: { x: 5, y: 5 } });
    await expect(modal).toHaveCSS('display', 'flex');

    await page.locator('#modal-descarga .btn-cerrar-x').click();
    await expect(modal).toHaveCSS('display', 'none');

    await abrirDescargaDesdeUI(page);
    await expect(modal).toHaveCSS('display', 'flex');
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCSS('display', 'none');

    const calls = await getEelMockCalls(page);
    const cancelCalls = calls.filter((c) => c.method === 'cancelar_exportacion_mp3');
    expect(cancelCalls.length).toBeGreaterThanOrEqual(2);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('gestorVoces y combosLive filtran por idioma/privacidad, pinean favoritos y seleccionan combo', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachErrorListeners(page);
    await prepararAppExportador(page, {
      cargar_ajustes_lectura: { ...DEFAULT_MOCK_AJUSTES, modo_privacidad: false },
    });

    const resultado = await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: VocesCombosExportWindowView }).__liraApp;
      win.actualizarListaVocesUI?.();
      const vocesNormal = win.recolectarVocesDisponibles?.('es') ?? [];

      const selLive = document.getElementById('selector-voz-live') as HTMLSelectElement | null;
      if (selLive && selLive.options.length > 0) selLive.value = selLive.options[0].value;
      await win.togglePinVoz?.();

      win.abrirComboLive?.('voz');
      const inpVoz = document.getElementById('busqueda-voz-live') as HTMLInputElement | null;
      if (inpVoz) inpVoz.value = 'DaveFX';
      win.filtrarComboLive?.('voz');
      const visibles = Array.from((selLive?.options ?? []) as Iterable<HTMLOptionElement>)
        .filter((o) => o.style.display !== 'none')
        .map((o) => o.value);
      if (selLive && visibles.length > 0) selLive.value = visibles[0];
      win.seleccionarComboLive?.('voz');

      win.modoPrivacidadEstricta = true;
      const vocesPrivadas = win.recolectarVocesDisponibles?.('es') ?? [];
      return {
        normalIds: vocesNormal.map((v) => v.id),
        privadasIds: vocesPrivadas.map((v) => v.id),
        visibles,
        inpVozTrasSelect: inpVoz?.value ?? '',
      };
    });

    expect(resultado.normalIds).toContain('es-MX-DaliaNeural');
    expect(resultado.normalIds).toContain('Local-es_ES-davefx-medium');
    expect(resultado.privadasIds).toContain('Local-es_ES-davefx-medium');
    expect(resultado.privadasIds).not.toContain('es-MX-DaliaNeural');
    expect(resultado.privadasIds).not.toContain('es-ES-AlvaroNeural');
    expect(resultado.privadasIds.some((id) => /online|natural/i.test(id))).toBe(false);
    expect(resultado.visibles).toEqual(['Local-es_ES-davefx-medium']);
    expect(resultado.inpVozTrasSelect).toContain('DaveFX');

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'guardar_lista_favoritos')).toBe(true);
    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
