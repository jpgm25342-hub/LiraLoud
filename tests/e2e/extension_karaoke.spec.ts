import { expect, test, type Page, type Route } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

// Path constants
const REPO_ROOT = process.cwd();
const EXTENSION_DIR = path.join(REPO_ROOT, 'liraloud-extension');
const CONTENT_SCRIPT_PATH = path.join(EXTENSION_DIR, 'content-script-karaoke.js');
const POPUP_HTML_PATH = path.join(EXTENSION_DIR, 'popup', 'popup.html');
const POPUP_JS_PATH = path.join(EXTENSION_DIR, 'popup', 'popup.js');
const POPUP_CSS_PATH = path.join(EXTENSION_DIR, 'popup', 'popup.css');
const MIRROR_CSS_PATH = path.join(EXTENSION_DIR, 'popup', 'mirror.css');

/**
 * Creates a valid silent 16-bit mono PCM RIFF WAV buffer in Node.
 * e.g., 0.35s at 8000Hz = 2800 samples = 5600 bytes of audio data.
 * Total file size = 44 + 5600 = 5644 bytes.
 */
function createSilentWavBase64(durationSeconds = 0.35, sampleRate = 8000): string {
  const numChannels = 1;
  const bytesPerSample = 2; // 16-bit
  const numSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // subchunk1size (16 for PCM)
  buffer.writeUInt16LE(1, 20); // audioFormat (1 = PCM)
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28); // byteRate
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32); // blockAlign
  buffer.writeUInt16LE(bytesPerSample * 8, 34); // bitsPerSample

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  // payload is already zeroed (silent PCM)

  return buffer.toString('base64');
}

/**
 * Attaches pageerror and console error listeners to ensure zero runtime errors.
 */
function attachErrorGuards(page: Page): { readonly pageErrors: string[]; readonly consoleErrors: string[] } {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  return { pageErrors, consoleErrors };
}

