import { expect, test, type Page } from '@playwright/test';
import type {
  BusquedaBibliotecaRespuesta,
  CatalogoBibliotecaRespuesta,
  LibroCatalogo,
} from '../../web/src/engines/herramientas/bibliotecaPure';
import { getEelMockCalls, installEelMock } from './mocks/eelMock';

interface ZenAppWindow {
  toggleModoZen?: (activo: boolean) => void;
  toggleZenMenu?: (forceClose?: boolean) => void;
  _destruirBienvenida?: () => void;
}

const LIBRO_LOCAL: LibroCatalogo = {
  id: 'local:abc123456789',
  fuente: 'local',
  titulo: 'Mi Libro Local.pdf',
  autores: ['Biblioteca local'],
  idiomas: ['es'],
  temas: ['Estudio'],
  portada_url: '',
  sinopsis: '',
  anio: null,
  descargas: 0,
  leible_en_app: true,
  formato_descarga: 'local',
  url_descarga: '',
  url_externa: '',
  ruta_local: 'C:/libros/mi_libro_local.pdf',
  ultima_pagina: 14,
  es_favorito: false,
  en_leidos: true,
};

const LIBRO_GUTENDEX: LibroCatalogo = {
  id: 'gutendex:2000',
  fuente: 'gutendex',
  titulo: 'Don Quijote de la Mancha',
  autores: ['Cervantes Saavedra, Miguel de'],
  idiomas: ['es'],
  temas: ['Adventure', 'Classics'],
  portada_url: '',
  sinopsis: 'Clásico de la literatura universal en dominio público.',
  anio: 1605,
  descargas: 42000,
  leible_en_app: true,
  formato_descarga: 'epub',
  url_descarga: 'https://www.gutenberg.org/ebooks/2000.epub.images',
  url_externa: 'https://www.gutenberg.org/ebooks/2000',
  ruta_local: '',
  ultima_pagina: 0,
  es_favorito: false,
  en_leidos: false,
};

const LIBRO_OPENLIBRARY: LibroCatalogo = {
  id: 'openlibrary:OL1W',
  fuente: 'openlibrary',
  titulo: 'Cien años de soledad',
  autores: ['Gabriel García Márquez'],
  idiomas: ['es'],
  temas: ['Fiction', 'Magical realism'],
  portada_url: '',
  sinopsis: 'Saga familiar en Macondo.',
  anio: 1967,
  descargas: 150,
  leible_en_app: false,
  formato_descarga: '',
  url_descarga: '',
  url_externa: 'https://openlibrary.org/works/OL1W',
  ruta_local: '',
  ultima_pagina: 0,
  es_favorito: true,
  en_leidos: false,
};

const CATALOGO_ONLINE: CatalogoBibliotecaRespuesta = {
  ok: true,
  modo_offline: false,
  errores_api: [],
  destacado: LIBRO_GUTENDEX,
  carriles: [
    { id: 'seguir_leyendo', titulo_key: 'bib-carril-seguir-leyendo', libros: [LIBRO_LOCAL] },
    { id: 'favoritos', titulo_key: 'bib-carril-favoritos', libros: [LIBRO_OPENLIBRARY] },
    {
      id: 'sugerencias',
      titulo_key: 'bib-carril-sugerencias',
      libros: [LIBRO_GUTENDEX],
      razon_personalizacion: {
        tipo: 'actividad',
        temas: ['Classics'],
        autores: ['Cervantes'],
        idiomas: ['es'],
      },
    },
    { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: [LIBRO_OPENLIBRARY] },
    { id: 'dominio_publico', titulo_key: 'bib-carril-dominio-publico', libros: [LIBRO_GUTENDEX] },
  ],
  perfil: { temas: ['Classics'], autores: ['Cervantes'], idiomas: ['es'] },
  actualizado_en: '2026-12-16T22:00:00Z',
};

const BUSQUEDA_MOCK: BusquedaBibliotecaRespuesta = {
  ok: true,
  consulta: 'quijote',
  modo_offline: false,
  errores_api: [],
  libros: [LIBRO_GUTENDEX],
  total: 1,
};

