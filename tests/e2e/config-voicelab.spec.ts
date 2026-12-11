import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface TestVoiceLabBridge {
  abrirConfiguracionEnTab?: (tabId: string) => void;
  __voiceLabTrackStopped?: boolean;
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
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

function crearWavMinimoBuffer(): Buffer {
  const buf = Buffer.alloc(46);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(38, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(24000, 24);
  buf.writeUInt32LE(48000, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(2, 40);
  buf.writeInt16LE(0, 44);
  return buf;
}

async function prepararAppVoiceLab(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_privacidad: false,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestVoiceLabBridge }).__liraApp;
    win.abrirConfiguracionEnTab?.('tab-karaoke');
  });

  await expect(page.locator('#modalConfig')).toBeVisible();
  await expect(page.locator('#tab-karaoke')).toBeVisible();
}

async function instalarMocksAudioYMicrofono(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as {
      __voiceLabTrackStopped?: boolean;
      MediaRecorder: unknown;
      AudioContext: unknown;
      webkitAudioContext: unknown;
    };
    win.__voiceLabTrackStopped = false;

    class MockMediaRecorder {
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((ev: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      static isTypeSupported(mime: string) {
        return mime === 'audio/webm';
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        const blob = new Blob(['mock-audio'], { type: 'audio/webm' });
        this.ondataavailable?.({ data: blob });
        this.onstop?.();
      }
    }

    class MockAudioContext {
      state = 'running';
      destination = {};
      resume() { return Promise.resolve(); }
      close() { this.state = 'closed'; return Promise.resolve(); }
      createBiquadFilter() {
        return { type: 'peaking', frequency: { value: 0 }, gain: { value: 0 }, Q: { value: 1 }, connect: () => undefined };
      }
      createBuffer(_ch: number, len: number, sr: number) {
        const data = new Float32Array(len);
        return { sampleRate: sr, numberOfChannels: 1, length: len, getChannelData: () => data };
      }
      createBufferSource() {
        return { buffer: null, connect: () => undefined, start: () => undefined, stop: () => undefined };
      }
      decodeAudioData() {
        const data = new Float32Array(8);
        return Promise.resolve({ sampleRate: 24000, numberOfChannels: 1, length: 8, getChannelData: () => data });
      }
    }

    win.MediaRecorder = MockMediaRecorder;
    win.AudioContext = MockAudioContext;
    win.webkitAudioContext = MockAudioContext;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => Promise.resolve({
          getTracks: () => [{ stop: () => { win.__voiceLabTrackStopped = true; } }],
        }),
      },
    });
  });
}

