import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface EscenaManifest {
  indice: number;
  bbox_norm: [number, number, number, number];
  tiene_texto: boolean;
  textos: string[];
  texto: string;
  espera_silencio_ms: number;
}

interface FormatoManifest {
  formato: 'manga' | 'manhwa' | 'comic';
  direccion: 'rtl' | 'ltr';
  seed?: number;
  archivo_pdf: string;
  num_pagina: number;
  imagen: string;
  ancho: number;
  alto: number;
  escenas: EscenaManifest[];
}

interface ManifestData {
  seed: number;
  formatos: FormatoManifest[];
}

const CAPTURAS_DIR = path.resolve(process.cwd(), 'lira_capturas', 'secuencia_vinietas');
const MANIFEST_PATH = path.join(CAPTURAS_DIR, 'manifest_random_3_formatos.json');
const REPORTE_PATH = path.join(CAPTURAS_DIR, 'reporte_e2e_captura.json');

function buildFallbackManifest(): ManifestData {
  const png1x1 =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';
  return {
    seed: 0,
    formatos: [
      {
        formato: 'manga',
        direccion: 'rtl',
        archivo_pdf: 'fallback_manga.pdf',
        num_pagina: 2,
        imagen: png1x1,
        ancho: 800,
        alto: 1200,
        escenas: [
          {
            indice: 0,
            bbox_norm: [0.5, 0.05, 0.95, 0.45],
            tiene_texto: true,
            textos: ['¡Hola desde Manga!'],
            texto: '¡Hola desde Manga!',
            espera_silencio_ms: 0,
          },
          {
            indice: 1,
            bbox_norm: [0.05, 0.5, 0.95, 0.95],
            tiene_texto: false,
            textos: [],
            texto: '',
            espera_silencio_ms: 3200,
          },
        ],
      },
      {
        formato: 'manhwa',
        direccion: 'ltr',
        archivo_pdf: 'fallback_manhwa.pdf',
        num_pagina: 2,
        imagen: png1x1,
        ancho: 800,
        alto: 1200,
        escenas: [
          {
            indice: 0,
            bbox_norm: [0.05, 0.05, 0.95, 0.45],
            tiene_texto: true,
            textos: ['¡Hola desde Manhwa!'],
            texto: '¡Hola desde Manhwa!',
            espera_silencio_ms: 0,
          },
          {
            indice: 1,
            bbox_norm: [0.05, 0.5, 0.95, 0.95],
            tiene_texto: false,
            textos: [],
            texto: '',
            espera_silencio_ms: 3200,
          },
        ],
      },
      {
        formato: 'comic',
        direccion: 'ltr',
        archivo_pdf: 'fallback_comic.pdf',
        num_pagina: 2,
        imagen: png1x1,
        ancho: 800,
        alto: 1200,
        escenas: [
          {
            indice: 0,
            bbox_norm: [0.05, 0.05, 0.48, 0.45],
            tiene_texto: true,
            textos: ['¡Hola desde Cómic!'],
            texto: '¡Hola desde Cómic!',
            espera_silencio_ms: 0,
          },
          {
            indice: 1,
            bbox_norm: [0.52, 0.05, 0.95, 0.45],
            tiene_texto: false,
            textos: [],
            texto: '',
            espera_silencio_ms: 3200,
          },
        ],
      },
    ],
  };
}

function loadManifest(): ManifestData {
  if (fs.existsSync(MANIFEST_PATH)) {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8')) as ManifestData;
  }
  return buildFallbackManifest();
}

async function prepararApp(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
      tema_oscuro: false,
      mostrarKofi: true,
      modo_zen: false,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
}

