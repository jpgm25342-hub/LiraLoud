import { expect, test, type Page } from '@playwright/test';
import { installEelMock } from './mocks/eelMock';

interface I18nWindowBridge {
  LIRA_I18N?: Record<string, Record<string, string>>;
  currentLanguage?: string;
  t?: (key: string, fallbackOrParams?: string | Record<string, unknown>, params?: Record<string, unknown>) => string;
  liraI18n?: (key: string, fallbackOrParams?: string | Record<string, unknown>, params?: Record<string, unknown>) => string;
  translateDynamicText?: (key: string, fallbackOrParams?: string | Record<string, unknown>, params?: Record<string, unknown>) => string;
  applyTranslations?: (root?: ParentNode) => void;
  toggleIdiomaDrop?: (lang: string) => void;
  toggleIdioma?: () => void;
  getCurrentLanguage?: () => string;
  __xssI18nDisparado?: boolean;
}

const LEGACY_I18N_SCRIPTS = [
  'js/i18n/es.js', 'js/i18n/en.js', 'js/i18n/fr.js', 'js/i18n/de.js',
  'js/i18n/zh.js', 'js/i18n/pt.js', 'js/i18n/ru.js', 'js/i18n/ar.js',
  'js/i18n/hi.js', 'js/i18n/bn.js', 'js/core/i18n.js',
] as const;

function attachMonitors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`);
  });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Subcomponente 3.2A: Sistema i18n en TypeScript', () => {
  test('arranca sin los 11 scripts legados, cambia idioma en vivo y neutraliza XSS', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachMonitors(page);
    await installEelMock(page);

    const t0 = Date.now();
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
    expect(Date.now() - t0).toBeLessThan(10000);

    const srcs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') ?? '')
    );
    for (const legacy of LEGACY_I18N_SCRIPTS) {
      expect(srcs.some((s) => s.includes(legacy)), `Script legado presente: ${legacy}`).toBe(false);
    }

    const apiOk = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: I18nWindowBridge }).__liraApp;
      return {
        tieneT: typeof w.t === 'function',
        tieneLiraI18n: typeof w.liraI18n === 'function',
        tieneTranslateDynamic: typeof w.translateDynamicText === 'function',
        tieneApply: typeof w.applyTranslations === 'function',
        tieneToggleDrop: typeof w.toggleIdiomaDrop === 'function',
        tieneToggle: typeof w.toggleIdioma === 'function',
        tieneGetLang: typeof w.getCurrentLanguage === 'function',
        currentLanguage: w.currentLanguage,
        langFn: w.getCurrentLanguage?.(),
        totalDicts: Object.keys(w.LIRA_I18N ?? {}).length,
      };
    });

    expect(apiOk.tieneT).toBe(true);
    expect(apiOk.tieneLiraI18n).toBe(true);
    expect(apiOk.tieneTranslateDynamic).toBe(true);
    expect(apiOk.tieneApply).toBe(true);
    expect(apiOk.tieneToggleDrop).toBe(true);
    expect(apiOk.tieneToggle).toBe(true);
    expect(apiOk.tieneGetLang).toBe(true);
    expect(apiOk.currentLanguage).toBe('es');
    expect(apiOk.langFn).toBe('es');
    expect(apiOk.totalDicts).toBe(10);

    const eventos = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: I18nWindowBridge }).__liraApp;
      const log: string[] = [];
      window.addEventListener('lira:idioma-cambiado', (ev) => {
        const custom = ev as CustomEvent<{ idioma?: string }>;
        if (custom.detail?.idioma) log.push(custom.detail.idioma);
      });

      const resultados: Array<{
        lang: string;
        docLang: string;
        winLang: string | undefined;
        fnLang: string | undefined;
        subtitulo: string;
        tituloAttr: string | null;
      }> = [];

      for (const lang of ['en', 'fr', 'ar', 'es']) {
        const inicio = performance.now();
        w.toggleIdiomaDrop?.(lang);
        if (performance.now() - inicio >= 1000) {
          throw new Error(`toggleIdiomaDrop(${lang}) excedió 1000 ms`);
        }
        resultados.push({
          lang,
          docLang: document.documentElement.lang,
          winLang: w.currentLanguage,
          fnLang: w.getCurrentLanguage?.(),
          subtitulo: document.querySelector('[data-i18n="bienvenida-subtitulo"]')?.textContent?.trim() ?? '',
          tituloAttr: document.getElementById('btn-solo-lectura')?.getAttribute('title') ?? null,
        });
      }
      return { log, resultados };
    });

    expect(eventos.log).toEqual(['en', 'fr', 'ar', 'es']);
    for (const item of eventos.resultados) {
      expect(item.docLang).toBe(item.lang);
      expect(item.winLang).toBe(item.lang);
      expect(item.fnLang).toBe(item.lang);
      expect(item.subtitulo.length).toBeGreaterThan(0);
      expect(item.tituloAttr).toBeTruthy();
    }
    expect(eventos.resultados[0].subtitulo).not.toBe(eventos.resultados[3].subtitulo);

    const xssCheck = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: I18nWindowBridge }).__liraApp;
      const host = document.createElement('div');
      const target = document.createElement('span');
      target.setAttribute('data-i18n', 'test-xss-key');
      host.appendChild(target);
      document.body.appendChild(host);

      if (w.LIRA_I18N?.en) {
        w.LIRA_I18N.en['test-xss-key'] =
          '<img src="x" onerror="window.__xssI18nDisparado=true">' +
          '<script>window.__xssI18nDisparado=true</script>' +
          '<svg onload="window.__xssI18nDisparado=true"><circle cx="5" cy="5" r="4"></circle></svg>' +
          '<b style="color:red;background:url(javascript:alert(1))">Seguro</b>';
      }
      w.toggleIdiomaDrop?.('en');
      w.applyTranslations?.(host);

      const snapshot = {
        html: target.innerHTML,
        hasScript: target.querySelector('script') !== null,
        hasImg: target.querySelector('img') !== null,
        hasCircle: target.querySelector('circle') !== null,
        svgOnload: target.querySelector('svg')?.getAttribute('onload'),
        boldText: target.querySelector('b')?.textContent,
        boldStyle: target.querySelector('b')?.getAttribute('style'),
        xssFlag: w.__xssI18nDisparado,
      };
      host.remove();
      if (w.LIRA_I18N?.en) delete w.LIRA_I18N.en['test-xss-key'];
      w.toggleIdiomaDrop?.('es');
      return snapshot;
    });

    expect(xssCheck.hasScript).toBe(false);
    expect(xssCheck.hasImg).toBe(false);
    expect(xssCheck.hasCircle).toBe(true);
    expect(xssCheck.svgOnload).toBeNull();
    expect(xssCheck.boldText).toBe('Seguro');
    expect(xssCheck.boldStyle).toBeNull();
    expect(xssCheck.xssFlag).toBeUndefined();

    expect(badResponses, `Respuestas >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones página: ${pageErrors.join('\n')}`).toEqual([]);
  });
});
