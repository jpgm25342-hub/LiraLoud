import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_ATAJOS,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface AudioBridgeWindow {
  initAudioContext?: () => AudioContext | null;
  procesarAudioRaw?: (b64Str: string, paqueteSID?: number) => void;
  cicloConsumoPiper?: () => void;
  loopKaraokeAltaPrecision?: () => void;
  hablarTexto?: (
    texto: string,
    cb?: () => void,
    lista?: unknown[] | null,
    vozForzada?: string | null,
    auto?: boolean
  ) => Promise<void>;
  reproducirSecuencia?: (idx: number, auto?: boolean) => Promise<void>;
  togglePlayPause?: () => void;
  iniciarLectura?: () => Promise<void>;
  pausarLectura?: () => void;
  detenerLectura?: (resetUI?: boolean) => void;
  toggleModoSoloLectura?: (activo: boolean, silencioso?: boolean) => void;
  obtenerTraduccionOptimizada?: (
    texto: string,
    origen: string,
    destino: string,
    motor: string
  ) => Promise<{ texto_traducido?: string }>;
  resolverPalabraKaraoke?: (pAudio: unknown, lista: unknown[], pIdx?: number) => unknown;
  copiarTexto?: () => void;
  limpiarTexto?: (t: string) => string;
  _destruirBienvenida?: () => void;
  cerrarLanzador?: () => void;
  abrirDocumentoDesdeRuta?: (ruta: string) => Promise<void>;
  leyendo?: boolean;
  isPlayingPiper?: boolean;
  modoSoloLecturaActivo?: boolean;
  currentReadingSession?: number;
  lastProcessedSID?: number;
  piperSampleRate?: number;
  partituraActual?: Array<{ w: string; s: number; e: number }> | null;
  activeAudioSources?: unknown[];
  duracionAudioAcumulada?: number;
  oracionActiva?: unknown;
  palabraPausada?: { texto?: string } | null;
  listaPalabrasActuales?: Array<{ texto: string; bbox?: number[] }>;
  ultimoIdxAudio?: number;
  vozPredeterminada?: string;
  vozIntencionUsuario?: string;
  datosPagina?: {
    oraciones?: Array<{ texto: string; rects: number[][]; palabras: Array<{ texto: string; bbox: number[] }> }>;
  } | null;
  pywebview?: { api: Record<string, (...args: unknown[]) => unknown> };
}

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

