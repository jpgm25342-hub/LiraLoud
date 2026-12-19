import { test, expect } from '@playwright/test';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

test.describe('Organizar PDF', () => {
  test('abre desde zen-grid-menu, cumple z-index/blur/SVGs y permite juntar y ordenar páginas', async ({
    page,
  }) => {
    await installEelMock(page);
    await page.goto('/');

    // Abrir menú zen y hacer clic en Organizar PDF
    await page.locator('#btn-zen-menu').click();
    const btnZen = page.locator('#btn-zen-organizar-pdf');
    await expect(btnZen).toBeVisible();
    await btnZen.click();

    const modal = page.locator('#modal-organizar-pdf');
    await expect(modal).toBeVisible();

    // Verificar z-index >= 110000, backdrop blur y SVGs no colapsados
    const estilosModal = await modal.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        zIndex: Number(cs.zIndex),
        backdropFilter: cs.backdropFilter || (cs as unknown as Record<string, string>).webkitBackdropFilter || '',
      };
    });
    expect(estilosModal.zIndex).toBeGreaterThanOrEqual(110000);
    expect(estilosModal.backdropFilter).toContain('blur');

    const svgCerrar = await page.locator('#btn-cerrar-organizar-pdf svg').boundingBox();
    expect(svgCerrar).not.toBeNull();
    expect(svgCerrar!.width).toBeGreaterThan(8);
    expect(svgCerrar!.height).toBeGreaterThan(8);

    // Tab 1: Juntar PDF — agregar PDFs, reordenar y guardar copia
    await page.locator('#btn-org-agregar-pdfs').click();
    const items = page.getByTestId('org-pdf-item');
    await expect(items).toHaveCount(2);

    // Subir el segundo PDF para que vaya primero
    await items.nth(1).getByTestId('btn-org-pdf-subir').click();
    await page.locator('#btn-org-juntar-copia').click();

    const llamadasJuntar = await getEelMockCalls(page);
    const llamadaJuntar = llamadasJuntar.find((c) => c.method === 'juntar_pdfs_como_copia');
    expect(llamadaJuntar).toBeDefined();
    expect(llamadaJuntar!.args[0]).toEqual(['C:/mock/dos.pdf', 'C:/mock/uno.pdf']);

    // Tab 2: Ordenar páginas — cargar PDF, reordenar, eliminar y guardar copia
    await page.locator('#tab-org-ordenar').click();
    await page.locator('#btn-org-elegir-pdf-ordenar').click();

    const tarjetas = page.getByTestId('org-pagina-card');
    await expect(tarjetas).toHaveCount(3);

    // Mover página 1 a la derecha (orden: 1, 0, 2)
    await tarjetas.nth(0).getByTestId('btn-org-pagina-der').click();
    // Eliminar la tercera página (orden: 1, 0)
    await tarjetas.nth(2).getByTestId('btn-org-eliminar-pagina').click();
    await expect(tarjetas).toHaveCount(2);

    // Eliminar otra página -> queda 1 y su botón de eliminar debe deshabilitarse
    await tarjetas.nth(1).getByTestId('btn-org-eliminar-pagina').click();
    await expect(tarjetas).toHaveCount(1);
    await expect(tarjetas.nth(0).getByTestId('btn-org-eliminar-pagina')).toBeDisabled();

    await page.locator('#btn-org-ordenar-copia').click();
    const llamadasOrden = await getEelMockCalls(page);
    const llamadaOrden = llamadasOrden.find(
      (c) => c.method === 'guardar_orden_paginas_como_copia'
    );
    expect(llamadaOrden).toBeDefined();
    expect(llamadaOrden!.args[1]).toEqual([1]);
  });

  test('precarga automáticamente el PDF abierto y aplica orden/fusión con Guardado Seguro', async ({
    page,
  }) => {
    await installEelMock(page);
    await page.goto('/');

    // Simular PDF abierto en el lector (estado runtime v3)
    await page.evaluate(() => {
      const w = window as unknown as { __liraApp?: { rutaPDFActual?: string } };
      if (w.__liraApp) w.__liraApp.rutaPDFActual = 'C:/mock/abierto.pdf';
    });

    await page.locator('#btn-zen-menu').click();
    await page.locator('#btn-zen-organizar-pdf').click();
    await expect(page.locator('#modal-organizar-pdf')).toBeVisible();

    // Tab 1 debe incluir automáticamente el PDF abierto
    const items = page.getByTestId('org-pdf-item');
    await expect(items).toHaveCount(1);

    // Agregar más PDFs y aplicar fusión al PDF abierto
    await page.locator('#btn-org-agregar-pdfs').click();
    await expect(items).toHaveCount(3);
    await page.locator('#btn-org-juntar-aplicar').click();

    // Tab 2 debe tener precargadas las 3 miniaturas del PDF abierto
    await page.locator('#tab-org-ordenar').click();
    const tarjetas = page.getByTestId('org-pagina-card');
    await expect(tarjetas).toHaveCount(3);

    // Verificar que ningún SVG visible esté colapsado
    const svgsVisibles = await page.locator('#modal-organizar-pdf svg').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { w: r.width, h: r.height };
      })
    );
    expect(svgsVisibles.length).toBeGreaterThan(5);
    for (const s of svgsVisibles) {
      expect(s.w).toBeGreaterThan(8);
      expect(s.h).toBeGreaterThan(8);
    }

    // Reordenar página 1 hacia la derecha y eliminar página 3, luego aplicar al PDF abierto
    await tarjetas.nth(0).getByTestId('btn-org-pagina-der').click();
    await tarjetas.nth(2).getByTestId('btn-org-eliminar-pagina').click();
    await page.locator('#btn-org-ordenar-aplicar').click();

    const llamadas = await getEelMockCalls(page);
    const llamadaFusion = llamadas.find((c) => c.method === 'aplicar_fusion_pdf_actual');
    expect(llamadaFusion).toBeDefined();
    expect((llamadaFusion!.args[0] as string[]).length).toBe(3);

    const llamadaAplicar = llamadas.find((c) => c.method === 'aplicar_orden_paginas_pdf_actual');
    expect(llamadaAplicar).toBeDefined();
    expect(llamadaAplicar!.args[0]).toEqual([1, 0]);
  });

  test('reordena páginas en Tab 2 y PDFs en Tab 1 mediante drag-and-drop real con Pointer Events', async ({
    page,
  }) => {
    await installEelMock(page);
    await page.goto('/');

    await page.locator('#btn-zen-menu').click();
    await page.locator('#btn-zen-organizar-pdf').click();
    await expect(page.locator('#modal-organizar-pdf')).toBeVisible();

    // Tab 1: arrastrar el primer PDF debajo del segundo PDF sin usar botones de flecha
    await page.locator('#btn-org-agregar-pdfs').click();
    const items = page.getByTestId('org-pdf-item');
    await expect(items).toHaveCount(2);

    const boxPdf0 = (await items.nth(0).boundingBox())!;
    const boxPdf1 = (await items.nth(1).boundingBox())!;
    await page.mouse.move(boxPdf0.x + boxPdf0.width / 2, boxPdf0.y + boxPdf0.height / 2);
    await page.mouse.down();
    await page.mouse.move(boxPdf1.x + boxPdf1.width / 2, boxPdf1.y + boxPdf1.height * 0.8, {
      steps: 10,
    });
    await page.mouse.up();

    await page.locator('#btn-org-juntar-copia').click();
    const llamadasJuntar = await getEelMockCalls(page);
    const llamadaJuntar = llamadasJuntar.find((c) => c.method === 'juntar_pdfs_como_copia');
    expect(llamadaJuntar).toBeDefined();
    expect(llamadaJuntar!.args[0]).toEqual(['C:/mock/dos.pdf', 'C:/mock/uno.pdf']);

    // Tab 2: arrastrar tarjeta 1 hacia el lado derecho de tarjeta 3 -> [1, 2, 0]
    await page.locator('#tab-org-ordenar').click();
    await page.locator('#btn-org-elegir-pdf-ordenar').click();
    const tarjetas = page.getByTestId('org-pagina-card');
    await expect(tarjetas).toHaveCount(3);

    const boxCard0 = (await tarjetas.nth(0).boundingBox())!;
    const boxCard2 = (await tarjetas.nth(2).boundingBox())!;
    await page.mouse.move(boxCard0.x + boxCard0.width / 2, boxCard0.y + boxCard0.height / 2);
    await page.mouse.down();
    await page.mouse.move(boxCard2.x + boxCard2.width * 0.8, boxCard2.y + boxCard2.height / 2, {
      steps: 10,
    });
    await page.mouse.up();

    await page.locator('#btn-org-ordenar-copia').click();
    const llamadasOrden = await getEelMockCalls(page);
    const llamadaOrden = llamadasOrden.find(
      (c) => c.method === 'guardar_orden_paginas_como_copia'
    );
    expect(llamadaOrden).toBeDefined();
    expect(llamadaOrden!.args[1]).toEqual([1, 2, 0]);
  });

  test('carga progresiva de miniaturas en múltiples lotes nunca muestra eliminadas negativas', async ({
    page,
  }) => {
    await installEelMock(page);
    await page.goto('/');

    // Sobrescribir mock para simular 30 páginas en 2 lotes (24 + 6)
    await page.evaluate(() => {
      const eel = (window as unknown as { eel?: Record<string, unknown> }).eel;
      if (!eel) return;
      eel.obtener_miniaturas_organizador =
        (ruta: string, inicio = 0, cantidad = 24) =>
        async () => {
          const total = 30;
          const fin = Math.min(total, inicio + cantidad);
          const paginas = [];
          for (let i = inicio; i < fin; i += 1) {
            paginas.push({ indice: i, miniatura: '' });
          }
          return {
            ok: true,
            ruta: ruta || 'C:/mock/grande.pdf',
            nombre: 'grande.pdf',
            total_paginas: total,
            paginas,
          };
        };
    });

    await page.locator('#btn-zen-menu').click();
    await page.locator('#btn-zen-organizar-pdf').click();
    await page.locator('#tab-org-ordenar').click();
    await page.locator('#btn-org-elegir-pdf-ordenar').click();

    await expect(page.getByTestId('org-pagina-card')).toHaveCount(30);
    await expect(page.locator('.org-badge-eliminadas')).toHaveCount(0);

    // El botón debe decir "Restaurar" (no "Restaurar orden")
    await expect(page.locator('#btn-org-restaurar-orden')).toContainText('Restaurar');

    // Escribir posición numérica en la tarjeta 1 para moverla directamente a la posición 30
    const primerInput = page.getByTestId('org-pagina-card').nth(0).getByTestId('input-org-pagina-pos');
    await primerInput.click();
    await primerInput.fill('30');
    await primerInput.press('Enter');

    await page.locator('#btn-org-ordenar-copia').click();
    const llamadas = await getEelMockCalls(page);
    const llamadaOrden = llamadas.find((c) => c.method === 'guardar_orden_paginas_como_copia');
    expect(llamadaOrden).toBeDefined();
    const ordenEnviado = llamadaOrden!.args[1] as number[];
    expect(ordenEnviado.length).toBe(30);
    expect(ordenEnviado[0]).toBe(1);
    expect(ordenEnviado[29]).toBe(0);
  });
});
