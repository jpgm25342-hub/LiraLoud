import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEFAULT_MOCK_AJUSTES, getEelMockCalls, installEelMock } from './mocks/eelMock';

interface TutorialTestWindow {
  abrirTutorial?: (
    pasoInicial?: number,
    opts?: { auto?: boolean; desdeSelectorIdioma?: boolean; abrirHub?: boolean }
  ) => void;
  abrirHubTutorial?: () => void;
  narrarPasoTutorial?: (html: string, autoAvanzar?: boolean) => Promise<void>;
  tutorialActivo?: boolean;
  tutorialPasoActual?: number;
  tutorialAudioMuteado?: boolean;
  PASOS_TOUR_GUI?: Array<{ id: string }>;
}

const IDS_TOUR_CRITICOS = [
  '#tour-guia-overlay',
  '#tour-card',
  '#tour-step-badge',
  '#btn-tour-repeat',
  '#btn-tour-audio-toggle',
  '#tour-btn-voz-texto',
  '#btn-tour-skip',
  '#tour-card-title',
  '#tour-card-title-texto',
  '#tour-card-body',
  '#btn-tour-prev',
  '#btn-tour-next',
  '#btn-tour-next-texto',
];

function attachListeners(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const badResponses: string[] = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => { pageErrors.push(err.message); });
  page.on('response', (res) => { if (res.status() >= 404) badResponses.push(`${res.status()} ${res.url()}`); });
  return { consoleErrors, pageErrors, badResponses };
}

test.describe('LiraLoud v3 — Sistema de tutorial tipado + TourGuia Preact (3.6)', () => {
  test('retira scripts legados y tour-guia.html, monta TourGuia Preact y valida flujo real del tour', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    // 1. Retiro efectivo de scripts legados, data-componente y handlers inline en index.html
    const indexHtml = readFileSync(resolve(process.cwd(), 'web/index.html'), 'utf-8');
    expect(indexHtml).not.toContain('js/tutorial/');
    expect(indexHtml).not.toContain('tour-guia.html');
    expect(indexHtml).not.toContain('data-componente=');
    expect(indexHtml).not.toMatch(/\bonclick\s*=/i);
    expect(existsSync(resolve(process.cwd(), 'web/componentes/herramientas/tour-guia.html'))).toBe(false);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 2. Nodos críticos del TourGuia montados una sola vez y sin IDs duplicados
    for (const sel of IDS_TOUR_CRITICOS) {
      await expect(page.locator(sel)).toHaveCount(1);
    }
    const duplicados = await page.evaluate(() => {
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1));
      return Array.from(conteo.entries()).filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(duplicados, `IDs duplicados: ${duplicados.join(', ')}`).toEqual([]);

    // 3. Apertura ágil (< 1s) y renderizado del Paso 1 con botón de libro de prueba
    const t0 = Date.now();
    await page.evaluate(() => { ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0); });
    await expect(page.locator('#tour-guia-overlay')).toBeVisible();
    await expect(page.locator('#tour-card')).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(1000);

    const estadoPaso1 = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      return {
        activo: Boolean(w.tutorialActivo),
        paso: w.tutorialPasoActual,
        total: w.PASOS_TOUR_GUI?.length ?? 0,
      };
    });
    expect(estadoPaso1.activo).toBe(true);
    expect(estadoPaso1.paso).toBe(0);
    expect(estadoPaso1.total).toBeGreaterThanOrEqual(30);
    await expect(page.locator('#btn-tour-prev')).toBeHidden();
    await expect(page.locator('#btn-tour-demo-action')).toBeVisible();

    // 4. Cargar libro de prueba desde el botón demo y avanzar automáticamente al Paso 2
    await page.locator('#btn-tour-demo-action').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialPasoActual)).toBe(1);
    await expect(page.locator('#btn-tour-prev')).toBeVisible();

    // 5. Navegación Siguiente / Anterior en controles Preact
    await page.locator('#btn-tour-next').click();
    await page.locator('#btn-tour-prev').click();
    await expect(page.locator('#tour-card')).toBeVisible();

    // 6. Toggle y Repetir voz del tutorial
    await page.locator('#btn-tour-audio-toggle').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialAudioMuteado)).toBe(true);
    await page.locator('#btn-tour-repeat').click();
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialAudioMuteado)).toBe(false);

    // 7. Botón Saltar Guía abre diálogo de confirmación y cancelar mantiene el tour activo
    await page.locator('#btn-tour-skip').click();
    await expect(page.locator('#lira-dialog-overlay.activo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#lira-dialog-overlay.activo')).toHaveCount(0);
    await expect(page.locator('#tour-card')).toBeVisible();

    expect(badResponses, `Respuestas HTTP >= 404: ${badResponses.join('\n')}`).toEqual([]);
    expect(consoleErrors, `Errores de consola: ${consoleErrors.join('\n')}`).toEqual([]);
    expect(pageErrors, `Excepciones no capturadas: ${pageErrors.join('\n')}`).toEqual([]);
  });

  test('modo_privacidad estricto bloquea llamadas a eel.sintetizar_audio_tutorial', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_privacidad: true,
      },
    });
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(async () => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      w.abrirTutorial?.(0);
      await w.narrarPasoTutorial?.('Texto de prueba en modo offline estricto', false);
    });
    await page.waitForTimeout(300);

    const calls = await getEelMockCalls(page);
    const cloudTtsCalls = calls.filter((c) => c.method === 'sintetizar_audio_tutorial');
    expect(cloudTtsCalls).toEqual([]);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});