function attachListeners(page: Page) {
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

async function prepararAppEnModoZen(page: Page) {
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(() => {
    const app = (window as unknown as { __liraApp: ZenAppWindow }).__liraApp;
    app._destruirBienvenida?.();
    document.getElementById('pantalla-bienvenida')?.remove();
    app.toggleModoZen?.(true);
    app.toggleZenMenu?.();
  });
  await expect(page.locator('#zen-panel-menu')).toBeVisible();
}

test.describe('LiraLoud v3 — Biblioteca estilo Netflix ([IDEA-001])', () => {
  test('abre desde zen-grid-menu, muestra carriles Netflix, busca, marca favoritos y descarga/abre libro', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    await installEelMock(page, {
      obtener_catalogo_biblioteca: CATALOGO_ONLINE,
      buscar_libros_biblioteca: BUSQUEDA_MOCK,
      alternar_favorito_biblioteca: {
        ok: true,
        es_favorito: true,
        id: LIBRO_GUTENDEX.id,
        perfil: CATALOGO_ONLINE.perfil,
      },
      descargar_y_preparar_libro_biblioteca: {
        ok: true,
        ruta_local: 'C:/libros_biblioteca/gutendex_2000.epub',
        formato: 'epub',
        id: LIBRO_GUTENDEX.id,
      },
    });

    await prepararAppEnModoZen(page);

    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    // Verifica hero y carriles Netflix
    await expect(page.locator('.bib-hero')).toContainText('Don Quijote de la Mancha');
    await expect(page.locator('[data-shelf-id="seguir_leyendo"]')).toContainText('Mi Libro Local.pdf');
    await expect(page.locator('[data-shelf-id="favoritos"]')).toContainText('Cien años de soledad');
    await expect(page.locator('[data-shelf-id="sugerencias"]')).toContainText('Classics');
    await expect(page.locator('[data-shelf-id="famosos"]')).toBeVisible();
    await expect(page.locator('[data-shelf-id="dominio_publico"]')).toBeVisible();

    // Filtro "Leíbles aquí" oculta libros no leíbles
    await page.locator('[data-filter="leibles"]').click();
    await expect(page.locator('[data-shelf-id="favoritos"]')).toHaveCount(0);
    await expect(page.locator('[data-shelf-id="seguir_leyendo"]')).toBeVisible();
    await page.locator('[data-filter="todos"]').click();

    // Búsqueda por API
    await page.locator('#input-busqueda-biblioteca').fill('quijote');
    await page.locator('#btn-bib-buscar').click();
    await expect(page.locator('[data-testid="bib-search-results"]')).toBeVisible();
    await expect(page.locator('[data-testid="bib-search-results"]')).toContainText(
      'Don Quijote de la Mancha'
    );

    // Abrir detalle del libro, añadir a favoritos y descargar/abrir en LiraLoud
    await page.locator('[data-testid="bib-search-results"] .bib-card').first().click();
    await expect(page.locator('.bib-detail-panel')).toBeVisible();

    await page.locator('#btn-bib-detalle-fav').click();
    await page.locator('#btn-bib-descargar-leer').click();
    await expect(page.locator('#modal-biblioteca')).toBeHidden();

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'obtener_catalogo_biblioteca')).toBe(true);
    expect(calls.some((c) => c.method === 'buscar_libros_biblioteca')).toBe(true);
    expect(calls.some((c) => c.method === 'alternar_favorito_biblioteca')).toBe(true);
    expect(calls.some((c) => c.method === 'descargar_y_preparar_libro_biblioteca')).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('muestra aviso offline no bloqueante y catálogo adaptado del usuario cuando las APIs fallan', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    const catalogoOffline: CatalogoBibliotecaRespuesta = {
      ok: true,
      modo_offline: true,
      errores_api: ['gutendex: ReadTimeout', 'openlibrary: HTTP 503'],
      destacado: LIBRO_LOCAL,
      carriles: [
        { id: 'seguir_leyendo', titulo_key: 'bib-carril-seguir-leyendo', libros: [LIBRO_LOCAL] },
        { id: 'favoritos', titulo_key: 'bib-carril-favoritos', libros: [LIBRO_OPENLIBRARY] },
      ],
      perfil: { temas: ['Estudio'], autores: [], idiomas: ['es'] },
      actualizado_en: '2026-12-16T21:00:00Z',
    };

    await installEelMock(page, {
      obtener_catalogo_biblioteca: catalogoOffline,
    });

    await prepararAppEnModoZen(page);
    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    await expect(page.locator('[data-testid="bib-offline-banner"]')).toBeVisible();
    await expect(page.locator('[data-shelf-id="seguir_leyendo"]')).toContainText('Mi Libro Local.pdf');
    await expect(page.locator('[data-shelf-id="favoritos"]')).toContainText('Cien años de soledad');
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