test.describe('LiraLoud Karaoke Mirror Extension - E2E in Chromium', () => {
  test.describe('Scenario 1: Content Script DOM extraction, highlighting, CSP fallback, and clean restore', () => {
    test('Blog/article layout excludes ignored tags, wraps visual word spans, and restores cleanly', async ({ page }) => {
      const { pageErrors } = attachErrorGuards(page);

      await page.setContent(`
        <!DOCTYPE html>
        <html>
        <head><title>Blog de Prueba LiraLoud</title></head>
        <body>
          <article>
            <nav><a href="#menu">Menu nav</a></nav>
            <script>var ignoreVariable = 12345;</script>
            <h1>Título de Artículo</h1>
            <p>El lector inteligente LiraLoud lee con alta fidelidad y karaoke sincronizado.</p>
            <footer>Pie de artículo a ignorar</footer>
          </article>
        </body>
        </html>
      `);

      const contentScriptCode = fs.readFileSync(CONTENT_SCRIPT_PATH, 'utf8');

      // Inject minimal test harness + execute compiled bundle
      await page.evaluate((bundleCode) => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners: ListenerFn[] = [];
        const sentToBackground: unknown[] = [];

        (window as unknown as { __ll_sent: unknown[] }).__ll_sent = sentToBackground;
        (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners = listeners;

        const chromeMock = {
          runtime: {
            lastError: null,
            sendMessage(msg: unknown, callback?: (resp?: unknown) => void): void {
              sentToBackground.push(msg);
              if (callback) callback({ ok: true });
            },
            onMessage: {
              addListener(fn: ListenerFn): void {
                listeners.push(fn);
              },
            },
          },
        };
        (window as unknown as { chrome: typeof chromeMock }).chrome = chromeMock;

        // Run bundle
        const script = document.createElement('script');
        script.textContent = bundleCode;
        document.head.appendChild(script);
      }, contentScriptCode);

      // 1. Dispatch CS_EXTRACT_SEGMENTS
      const extractResult = await page.evaluate(async () => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        return await new Promise<{
          ok: boolean;
          titulo?: string;
          segments?: Array<{ segment_id: string; index: number; texto: string }>;
        }>((resolve) => {
          for (const fn of listeners) {
            fn({ tipo: 'CS_EXTRACT_SEGMENTS', origen: 'pagina' }, {}, (resp) => {
              if (resp) resolve(resp as { ok: boolean; titulo?: string; segments?: Array<{ segment_id: string; index: number; texto: string }> });
            });
          }
        });
      });

      expect(extractResult.ok).toBe(true);
      expect(extractResult.titulo).toBe('Blog de Prueba LiraLoud');
      expect(extractResult.segments && extractResult.segments.length).toBeGreaterThan(0);

      // Ensure excluded tags are not in segments
      const allExtractedText = (extractResult.segments ?? []).map((s) => s.texto).join(' ');
      expect(allExtractedText).not.toContain('Menu nav');
      expect(allExtractedText).not.toContain('ignoreVariable');
      expect(allExtractedText).not.toContain('Pie de artículo a ignorar');
      expect(allExtractedText).toContain('LiraLoud');

      // Check DOM wrapping
      const spansCount = await page.locator('.liraloud-kw').count();
      expect(spansCount).toBeGreaterThan(5);

      const firstSpan = page.locator('.liraloud-kw').first();
      await expect(firstSpan).toHaveAttribute('data-ll-seg', 'seg-0');
      await expect(firstSpan).toHaveAttribute('data-ll-vidx', '0');

      // 2. Play segment with failing audioUrl and valid audioBase64 to prove CSP fallback
      const silentWavBase64 = createSilentWavBase64(0.35, 8000);

      const playResult = await page.evaluate(
        async (b64) => {
          interface ListenerFn {
            (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
          }
          const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
          return await new Promise<{ ok: boolean }>((resolve) => {
            for (const fn of listeners) {
              fn(
                {
                  tipo: 'CS_PLAY_SEGMENT',
                  sesionId: 'ses-test-1',
                  segmentId: 'seg-0',
                  segmentIndex: 0,
                  totalSegments: 1,
                  audioUrl: 'http://127.0.0.1:54329/non_existent_audio.wav', // 404/failure candidate
                  audioBase64: b64,
                  mimeType: 'audio/wav',
                  palabras: [
                    { w: 'Título', s: 0.0, e: 0.1, vIdx: 0, sub_i: 0, sub_t: 1 },
                    { w: 'de', s: 0.1, e: 0.2, vIdx: 1, sub_i: 0, sub_t: 1 },
                    { w: 'Artículo', s: 0.2, e: 0.35, vIdx: 2, sub_i: 0, sub_t: 1 },
                  ],
                },
                {},
                (resp) => {
                  if (resp) resolve(resp as { ok: boolean });
                }
              );
            }
          });
        },
        silentWavBase64
      );

      expect(playResult.ok).toBe(true);

      // Wait for playback ended event sent to background
      await page.waitForFunction(() => {
        const sent = (window as unknown as { __ll_sent?: Array<{ tipo: string }> }).__ll_sent ?? [];
        return sent.some((msg) => msg.tipo === 'KARAOKE_SEGMENT_ENDED');
      }, { timeout: 4000 });

      // Check pause / resume
      await page.evaluate(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        for (const fn of listeners) {
          fn({ tipo: 'CS_PAUSE' }, {}, () => {});
          fn({ tipo: 'CS_RESUME' }, {}, () => {});
        }
      });

      // 3. Stop and verify clean DOM restore
      await page.evaluate(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        for (const fn of listeners) {
          fn({ tipo: 'CS_STOP' }, {}, () => {});
        }
      });

      const restoredSpansCount = await page.locator('.liraloud-kw').count();
      expect(restoredSpansCount).toBe(0);

      const articleText = await page.locator('article h1').textContent();
      expect(articleText?.trim()).toBe('Título de Artículo');

      expect(pageErrors).toEqual([]);
    });

    test('News layout (<main> + <aside> + <footer> + <blockquote>) handles N:1 visual index timestamps and restores', async ({
      page,
    }) => {
      const { pageErrors } = attachErrorGuards(page);

      await page.setContent(`
        <!DOCTYPE html>
        <html>
        <head><title>Noticias LiraLoud</title></head>
        <body>
          <main>
            <h1>Noticia Principal</h1>
            <p id="parrafo-noticia">La Dra. Pérez anunció el avance.</p>
            <blockquote>Cita importante del comunicado oficial.</blockquote>
          </main>
          <aside>Publicidad y enlaces relacionados a ignorar</aside>
          <footer>LiraLoud News footer</footer>
        </body>
        </html>
      `);

      const contentScriptCode = fs.readFileSync(CONTENT_SCRIPT_PATH, 'utf8');

      await page.evaluate((bundleCode) => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners: ListenerFn[] = [];
        const sentToBackground: unknown[] = [];

        (window as unknown as { __ll_sent: unknown[] }).__ll_sent = sentToBackground;
        (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners = listeners;

        const chromeMock = {
          runtime: {
            lastError: null,
            sendMessage(msg: unknown, callback?: (resp?: unknown) => void): void {
              sentToBackground.push(msg);
              if (callback) callback({ ok: true });
            },
            onMessage: {
              addListener(fn: ListenerFn): void {
                listeners.push(fn);
              },
            },
          },
        };
        (window as unknown as { chrome: typeof chromeMock }).chrome = chromeMock;

        const script = document.createElement('script');
        script.textContent = bundleCode;
        document.head.appendChild(script);
      }, contentScriptCode);

      // Extract
      const extractResult = await page.evaluate(async () => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        return await new Promise<{
          ok: boolean;
          segments?: Array<{ segment_id: string; index: number; texto: string }>;
        }>((resolve) => {
          for (const fn of listeners) {
            fn({ tipo: 'CS_EXTRACT_SEGMENTS', origen: 'pagina' }, {}, (resp) => {
              if (resp) resolve(resp as { ok: boolean; segments?: Array<{ segment_id: string; index: number; texto: string }> });
            });
          }
        });
      });

      expect(extractResult.ok).toBe(true);
      const allText = (extractResult.segments ?? []).map((s) => s.texto).join(' ');
      expect(allText).not.toContain('Publicidad');
      expect(allText).not.toContain('LiraLoud News footer');
      expect(allText).toContain('Noticia Principal');

      // Test N:1 abbreviation sub-tokens ("Dra." -> "Doctora" spoken in 2 parts sharing vIdx = 1)
      // Visual tokens in "La Dra. Pérez anunció el avance.":
      // vIdx 0: "La", vIdx 1: "Dra.", vIdx 2: "Pérez", vIdx 3: "anunció", ...
      const silentWavBase64 = createSilentWavBase64(0.35, 8000);

      await page.evaluate(
        async (b64) => {
          interface ListenerFn {
            (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
          }
          const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
          return await new Promise<{ ok: boolean }>((resolve) => {
            for (const fn of listeners) {
              fn(
                {
                  tipo: 'CS_PLAY_SEGMENT',
                  sesionId: 'ses-test-n1',
                  segmentId: 'seg-0',
                  segmentIndex: 0,
                  totalSegments: 1,
                  audioUrl: 'http://127.0.0.1:54329/non_existent.wav',
                  audioBase64: b64,
                  mimeType: 'audio/wav',
                  palabras: [
                    { w: 'La', s: 0.0, e: 0.05, vIdx: 0, sub_i: 0, sub_t: 1 },
                    // N:1 abbreviation: "Doc" and "tora" map to visual index 1 ("Dra.")
                    { w: 'Doc', s: 0.05, e: 0.15, vIdx: 1, sub_i: 0, sub_t: 2 },
                    { w: 'tora', s: 0.15, e: 0.25, vIdx: 1, sub_i: 1, sub_t: 2 },
                    { w: 'Pérez', s: 0.25, e: 0.35, vIdx: 2, sub_i: 0, sub_t: 1 },
                  ],
                },
                {},
                (resp) => {
                  if (resp) resolve(resp as { ok: boolean });
                }
              );
            }
          });
        },
        silentWavBase64
      );

      // Verify that segment ended correctly without crash
      await page.waitForFunction(() => {
        const sent = (window as unknown as { __ll_sent?: Array<{ tipo: string }> }).__ll_sent ?? [];
        return sent.some((msg) => msg.tipo === 'KARAOKE_SEGMENT_ENDED');
      }, { timeout: 4000 });

      // Stop & restore
      await page.evaluate(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        for (const fn of listeners) {
          fn({ tipo: 'CS_STOP' }, {}, () => {});
        }
      });

      expect(await page.locator('.liraloud-kw').count()).toBe(0);
      expect(pageErrors).toEqual([]);
    });

    test('Selection mode (origen: seleccion) extracts only text inside selected Range and restores cleanly', async ({
      page,
    }) => {
      const { pageErrors } = attachErrorGuards(page);

      await page.setContent(`
        <!DOCTYPE html>
        <html>
        <head><title>Selección LiraLoud</title></head>
        <body>
          <p id="p1">Párrafo anterior que no debe ser leído en modo selección.</p>
          <p id="p2">Párrafo objetivo con <span id="target">frase seleccionada exclusivamente</span> para karaoke.</p>
          <p id="p3">Párrafo posterior ignorado.</p>
        </body>
        </html>
      `);

      // Set user selection in DOM
      await page.evaluate(() => {
        const target = document.getElementById('target');
        if (target && target.firstChild) {
          const range = document.createRange();
          range.selectNodeContents(target);
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        }
      });

      const contentScriptCode = fs.readFileSync(CONTENT_SCRIPT_PATH, 'utf8');

      await page.evaluate((bundleCode) => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners: ListenerFn[] = [];
        const sentToBackground: unknown[] = [];

        (window as unknown as { __ll_sent: unknown[] }).__ll_sent = sentToBackground;
        (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners = listeners;

        const chromeMock = {
          runtime: {
            lastError: null,
            sendMessage(msg: unknown, callback?: (resp?: unknown) => void): void {
              sentToBackground.push(msg);
              if (callback) callback({ ok: true });
            },
            onMessage: {
              addListener(fn: ListenerFn): void {
                listeners.push(fn);
              },
            },
          },
        };
        (window as unknown as { chrome: typeof chromeMock }).chrome = chromeMock;

        const script = document.createElement('script');
        script.textContent = bundleCode;
        document.head.appendChild(script);
      }, contentScriptCode);

      // Extract with origen: 'seleccion'
      const extractResult = await page.evaluate(async () => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        return await new Promise<{
          ok: boolean;
          segments?: Array<{ segment_id: string; index: number; texto: string }>;
        }>((resolve) => {
          for (const fn of listeners) {
            fn({ tipo: 'CS_EXTRACT_SEGMENTS', origen: 'seleccion' }, {}, (resp) => {
              if (resp) resolve(resp as { ok: boolean; segments?: Array<{ segment_id: string; index: number; texto: string }> });
            });
          }
        });
      });

      expect(extractResult.ok).toBe(true);
      const text = (extractResult.segments ?? []).map((s) => s.texto).join(' ');
      expect(text).toContain('frase seleccionada exclusivamente');
      expect(text).not.toContain('Párrafo anterior');
      expect(text).not.toContain('Párrafo posterior');

      // Stop & restore
      await page.evaluate(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        for (const fn of listeners) {
          fn({ tipo: 'CS_STOP' }, {}, () => {});
        }
      });

      expect(await page.locator('.liraloud-kw').count()).toBe(0);
      expect(pageErrors).toEqual([]);
    });
  });

  test.describe('Scenario 2: Popup Mirror UI, Privacy Cloud Block, and Legacy Send Flow', () => {
    async function setupPopupPage(
      page: Page,
      options: {
        readonly modoPrivacidad: boolean;
        readonly vozActivaId?: string;
      }
    ): Promise<void> {
      const popupHtml = fs.readFileSync(POPUP_HTML_PATH, 'utf8');
      const popupCss = fs.readFileSync(POPUP_CSS_PATH, 'utf8');
      const mirrorCss = fs.readFileSync(MIRROR_CSS_PATH, 'utf8');
      const popupJs = fs.readFileSync(POPUP_JS_PATH, 'utf8');

      // Route assets on local synthetic origin
      await page.route('http://liraloud-popup.test/popup.html', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: popupHtml,
        });
      });

      await page.route('http://liraloud-popup.test/popup.css', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/css',
          body: popupCss,
        });
      });

      await page.route('http://liraloud-popup.test/mirror.css', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/css',
          body: mirrorCss,
        });
      });

      await page.route('http://liraloud-popup.test/popup.js', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/javascript',
          body: popupJs,
        });
      });

      await page.route('http://liraloud-popup.test/icons/icon32.png', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
            'base64'
          ),
        });
      });

      // Mock Desktop Server endpoints
      const mockVoces = [
        {
          id: 'piper:es_ES-davefx-medium',
          nombre: 'Dave (Español)',
          motor: 'piper',
          idioma: 'es_ES',
          requiere_nube: false,
          disponible: true,
        },
        {
          id: 'edge:es-ES-AlvaroNeural',
          nombre: 'Álvaro (Edge Neural)',
          motor: 'edge',
          idioma: 'es-ES',
          requiere_nube: true,
          disponible: true,
        },
      ];

      let currentVozId = options.vozActivaId ?? 'piper:es_ES-davefx-medium';

      await page.route('http://127.0.0.1:54321/extension/estado', async (route: Route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ok: true,
            app: 'LiraLoud',
            version: '2.0.0',
            modo_privacidad: options.modoPrivacidad,
            voz_activa_id: currentVozId,
            velocidad: 1.2,
            voces: mockVoces,
            teatro: {
              activo: true,
              resumen: 'Modo teatro activo: 3 personajes configurados',
            },
            diccionario: {
              activo: true,
              resumen: '18 abreviaturas activas',
            },
          }),
        });
      });

      await page.route('http://127.0.0.1:54321/extension/preferencias', async (route: Route) => {
        const req = route.request();
        if (req.method() === 'POST') {
          const body = req.postDataJSON() as { voz_id?: string; velocidad?: number };
          if (body?.voz_id) {
            currentVozId = body.voz_id;
          }
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              ok: true,
              app: 'LiraLoud',
              version: '2.0.0',
              modo_privacidad: options.modoPrivacidad,
              voz_activa_id: currentVozId,
              velocidad: body?.velocidad ?? 1.2,
              voces: mockVoces,
              teatro: { activo: true, resumen: 'Modo teatro activo' },
              diccionario: { activo: true, resumen: 'Diccionario activo' },
            }),
          });
          return;
        }
        await route.fulfill({ status: 405 });
      });

      // Inject chrome runtime mock before scripts execute
      await page.addInitScript(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const sentMessages: unknown[] = [];
        (window as unknown as { __sentMessages: unknown[] }).__sentMessages = sentMessages;

        const chromeMock = {
          runtime: {
            lastError: null,
            sendMessage(msg: unknown, callback?: (resp?: unknown) => void): void {
              sentMessages.push(msg);
              const m = msg as { action?: string; tipo?: string };
              if (m.action === 'verificar_conexion') {
                if (callback) callback({ online: true });
              } else if (m.action === 'obtener_seleccion_tab') {
                if (callback) callback({ seleccion: '' });
              } else if (m.action === 'enviar_url') {
                if (callback) callback({ ok: true });
              } else if (m.tipo === 'KARAOKE_GET_TAB_STATE') {
                if (callback) callback({ ok: true, status: { estado: 'idle' } });
              } else {
                if (callback) callback({ ok: true });
              }
            },
            onMessage: {
              addListener(_fn: ListenerFn): void {},
            },
          },
          tabs: {
            async query(_info: unknown): Promise<Array<{ id: number; url: string; title: string }>> {
              return [
                {
                  id: 101,
                  url: 'https://ejemplo.com/noticia-tecnologia',
                  title: 'Avances en Inteligencia Artificial y Lectura TTS',
                },
              ];
            },
          },
          storage: {
            local: {
              async get(_key: string): Promise<Record<string, unknown>> {
                return {};
              },
              async set(_val: Record<string, unknown>): Promise<void> {},
            },
          },
        };

        (window as unknown as { chrome: typeof chromeMock }).chrome = chromeMock;
      });

      await page.goto('http://liraloud-popup.test/popup.html');
    }

    test('Loads popup, turns online, renders synced mirror state, handles cloud privacy block, and executes legacy send flow', async ({
      page,
    }) => {
      const { pageErrors } = attachErrorGuards(page);

      await setupPopupPage(page, {
        modoPrivacidad: true,
        vozActivaId: 'piper:es_ES-davefx-medium',
      });

      // 1. Assert connection status is 'Conectado' (.online)
      const badgeEstado = page.locator('#badge-estado');
      await expect(badgeEstado).toHaveClass(/online/);
      await expect(page.locator('#txt-estado')).toHaveText('Conectado');

      // 2. Switch to "Leer en esta página"
      await page.locator('#tab-mode-karaoke').click();
      await expect(page.locator('#panel-page-karaoke')).toBeVisible();

      // Assert synced LiraLoud state:
      // - Sync pill text
      await expect(page.locator('#mirror-sync-status')).toContainText('Espejo sincronizado · LiraLoud v2.0.0');

      // - Speed is 1.2x
      await expect(page.locator('#txt-velocidad')).toHaveText('1.2x');
      await expect(page.locator('#range-velocidad')).toHaveValue('1.2');

      // - Voices synced in select
      const selectVoz = page.locator('#select-voz');
      await expect(selectVoz).toBeEnabled();
      const optionTexts = await selectVoz.locator('option').allTextContents();
      expect(optionTexts.some((t) => t.includes('Dave (Español) [Local]'))).toBe(true);
      expect(optionTexts.some((t) => t.includes('Álvaro (Edge Neural) [Nube · Bloqueada]'))).toBe(true);

      // - Teatro toggle and summary
      await expect(page.locator('#toggle-teatro')).toBeChecked();
      await expect(page.locator('#meta-teatro')).toHaveText('Modo teatro activo: 3 personajes configurados');

      // - Diccionario toggle and summary
      await expect(page.locator('#toggle-diccionario')).toBeChecked();
      await expect(page.locator('#meta-diccionario')).toHaveText('18 abreviaturas activas');

      // 3. Privacy block validation:
      // - Since modo_privacidad is true, #badge-privacidad is visible
      await expect(page.locator('#badge-privacidad')).toBeVisible();

      // - With local voice selected, play button is enabled
      await expect(page.locator('#btn-karaoke-play')).toBeEnabled();

      // - Now select the cloud voice 'edge:es-ES-AlvaroNeural'
      await selectVoz.selectOption('edge:es-ES-AlvaroNeural');

      // - Banner must appear and play button must be disabled
      const bannerPrivacidad = page.locator('#banner-privacidad');
      await expect(bannerPrivacidad).toBeVisible();
      await expect(bannerPrivacidad).toContainText('Modo privacidad activo en LiraLoud');
      await expect(page.locator('#btn-karaoke-play')).toBeDisabled();

      // 4. Switch back to "Abrir en LiraLoud" and click #btn-enviar to trigger legacy send
      await page.locator('#tab-mode-app').click();
      await expect(page.locator('#panel-open-app')).toBeVisible();

      const btnEnviar = page.locator('#btn-enviar');
      await expect(btnEnviar).toBeEnabled();
      await btnEnviar.click();

      // Assert legacy message dispatched with exact shape
      await page.waitForFunction(() => {
        interface Msg {
          action?: string;
          url?: string;
          titulo?: string;
          tabId?: number;
        }
        const sent = (window as unknown as { __sentMessages?: Msg[] }).__sentMessages ?? [];
        return sent.some(
          (m) =>
            m.action === 'enviar_url' &&
            m.url === 'https://ejemplo.com/noticia-tecnologia' &&
            m.titulo === 'Avances en Inteligencia Artificial y Lectura TTS' &&
            m.tabId === 101
        );
      });

      expect(pageErrors).toEqual([]);
    });
  });

  test.describe('Scenario 3: Floating HUD, click-to-read from specific word, and Solo lectura', () => {
    test('Verifies Shadow DOM HUD, click-to-read jump, Solo lectura toggle, play/pause, prev/next, settings popover with privacy warning, and clean close', async ({
      page,
    }) => {
      const { pageErrors } = attachErrorGuards(page);

      await page.setContent(`
        <!DOCTYPE html>
        <html>
        <head><title>Artículo Interactivo LiraLoud</title></head>
        <body>
          <article>
            <h1>Guía de Lectura Rápida</h1>
            <p>La inteligencia artificial acelera la comprensión lectora mediante voz sintetizada y resaltado palabra por palabra.</p>
          </article>
        </body>
        </html>
      `);

      const contentScriptCode = fs.readFileSync(CONTENT_SCRIPT_PATH, 'utf8');

      // 1. Loads an article page and injects the compiled liraloud-extension/content-script-karaoke.js
      // with a chrome.runtime harness that records outgoing messages and responds to MIRROR_GET_STATE,
      // MIRROR_GET_DICT, MIRROR_MUTATE_DICT, MIRROR_GET_THEATER, MIRROR_MUTATE_THEATER, etc.
      await page.evaluate((bundleCode) => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners: ListenerFn[] = [];
        const sentToBackground: unknown[] = [];

        (window as unknown as { __ll_sent: unknown[] }).__ll_sent = sentToBackground;
        (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners = listeners;

        const mockMirrorState = {
          ok: true,
          app: 'LiraLoud',
          version: '2.0.0',
          modo_privacidad: true,
          voz_activa_id: 'piper:es_ES-davefx-medium',
          velocidad: 1.2,
          idioma_ui: 'es',
          seguir_texto: true,
          filtros: {
            omitirUrls: true,
            omitirParen: true,
            omitirCorch: false,
            omitirLlaves: true,
            omitirSuperindices: true,
            omitirSubindices: false,
          },
          voces: [
            {
              id: 'piper:es_ES-davefx-medium',
              nombre: 'Dave Local',
              motor: 'piper',
              idioma: 'es_ES',
              favorito: true,
              requiere_nube: false,
              disponible: true,
            },
            {
              id: 'edge:es-ES-AlvaroNeural',
              nombre: 'Álvaro Nube',
              motor: 'edge',
              idioma: 'es-ES',
              requiere_nube: true,
              disponible: true,
            },
            {
              id: 'piper:en_US-amy-medium',
              nombre: 'Amy English',
              motor: 'piper',
              idioma: 'en_US',
              requiere_nube: false,
              disponible: true,
            },
          ],
          teatro: {
            activo: true,
            resumen: 'Detección de diálogos activa',
          },
          diccionario: {
            activo: true,
            resumen: '18 abreviaturas sincronizadas',
          },
        };

        const mockDictState = {
          ok: true,
          tabs: [
            {
              nombre: 'General',
              active: true,
              terms: [
                { sigla: 'IA', val: 'Inteligencia Artificial', on: true },
              ],
            },
            {
              nombre: 'Medicina',
              active: true,
              terms: [
                { sigla: 'ECG', val: 'Electrocardiograma', on: true },
              ],
            },
          ],
        };

        const mockTheaterState = {
          ok: true,
          obra_actual: 'Hamlet',
          obras: [
            {
              nombre: 'Hamlet',
              active: true,
              actors: [
                { nombre: 'Hamlet', voz: 'piper:es_ES-davefx-medium', on: true },
                { nombre: 'Ofelia', voz: 'edge:es-ES-AlvaroNeural', on: true },
              ],
            },
          ],
        };

        const chromeMock = {
          runtime: {
            lastError: null,
            sendMessage(msg: unknown, callback?: (resp?: unknown) => void): void {
              sentToBackground.push(msg);
              const m = msg as {
                tipo?: string;
                patch?: Record<string, unknown>;
                payload?: Record<string, unknown>;
              };
              if (m.tipo === 'MIRROR_GET_STATE') {
                if (callback) callback({ ok: true, state: JSON.parse(JSON.stringify(mockMirrorState)) });
              } else if (m.tipo === 'MIRROR_UPDATE_PREFS') {
                if (m.patch) {
                  if (typeof m.patch.voz_id === 'string') {
                    mockMirrorState.voz_activa_id = m.patch.voz_id;
                  }
                  if (typeof m.patch.velocidad === 'number') {
                    mockMirrorState.velocidad = m.patch.velocidad;
                  }
                  if (typeof m.patch.idioma_ui === 'string') {
                    mockMirrorState.idioma_ui = m.patch.idioma_ui;
                  }
                  if (typeof m.patch.seguir_texto === 'boolean') {
                    mockMirrorState.seguir_texto = m.patch.seguir_texto;
                  }
                  if (typeof m.patch.teatro_activo === 'boolean') {
                    mockMirrorState.teatro.activo = m.patch.teatro_activo;
                  }
                  if (typeof m.patch.diccionario_activo === 'boolean') {
                    mockMirrorState.diccionario.activo = m.patch.diccionario_activo;
                  }
                }
                if (callback) callback({ ...mockMirrorState });
              } else if (m.tipo === 'MIRROR_GET_DICT') {
                if (callback) callback({ ok: true, tabs: JSON.parse(JSON.stringify(mockDictState.tabs)) });
              } else if (m.tipo === 'MIRROR_MUTATE_DICT') {
                const action = m.payload as {
                  accion?: string;
                  tab?: string;
                  sigla?: string;
                  val?: string;
                  on?: boolean;
                  active?: boolean;
                } | undefined;
                if (action?.accion === 'add_term' && action.tab && action.sigla && action.val) {
                  const targetTab = mockDictState.tabs.find((t) => t.nombre === action.tab);
                  if (targetTab) {
                    targetTab.terms.push({ sigla: action.sigla, val: action.val, on: true });
                  }
                }
                if (callback) callback({ ok: true, tabs: JSON.parse(JSON.stringify(mockDictState.tabs)) });
              } else if (m.tipo === 'MIRROR_GET_THEATER') {
                if (callback) callback({
                  ok: true,
                  obra_actual: mockTheaterState.obra_actual,
                  obras: JSON.parse(JSON.stringify(mockTheaterState.obras)),
                });
              } else if (m.tipo === 'MIRROR_MUTATE_THEATER') {
                if (callback) callback({
                  ok: true,
                  obra_actual: mockTheaterState.obra_actual,
                  obras: JSON.parse(JSON.stringify(mockTheaterState.obras)),
                });
              } else {
                if (callback) callback({ ok: true });
              }
            },
            onMessage: {
              addListener(fn: ListenerFn): void {
                listeners.push(fn);
              },
            },
          },
        };
        (window as unknown as { chrome: typeof chromeMock }).chrome = chromeMock;

        // Run bundle
        const script = document.createElement('script');
        script.textContent = bundleCode;
        document.head.appendChild(script);
      }, contentScriptCode);

      // 2. Sends CS_OPEN_HUD and asserts:
      // - #liraloud-floating-hud-host is mounted with an open shadowRoot.
      // - Page words are wrapped in .liraloud-kw spans while HUD text is excluded.
      const openResult = await page.evaluate(async () => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        return await new Promise<{ ok: boolean }>((resolve) => {
          for (const fn of listeners) {
            fn({ tipo: 'CS_OPEN_HUD' }, {}, (resp) => {
              if (resp) resolve(resp as { ok: boolean });
            });
          }
        });
      });
      expect(openResult.ok).toBe(true);

      const host = page.locator('#liraloud-floating-hud-host');
      await expect(host).toBeAttached();

      const shadowRootOpen = await page.evaluate(() => {
        const el = document.getElementById('liraloud-floating-hud-host');
        return el !== null && el.shadowRoot !== null && el.shadowRoot.mode === 'open';
      });
      expect(shadowRootOpen).toBe(true);

      // Requirement 1: All 8 bar items A-H are present in the Shadow DOM
      // [data-ll-drag], prev, toggle-play, next, toggle-solo, toggle-voice (containing SVG), toggle-settings, toggle-more, close
      const dragHandle = host.locator('[data-ll-drag]');
      await expect(dragHandle).toBeVisible();

      const prevBtn = host.locator('button[data-ll-action="prev"]');
      await expect(prevBtn).toBeVisible();

      const playPauseBtn = host.locator('button[data-ll-action="toggle-play"]');
      await expect(playPauseBtn).toBeVisible();

      const nextBtn = host.locator('button[data-ll-action="next"]');
      await expect(nextBtn).toBeVisible();

      const soloBtn = host.locator('button[data-ll-action="toggle-solo"]');
      await expect(soloBtn).toBeVisible();

      const followBtn = host.locator('button[data-ll-action="toggle-follow"]');
      await expect(followBtn).toBeVisible();
      await expect(followBtn).toHaveAttribute('aria-pressed', 'true');
      await expect(followBtn).toHaveText('Seguir');

      const voiceBtn = host.locator('button[data-ll-action="toggle-voice"]');
      await expect(voiceBtn).toBeVisible();
      // toggle-voice containing the Zen speaking-character <svg>
      const voiceSvg = voiceBtn.locator('svg');
      await expect(voiceSvg).toBeVisible();
      await expect(voiceSvg).toHaveAttribute('viewBox', '0 0 24 24');

      const settingsBtn = host.locator('button[data-ll-action="toggle-settings"]');
      await expect(settingsBtn).toBeVisible();

      const moreBtn = host.locator('button[data-ll-action="toggle-more"]');
      await expect(moreBtn).toBeVisible();

      const closeBtn = host.locator('button[data-ll-action="close"]');
      await expect(closeBtn).toBeVisible();

      const pageSpansCount = await page.locator('.liraloud-kw').count();
      expect(pageSpansCount).toBeGreaterThan(5);

      // Verify HUD text/buttons are NOT wrapped with .liraloud-kw
      const hudKwCount = await page.evaluate(() => {
        const el = document.getElementById('liraloud-floating-hud-host');
        return el?.shadowRoot?.querySelectorAll('.liraloud-kw').length ?? 0;
      });
      expect(hudKwCount).toBe(0);

      // Requirement 2: Click-to-read word jump (KARAOKE_JUMP_TO), Play/Pause button text (⏸ Pausar -> click sends KARAOKE_PAUSE), Prev/Next
      const targetWord = page.locator('.liraloud-kw[data-ll-seg="seg-0"][data-ll-vidx="2"]');
      await expect(targetWord).toBeVisible();
      await targetWord.click();

      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
          segmentIndex?: number;
          wordIndex?: number;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some(
          (m) => m.tipo === 'KARAOKE_JUMP_TO' && m.segmentIndex === 0 && m.wordIndex === 2
        );
      });

      // Long silent audio (15s) so the segment remains in 'playing' state during checks
      const silentWavBase64 = createSilentWavBase64(15.0, 8000);

      const playResult = await page.evaluate(
        async (b64) => {
          interface ListenerFn {
            (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
          }
          const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
          return await new Promise<{ ok: boolean }>((resolve) => {
            for (const fn of listeners) {
              fn(
                {
                  tipo: 'CS_PLAY_SEGMENT',
                  sesionId: 'ses-hud-test-1',
                  segmentId: 'seg-0',
                  segmentIndex: 0,
                  totalSegments: 1,
                  wordOffset: 2,
                  audioBase64: b64,
                  mimeType: 'audio/wav',
                  palabras: [
                    { w: 'Guía', s: 0.0, e: 3.0, vIdx: 0, sub_i: 0, sub_t: 1 },
                    { w: 'de', s: 3.0, e: 6.0, vIdx: 1, sub_i: 0, sub_t: 1 },
                    { w: 'Lectura', s: 6.0, e: 10.0, vIdx: 2, sub_i: 0, sub_t: 1 },
                    { w: 'Rápida', s: 10.0, e: 15.0, vIdx: 3, sub_i: 0, sub_t: 1 },
                  ],
                },
                {},
                (resp) => {
                  if (resp) resolve(resp as { ok: boolean });
                }
              );
            }
          });
        },
        silentWavBase64
      );
      expect(playResult.ok).toBe(true);

      // Play/Pause button text reflects playing ('⏸ Pausar')
      await expect(playPauseBtn).toHaveText('⏸ Pausar');

      // Assert word [data-ll-vidx="2"] receives highlighting
      await expect(targetWord).toHaveClass(/liraloud-kw-(current|passed)/);

      // Clicking play/pause while playing dispatches KARAOKE_PAUSE
      await playPauseBtn.click();
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'KARAOKE_PAUSE');
      });

      // Clicks Prev and Next and asserts KARAOKE_PREV and KARAOKE_NEXT
      await prevBtn.click();
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'KARAOKE_PREV');
      });

      await nextBtn.click();
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'KARAOKE_NEXT');
      });

      // Send CS_RESUME so userPaused is false and highlighting continues
      await page.evaluate(() => {
        interface ListenerFn {
          (msg: unknown, sender: unknown, sendResp: (r?: unknown) => void): void;
        }
        const listeners = (window as unknown as { __ll_listeners: ListenerFn[] }).__ll_listeners;
        for (const fn of listeners) {
          fn({ tipo: 'CS_RESUME' }, {}, () => {});
        }
      });
      await expect(playPauseBtn).toHaveText('⏸ Pausar');
      await expect(targetWord).toHaveClass(/liraloud-kw-(current|passed)/);

      // Requirement 3: Switching Solo lectura -> Sin lectura ([data-ll-action="toggle-solo"])
      // - Immediately sends KARAOKE_PAUSE, clears ALL .liraloud-kw-current and .liraloud-kw-passed highlights (count === 0),
      //   sets aria-pressed="false" + "Sin lectura", adds liraloud-solo-lectura, and suppresses KARAOKE_JUMP_TO on click!
      await expect(soloBtn).toHaveAttribute('aria-pressed', 'true');
      await expect(soloBtn).toHaveText('Solo lectura');

      // Clear previous KARAOKE_PAUSE messages from __ll_sent to test the pause dispatched on toggle-solo
      await page.evaluate(() => {
        interface Msg {
          tipo?: string;
        }
        const win = window as unknown as { __ll_sent?: Msg[] };
        if (win.__ll_sent) {
          win.__ll_sent.splice(0, win.__ll_sent.length);
        }
      });

      await soloBtn.click();

      // Immediately sends KARAOKE_PAUSE
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'KARAOKE_PAUSE');
      });

      // Clears ALL .liraloud-kw-current and .liraloud-kw-passed highlights
      const highlightedCount = await page.locator('.liraloud-kw-current, .liraloud-kw-passed').count();
      expect(highlightedCount).toBe(0);

      // Sets aria-pressed="false" + "Sin lectura"
      await expect(soloBtn).toHaveAttribute('aria-pressed', 'false');
      await expect(soloBtn).toHaveText('Sin lectura');

      // Adds liraloud-solo-lectura to <html>
      const hasSoloClass = await page.evaluate(() =>
        document.documentElement.classList.contains('liraloud-solo-lectura')
      );
      expect(hasSoloClass).toBe(true);

      // Suppresses KARAOKE_JUMP_TO on click
      const jumpCountBefore = await page.evaluate(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.filter((m) => m.tipo === 'KARAOKE_JUMP_TO').length;
      });

      const anotherWord = page.locator('.liraloud-kw[data-ll-seg="seg-0"][data-ll-vidx="1"]');
      await anotherWord.click();

      const jumpCountAfter = await page.evaluate(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.filter((m) => m.tipo === 'KARAOKE_JUMP_TO').length;
      });
      expect(jumpCountAfter).toBe(jumpCountBefore);

      // Follow text (Seguir texto) toggle test:
      // Clicking [data-ll-action="toggle-follow"] switches aria-pressed from "true" to "false"
      // and dispatches MIRROR_UPDATE_PREFS with { seguir_texto: false }
      await expect(followBtn).toHaveAttribute('aria-pressed', 'true');
      await followBtn.click();
      await expect(followBtn).toHaveAttribute('aria-pressed', 'false');

      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
          patch?: { seguir_texto?: boolean };
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'MIRROR_UPDATE_PREFS' && m.patch?.seguir_texto === false);
      });

      // Requirement 4: Voice popover ([data-ll-action="toggle-voice"])
      // Verifies language filter (voice-lang-filter), voice selector (voice), speed slider (speed),
      // collapsible <details> with pausa & tono, and selecting the cloud voice under modo_privacidad: true reveals [data-ll-privacy-banner].
      await voiceBtn.click();

      const voicePopover = host.locator('[data-ll-popover="voice"]');
      await expect(voicePopover).toBeVisible();
      await expect(voicePopover).not.toHaveClass(/ll-hidden/);

      const langFilter = host.locator('select[data-ll-field="voice-lang-filter"]');
      await expect(langFilter).toBeVisible();
      const langFilterOptions = await langFilter.locator('option').allTextContents();
      expect(langFilterOptions.some((t) => t.includes('Todos'))).toBe(true);
      expect(langFilterOptions.some((t) => t.includes('Español'))).toBe(true);
      expect(langFilterOptions.some((t) => t.includes('English'))).toBe(true);
      expect(langFilterOptions.some((t) => t === 'ES' || t === 'es-ES')).toBe(false);

      const voiceSelect = host.locator('select[data-ll-field="voice"]');
      await expect(voiceSelect).toBeVisible();
      const voiceOptions = await voiceSelect.locator('option').allTextContents();
      expect(voiceOptions.some((t) => t.includes('⭐ Dave Local [Local]'))).toBe(true);
      expect(voiceOptions.some((t) => t.includes('Álvaro Nube [Nube]'))).toBe(true);
      expect(voiceOptions.some((t) => t.includes('Amy English [Local]'))).toBe(true);

      // Test language filter: selecting 'en' displays only English voices, Spanish disappears
      await langFilter.selectOption('en');
      const filteredEnOptions = await voiceSelect.locator('option').allTextContents();
      expect(filteredEnOptions.some((t) => t.includes('Amy English'))).toBe(true);
      expect(filteredEnOptions.some((t) => t.includes('Dave Local'))).toBe(false);
      expect(filteredEnOptions.some((t) => t.includes('Álvaro Nube'))).toBe(false);

      // Selecting 'es' displays only Spanish voices with ⭐ favorite at index 0
      await langFilter.selectOption('es');
      const filteredEsOptions = await voiceSelect.locator('option').allTextContents();
      expect(filteredEsOptions.some((t) => t.includes('Amy English'))).toBe(false);
      expect(filteredEsOptions[0]).toContain('⭐ Dave Local');
      expect(filteredEsOptions.some((t) => t.includes('Álvaro Nube'))).toBe(true);

      const speedSlider = host.locator('input[data-ll-field="speed"]');
      await expect(speedSlider).toBeVisible();
      await expect(speedSlider).toHaveValue('1.2');

      const advDetails = host.locator('details.ll-adv-details');
      await expect(advDetails).toBeAttached();

      const pausaSlider = host.locator('input[data-ll-field="pausa"]');
      await expect(pausaSlider).toBeAttached();

      const tonoSlider = host.locator('input[data-ll-field="tono"]');
      await expect(tonoSlider).toBeAttached();

      // Cloud voice selection reveals [data-ll-privacy-banner] under modo_privacidad: true
      const voicePrivacyBanner = voicePopover.locator('[data-ll-privacy-banner]');
      await expect(voicePrivacyBanner).toHaveClass(/ll-hidden/);

      await voiceSelect.selectOption('edge:es-ES-AlvaroNeural');
      await expect(voicePrivacyBanner).not.toHaveClass(/ll-hidden/);
      await expect(voicePrivacyBanner).toContainText('Privacidad activa');
      await expect(voicePrivacyBanner).toContainText('Álvaro Nube');

      // Requirement 5: Config popover ([data-ll-action="toggle-settings"])
      // Verifies ONLY UI language selector (idioma-ui) is inside [data-ll-popover="config"],
      // switching to 'en' sends MIRROR_UPDATE_PREFS with { idioma_ui: 'en' } and immediately updates HUD button labels to English!
      await settingsBtn.click();

      // Voice popover hides, config popover opens
      await expect(voicePopover).toHaveClass(/ll-hidden/);

      const configPopover = host.locator('[data-ll-popover="config"]');
      await expect(configPopover).toBeVisible();
      await expect(configPopover).not.toHaveClass(/ll-hidden/);

      // Verify ONLY idioma-ui is inside config popover
      const configFields = await configPopover.locator('[data-ll-field]').evaluateAll((els) =>
        els.map((el) => el.getAttribute('data-ll-field'))
      );
      expect(configFields).toEqual(['idioma-ui']);

      const uiLangSelect = configPopover.locator('select[data-ll-field="idioma-ui"]');
      await expect(uiLangSelect).toBeVisible();

      // Select English ('en')
      await uiLangSelect.selectOption('en');

      // Asserts MIRROR_UPDATE_PREFS sent with { idioma_ui: 'en' }
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
          patch?: { idioma_ui?: string };
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'MIRROR_UPDATE_PREFS' && m.patch?.idioma_ui === 'en');
      });

      // Immediately updates HUD button labels/titles to English!
      // In English: solo button when clickToRead=false is "Browse free" (soloOff)
      await expect(soloBtn).toHaveText('Browse free');
      await expect(prevBtn).toHaveAttribute('title', 'Previous paragraph');
      await expect(nextBtn).toHaveAttribute('title', 'Next paragraph');
      await expect(playPauseBtn).toHaveText('▶ Play');

      // Requirement 6: More popover ([data-ll-action="toggle-more"])
      // Verifies Diccionario tab lists global tabs (General + custom), adding a term sends MIRROR_MUTATE_DICT (accion: 'add_term'),
      // and switching to Teatro tab lists actors and sends MIRROR_GET_THEATER!
      await moreBtn.click();

      // Config popover hides, more popover opens
      await expect(configPopover).toHaveClass(/ll-hidden/);

      const morePopover = host.locator('[data-ll-popover="more"]');
      await expect(morePopover).toBeVisible();
      await expect(morePopover).not.toHaveClass(/ll-hidden/);

      // Switch to Filtros tab: ONLY filters panel is visible, dict & theater are hidden
      const filtersTabBtn = morePopover.locator('[data-ll-more-tab="filters"]');
      const dictTabBtn = morePopover.locator('[data-ll-more-tab="dict"]');
      await expect(filtersTabBtn).toBeVisible();
      await filtersTabBtn.click();
      await expect(morePopover.locator('[data-ll-tab-pane="filters"]')).not.toHaveClass(/ll-hidden/);
      await expect(morePopover.locator('[data-ll-tab-pane="dict"]')).toHaveClass(/ll-hidden/);
      await expect(morePopover.locator('[data-ll-tab-pane="theater"]')).toHaveClass(/ll-hidden/);

      // Verify that initial filtros from MIRROR_GET_STATE are rendered BEFORE clicking any filter!
      const omitirParenCheckbox = morePopover.locator('input[data-ll-filter="omitirParen"]');
      const omitirSubindicesCheckbox = morePopover.locator('input[data-ll-filter="omitirSubindices"]');
      await expect(omitirParenCheckbox).toBeChecked();
      await expect(omitirSubindicesCheckbox).not.toBeChecked();

      // Toggling a reading filter sends MIRROR_UPDATE_PREFS with { filtros: { omitirParen: ... } }
      const parenFilterSwitch = morePopover.locator(
        'label.ll-switch:has(input[data-ll-filter="omitirParen"])'
      );
      await expect(parenFilterSwitch).toBeVisible();
      await parenFilterSwitch.click();
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
          patch?: { filtros?: { omitirParen?: boolean } };
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some(
          (m) => m.tipo === 'MIRROR_UPDATE_PREFS' && typeof m.patch?.filtros?.omitirParen === 'boolean'
        );
      });

      // Switch back to Diccionario tab: ONLY dict panel is visible
      await dictTabBtn.click();
      await expect(morePopover.locator('[data-ll-tab-pane="dict"]')).not.toHaveClass(/ll-hidden/);
      await expect(morePopover.locator('[data-ll-tab-pane="filters"]')).toHaveClass(/ll-hidden/);
      await expect(morePopover.locator('[data-ll-tab-pane="theater"]')).toHaveClass(/ll-hidden/);

      // Asserts MIRROR_GET_DICT was sent on opening Diccionario tab
      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'MIRROR_GET_DICT');
      });

      // Verifies Diccionario tab lists global tabs ('General' and custom 'Medicina')
      const dictPills = morePopover.locator('[data-ll-el="dict-pills"] .ll-pill-btn');
      await expect(dictPills.nth(0)).toHaveText('General');
      await expect(dictPills.nth(1)).toHaveText('Medicina');

      // Verify term from General tab is rendered
      const generalTerms = morePopover.locator('[data-ll-el="dict-terms-list"] .ll-term-item');
      await expect(generalTerms.first()).toContainText('IA');

      // Adding a term sends MIRROR_MUTATE_DICT (accion: 'add_term')
      const dictSiglaInput = morePopover.locator('input[data-ll-field="dict-sigla"]');
      const dictValInput = morePopover.locator('input[data-ll-field="dict-val"]');
      const dictAddBtn = morePopover.locator('button[data-ll-action="dict-add"]');

      await dictSiglaInput.fill('API');
      await dictValInput.fill('Application Programming Interface');
      await dictAddBtn.click();

      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
          payload?: { accion?: string; tab?: string; sigla?: string; val?: string };
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some(
          (m) =>
            m.tipo === 'MIRROR_MUTATE_DICT' &&
            m.payload?.accion === 'add_term' &&
            m.payload?.tab === 'General' &&
            m.payload?.sigla === 'API'
        );
      });

      // Switching to Teatro tab lists actors and sends MIRROR_GET_THEATER
      const theaterTabBtn = morePopover.locator('button[data-ll-more-tab="theater"]');
      await theaterTabBtn.click();

      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'MIRROR_GET_THEATER');
      });

      // Verifies Teatro tab lists actors
      const theaterActors = morePopover.locator('[data-ll-el="theater-actors-list"] .ll-term-item');
      await expect(theaterActors.first()).toContainText('Hamlet');
      await expect(theaterActors.nth(1)).toContainText('Ofelia');

      // Requirement 7: Close ([data-ll-action="close"])
      // sends KARAOKE_STOP, unmounts #liraloud-floating-hud-host, and restores DOM (0 .liraloud-kw spans).
      await closeBtn.click();

      await page.waitForFunction(() => {
        interface Msg {
          tipo?: string;
        }
        const sent = (window as unknown as { __ll_sent?: Msg[] }).__ll_sent ?? [];
        return sent.some((m) => m.tipo === 'KARAOKE_STOP');
      });

      await expect(host).not.toBeAttached();

      const remainingSpans = await page.locator('.liraloud-kw').count();
      expect(remainingSpans).toBe(0);

      const remainingSoloClass = await page.evaluate(() =>
        document.documentElement.classList.contains('liraloud-solo-lectura')
      );
      expect(remainingSoloClass).toBe(false);

      expect(pageErrors).toEqual([]);
    });
  });
});

