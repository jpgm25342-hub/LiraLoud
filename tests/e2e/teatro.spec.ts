import { expect, test, type Page } from '@playwright/test';
import {
  DEFAULT_MOCK_AJUSTES,
  DEFAULT_MOCK_TEATRO,
  getEelMockCalls,
  installEelMock,
  type EelMockResponseMap,
} from './mocks/eelMock';

interface LibroTeatroMockSnapshot {
  rutaDoc: string;
  obra: string | null;
  intervenciones: Array<{
    id: string;
    pagina: number;
    indiceOracion: number;
    personaje: string;
    texto: string;
    motor: string;
    voz: string;
  }>;
  personajes: Record<string, { personaje: string; voz: string; motor: string; on: boolean }>;
}

interface TestTeatroWindowBridge {
  abrirTeatro?: () => Promise<void>;
  cerrarTeatro?: () => void;
  compilarLibroTeatroPagina?: (
    numPagina: number,
    oracionesPag?: Array<{ texto: string }> | null
  ) => LibroTeatroMockSnapshot;
  sincronizarVocesLibroTeatro?: () => void;
  obtenerIntervencionesLibroTeatro?: (
    pagIni?: number | null,
    pagFin?: number | null
  ) => LibroTeatroMockSnapshot['intervenciones'];
  reiniciarLibroTeatro?: (rutaDoc?: string) => void;
  seleccionarObraTeatro?: (nombre: string) => void;
  crearObraTeatro?: () => Promise<void>;
  eliminarObraTeatro?: (nombre: string) => Promise<void>;
  agregarActor?: () => Promise<void>;
  toggleActorIndividual?: (personaje: string, estado: boolean) => Promise<void>;
  borrarActor?: (personaje: string) => Promise<void>;
  reordenarActoresTeatro?: (origen: string, destino: string, antes: boolean) => void;
  filtrarVocesTeatroClon?: () => void;
  mostrarAvisoModoTeatro?: () => void;
  prepararEdicionActor?: (personaje: string) => void;
  dbTeatro?: Record<string, { active: boolean; actors: Record<string, { voz: string; on: boolean }> }>;
  obraActualTeatro?: string | null;
  libroTeatro?: LibroTeatroMockSnapshot;
  rutaPDFActual?: string;
  liraConfirm?: (msg: string, tipo?: string) => Promise<boolean>;
  liraAlert?: (msg: string, tipo?: string) => Promise<void>;
}

function attachErrorListeners(page: Page): {
  consoleErrors: string[];
  pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

async function prepararAppTeatro(
  page: Page,
  overrides: EelMockResponseMap = {}
): Promise<void> {
  await installEelMock(page, {
    cargar_diccionario_teatro: DEFAULT_MOCK_TEATRO,
    cargar_reglas_libro: {
      diccionario: {},
      teatro: { active: true, actors: {} },
    },
    guardar_diccionario_teatro: { ok: true },
    guardar_reglas_libro: { ok: true },
    ...overrides,
  });

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, {
    timeout: 15_000,
  });

  await page.evaluate(() => {
    const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
    win.rutaPDFActual = 'C:/docs/DonQuijote.pdf';
    win.liraAlert = async () => {};
    win.liraConfirm = async () => true;
  });
}