test.describe('LiraLoud v3 — Config Voice Lab Kokoro y Clonación Pocket', () => {
  test('monta Preact con IDs únicos, calcula Matiz C y Balance, y persiste preservando modo_privacidad', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppVoiceLab(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
      },
    });

    await expect(page.locator('[data-v3-voicelab="true"]')).toBeVisible();
    await expect(page.locator('[data-v3-pocket-clone="true"]')).toBeVisible();

    const idsUnicos = [
      '#sec-kokoro-voice-lab',
      '#sec-pocket-voice-clone',
      '#sel-kokoro-blend-voza',
      '#sel-kokoro-blend-vozb',
      '#sel-kokoro-blend-vozc',
      '#rng-kokoro-blend-pesoc',
      '#rng-kokoro-blend-ratio',
      '#btn-probar-kokoro-blend',
      '#btn-guardar-kokoro-blend',
      '#txt-pocket-clone-nombre',
      '#file-pocket-clone-audio',
      '#btn-grabar-clon-pocket',
    ];
    for (const sel of idsUnicos) {
      await expect(page.locator(sel)).toHaveCount(1);
    }

    await page.locator('#sel-kokoro-blend-vozc').selectOption('am_fenrir');
    await page.locator('#rng-kokoro-blend-pesoc').fill('20');
    await page.locator('#rng-kokoro-blend-ratio').fill('50');

    await expect(page.locator('#lbl-kokoro-blend-pesoc-txt')).toHaveText('20%');
    await expect(page.locator('#lbl-kokoro-blend-ratio-txt')).toHaveText('40% A / 40% B / 20% C');

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        const saves = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
        const ultimo = saves[saves.length - 1]?.args[0] as Record<string, unknown> | undefined;
        return ultimo?.kokoro_blend_ratio === 50 && ultimo?.kokoro_blend_pesoc === 20;
      })
      .toBe(true);

    const calls = await getEelMockCalls(page);
    const saves = calls.filter((c) => c.method === 'guardar_ajustes_lectura');
    const ultimo = saves[saves.length - 1]?.args[0] as Record<string, unknown>;
    expect(ultimo.kokoro_blend_vozc).toBe('am_fenrir');
    expect(ultimo.kokoro_blend_pesoc).toBe(20);
    expect(ultimo.kokoro_blend_ratio).toBe(50);
    expect(ultimo.modo_privacidad).toBe(true);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('lista Kokoro escapa XSS, prueba muestra, guarda mezcla con pesos numéricos y elimina tras confirmar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await instalarMocksAudioYMicrofono(page);
    await prepararAppVoiceLab(page, {
      cargar_kokoro_blends: [
        {
          id: 'blend_xss',
          nombre: '<img src=x onerror=alert(1)>',
          nombre_simple: '<img src=x onerror=alert(1)>',
          voice_key: 'ef_dora:0.70+af_bella:0.30',
          espeak_voice: 'es-419',
          perfil_eq: 'estudio',
        },
      ],
      probar_muestra_kokoro_blend: { exito: true, pcm_b64: 'AAAAAAAA', sr: 24000 },
      guardar_nueva_mezcla_kokoro: { exito: true, blend: { id: 'blend_new' } },
      eliminar_mezcla_kokoro: { exito: true },
    });

    const lista = page.locator('#lista-mezclas-kokoro-items');
    await expect(lista.locator('img')).toHaveCount(0);
    await expect(lista).toContainText('<img src=x onerror=alert(1)>');

    await page.locator('#btn-probar-kokoro-blend').click();
    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'probar_muestra_kokoro_blend'))
      .toBe(true);

    await page.locator('#txt-kokoro-blend-nombre').fill('Voz Prueba');
    await page.locator('#btn-guardar-kokoro-blend').click();
    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'guardar_nueva_mezcla_kokoro'))
      .toBe(true);

    const saveCall = (await getEelMockCalls(page)).find((c) => c.method === 'guardar_nueva_mezcla_kokoro');
    expect(saveCall?.args[0]).toBe('Voz Prueba');
    expect(typeof saveCall?.args[2]).toBe('number');
    expect(typeof saveCall?.args[4]).toBe('number');
    expect(typeof saveCall?.args[8]).toBe('number');

    await lista.locator('.btn-voz-item-delete').first().click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();

    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'eliminar_mezcla_kokoro'))
      .toBe(true);
    const delCall = (await getEelMockCalls(page)).find((c) => c.method === 'eliminar_mezcla_kokoro');
    expect(delCall?.args[0]).toBe('blend_xss');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Kokoro sube WAV válido y graba audio por micrófono liberando pistas tras 2.2s', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await instalarMocksAudioYMicrofono(page);
    await prepararAppVoiceLab(page, {
      crear_voz_desde_muestra: { exito: true, blend: { id: 'blend_wav' } },
    });

    await page.locator('#txt-kokoro-blend-nombre').fill('Voz WAV');
    await page.locator('#file-kokoro-muestra-audio').setInputFiles({
      name: 'muestra.wav',
      mimeType: 'audio/wav',
      buffer: crearWavMinimoBuffer(),
    });

    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'crear_voz_desde_muestra'))
      .toBe(true);

    await page.locator('#txt-kokoro-blend-nombre').fill('Voz Grabada Mic');
    await page.locator('#btn-grabar-muestra-audio').click();

    await expect(page.locator('#lbl-btn-grabar-audio')).toHaveText('Detener');
    await expect(page.locator('#lbl-tiempo-grabacion')).toBeVisible();

    await page.waitForTimeout(2200);
    await page.locator('#btn-grabar-muestra-audio').click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'crear_voz_desde_muestra' && c.args[2] === 'grabacion.wav');
      })
      .toBe(true);

    const trackStopped = await page.evaluate(
      () => Boolean((window as unknown as TestVoiceLabBridge).__voiceLabTrackStopped)
    );
    expect(trackStopped).toBe(true);
    await expect(page.locator('#lbl-btn-grabar-audio')).toHaveText('Grabar Voz', { timeout: 5000 });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Pocket Clone escapa XSS, prueba clon, sube WAV y elimina clon tras confirmar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await instalarMocksAudioYMicrofono(page);
    await prepararAppVoiceLab(page, {
      listar_clones_pocket: [
        {
          id: 'clon_xss',
          nombre: '<script>alert(1)</script>',
          nombre_simple: '<script>alert(1)</script>',
        },
      ],
      probar_muestra_clon_pocket: { exito: true, pcm_b64: 'AAAAAAAA', sr: 24000 },
      clonar_voz_pocket: { exito: true, clon: { id: 'clon_new' } },
      eliminar_clon_pocket: { exito: true },
    });

    const lista = page.locator('#lista-clones-pocket-items');
    await expect(lista.locator('script')).toHaveCount(0);
    await expect(lista).toContainText('<script>alert(1)</script>');

    await lista.locator('.btn-voz-item-test').first().click();
    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'probar_muestra_clon_pocket'))
      .toBe(true);

    await page.locator('#txt-pocket-clone-nombre').fill('Mi Clon WAV');
    await page.locator('#file-pocket-clone-audio').setInputFiles({
      name: 'clon.wav',
      mimeType: 'audio/wav',
      buffer: crearWavMinimoBuffer(),
    });

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some(
          (c) => c.method === 'clonar_voz_pocket' && c.args[0] === 'Mi Clon WAV' && c.args[3] === 'spanish'
        );
      })
      .toBe(true);

    await lista.locator('.btn-voz-item-delete').first().click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.locator('#lira-dlg-ok').click();

    await expect
      .poll(async () => (await getEelMockCalls(page)).some((c) => c.method === 'eliminar_clon_pocket'))
      .toBe(true);
    const delCall = (await getEelMockCalls(page)).find((c) => c.method === 'eliminar_clon_pocket');
    expect(delCall?.args[0]).toBe('clon_xss');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
