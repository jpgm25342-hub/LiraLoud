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
    await expect(page.locator('#tour-hub-overlay')).toContainText('1/23');

    expect(badResponses).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('módulo completo M9 (Cómic y Manga) y retorno mid-step con #btn-tour-hub', async ({ page }) => {
    const { consoleErrors, pageErrors, badResponses } = attachListeners(page);

    await installEelMock(page);
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });

    await page.evaluate(() => {
      ((window as unknown as { __liraApp: TutorialTestWindow }).__liraApp).abrirTutorial?.(0, { abrirHub: true });
    });
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Expandir m9 y lanzar módulo completo M9
    await page.locator('[data-tour-toggle-modulo="m9"]').click();
    await page.locator('[data-tour-iniciar-modulo="m9"]').click();
    await expect(page.locator('#tour-card')).toBeVisible();
    await expect(page.locator('#tour-card .tour-anim-comic-vinietas')).toBeVisible();

    // Avanzar al segundo paso de M9 (m9_secuencia_teatro)
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-comic-teatro')).toBeVisible();

    // Probar retorno mid-step al Hub con #btn-tour-hub
    await page.locator('#btn-tour-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();

    // Relanzar M9 (m9 sigue expandido al volver al Hub) y completarlo para marcar módulo m9 completo
    await page.locator('[data-tour-iniciar-modulo="m9"]').click();
    await expect(page.locator('#tour-card .tour-anim-comic-vinietas')).toBeVisible();
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-card .tour-anim-comic-teatro')).toBeVisible();
    await page.locator('#btn-tour-next').click();
    await expect(page.locator('#tour-cierre-overlay')).toBeVisible();

    const calls = await getEelMockCalls(page);
    const guardados = calls.filter((c) => c.method === 'guardar_estado_tutorial');
    const ultimoPayload = guardados[guardados.length - 1]?.args?.[1] as {
      modulos_completados?: string[];
    };
    expect(ultimoPayload?.modulos_completados).toContain('m9');

    await page.locator('#btn-tour-cierre-hub').click();
    await expect(page.locator('#tour-hub-overlay')).toBeVisible();
    await expect(page.locator('[data-tour-modulo-id="m9"]')).toContainText('✓');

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
    await expect(page.locator('#tour-card-title-texto')).toContainText('3.3');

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
});