test.describe('LiraLoud v3 — Teatro · Subcomponente 2 (Motor + Store)', () => {
  test('motor libroTeatro compila intervenciones, detecta personajes normalizados y motores de voz', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppTeatro(page, {
      cargar_diccionario_teatro: {
        DonQuijote: {
          active: true,
          actors: {
            'María:': { voz: 'Local-kokoro-es-maria', on: true },
            'Sancho:': { voz: 'Local-pocket-es-sancho', on: true },
            'Quijote:': { voz: 'Local-es_ES-davefx-medium', on: true },
            'Narrador:': { voz: 'es-MX-DaliaNeural', on: true },
          },
        },
      },
    });

    const resultado = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      win.seleccionarObraTeatro?.('DonQuijote');
      win.compilarLibroTeatroPagina?.(1, [
        { texto: 'MARIA: ¡Buenos días tengan ustedes!' },
        { texto: 'Sancho: ¿Adónde vamos, señor?' },
        { texto: 'QUIJOTE: A buscar aventuras.' },
        { texto: 'Caminaron juntos toda la tarde.' },
      ]);
      win.compilarLibroTeatroPagina?.(2, [
        { texto: 'Narrador: Y cayó la noche.' },
      ]);
      const rangoPag1 = win.obtenerIntervencionesLibroTeatro?.(1, 1) ?? [];
      const totalAntes = win.obtenerIntervencionesLibroTeatro?.() ?? [];

      if (win.dbTeatro?.DonQuijote?.actors['Sancho:']) {
        win.dbTeatro.DonQuijote.actors['Sancho:'].voz = 'Local-es_MX-claude.onnx';
      }
      win.sincronizarVocesLibroTeatro?.();
      const trasSync = win.obtenerIntervencionesLibroTeatro?.(1, 1) ?? [];

      win.reiniciarLibroTeatro?.('C:/docs/OtroLibro.pdf');
      const trasReset = win.obtenerIntervencionesLibroTeatro?.() ?? [];

      return { rangoPag1, totalAntes, trasSync, trasReset };
    });

    expect(resultado.rangoPag1).toHaveLength(4);
    expect(resultado.totalAntes).toHaveLength(5);
    expect(resultado.rangoPag1[0].personaje).toBe('María:');
    expect(resultado.rangoPag1[0].motor).toBe('kokoro');
    expect(resultado.rangoPag1[1].motor).toBe('pocket');
    expect(resultado.rangoPag1[2].motor).toBe('piper');
    expect(resultado.trasSync[1].motor).toBe('piper');
    expect(resultado.trasReset).toHaveLength(0);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona obras y Este Libro: excluye Este Libro de guardar_diccionario_teatro y persiste obra_actual sin sobrescribir ajustes', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppTeatro(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
        zoomPDF: 135,
      },
      cargar_reglas_libro: {
        diccionario: {},
        teatro: {
          active: true,
          actors: { 'Prologo:': { voz: 'es-MX-DaliaNeural', on: true } },
        },
      },
    });

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      await win.abrirTeatro?.();
    });
    await expect(page.locator('#modal-teatro')).toBeVisible();
    await expect(page.locator('#lista-obras-teatro')).toContainText('Este Libro');

    await page.locator('#input-nueva-obra').fill('Hamlet');
    await page.locator('.btn-add-obra').click();

    await expect
      .poll(async () => {
        const calls = await getEelMockCalls(page);
        return calls.some((c) => c.method === 'guardar_diccionario_teatro');
      })
      .toBe(true);

    const obraActiva = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      return win.obraActualTeatro;
    });
    expect(obraActiva).toBe('Hamlet');

    const callsDespuesCrear = await getEelMockCalls(page);
    const reglaCall = [...callsDespuesCrear]
      .reverse()
      .find((c) => c.method === 'guardar_reglas_libro');
    expect(reglaCall?.args[1]).toBe('teatro');

    const dictCall = [...callsDespuesCrear]
      .reverse()
      .find((c) => c.method === 'guardar_diccionario_teatro');
    const dictPayload = (dictCall?.args[0] ?? {}) as Record<string, unknown>;
    expect('Hamlet' in dictPayload).toBe(true);
    expect('Este Libro' in dictPayload).toBe(false);

    const ajustesCalls = callsDespuesCrear.filter(
      (c) => c.method === 'guardar_ajustes_lectura'
    );
    const ultimoAjustes = ajustesCalls[ajustesCalls.length - 1]?.args[0] as {
      obra_actual?: string;
      modo_privacidad?: boolean;
      zoomPDF?: number;
    };
    expect(ultimoAjustes?.obra_actual).toBe('Hamlet');
    expect(ultimoAjustes?.modo_privacidad).toBe(true);
    expect(ultimoAjustes?.zoomPDF).toBe(135);

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      await win.eliminarObraTeatro?.('Hamlet');
    });
    const obraTrasEliminar = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      return win.obraActualTeatro;
    });
    expect(obraTrasEliminar).not.toBe('Hamlet');

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('gestiona actores, reordenamiento de elenco y filtrado de voces bajo modo_privacidad', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppTeatro(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        modo_privacidad: true,
      },
      cargar_diccionario_teatro: {
        ObraUno: { active: true, actors: {} },
      },
    });

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      await win.abrirTeatro?.();
    });
    await expect(page.locator('#modal-teatro')).toBeVisible();

    const opcionesVoz = await page
      .locator('#select-voz-teatro option')
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(opcionesVoz.some((v) => v.includes('DaliaNeural'))).toBe(false);
    expect(opcionesVoz.some((v) => v.startsWith('Local-'))).toBe(true);

    await page.locator('#input-personaje').fill('Sergio');
    await page.locator('.btn-guardar-actor').click();
    await page.locator('#input-personaje').fill('Lucia');
    await page.locator('.btn-guardar-actor').click();

    await expect(page.locator('#tabla-actores .fila-actor')).toHaveCount(2);

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      await win.toggleActorIndividual?.('Sergio:', false);
      win.reordenarActoresTeatro?.('Lucia:', 'Sergio:', true);
    });

    const estadoElenco = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      const actors = win.dbTeatro?.ObraUno?.actors ?? {};
      return {
        orden: Object.keys(actors),
        sergioOn: actors['Sergio:']?.on,
      };
    });
    expect(estadoElenco.orden).toEqual(['Lucia:', 'Sergio:']);
    expect(estadoElenco.sergioOn).toBe(false);

    await page.evaluate(async () => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      await win.borrarActor?.('Lucia:');
    });
    const keysTrasBorrar = await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      return Object.keys(win.dbTeatro?.ObraUno?.actors ?? {});
    });
    expect(keysTrasBorrar).toEqual(['Sergio:']);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('abre en menos de 1000 ms, soporta Modo Captura en #input-personaje, prepararEdicionActor y #buscador-actores', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppTeatro(page, {
      cargar_diccionario_teatro: {
        ObraUI: { active: true, actors: {} },
      },
    });

    const inicioMs = Date.now();
    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      void win.abrirTeatro?.();
    });
    const modal = page.getByTestId('modal-teatro');
    await expect(modal).toBeVisible();
    expect(Date.now() - inicioMs).toBeLessThan(1000);

    await page.evaluate(() => {
      const inp = document.getElementById('input-personaje');
      if (inp instanceof HTMLInputElement) {
        inp.value = 'Hamlet:';
      }
    });
    await page.locator('.btn-guardar-actor').click();
    await expect(page.locator('#tabla-actores .fila-actor')).toHaveCount(1);

    await page.locator('#input-personaje').fill('Ofelia');
    await page.locator('.btn-guardar-actor').click();
    await expect(page.locator('#tabla-actores .fila-actor')).toHaveCount(2);

    await page.locator('#tabla-actores .btn-editar-term').first().click();
    await expect(page.locator('#input-personaje')).toHaveValue('Hamlet:');

    await page.locator('#buscador-actores').fill('Ofel');
    await expect(page.locator('#tabla-actores .fila-actor')).toHaveCount(1);
    await expect(page.locator('#tabla-actores')).toContainText('Ofelia:');
    await page.locator('#buscador-actores').fill('');
    await expect(page.locator('#tabla-actores .fila-actor')).toHaveCount(2);

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });

  test('sincroniza #chk-teatro-global, popover #modal-aviso-teatro-zen y cierres con Escape blindado', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page);
    await prepararAppTeatro(page);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      void win.abrirTeatro?.();
    });
    const modal = page.getByTestId('modal-teatro');
    await expect(modal).toBeVisible();

    const chkGlobal = page.locator('#chk-teatro-global');
    await chkGlobal.check();
    await expect(page.locator('body')).toHaveClass(/teatro-activo/);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      win.mostrarAvisoModoTeatro?.();
    });
    const popover = page.getByTestId('modal-aviso-teatro-zen');
    await expect(popover).toBeVisible();
    await page.locator('#btn-aviso-apagar-teatro').click();

    await expect(popover).toBeHidden();
    await expect(chkGlobal).not.toBeChecked();
    await expect(page.locator('body')).not.toHaveClass(/teatro-activo/);

    await modal.locator('.btn-listo-teatro').click();
    await expect(modal).toBeHidden();
    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'guardar_reglas_libro')).toBe(true);

    await page.evaluate(() => {
      const win = (window as unknown as { __liraApp: TestTeatroWindowBridge }).__liraApp;
      void win.abrirTeatro?.();
      document.getElementById('lira-dialog-overlay')?.classList.add('activo');
    });
    await expect(modal).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();

    await page.evaluate(() => {
      document.getElementById('lira-dialog-overlay')?.classList.remove('activo');
    });
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
  });
});