test.describe('Secuencia de Viñetas (Manga, Manhwa y Cómic)', () => {
  test.setTimeout(120_000);

  test('S1 — Botón Reproducir secuencia a la izquierda de Ko-fi y en su lugar cuando Ko-fi está desactivado', async ({
    page,
  }) => {
    await prepararApp(page);

    const btnSec = page.locator('#btn-reproducir-secuencia');
    const btnDir = page.locator('#btn-direccion-comic');
    const btnSolo = page.locator('#btn-solo-lectura');
    const btnKofi = page.locator('#btn-kofi-global');

    // Modo por defecto: libro -> #btn-reproducir-secuencia y #btn-direccion-comic ocultos
    await expect(btnSec).toBeHidden();
    await expect(btnDir).toBeHidden();

    // Cambiar a sin_lectura -> siguen ocultos
    await btnSolo.click();
    await page.locator('#modo-lectura-popover .modo-lectura-opcion[data-modo="sin_lectura"]').click();
    await expect(btnSec).toBeHidden();
    await expect(btnDir).toBeHidden();

    // Cambiar a comic -> ambos visibles
    await btnSolo.click();
    await page.locator('#modo-lectura-popover .modo-lectura-opcion[data-modo="comic"]').click();
    await expect(btnDir).toBeVisible();
    await expect(btnSec).toBeVisible();
    await expect(btnKofi).toBeVisible();

    const secBox = await btnSec.boundingBox();
    const kofiBox = await btnKofi.boundingBox();
    expect(secBox).not.toBeNull();
    expect(kofiBox).not.toBeNull();
    expect(secBox!.x + secBox!.width).toBeLessThanOrEqual(kofiBox!.x + 2);
    expect(Math.abs(secBox!.y - kofiBox!.y)).toBeLessThanOrEqual(8);

    // Desactivar Ko-fi en Config -> #btn-reproducir-secuencia ocupa el lugar de Ko-fi
    await page.evaluate(() => {
      const win = window as unknown as {
        __liraApp?: { abrirConfiguracionEnTab?: (tab: string) => void };
      };
      win.__liraApp?.abrirConfiguracionEnTab?.('tab-estilo');
    });
    await expect(page.locator('#tab-estilo')).toBeVisible();
    await page.locator('#chk-kofi').uncheck();
    await expect(btnKofi).toBeHidden();
    await expect(btnSec).toBeVisible();

    const secBoxSinKofi = await btnSec.boundingBox();
    expect(secBoxSinKofi).not.toBeNull();
    expect(secBoxSinKofi!.x).toBeGreaterThanOrEqual(secBox!.x);

    // Reactivar Ko-fi y probar modo minimalista (body.modo-minimalista)
    await page.locator('#chk-kofi').check();
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.body.classList.add('modo-minimalista'));

    const zenSecConKofi = await btnSec.boundingBox();
    const zenKofi = await btnKofi.boundingBox();
    expect(zenSecConKofi).not.toBeNull();
    expect(zenKofi).not.toBeNull();
    expect(zenSecConKofi!.x + zenSecConKofi!.width).toBeLessThanOrEqual(zenKofi!.x + 4);

    await page.evaluate(() => {
      const kofi = document.getElementById('btn-kofi-global');
      if (kofi) kofi.classList.add('hidden-kofi');
    });
    const zenSecSinKofi = await btnSec.boundingBox();
    expect(zenSecSinKofi).not.toBeNull();
    expect(Math.abs(zenSecSinKofi!.x + zenSecSinKofi!.width - (zenKofi!.x + zenKofi!.width))).toBeLessThanOrEqual(6);
  });

  test('S2-S6 — Reproducir secuencia captura todas las escenas, audio seguido y espera 3-5s en Manga, Manhwa y Cómic aleatorios', async ({
    page,
  }) => {
    fs.mkdirSync(CAPTURAS_DIR, { recursive: true });
    const manifest = loadManifest();
    const reporteFormatos: Array<Record<string, unknown>> = [];

    for (const fmtData of manifest.formatos) {
      await prepararApp(page, {
        obtener_escenas_vinietas_pagina: {
          ok: true,
          escenas: fmtData.escenas as unknown as never[],
          direccion: fmtData.direccion,
          imagen: fmtData.imagen,
        },
        iniciar_streaming_hibrido: { ok: true, id_sesion: 1 },
        obtener_chunk_audio: { t: 'fin' },
      });

      // Control determinista de fin de segmento TTS en el mock: cada segmento de voz espera
      // a que Playwright valide y capture la escena actual antes de emitir { t: 'fin' }.
      // Las escenas sin texto NO usan este gate: corren su temporizador real de 3000-5000ms.
      await page.evaluate(() => {
        const w = window as unknown as {
          eel?: Record<string, (...args: unknown[]) => () => Promise<unknown>>;
          __speechSeq?: number;
          __speechAllowedFinUpTo?: number;
        };
        if (!w.eel) return;
        w.__speechSeq = 0;
        w.__speechAllowedFinUpTo = 0;
        let metaSentFor = 0;
        let finSentFor = 0;
        const origStart = w.eel.iniciar_streaming_hibrido;
        w.eel.iniciar_streaming_hibrido = (...args: unknown[]) => {
          w.__speechSeq = (w.__speechSeq ?? 0) + 1;
          return origStart
            ? origStart(...args)
            : () => Promise.resolve({ ok: true, id_sesion: w.__speechSeq });
        };
        w.eel.obtener_chunk_audio = () => () => {
          const seq = w.__speechSeq ?? 0;
          if (seq === 0) return Promise.resolve(null);
          if (metaSentFor !== seq) {
            metaSentFor = seq;
            return Promise.resolve({ t: 'meta', sr: 22050 });
          }
          if (seq <= (w.__speechAllowedFinUpTo ?? 0) && finSentFor !== seq) {
            finSentFor = seq;
            return Promise.resolve({ t: 'fin' });
          }
          return Promise.resolve(null);
        };
      });

      // Pintar la página real en el canvas #lienzo-pdf para que el visor recorte desde ella
      await page.evaluate(async (imgDataUrl: string) => {
        const canvas = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
        if (!canvas) return;
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = imgDataUrl;
        });
        canvas.width = img.naturalWidth || 800;
        canvas.height = img.naturalHeight || 1200;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      }, fmtData.imagen);

      // Cambiar a modo comic antes de pulsar #btn-reproducir-secuencia
      await page.locator('#btn-solo-lectura').click();
      await page.locator('#modo-lectura-popover .modo-lectura-opcion[data-modo="comic"]').click();
      await expect(page.locator('#btn-reproducir-secuencia')).toBeVisible();

      await page.locator('#btn-reproducir-secuencia').click();

      const overlay = page.locator('#secuencia-vinietas-overlay');
      await expect(overlay).toBeVisible({ timeout: 10_000 });

      const escenasObservadas: Array<Record<string, unknown>> = [];
      const viewport = page.viewportSize() ?? { width: 1280, height: 720 };

      let totalSegmentosLiberados = 0;

      for (let idx = 0; idx < fmtData.escenas.length; idx++) {
        const esperada = fmtData.escenas[idx];
        await expect(overlay).toHaveAttribute('data-escena', String(idx), {
          timeout: 10_000,
        });
        const tSceneEntered = Date.now();

        const imgLoc = page.locator('#secuencia-vinietas-img');
        await expect(imgLoc).toBeVisible();
        const naturalDims = await imgLoc.evaluate((el) => ({
          w: (el as HTMLImageElement).naturalWidth,
          h: (el as HTMLImageElement).naturalHeight,
        }));
        expect(naturalDims.w).toBeGreaterThan(0);
        expect(naturalDims.h).toBeGreaterThan(0);

        const box = await imgLoc.boundingBox();
        expect(box).not.toBeNull();
        const ratio = Math.max(box!.width / viewport.width, box!.height / viewport.height);
        expect(ratio).toBeGreaterThanOrEqual(0.55);
        expect(naturalDims.w).toBeGreaterThanOrEqual(Math.floor(box!.width * 0.92));
        expect(naturalDims.h).toBeGreaterThanOrEqual(Math.floor(box!.height * 0.92));

        const screenshotPath = path.join(CAPTURAS_DIR, `${fmtData.formato}_escena_${idx}.png`);
        await overlay.screenshot({ path: screenshotPath });

        if (esperada.tiene_texto) {
          const textoLoc = page.locator('#secuencia-vinietas-texto');
          await expect(textoLoc).toBeVisible();
          await expect(textoLoc).toContainText(esperada.texto);

          const numSegs = esperada.textos.filter((t) => t.trim().length > 0).length;
          // Esperar a que arranque el primer segmento de voz de esta escena y liberar todos los segmentos en secuencia
          for (let s = 0; s < numSegs; s++) {
            const targetSeq = totalSegmentosLiberados + 1;
            await page.waitForFunction(
              (expected) =>
                ((window as unknown as { __speechSeq?: number }).__speechSeq ?? 0) >= expected,
              targetSeq,
              { timeout: 5_000 }
            );
            totalSegmentosLiberados = targetSeq;
            await page.evaluate((allowUpTo) => {
              (window as unknown as { __speechAllowedFinUpTo?: number }).__speechAllowedFinUpTo =
                allowUpTo;
            }, totalSegmentosLiberados);
          }

          escenasObservadas.push({
            indice: idx,
            tiene_texto: true,
            segmentos_audio: numSegs,
            screenshot: path.basename(screenshotPath),
          });
        } else {
          await expect(page.locator('#secuencia-vinietas-texto')).toHaveCount(0);
          const esperaAttr = Number(await overlay.getAttribute('data-espera-silencio-ms'));
          expect(esperaAttr).toBeGreaterThanOrEqual(3000);
          expect(esperaAttr).toBeLessThanOrEqual(5000);

          if (idx + 1 < fmtData.escenas.length) {
            await expect(overlay).toHaveAttribute('data-escena', String(idx + 1), {
              timeout: 8_000,
            });
          } else {
            await expect(overlay).toHaveAttribute('data-estado', 'fin', { timeout: 8_000 });
          }
          const elapsedMs = Date.now() - tSceneEntered;
          expect(elapsedMs).toBeGreaterThanOrEqual(2850);
          expect(elapsedMs).toBeLessThanOrEqual(6000);

          escenasObservadas.push({
            indice: idx,
            tiene_texto: false,
            espera_silencio_ms: esperaAttr,
            elapsed_ms: elapsedMs,
            screenshot: path.basename(screenshotPath),
          });
        }
      }

      const calls = await getEelMockCalls(page);
      const escalaCalls = calls.filter((c) => c.method === 'obtener_imagen_vinieta_escalada');
      expect(escalaCalls.length).toBeGreaterThanOrEqual(fmtData.escenas.length);
      const audioCalls = calls.filter((c) => c.method === 'iniciar_streaming_hibrido');
      const expectedSpokenSegments = fmtData.escenas
        .filter((e) => e.tiene_texto)
        .flatMap((e) => e.textos.filter((t) => t.trim().length > 0));

      expect(audioCalls.length).toBe(expectedSpokenSegments.length);
      expect(escenasObservadas.length).toBe(fmtData.escenas.length);

      reporteFormatos.push({
        formato: fmtData.formato,
        direccion: fmtData.direccion,
        archivo_pdf: fmtData.archivo_pdf,
        num_pagina: fmtData.num_pagina,
        total_escenas: fmtData.escenas.length,
        audio_calls: audioCalls.length,
        escenas: escenasObservadas,
      });
    }

    fs.writeFileSync(
      REPORTE_PATH,
      JSON.stringify({ seed: manifest.seed, formatos: reporteFormatos }, null, 2),
      'utf-8'
    );
    expect(fs.existsSync(REPORTE_PATH)).toBe(true);
  });

  test('S2 (Traducción) + S4 (CSS tokens) — Traduce diálogos cuando traducción está activa y usa solo variables CSS', async ({
    page,
  }) => {
    const cssPath = path.resolve(process.cwd(), 'web/css/04-funciones/secuencia-vinietas.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');
    expect(cssContent).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(cssContent).not.toMatch(/\brgba?\s*\(/i);
    expect(cssContent).toContain('var(--ui-');

    const manifest = buildFallbackManifest();
    const fmtData = manifest.formatos[0];

    await prepararApp(page, {
      obtener_escenas_vinietas_pagina: {
        ok: true,
        escenas: fmtData.escenas as unknown as never[],
        direccion: fmtData.direccion,
        imagen: fmtData.imagen,
      },
      traducir_texto: { ok: true, texto_traducido: 'Texto traducido de prueba' },
      iniciar_streaming_hibrido: { ok: true, id_sesion: 1 },
      obtener_chunk_audio: { t: 'fin' },
    });

    // Activar modo traducción en el DOM y asegurar mock de traducir_texto en window.eel
    await page.evaluate(() => {
      let chk = document.getElementById('chk-traduccion-activa') as HTMLInputElement | null;
      if (!chk) {
        chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.id = 'chk-traduccion-activa';
        document.body.appendChild(chk);
      }
      chk.checked = true;
      const w = window as unknown as {
        eel?: Record<string, (...args: unknown[]) => () => Promise<unknown>>;
        __eelMockCalls?: Array<{ method: string; args: unknown[] }>;
      };
      if (w.eel) {
        w.eel.traducir_texto_backend = (...args: unknown[]) => {
          w.__eelMockCalls?.push({ method: 'traducir_texto_backend', args });
          return () => Promise.resolve({ ok: true, texto_traducido: 'Texto traducido de prueba' });
        };
      }
    });

    // Cambiar a modo comic
    await page.locator('#btn-solo-lectura').click();
    await page.locator('#modo-lectura-popover .modo-lectura-opcion[data-modo="comic"]').click();
    await expect(page.locator('#btn-reproducir-secuencia')).toBeVisible();

    await page.locator('#btn-reproducir-secuencia').click();

    const overlay = page.locator('#secuencia-vinietas-overlay');
    await expect(overlay).toBeVisible({ timeout: 10_000 });
    await expect(overlay).toHaveAttribute('data-escena', '0', { timeout: 10_000 });

    const textoLoc = page.locator('#secuencia-vinietas-texto');
    await expect(textoLoc).toBeVisible();
    await expect(textoLoc).toContainText('Texto traducido de prueba');

    // Escena silenciosa siguiente: sin texto y espera 3000-5000ms
    await expect(overlay).toHaveAttribute('data-escena', '1', { timeout: 10_000 });
    await expect(page.locator('#secuencia-vinietas-texto')).toHaveCount(0);
    const esperaAttr = Number(await overlay.getAttribute('data-espera-silencio-ms'));
    expect(esperaAttr).toBeGreaterThanOrEqual(3000);
    expect(esperaAttr).toBeLessThanOrEqual(5000);

    const calls = await getEelMockCalls(page);
    const tradCalls = calls.filter((c) => c.method === 'traducir_texto_backend');
    const audioCalls = calls.filter((c) => c.method === 'iniciar_streaming_hibrido');
    expect(tradCalls.length).toBe(1);
    expect(audioCalls.length).toBe(1);
    expect(JSON.stringify(audioCalls[0].args)).toContain('Texto traducido de prueba');
  });
});