function crearPaginaAudioMock(): Record<string, unknown> {
  const palabras = [
    { texto: 'Primera', bbox: [40, 80, 120, 110] },
    { texto: 'oración', bbox: [130, 80, 210, 110] },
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
    oraciones: [
      { texto: 'Primera oración', rects: [[40, 80, 210, 110]], palabras },
      { texto: 'Segunda línea', rects: [[40, 130, 190, 160]], palabras: [{ texto: 'Segunda', bbox: [40, 130, 120, 160] }] },
    ],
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

async function prepararAudioKaraoke(page: Page, overrides: EelMockResponseMap = {}): Promise<void> {
  const paginaMock = crearPaginaAudioMock();
  await installEelMock(page, {
    cargar_ajustes_lectura: {
      ...DEFAULT_MOCK_AJUSTES,
      idioma_ui: 'es',
      modo_zen: false,
      modo_privacidad: false,
    },
    cargar_atajos_desde_python: DEFAULT_MOCK_ATAJOS,
    cargar_documento: { ok: true, success: true },
    detectar_si_documento_es_escaneado: { total_paginas: 2, es_escaneado: false, completamente_cacheado: true },
    obtener_vista_rapida_pagina: { imagen: PNG_1X1, ancho_img: 600, alto_img: 800 },
    obtener_pagina_data: paginaMock as EelMockResponseMap['obtener_pagina_data'],
    reaplicar_filtros_desde_snapshot: paginaMock.oraciones as unknown as EelMockResponseMap['reaplicar_filtros_desde_snapshot'],
    iniciar_streaming_hibrido: { ok: true },
    detener_streaming_backend: { ok: true },
    backend_trigger_duck: { ok: true },
    backend_trigger_unduck: { ok: true },
    guardar_progreso_libro: { ok: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(async () => {
    const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
    w._destruirBienvenida?.();
    w.cerrarLanzador?.();
    document.getElementById('lira-bienvenida')?.remove();
    await w.abrirDocumentoDesdeRuta?.('C:/libros/audio_karaoke_v3.pdf');
  });

  await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp).datosPagina))).toBe(true);
}

test.describe('LiraLoud v3 — Motor Audio DSP y Karaoke en TypeScript puro', () => {
  test('index.html sin dspAudio.js ni karaoke.js y símbolos puente globales presentes', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAudioKaraoke(page);

    const estado = await page.evaluate(() => {
      const scripts = Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src') || '');
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      return {
        tieneDspLegacy: scripts.some((s) => s.includes('dspAudio.js')),
        tieneKaraokeLegacy: scripts.some((s) => s.includes('karaoke.js')),
        funciones: {
          initAudioContext: typeof w.initAudioContext === 'function',
          procesarAudioRaw: typeof w.procesarAudioRaw === 'function',
          cicloConsumoPiper: typeof w.cicloConsumoPiper === 'function',
          loopKaraokeAltaPrecision: typeof w.loopKaraokeAltaPrecision === 'function',
          hablarTexto: typeof w.hablarTexto === 'function',
          reproducirSecuencia: typeof w.reproducirSecuencia === 'function',
          togglePlayPause: typeof w.togglePlayPause === 'function',
          iniciarLectura: typeof w.iniciarLectura === 'function',
          pausarLectura: typeof w.pausarLectura === 'function',
          detenerLectura: typeof w.detenerLectura === 'function',
          toggleModoSoloLectura: typeof w.toggleModoSoloLectura === 'function',
          obtenerTraduccionOptimizada: typeof w.obtenerTraduccionOptimizada === 'function',
          resolverPalabraKaraoke: typeof w.resolverPalabraKaraoke === 'function',
          copiarTexto: typeof w.copiarTexto === 'function',
          limpiarTexto: typeof w.limpiarTexto === 'function',
        },
      };
    });

    expect(estado.tieneDspLegacy).toBe(false);
    expect(estado.tieneKaraokeLegacy).toBe(false);
    for (const ok of Object.values(estado.funciones)) {
      expect(ok).toBe(true);
    }
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('ciclo Play -> Pausa -> Reanudar -> Stop, SVG de botón y bloqueo en modoSoloLecturaActivo', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAudioKaraoke(page, { obtener_chunk_audio: null });

    await page.locator('#btn-play').click();
    await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp).leyendo))).toBe(true);
    await expect(page.locator('#btn-play')).toHaveAttribute('title', 'Pausa');
    await expect(page.locator('#btn-play svg path')).toHaveCount(1);

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.some((c) => c.method === 'iniciar_streaming_hibrido');
    }).toBe(true);

    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      w.ultimoIdxAudio = 1;
    });
    await page.locator('#btn-play').click();
    await expect.poll(() => page.evaluate(() => {
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      return { leyendo: Boolean(w.leyendo), pausada: w.palabraPausada?.texto ?? null };
    })).toEqual({ leyendo: false, pausada: 'oración' });
    await expect(page.locator('#btn-play')).toHaveAttribute('title', 'Leer');
    await expect(page.locator('#btn-play svg path')).toHaveCount(1);

    await page.locator('#btn-play').click();
    await expect.poll(() => page.evaluate(() => Boolean(((window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp).leyendo))).toBe(true);

    await expect.poll(async () => {
      const calls = await getEelMockCalls(page);
      return calls.filter((c) => c.method === 'iniciar_streaming_hibrido').length;
    }).toBeGreaterThanOrEqual(2);

    const streamCalls = (await getEelMockCalls(page)).filter((c) => c.method === 'iniciar_streaming_hibrido');
    const textoInicial = String(streamCalls[0]?.args[0] ?? '');
    const textoReanudado = String(streamCalls[streamCalls.length - 1]?.args[0] ?? '');
    expect(textoInicial).toContain('Primera');
    expect(textoReanudado).toContain('oración');
    expect(textoReanudado).not.toContain('Primera');

    await page.locator('#btn-stop').click();
    await expect.poll(() => page.evaluate(() => {
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      return { leyendo: Boolean(w.leyendo), oracion: w.oracionActiva, pausada: w.palabraPausada };
    })).toEqual({ leyendo: false, oracion: null, pausada: null });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp).toggleModoSoloLectura?.(true, true);
    });
    await page.locator('#btn-play').click();
    const leyendoTrasBloqueo = await page.evaluate(() => Boolean(((window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp).leyendo));
    expect(leyendoTrasBloqueo).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('chunks PCM base64 (AudioContext + procesarAudioRaw + cicloConsumoPiper) descartan sid obsoleto', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAudioKaraoke(page);

    const resultado = await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      w.initAudioContext?.();
      w.currentReadingSession = 10;
      w.lastProcessedSID = -1;
      w.duracionAudioAcumulada = 0;

      // 4800 muestras a 24 kHz (~200 ms) para evitar que onended dispare antes de leer fuentesActivas
      const muestras = new Int16Array(4800);
      for (let i = 0; i < muestras.length; i++) muestras[i] = i % 2 === 0 ? 200 : -200;
      const bytes = new Uint8Array(muestras.buffer);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const pcmB64 = btoa(bin);

      w.procesarAudioRaw?.(pcmB64, 5);
      const sidTrasObsoleto = w.lastProcessedSID;

      const paquetes = [
        { t: 'meta', sr: 24000, sid: 10 },
        { t: 'meta', sr: 16000, sid: 9 },
        { t: 'lyrics', sid: 10, data: [{ w: 'Hola', s: 0, e: 0.4 }] },
        { t: 'a', sid: 10, d: pcmB64 },
        { t: 'a', sid: 9, d: pcmB64 },
      ];
      let idx = 0;
      if (w.pywebview?.api) {
        w.pywebview.api.obtener_chunk_audio = async () => (idx < paquetes.length ? paquetes[idx++] : null);
      }

      w.leyendo = true;
      w.isPlayingPiper = true;
      for (let i = 0; i < 5; i++) {
        w.cicloConsumoPiper?.();
        await new Promise((r) => setTimeout(r, 10));
      }

      const antesStop = {
        sidTrasObsoleto,
        piperSampleRate: w.piperSampleRate,
        partituraLen: w.partituraActual?.length ?? 0,
        lastProcessedSID: w.lastProcessedSID,
        fuentesActivas: w.activeAudioSources?.length ?? 0,
      };
      w.detenerLectura?.(true);
      return {
        ...antesStop,
        fuentesTrasStop: w.activeAudioSources?.length ?? -1,
        partituraTrasStop: w.partituraActual,
      };
    });

    expect(resultado.sidTrasObsoleto).toBe(-1);
    expect(resultado.piperSampleRate).toBe(24000);
    expect(resultado.partituraLen).toBe(1);
    expect(resultado.lastProcessedSID).toBe(10);
    expect(resultado.fuentesActivas).toBe(1);
    expect(resultado.fuentesTrasStop).toBe(0);
    expect(resultado.partituraTrasStop).toBeNull();
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('privacidad estricta fuerza voz local segura en hablarTexto y motor offline en obtenerTraduccionOptimizada', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAudioKaraoke(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_zen: false,
        modo_privacidad: true,
      },
      traducir_texto_backend: { texto_traducido: 'Texto traducido offline' },
    });

    const trad = await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: AudioBridgeWindow }).__liraApp;
      const sel = document.getElementById('selector-voz-live') as HTMLSelectElement | null;
      if (sel) {
        sel.innerHTML = '';
        const optOnline = document.createElement('option');
        optOnline.value = 'es-MX-DaliaNeural';
        optOnline.text = 'Dalia Online';
        const optLocal = document.createElement('option');
        optLocal.value = 'Local-es_ES-davefx-medium';
        optLocal.text = 'DaveFX Local';
        sel.append(optOnline, optLocal);
        sel.value = 'es-MX-DaliaNeural';
      }
      w.vozPredeterminada = 'es-MX-DaliaNeural';
      w.vozIntencionUsuario = 'es-MX-DaliaNeural';
      await w.hablarTexto?.('Prueba con privacidad estricta');
      await new Promise((r) => setTimeout(r, 90));
      return w.obtenerTraduccionOptimizada?.('Hello world', 'en', 'es', 'online');
    });

    expect(trad?.texto_traducido).toBe('Texto traducido offline');
    const calls = await getEelMockCalls(page);
    const streamCall = calls.find((c) => c.method === 'iniciar_streaming_hibrido');
    expect(streamCall?.args[1]).toBe('Local-es_ES-davefx-medium');

    const tradCall = calls.find((c) => c.method === 'traducir_texto_backend');
    expect(tradCall?.args[3]).toBe('offline');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
