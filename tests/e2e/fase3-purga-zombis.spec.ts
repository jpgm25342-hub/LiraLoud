import { expect, test, type Page } from '@playwright/test';
import { installEelMock } from './mocks/eelMock';

interface PurgaWindowBridge {
  abrirDiccionario?: () => void;
  abrirTeatro?: () => void;
  abrirTiendaVoces?: () => void | Promise<void>;
  togglePanelNotaRapida?: () => void;
  toggleModalNotas?: () => void;
  abrirConfiguracion?: () => void;
  sincronizarDuckingNivel?: (val: number | string) => void;
  mostrarSubtituloTraduccion?: (texto: string, origen?: string, destino?: string) => void;
  cerrarSubtituloTraduccion?: () => void;
  toggleModoPrivacidad?: (activo: boolean) => boolean;
  modoPrivacidadEstricta?: boolean;
  subtituloPalabrasActuales?: unknown[];
  ultimoIdxSubtituloKaraoke?: number;
}

const SCRIPTS_ZOMBIS = [
  'js/modulos/diccionario.js',
  'js/modulos/tiendaVoces.js',
  'js/audio/voiceLab.js',
  'js/modulos/privacidad.js',
  'js/modulos/ducking.js',
  'js/modulos/traduccionUI.js',
  'js/modulos/teatro.js',
  'js/modulos/notas.js',
  'js/modulos/notasEditor.js',
  'js/modulos/notasDictado.js',
] as const;

function attachPageMonitors(page: Page): {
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

test.describe('LiraLoud v3 — Fase 3.1 Purga de scripts zombis en index.html', () => {
  test('arranca sin los 10 scripts zombis ni errores 404 y ejercita todos los módulos migrados', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors, badResponses } = attachPageMonitors(page);
    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    const srcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '')
    );
    for (const zombi of SCRIPTS_ZOMBIS) {
      expect(srcs.some((src) => src.includes(zombi)), `Script zombi presente: ${zombi}`).toBe(false);
    }

    const estadoInicial = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp;
      return {
        privacidad: w.modoPrivacidadEstricta,
        palabrasEsArray: Array.isArray(w.subtituloPalabrasActuales),
        ultimoIdx: w.ultimoIdxSubtituloKaraoke,
      };
    });
    expect(estadoInicial.privacidad).toBe(false);
    expect(estadoInicial.palabrasEsArray).toBe(true);
    expect(estadoInicial.ultimoIdx).toBe(-1);

    // Diccionario + menú contextual + cierre por clic dentro de #panel-diccionario
    const tDicc = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).abrirDiccionario?.());
    await expect(page.getByTestId('modal-diccionario')).toBeVisible();
    expect(Date.now() - tDicc).toBeLessThan(1000);
    await page.locator('#lista-secciones .tab-item').first().click({ button: 'right' });
    await expect(page.locator('#menu-contextual-tab')).toBeVisible();
    await page.locator('#dicc-modal-titulo-lbl').click();
    await expect(page.locator('#menu-contextual-tab')).toBeHidden();
    await page.locator('#modal-diccionario .btn-cerrar-x').click();
    await expect(page.getByTestId('modal-diccionario')).toBeHidden();

    // Teatro
    const tTeatro = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).abrirTeatro?.());
    await expect(page.getByTestId('modal-teatro')).toBeVisible();
    expect(Date.now() - tTeatro).toBeLessThan(1000);
    await page.locator('#modal-teatro .btn-cerrar-x').click();
    await expect(page.getByTestId('modal-teatro')).toBeHidden();

    // Tienda de Voces
    const tTienda = Date.now();
    await page.evaluate(() => void ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).abrirTiendaVoces?.());
    await expect(page.getByTestId('modal-tienda-voces')).toBeVisible();
    expect(Date.now() - tTienda).toBeLessThan(1000);
    await page.locator('#modal-tienda-voces .btn-cerrar-x').click();
    await expect(page.getByTestId('modal-tienda-voces')).toBeHidden();

    // Nota Rápida y Modal Notas
    const tNotaRapida = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).togglePanelNotaRapida?.());
    await expect(page.getByTestId('panel-nota-rapida')).toBeVisible();
    expect(Date.now() - tNotaRapida).toBeLessThan(1000);
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).togglePanelNotaRapida?.());
    await expect(page.getByTestId('panel-nota-rapida')).toBeHidden();

    const tNotas = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).toggleModalNotas?.());
    await expect(page.getByTestId('modal-notas')).toBeVisible();
    expect(Date.now() - tNotas).toBeLessThan(1000);
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).toggleModalNotas?.());
    await expect(page.getByTestId('modal-notas')).toBeHidden();

    // Configuración (< 1000 ms)
    const tConfig = Date.now();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).abrirConfiguracion?.());
    await expect(page.getByTestId('modal-config')).toBeVisible();
    expect(Date.now() - tConfig).toBeLessThan(1000);
    await page.locator('#modalConfig .btn-listo-config').click();
    await expect(page.getByTestId('modal-config')).toBeHidden();

    // Ducking + Subtítulos de traducción + Privacidad
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).sincronizarDuckingNivel?.(45));
    await expect(page.locator('#lbl-ducking-nivel')).toHaveText('45%');
    await expect(page.locator('#lbl-ducking-flotante-nivel')).toHaveText('45%');

    await page.evaluate(() =>
      ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).mostrarSubtituloTraduccion?.('Hola mundo', 'en', 'es')
    );
    await expect(page.locator('#subtitulo-traduccion-flotante')).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp).cerrarSubtituloTraduccion?.());
    await expect(page.locator('#subtitulo-traduccion-flotante')).toBeHidden();

    const privActivada = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: PurgaWindowBridge }).__liraApp;
      const res = w.toggleModoPrivacidad?.(true);
      return { res, flag: w.modoPrivacidadEstricta };
    });
    expect(privActivada.res).toBe(true);
    expect(privActivada.flag).toBe(true);

    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