test.describe('LiraLoud v3 — Tutorial Modular Estilo Sifu (M1–M9)', () => {
  test('abre el Hub Sifu vertical con 1 módulo expandido, 0 formato-pills, botones inferiores y #btn-tour-hub-completo', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Apertura vía abrirTutorial(0, { abrirHub: true })
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    for (let i = 1; i <= 9; i++) {
      await expect(page.locator(`[data-tour-modulo-id="m${i}"]`)).toHaveCount(1);
    }
    await expect(page.locator('.tour-hub-item.expandido')).toHaveCount(1);
    await expect(page.locator('.tour-hub-formato-pill')).toHaveCount(0);
    await expect(page.locator('#btn-tour-hub-completo')).toBeVisible();
    await expect(page.locator('#btn-tour-hub-saltar')).toBeVisible();

    // Al hacer clic en otro módulo (m2), se colapsa el anterior y se expande solo m2
    await page.locator('[data-tour-toggle-modulo="m2"]').click();
    await expect(page.locator('.tour-hub-item.expandido')).toHaveCount(1);
    await expect(page.locator('[data-tour-modulo-id="m2"].expandido')).toHaveCount(1);
    await expect(page.locator('[data-tour-iniciar-modulo="m2"]')).toBeVisible();
    await expect(page.locator('[data-tour-iniciar-submodulo="m2_motores_voz"]')).toBeVisible();

    const duplicados = await page.evaluate(() => {
      const conteo = new Map<string, number>();
      document.querySelectorAll('[id]').forEach((el) => conteo.set(el.id, (conteo.get(el.id) ?? 0) + 1));
      return Array.from(conteo.entries()).filter(([, n]) => n > 1).map(([id]) => id);
    });
    expect(duplicados, `IDs duplicados: ${duplicados.join(', ')}`).toEqual([]);

    // Cerrar Hub y reabrir desde Config (#btn-tutorial-open)
    await page.locator('#btn-tour-hub-cerrar').click();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();

    await page.locator('#btn-config').click();
    await expect(page.locator('#btn-tutorial-open')).toBeVisible();
    await page.locator('#btn-tutorial-open').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Lanzar tutorial completo secuencial desde #btn-tour-hub-completo
    await page.locator('#btn-tour-hub-completo').click();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();
    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-step-badge')).toHaveText('M1 · 1.1');
    await expect(page.locator('#btn-tour-prev')).toBeHidden();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('submódulo animado m2_motores_voz (2 láminas), cierre Sifu, persistencia y retorno al Hub sin recargar', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      (window as unknown as { __sifuNavSentinel?: boolean }).__sifuNavSentinel = true;
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Expandir m2 y lanzar submódulo m2_motores_voz
    await page.locator('[data-tour-toggle-modulo="m2"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m2_motores_voz"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-stage')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-modelos-nube-local')).toBeVisible();
    await expect(page.locator('#btn-tour-hub')).toBeVisible();

    // Avanzar a lámina 2 (gráfica de benchmarks)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-modelos-voz')).toBeVisible();

    // Finalizar submódulo -> abre #tour-cierre-overlay sin recargar
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await expect(page.locator('#btn-tour-cierre-siguiente')).toBeVisible();
    await expect(page.locator('#btn-tour-cierre-repetir')).toBeVisible();
    await expect(page.locator('#btn-tour-cierre-hub')).toBeVisible();

    const samePage = await page.evaluate(
      () => (window as unknown as { __sifuNavSentinel?: boolean }).__sifuNavSentinel === true
    );
    expect(samePage).toBe(true);

    // Verificar persistencia vía guardar_estado_tutorial(completado, progreso)
    const calls = await getEelMockCalls(page);
    const guardados = calls.filter((c) => c.method === 'guardar_estado_tutorial');
    expect(guardados.length).toBeGreaterThan(0);
    const ultimoPayload = guardados[guardados.length - 1]?.args?.[1] as {
      submodulos_completados?: string[];
    };
    expect(ultimoPayload?.submodulos_completados).toContain('m2_motores_voz');

    // Volver al Hub desde cierre -> m2_motores_voz completado y contador 1/23
    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-iniciar-submodulo="m2_motores_voz"]')).toContainText('✓');
    await expect(page.locator('#tour-hub-overlay')).toContainText('1/29');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('módulo completo M8 (Cómic y Manga: 5 submódulos, cómic demo en RAM y retorno mid-step)', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Expandir m8 y lanzar módulo completo M8 (5 submódulos, 9 láminas)
    await page.locator('[data-tour-toggle-modulo="m8"]').click();
    await page.locator('[data-tour-iniciar-modulo="m8"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await expect(page.locator('body')).toHaveClass(/modo-comic-activo/);
    await expect(page.locator('#btn-zen-menu.tour-spotlight-active')).toHaveCount(0);
    // Verificar que el cómic demo ilustrado se pintó realmente en #lienzo-pdf (800x1100 con píxeles visibles)
    await expect
      .poll(async () => page.evaluate(() => {
        const c = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
        if (!c || c.width < 400 || c.height < 400) return false;
        const ctx = c.getContext('2d');
        if (!ctx) return false;
        const px = ctx.getImageData(100, 200, 1, 1).data;
        return px[3] > 0;
      }))
      .toBe(true);

    // 2/9: paso_m8_comic_direccion
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);

    // Probar retorno mid-step al Hub con #btn-tour-hub y verificar limpieza de modo-comic-activo
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/modo-comic-activo/);

    // Relanzar M8 completo y completar sus 9 láminas (incluyendo las 5 prácticas en RAM)
    await page.locator('[data-tour-iniciar-modulo="m8"]').click();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await page.locator('#btn-tour-next').click(); // -> paso_m8_comic_direccion
    await page.locator('#btn-tour-next').click(); // -> paso_comic_vinietas (3 escenas)
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await page.locator('#btn-tour-next').click(); // -> paso_m8_practica_margen_vinieta
    await expect(page.locator('#editor-vinietas-bar')).toBeVisible();
    await page.locator('#btn-tour-comic-ajustar').click(); // -> paso_m8_practica_borrar_globo

    await expect(page.locator('#btn-tour-comic-borrar-globo')).toBeVisible();
    await expect(page.locator('#btn-ed-eliminar')).toBeEnabled();
    await page.locator('#btn-tour-comic-borrar-globo').click(); // -> paso_m8_practica_crear_globo

    await expect(page.locator('#btn-tour-comic-crear-globo')).toBeVisible();
    await expect(page.locator('#editor-vinietas-bar')).not.toHaveClass(/tour-spotlight-active/);
    await expect(page.locator('#btn-ed-tool-globo')).toHaveClass(/tour-spotlight-active/);
    await page.locator('#btn-ed-tool-globo').click({ force: true });
    await expect(page.locator('#tour-drag-guide-hint')).toBeVisible();
    await page.locator('#btn-tour-comic-crear-globo').click(); // -> paso_m8_practica_orden

    await expect(page.locator('#btn-tour-comic-ordenar')).toBeVisible();
    await page.locator('#btn-tour-comic-ordenar').click(); // -> paso_comic_secuencia_teatro

    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await page.locator('#btn-tour-next').click(); // -> paso_m8_practica_teatro_comic

    await expect(page.locator('#btn-tour-comic-teatro')).toBeVisible();
    await expect(page.locator('#modal-teatro')).toBeVisible();
    const btnGloboLuna = page.locator('[data-testid="btn-globo-teatro-Luna"]');
    await expect(btnGloboLuna).toBeVisible();
    await expect(btnGloboLuna).toHaveClass(/tour-spotlight-active/);
    await btnGloboLuna.click({ force: true });
    await expect(page.locator('#modal-teatro')).toBeHidden();
    await expect(page.locator('#teatro-marcaje-bar')).toBeVisible();
    await page.locator('#btn-tour-comic-teatro').click(); // -> paso_m8_practica_secuencia

    await expect(page.locator('#btn-reproducir-secuencia')).toBeVisible();
    await expect(page.locator('#btn-tour-comic-secuencia')).toBeVisible();
    await page.locator('#btn-tour-comic-secuencia').click();
    await expect(page.locator('#secuencia-vinietas-overlay')).toBeVisible();
    await page.locator('#btn-secuencia-cerrar').click(); // -> #tour-cierre-overlay
    await expect(page.locator('#secuencia-vinietas-overlay')).toBeHidden();

    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/modo-comic-activo/);
    await expect(page.locator('#btn-reproducir-secuencia')).toBeHidden();
    await expect(page.locator('#editor-vinietas-bar')).toBeHidden();

    const calls = await getEelMockCalls(page);
    const guardados = calls.filter((c) => c.method === 'guardar_estado_tutorial');
    const ultimoPayload = guardados[guardados.length - 1]?.args?.[1] as {
      modulos_completados?: string[];
    };
    expect(ultimoPayload?.modulos_completados).toContain('m8');
    // Aislamiento estricto en RAM: 0 llamadas de guardado de layout, marcas de teatro o escenas al backend
    expect(calls.filter((c) => c.method === 'guardar_layout_editable_comic')).toHaveLength(0);
    expect(calls.filter((c) => c.method === 'guardar_marcas_teatro')).toHaveLength(0);
    expect(calls.filter((c) => c.method === 'obtener_escenas_vinietas_pagina')).toHaveLength(0);

    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-modulo-id="m8"]')).toContainText('✓');
    await expect(page.locator('#tour-drag-guide-hint')).toHaveCount(0);
    await expect(page.locator('#tour-mouse-hint')).toHaveCount(0);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 1 (T10): video sin storyboard-bar, explorador Windows en ambos entry points, orden filtros 3.3 y 2 láminas de modos', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Abrir Hub -> M1 expandido con sus 4 submódulos
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-modulo-id="m1"].expandido')).toHaveCount(1);
    for (const subId of ['m1_que_es', 'm1_abrir', 'm1_lectura_filtros', 'm1_modos_lectura']) {
      await expect(page.locator(`[data-tour-iniciar-submodulo="${subId}"]`)).toBeVisible();
    }

    // 2. Lanzar m1_que_es -> video interactivo con cues y SIN .tour-storyboard-bar
    await page.locator('[data-tour-iniciar-submodulo="m1_que_es"]').click();
    await expect(page.locator('#tour-card .tour-anim-que-es-liraloud')).toBeVisible();
    await expect(page.locator('#tour-card .tour-storyboard-bar')).toHaveCount(0);
    await expect(page.locator('#tour-card [data-cue="pdf"]')).toHaveCount(1);
    await expect(page.locator('#tour-card [data-cue="word"]')).toHaveCount(1);

    // Volver al Hub
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // 3. Lanzar m1_abrir -> clic en #card-bienvenida-pdf / .lanzador-grid .lanzador-card o #btn-pdf abre #tour-explorador-simulado estilo Windows
    await page.locator('[data-tour-iniciar-submodulo="m1_abrir"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    const cardBienvenida = page.locator('#card-bienvenida-pdf, .lanzador-grid .lanzador-card').first();
    if (await cardBienvenida.isVisible()) {
      await cardBienvenida.click({ force: true });
    } else {
      await page.locator('#btn-pdf').click({ force: true });
    }
    await expect(page.locator('#tour-explorador-simulado')).toBeVisible();
    await expect(page.locator('#tour-explorador-simulado')).toContainText('Este equipo');
    await expect(page.locator('#tour-exp-archivo-demo')).toContainText('Prueba_LiraLoud_Tutorial.pdf');

    // Clic en directorio bloqueado muestra aviso sin salir de la carpeta de práctica
    await page.locator('[data-exp-dir="escritorio"]').click();
    await expect(page.locator('#tour-exp-aviso-bloqueo')).toBeVisible();

    // Abrir documento de práctica cierra el explorador y completa m1_abrir
    await page.locator('#btn-tour-exp-abrir').click();
    await expect(page.locator('#tour-explorador-simulado')).toBeHidden();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();

    // Volver al Hub
    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // 4. Lanzar m1_lectura_filtros -> orden exacto: paso_3_leer_y_pausar -> paso_3b_filtros_escenarios -> paso_3c_aplicar_filtros (Paso 3.3)
    await page.locator('[data-tour-iniciar-submodulo="m1_lectura_filtros"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    for (let i = 0; i < 4; i++) {
      if (await page.locator('#tour-card .tour-anim-filtros-escenarios').isVisible()) break;
      await page.locator('#btn-tour-next').click();
    }
    await expect(page.locator('#tour-card .tour-anim-filtros-escenarios')).toBeVisible();
    for (const cueId of ['esc_parentesis', 'esc_enlaces', 'esc_superindices', 'esc_filtros']) {
      await expect(page.locator(`#tour-card [data-cue="${cueId}"]`)).toHaveCount(1);
    }
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card-title-texto')).toContainText('Filtros de Lectura');

    // Volver al Hub
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // 5. Lanzar m1_modos_lectura -> lámina 1 (paso_modos_escenarios) -> #btn-tour-next -> lámina 2 (paso_modos_lectura)
    await page.locator('[data-tour-iniciar-submodulo="m1_modos_lectura"]').click();
    await expect(page.locator('#tour-card .tour-anim-escenarios')).toBeVisible();
    for (const cueId of ['esc_ojear', 'esc_comic', 'esc_libro', 'esc_modos_solucion']) {
      await expect(page.locator(`#tour-card [data-cue="${cueId}"]`)).toHaveCount(1);
    }
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-modos-lectura')).toBeVisible();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 2 (m2_tienda_clonacion): Tienda en vivo, cierre mid-step con #btn-tour-hub, EQ/Ducking y VoiceLab/Pocket', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Expandir m2 y lanzar m2_tienda_clonacion
    await page.locator('[data-tour-toggle-modulo="m2"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m2_tienda_clonacion"]').click();

    // Lámina 1 (paso_tienda_ubicacion): #modal-tienda-voces visible, body.tour-tienda-abierta, filtros y #tour-card visibles
    await expect(page.locator('#modal-tienda-voces')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/tour-tienda-abierta/);
    await expect(page.locator('#buscar-voz-tienda')).toBeVisible();
    await expect(page.locator('#filtro-motor-tienda')).toBeVisible();
    await expect(page.locator('#tour-card')).toBeVisible();

    // Probar retorno mid-step con #btn-tour-hub: cierra #modal-tienda-voces, limpia tour-tienda-abierta y vuelve al Hub
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#modal-tienda-voces')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-tienda-abierta/);
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Relanzar m2_tienda_clonacion -> avanzar a Lámina 2 (paso_audio_eq_ducking)
    await page.locator('[data-tour-iniciar-submodulo="m2_tienda_clonacion"]').click();
    await expect(page.locator('#modal-tienda-voces')).toBeVisible();
    await page.locator('#btn-tour-next').click();

    await expect(page.locator('#modal-tienda-voces')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-tienda-abierta/);
    await expect(page.locator('#modalConfig')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/tour-config-abierto/);
    await expect(page.locator('#tab-karaoke')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-eq-ducking')).toBeVisible();
    await expect(page.locator('#tour-card [data-cue="cue_eq"]')).toHaveCount(1);
    await expect(page.locator('#tour-card [data-cue="cue_ducking"]')).toHaveCount(1);

    // Avanzar a Lámina 3 (paso_tienda_voicelab)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#modalConfig')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/tour-config-abierto/);
    await expect(page.locator('#tab-karaoke')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-tienda-clonacion')).toBeVisible();
    await expect(page.locator('#tour-card [data-cue="cue_voicelab"]')).toHaveCount(1);
    await expect(page.locator('#tour-card [data-cue="cue_pocket"]')).toHaveCount(1);

    // Avanzar al cierre Sifu y verificar persistencia de m2_tienda_clonacion sin recargar
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#modalConfig')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-config-abierto/);
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-iniciar-submodulo="m2_tienda_clonacion"]')).toContainText('✓');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 3 (Control de Página y Márgenes): auto-limites, Shift+Clic en 4b, Alt+Clic en 4c y limpieza de #tour-keyboard-hint', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Expandir m3 e iniciar Módulo 3
    await page.locator('[data-tour-toggle-modulo="m3"]').click();
    await expect(page.locator('[data-tour-modulo-id="m3"].expandido')).toHaveCount(1);
    await page.locator('[data-tour-iniciar-modulo="m3"]').click();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();
    await expect(page.locator('#tour-card')).toBeVisible();

    // 1. Primera lámina: paso_m3_auto_limites (full-frame scene swapping)
    await expect(page.locator('#tour-card .tour-anim-auto-layout-clic-derecho')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    const activeScene = page.locator('#tour-card .tour-anim-scene.scene-active');
    await expect(activeScene).toHaveCount(1);
    await expect(activeScene).toBeVisible();
    const cueCount = await page.locator('#tour-card .tour-anim-auto-layout-clic-derecho [data-cue]').count();
    expect(cueCount).toBeGreaterThan(0);
    await expect(page.locator('#tour-card-body')).toContainText(/clic derecho/i);
    await expect(page.locator('#btn-auto-layout.tour-spotlight-active, #box-limites-toolbar.tour-spotlight-active')).toHaveCount(1);

    // 2. Avanzar a paso_4a_limites_columnas y luego saltar a m3_margenes (paso_4b_limites_horizontales)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-iniciar-submodulo="m3_margenes"]').click();

    await expect(page.locator('#tour-card .tour-anim-margenes-auto')).toBeVisible();
    await expect(page.locator('#tour-card-body')).toContainText(/Shift/);
    const bodyHtml4b = await page.locator('#tour-card-body').innerHTML();
    expect(bodyHtml4b).not.toContain('<b></b>');

    const hint = page.locator('#tour-keyboard-hint');
    await expect(hint).toBeVisible();
    await expect(hint).toHaveClass(/tour-keyboard-passive/);
    await expect(hint.locator('.tour-kbd-btn')).toContainText('Shift');
    await expect(hint.locator('.tour-mouse-icon-compact.click-izquierdo')).toHaveCount(1);

    // 3. Avanzar a paso_4c_excluir_texto (via cierre Sifu -> Siguiente submódulo)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await page.locator('#btn-tour-cierre-siguiente').click();
    await expect(hint).toBeVisible();
    await expect(hint).toHaveClass(/tour-keyboard-passive/);
    await expect(hint.locator('.tour-kbd-btn')).toContainText('Alt');
    await expect(hint.locator('.tour-mouse-icon-compact.click-izquierdo')).toHaveCount(1);

    // 4. Volver al Hub via #btn-tour-hub y verificar limpieza de #tour-keyboard-hint
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('#tour-keyboard-hint')).toHaveCount(0);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 4 (Pronunciación y Modo Teatro): escenas secuenciales en abreviaturas y modo brocha', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // 1. Expandir m4 e iniciar submódulo m4_diccionario (paso_m4_abrev_intro)
    await page.locator('[data-tour-toggle-modulo="m4"]').click();
    await expect(page.locator('[data-tour-modulo-id="m4"].expandido')).toHaveCount(1);
    await page.locator('[data-tour-iniciar-submodulo="m4_diccionario"]').click();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();
    await expect(page.locator('#tour-card')).toBeVisible();

    await expect(page.locator('#tour-card .tour-anim-m4-abrev-intro')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    const activeSceneDicc = page.locator('#tour-card .tour-anim-scene.scene-active');
    await expect(activeSceneDicc).toHaveCount(1);
    await expect(activeSceneDicc).toBeVisible();
    await expect(page.locator('#tour-card-body')).toContainText(/biblioteca/i);
    await expect(page.locator('#tour-card-body')).toContainText(/Este Libro/);
    await expect(page.locator('#btn-dicc.tour-spotlight-active')).toHaveCount(1);

    // 2. Volver al Hub e iniciar submódulo m4_teatro (paso_m4_teatro_intro)
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-iniciar-submodulo="m4_teatro"]').click();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();
    await expect(page.locator('#tour-card')).toBeVisible();

    await expect(page.locator('#tour-card .tour-anim-m4-teatro-modos')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    const activeSceneTeatro = page.locator('#tour-card .tour-anim-scene.scene-active');
    await expect(activeSceneTeatro).toHaveCount(1);
    await expect(activeSceneTeatro).toBeVisible();
    await expect(page.locator('#tour-card-body')).toContainText(/Modo Brocha|Marcaje/i);
    await expect(page.locator('#btn-teatro.tour-spotlight-active')).toHaveCount(1);

    // 3. Volver limpiamente al Hub
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('paso_8b_desactivar_abreviatura: #btn-dicc abre #modal-diccionario real sin solapamiento y limpia al volver al Hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page, {
      cargar_ajustes_lectura: {
        ...DEFAULT_MOCK_AJUSTES,
        idioma_ui: 'es',
        modo_minimalista: false,
      },
    });
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-toggle-modulo="m4"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m4_diccionario"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();

    const pasoIdx = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_8b_desactivar_abreviatura') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx);
      return idx;
    });
    expect(pasoIdx).toBeGreaterThanOrEqual(0);
    await expect(page.locator('#tour-card')).toBeVisible();

    // Sub-etapa 0: abrir diccionario desde #btn-dicc (Desktop) o #btn-zen-menu -> #btn-zen-dicc (Zen)
    const btnDicc = page.locator('#btn-dicc');
    const btnZenMenu = page.locator('#btn-zen-menu');
    if (await btnDicc.isVisible()) {
      await btnDicc.click({ force: true });
    } else if (await btnZenMenu.isVisible()) {
      await btnZenMenu.click({ force: true });
      const btnZenDicc = page.locator('#btn-zen-dicc.tour-spotlight-active');
      await expect(btnZenDicc).toBeVisible();
      await btnZenDicc.click({ force: true });
    } else {
      await btnDicc.dispatchEvent('click');
    }

    // Sub-etapa 1: #modal-diccionario visible con display === 'flex' y checkbox en #tabla-terminos
    const modalDicc = page.locator('#modal-diccionario');
    await expect(modalDicc).toBeVisible();
    const displayModal = await modalDicc.evaluate((el) => getComputedStyle(el).display);
    expect(displayModal).toBe('flex');
    await expect(page.locator('#tabla-terminos input[type="checkbox"]').first()).toBeVisible();

    // Verificar que #tour-card no se solapa con #panel-diccionario tras transicionar a sub-etapa 1
    await expect.poll(() => page.evaluate(() => {
      const card = document.getElementById('tour-card')?.getBoundingClientRect();
      const panel = document.getElementById('panel-diccionario')?.getBoundingClientRect();
      if (!card || !panel) return true;
      return !(
        card.right <= panel.left ||
        card.left >= panel.right ||
        card.bottom <= panel.top ||
        card.top >= panel.bottom
      );
    })).toBe(false);

    // Volver al Hub limpia el modal y overlays
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(modalDicc).toBeHidden();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('hints flotantes (#tour-keyboard-hint) siguen el scroll de #visor-container', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-toggle-modulo="m3"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m3_margenes"]').click();

    const hint = page.locator('#tour-keyboard-hint');
    await expect(hint).toBeVisible();

    const topInicial = await hint.evaluate((el) => el.getBoundingClientRect().top);

    const scrollInfo = await page.evaluate(() => {
      const visor = document.getElementById('visor-container');
      if (visor) {
        if (visor.scrollHeight <= visor.clientHeight) {
          visor.style.maxHeight = '260px';
          visor.style.overflowY = 'auto';
        }
        visor.scrollTop = 60;
        visor.dispatchEvent(new Event('scroll'));
      }
      return new Promise<{ scrollTop: number }>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          resolve({ scrollTop: visor?.scrollTop ?? 0 });
        }));
      });
    });
    expect(scrollInfo.scrollTop).toBeGreaterThan(0);

    await expect(hint).toBeVisible();
    const topDespues = await hint.evaluate((el) => el.getBoundingClientRect().top);
    expect(topDespues).toBeLessThan(topInicial - 30);

    const displayOculto = await page.evaluate(() => {
      const visor = document.getElementById('visor-container');
      if (visor) {
        visor.scrollTop = 500;
        visor.dispatchEvent(new Event('scroll'));
      }
      return new Promise<string>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const el = document.getElementById('tour-keyboard-hint');
          resolve(el ? getComputedStyle(el).display : 'missing');
        }));
      });
    });
    expect(displayOculto).toBe('none');

    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 4.3 · Modo Brocha (m4_teatro_brocha) pinta diálogo con guiones en RAM sin mutar backend', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Abrir Sifu Hub, expandir m4 e iniciar m4_teatro_brocha
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-toggle-modulo="m4"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m4_teatro_brocha"]').click();
    const callsAntesBrocha = (await getEelMockCalls(page)).length;

    // 2. Step 1 (paso_m4_brocha_activar): cambiar a Marcaje y activar pincel de Sofía
    await expect(page.locator('#modal-teatro')).toBeVisible();
    const btnModoCaptura = page.locator('#btn-teatro-modo-captura');
    await expect(btnModoCaptura).toBeVisible();
    await btnModoCaptura.click({ force: true });

    const btnPincelSofia = page.locator('[data-testid="btn-pincel-teatro-Sofía"]');
    await expect(btnPincelSofia).toBeVisible();
    await btnPincelSofia.click({ force: true });

    // 3. Step 2 (paso_m4_brocha_pintar): esperar avance real, barra de marcaje visible, modal oculto y hint visible
    const idxPintar = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      return w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_m4_brocha_pintar') ?? -1;
    });
    expect(idxPintar).toBeGreaterThanOrEqual(0);
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialPasoActual)).toBe(idxPintar);
    await expect(page.locator('#teatro-marcaje-bar')).toBeVisible();
    await expect(page.locator('#modal-teatro')).toBeHidden();
    await expect(page.locator('#tour-mouse-hint')).toBeVisible();

    // Calcular coordenadas exactas de la primera palabra (—¡Mira) y última palabra (abrió!—) en #lienzo-pdf
    const coords = await page.evaluate(() => {
      const w = (window as unknown as {
        __liraApp: {
          datosPagina?: {
            factor_zoom?: number;
            palabras?: Array<{ texto: string; x0?: number; y0?: number; x1?: number; y1?: number; bbox?: number[] }>;
          };
        };
      }).__liraApp;
      const canvas = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
      if (!canvas || !w.datosPagina?.palabras?.length) return null;
      const rect = canvas.getBoundingClientRect();
      const z = w.datosPagina.factor_zoom ?? 1.0;
      const scaleX = (rect.width / (canvas.width || rect.width)) * z;
      const scaleY = (rect.height / (canvas.height || rect.height)) * z;
      const palabras = w.datosPagina.palabras;
      const primera = palabras.find((p) => p.texto.includes('—¡Mira')) ?? palabras[0];
      const ultima = [...palabras].reverse().find((p) => p.texto.includes('abrió!—')) ?? palabras[palabras.length - 1];
      const extraerCaja = (p: { x0?: number; y0?: number; x1?: number; y1?: number; bbox?: number[] }) => {
        const x0 = p.x0 ?? p.bbox?.[0] ?? 0;
        const y0 = p.y0 ?? p.bbox?.[1] ?? 0;
        const x1 = p.x1 ?? p.bbox?.[2] ?? x0 + 20;
        const y1 = p.y1 ?? p.bbox?.[3] ?? y0 + 14;
        return {
          x: rect.left + ((x0 + x1) / 2) * scaleX,
          y: rect.top + ((y0 + y1) / 2) * scaleY,
        };
      };
      return {
        p1: extraerCaja(primera),
        p2: extraerCaja(ultima),
      };
    });
    expect(coords).not.toBeNull();
    expect(Number.isFinite(coords!.p1.x)).toBe(true);
    expect(Number.isFinite(coords!.p1.y)).toBe(true);

    await page.mouse.move(coords!.p1.x, coords!.p1.y, { steps: 3 });
    await page.mouse.click(coords!.p1.x, coords!.p1.y);
    await expect(page.locator('#teatro-marcaje-bar')).toContainText(/Fin/i);
    await page.mouse.move(coords!.p2.x, coords!.p2.y, { steps: 3 });
    await page.mouse.click(coords!.p2.x, coords!.p2.y);

    const btnGuardar = page.locator('[data-testid="btn-teatro-marcaje-guardar"].tour-spotlight-active');
    await expect(btnGuardar).toBeVisible();
    await btnGuardar.click({ force: true });

    // 4. Step 3 (paso_m4_brocha_probar): barra oculta, paso avanzado, 0 mutaciones en backend
    await expect(page.locator('#teatro-marcaje-bar')).toBeHidden();
    const idxProbar = await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      return w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_m4_brocha_probar') ?? -1;
    });
    expect(idxProbar).toBeGreaterThanOrEqual(0);
    await expect.poll(() => page.evaluate(() => ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).tutorialPasoActual)).toBe(idxProbar);

    // Verificar que las marcas sobrevivieron a paso_m4_brocha_probar y Sofía tiene su voz asignada (cambio real de voz)
    const estadoVozBrocha = await page.evaluate(() => {
      const w = (window as unknown as {
        __liraApp: {
          datosPagina?: { oraciones?: Array<{ personaje_teatro?: string; voz_teatro?: string }> };
        };
      }).__liraApp;
      const ora0 = w.datosPagina?.oraciones?.[0];
      const ora1 = w.datosPagina?.oraciones?.[1];
      const chk = document.getElementById('chk-teatro-global') as HTMLInputElement | null;
      return {
        personaje0: ora0?.personaje_teatro ?? null,
        personaje1: ora1?.personaje_teatro ?? null,
        voz1: ora1?.voz_teatro ?? '',
        chkChecked: Boolean(chk?.checked),
      };
    });
    expect(estadoVozBrocha.personaje0).toBeNull();
    expect(estadoVozBrocha.personaje1).toBe('Sofía');
    expect(estadoVozBrocha.voz1.length).toBeGreaterThan(0);
    expect(estadoVozBrocha.chkChecked).toBe(true);

    const eelCallsDuranteBrocha = (await getEelMockCalls(page)).slice(callsAntesBrocha);
    expect(eelCallsDuranteBrocha.filter((c) => c.method === 'guardar_marcas_teatro')).toEqual([]);
    expect(eelCallsDuranteBrocha.filter((c) => c.method === 'reaplicar_filtros_desde_snapshot')).toEqual([]);

    // 5. Volver al Hub limpia barra y hints
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('#teatro-marcaje-bar')).toBeHidden();
    await expect(page.locator('#tour-mouse-hint')).toHaveCount(0);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 5 · Lira AI y Traducción (m5_ia + m5_traductor) renderiza 3 escenas .tour-anim-scenes y vuelve limpio al Hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Abrir Sifu Hub, expandir m5 e iniciar m5_ia
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await page.locator('[data-tour-toggle-modulo="m5"]').click();
    await page.locator('[data-tour-iniciar-submodulo="m5_ia"]').click();

    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-ia')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-ia .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-ia .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    await expect(page.locator('.tour-anim-m5-ia .tour-anim-scene.scene-active')).toHaveCount(1);

    const textoIa = await page.locator('#tour-card').innerText();
    expect(textoIa).toMatch(/Ollama/i);
    expect(textoIa).toMatch(/descargar/i);

    const spotlightIa = await page.evaluate(() => {
      const btnIa = document.getElementById('btn-ia');
      const btnZen = document.getElementById('btn-zen-menu');
      return Boolean(btnIa?.classList.contains('tour-spotlight-active') || btnZen?.classList.contains('tour-spotlight-active'));
    });
    expect(spotlightIa).toBe(true);

    // 2. Volver al Hub, asegurar m5 expandido e iniciar m5_traductor
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    const btnSubTrad = page.locator('[data-tour-iniciar-submodulo="m5_traductor"]');
    if (!(await btnSubTrad.isVisible())) {
      await page.locator('[data-tour-toggle-modulo="m5"]').click();
    }
    await btnSubTrad.click();

    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-trad')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-trad .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-trad .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    await expect(page.locator('.tour-anim-m5-trad .tour-anim-scene.scene-active')).toHaveCount(1);

    const textoTrad = await page.locator('#tour-card').innerText();
    expect(textoTrad).toMatch(/Google Translate/i);
    expect(textoTrad).toMatch(/Argos Translate/i);
    expect(textoTrad).toMatch(/H[íi]brido/i);

    // 3. Saltar a paso_m5_trad_documento
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_m5_trad_documento') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx);
    });

    await expect(page.locator('.tour-anim-m5-doc')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-doc .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('.tour-anim-m5-doc .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    await expect(page.locator('.tour-anim-m5-doc .tour-anim-scene.scene-active')).toHaveCount(1);

    const textoDoc = await page.locator('#tour-card').innerText();
    expect(textoDoc).toMatch(/P[áa]gina actual/i);
    expect(textoDoc).toMatch(/rango/i);
    expect(textoDoc).toMatch(/Todas las p[áa]ginas/i);

    // 4. Volver al Hub limpio
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 6 · Subrayados, Recortes y Notas (m6_subrayado + m6_recortes + m6_notas) cubre escenas, guía de arrastre y limpieza al Hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Abrir Sifu Hub y verificar que el título de Módulo 6 es para todo público (sin "Estudio:" / "Study:")
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    const rowM6 = page.locator('[data-tour-toggle-modulo="m6"]');
    await expect(rowM6).toBeVisible();
    const tituloM6 = (await rowM6.innerText()).trim();
    expect(tituloM6).not.toMatch(/^(Estudio|Study):/i);

    // 2. Lanzar submódulo m6_subrayado (6.1)
    await rowM6.click();
    await page.locator('[data-tour-iniciar-submodulo="m6_subrayado"]').click();

    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);

    // Avanzar a paso_10l_subrayar_azul y verificar copy limpio
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_10l_subrayar_azul') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx);
    });
    await expect(page.locator('#tour-card')).toBeVisible();
    const textoSubrayado = await page.locator('#tour-card').innerText();
    expect(textoSubrayado).not.toContain('Paso 9.');
    expect(textoSubrayado).not.toContain('iluminado en azul');

    // 3. Volver al Hub y lanzar m6_recortes (6.2)
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    const btnSubRecortes = page.locator('[data-tour-iniciar-submodulo="m6_recortes"]');
    if (!(await btnSubRecortes.isVisible())) {
      await page.locator('[data-tour-toggle-modulo="m6"]').click();
    }
    await btnSubRecortes.click();

    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#btn-zen-menu')).not.toHaveClass(/tour-spotlight-active/);
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);
    await expect(page.locator('#tour-card .tour-anim-m6-drag-box')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-m6-drag-cursor')).toBeVisible();

    // Avanzar a paso_10n_capturar_recorte y activar la herramienta de recorte para alcanzar sub-etapa 2
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_10n_capturar_recorte') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx);
    });
    await expect(page.locator('#tour-card')).toBeVisible();
    const mouseIcon = page.locator('#tour-mouse-hint .tour-mouse-icon');
    if (await mouseIcon.isVisible()) {
      await expect(mouseIcon).toHaveClass(/arrow-up/);
    }

    const btnZenSummary = page.locator('#btn-zen-summary-edicion');
    const btnCrop = page.locator('#btn-crop-extract');
    const btnCropZen = page.locator('#btn-crop-extract-zen');
    if (await btnCrop.isVisible()) {
      await btnCrop.click();
    } else {
      if (!(await btnCropZen.isVisible()) && (await btnZenSummary.isVisible())) {
        await btnZenSummary.click();
        await expect(page.locator('#zen-details-edicion-bar')).toHaveAttribute('open', '');
      }
      await expect(btnCropZen).toBeVisible();
      await expect(btnCropZen).toHaveClass(/tour-spotlight-active/);
      await btnCropZen.click();
    }

    const dragGuide = page.locator('#tour-drag-guide-hint');
    await expect(dragGuide).toBeVisible();
    const dragGuideStyle = await dragGuide.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        pointerEvents: cs.pointerEvents,
        width: rect.width,
        height: rect.height,
      };
    });
    expect(dragGuideStyle.pointerEvents).toBe('none');
    expect(dragGuideStyle.width).toBeGreaterThan(0);
    expect(dragGuideStyle.height).toBeGreaterThan(0);

    // Disparar pointerdown o #btn-tour-hacer-recorte limpia #tour-drag-guide-hint
    const btnHacerRecorte = page.locator('#btn-tour-hacer-recorte');
    if (await btnHacerRecorte.isVisible()) {
      await btnHacerRecorte.click();
    } else {
      await page.locator('#lienzo-pdf').dispatchEvent('pointerdown', { bubbles: true });
    }
    // Volver al Hub y verificar 0 elementos residuales
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('#tour-drag-guide-hint')).toHaveCount(0);
    await expect(page.locator('#tour-mouse-hint')).toHaveCount(0);
    await expect(page.locator('#panel-subrayados')).toBeHidden();
    await expect(page.locator('#panel-nota-rapida')).toBeHidden();
    await expect(page.locator('#modal-notas')).toBeHidden();

    // 4. Lanzar m6_notas (6.3)
    const btnSubNotas = page.locator('[data-tour-iniciar-submodulo="m6_notas"]');
    if (!(await btnSubNotas.isVisible())) {
      await page.locator('[data-tour-toggle-modulo="m6"]').click();
    }
    await btnSubNotas.click();

    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#btn-zen-menu')).not.toHaveClass(/tour-spotlight-active/);
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene[data-scene-cues]')).toHaveCount(3);

    // Verificar paso_10q_nota_rapida (cerrado + abierto con dictado local / formato / Lira AI)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_10q_nota_rapida') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx, { abrirHub: false });
    });
    await expect(page.locator('#tour-card')).toBeVisible();
    const textoNotaRapida = await page.locator('#tour-card').innerText();
    expect(textoNotaRapida).not.toContain('Paso 9.');
    expect(textoNotaRapida).not.toContain('Reconocimiento OCR');
    await page.locator('#btn-tour-abrir-nota-rapida').click();
    await expect(page.locator('#panel-nota-rapida')).toBeVisible();
    await expect(page.locator('#tour-card-body')).toContainText(/Lira AI/i);
    await expect(page.locator('#tour-card-body')).toContainText(/voz|dictar|voice/i);

    // Verificar paso_10r_cuaderno_apuntes (cerrado + abierto con cambiar carpeta / buscar notas)
    await page.evaluate(() => {
      const w = (window as unknown as { __liraApp: TutorialTestWindow }).__liraApp;
      const idx = w.PASOS_TOUR_GUI?.findIndex((p) => p.id === 'paso_10r_cuaderno_apuntes') ?? -1;
      if (idx >= 0) w.abrirTutorial?.(idx, { abrirHub: false });
    });
    await expect(page.locator('#tour-card')).toBeVisible();
    const textoCuaderno = await page.locator('#tour-card').innerText();
    expect(textoCuaderno).not.toContain('Paso 9.');
    expect(textoCuaderno).not.toContain('Reconocimiento OCR');
    await page.locator('#btn-tour-abrir-cuaderno').click();
    await expect(page.locator('#modal-notas')).toBeVisible();
    await expect(page.locator('#tour-card-body')).toContainText(/carpeta|folder/i);
    await expect(page.locator('#tour-card-body')).toContainText(/buscar|search/i);

    // Volver al Hub y verificar 0 modales/hints residuales
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('#tour-drag-guide-hint')).toHaveCount(0);
    await expect(page.locator('#tour-mouse-hint')).toHaveCount(0);
    await expect(page.locator('#panel-subrayados')).toBeHidden();
    await expect(page.locator('#panel-nota-rapida')).toBeHidden();
    await expect(page.locator('#modal-notas')).toBeHidden();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 9 (Estilo, Modo Zen y Preferencias): #modalConfig lado a lado y limpieza en Hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-modulo-id="m7"]')).toContainText('OCR');
    await expect(page.locator('[data-tour-modulo-id="m8"]')).toContainText('Cómic');
    await expect(page.locator('[data-tour-modulo-id="m9"]')).toContainText('Estilo');

    await page.locator('[data-tour-toggle-modulo="m9"]').click();
    await page.locator('[data-tour-iniciar-modulo="m9"]').click();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await expect(page.locator('#btn-zen-menu.tour-spotlight-active')).toHaveCount(0);

    // paso_m9_estilo_temas_vivo -> #modalConfig en #tab-estilo con body.tour-config-abierto
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#modalConfig')).toBeVisible();
    await expect(page.locator('#tab-estilo')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/tour-config-abierto/);

    // paso_estilo_zen -> cierra #modalConfig y muestra 3 escenas
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();

    // paso_m9_botones_vivo -> #tab-estilo con #chk-modo-zen
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#modalConfig')).toBeVisible();
    await expect(page.locator('#chk-modo-zen')).toBeVisible();

    // paso_m9_resaltado_intro -> 3 escenas
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-scenes')).toBeVisible();

    // paso_m9_resaltado_vivo -> #tab-estilo con #color-resaltado
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#color-resaltado')).toBeVisible();

    // paso_m9_atajos_vivo -> #tab-atajos
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tab-atajos')).toBeVisible();

    // paso_m9_rendimiento_vivo -> #tab-rendimiento
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tab-rendimiento')).toBeVisible();

    // paso_estilo_temas_atajos -> #tab-idioma con 3 escenas
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tab-idioma')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);

    // Completar Módulo 9 -> #tour-cierre-overlay con botón "Finalizar tutorial" que cierra el tour y vuelve a la app normal
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await expect(page.locator('#modalConfig')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-config-abierto/);
    const btnFinalizar = page.locator('#btn-tour-cierre-finalizar');
    await expect(btnFinalizar).toBeVisible();
    await expect(btnFinalizar).toContainText(/Finalizar tutorial|Finish tutorial/i);
    await btnFinalizar.click();
    await expect(page.locator('#tour-cierre-overlay')).toBeHidden();
    await expect(page.locator('#tour-hub-overlay')).toBeHidden();
    await expect(page.locator('#tour-card')).toBeHidden();

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Módulo 7 · OCR y Exportación (Audio y PDF) renderiza escenas .tour-anim-scenes y vuelve limpio al Hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    // 1. Hub muestra 07 OCR y Exportación
    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    const filaM7 = page.locator('[data-tour-toggle-modulo="m7"]');
    await expect(filaM7).toContainText('07');
    await filaM7.click();

    // 2. Lanzar m7_ocr (2 láminas: paso_m7_ocr_imagen_intro -> paso_m7_ocr_modos con menú OCR en vivo)
    await page.locator('[data-tour-iniciar-submodulo="m7_ocr"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await expect(page.locator('#btn-zen-menu.tour-spotlight-active')).toHaveCount(0);

    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await expect(page.locator('#tour-card')).toContainText(/Forzar OCR|Rango|Alta precisión/i);
    await expect
      .poll(async () => (await page.locator('#tour-card').boundingBox())?.x ?? 999)
      .toBeLessThan(60);
    const ocrAbierto = await page.evaluate(() => {
      const zenDet = document.getElementById('zen-details-ocr') as HTMLDetailsElement | null;
      const deskMenu = document.getElementById('dropdown-ocr-menu');
      return Boolean(zenDet?.open || deskMenu?.classList.contains('activo'));
    });
    expect(ocrAbierto).toBe(true);

    // 3. Volver al Hub y lanzar m7_mp3 -> paso_m7_exportar_intro -> paso_10t_descargar_audio
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    const ocrCerrado = await page.evaluate(() => {
      const zenDet = document.getElementById('zen-details-ocr') as HTMLDetailsElement | null;
      const deskMenu = document.getElementById('dropdown-ocr-menu');
      return !zenDet?.open && !deskMenu?.classList.contains('activo');
    });
    expect(ocrCerrado).toBe(true);

    const btnSubMp3 = page.locator('[data-tour-iniciar-submodulo="m7_mp3"]');
    if (!(await btnSubMp3.isVisible())) {
      await page.locator('[data-tour-toggle-modulo="m7"]').click();
    }
    await btnSubMp3.click();

    await expect(page.locator('#tour-card .tour-anim-scene')).toHaveCount(3);
    await expect(page.locator('#tour-card .tour-anim-m7-mouse-walk')).toHaveCount(1);
    await expect(page.locator('#btn-zen-menu.tour-spotlight-active')).toHaveCount(0);
    await expect(page.locator('#tour-card')).toContainText(/Audio|PDF/i);

    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#modal-descarga')).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/tour-descarga-abierto/);
    await expect(page.locator('#tour-card')).not.toContainText(/Paso 9\.9|Configuración/i);

    // 4. Un solo avance en paso_10t_descargar_audio debe abrir #tour-cierre-overlay (sin repetir)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();
    await expect(page.locator('#modal-descarga')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-descarga-abierto/);

    // 5. Retorno al Hub desde cierre deja 0 residuos
    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('#modal-descarga')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/tour-descarga-abierto/);
    await expect(page.locator('#tour-mouse-hint')).toHaveCount(0);

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
