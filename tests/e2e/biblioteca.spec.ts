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
    { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: [LIBRO_GUTENDEX] },
    { id: 'dominio_publico', titulo_key: 'bib-carril-dominio-publico', libros: [LIBRO_GUTENDEX] },
    {
      id: 'catalogo_externo',
      titulo_key: 'bib-carril-catalogo-externo',
      solo_referencia: true,
      libros: [LIBRO_OPENLIBRARY],
    },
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

async function prepararAppEnModoZen(page: Page, mantenerBienvenida = false) {
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('#pantalla-carga')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate((conBienvenida: boolean) => {
    const app = (window as unknown as { __liraApp: ZenAppWindow }).__liraApp;
    if (!conBienvenida) {
      app._destruirBienvenida?.();
      document.getElementById('pantalla-bienvenida')?.remove();
    }
    app.toggleModoZen?.(true);
    app.toggleZenMenu?.();
  }, mantenerBienvenida);
  await expect(page.locator('#zen-panel-menu')).toBeVisible();
}

test.describe('LiraLoud v3 — Biblioteca visual por carriles ([IDEA-001])', () => {
  test('abre desde zen-grid-menu, muestra carriles del catálogo, busca, marca favoritos y descarga/abre libro', async ({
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

    await prepararAppEnModoZen(page, true);
    await expect(page.locator('#lira-bienvenida')).toBeVisible();

    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    // Verifica hero, carriles descargables y apartado separado de libros sin descarga directa
    await expect(page.locator('.bib-hero')).toContainText('Don Quijote de la Mancha');
    await expect(page.locator('[data-shelf-id="seguir_leyendo"]')).toContainText('Mi Libro Local.pdf');
    await expect(page.locator('[data-shelf-id="favoritos"]')).toContainText('Cien años de soledad');
    await expect(page.locator('[data-shelf-id="sugerencias"]')).toContainText('Classics');
    await expect(page.locator('[data-shelf-id="famosos"]')).toBeVisible();
    await expect(page.locator('[data-shelf-id="dominio_publico"]')).toBeVisible();
    await expect(page.locator('[data-testid="bib-external-section"]')).toContainText(
      'Cien años de soledad'
    );

    // Filtro "Leíbles aquí" oculta libros no leíbles y el apartado externo
    await page.locator('[data-filter="leibles"]').click();
    await expect(page.locator('[data-shelf-id="favoritos"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="bib-external-section"]')).toHaveCount(0);
    await expect(page.locator('[data-shelf-id="seguir_leyendo"]')).toBeVisible();
    await page.locator('[data-filter="todos"]').click();

    // Búsqueda por API
    await page.locator('#input-busqueda-biblioteca').fill('quijote');
    await page.locator('#btn-bib-buscar').click();
    await expect(page.locator('[data-testid="bib-search-results"]')).toBeVisible();
    await expect(page.locator('[data-testid="bib-search-downloadable"]')).toContainText(
      'Don Quijote de la Mancha'
    );

    // Abrir detalle del libro, añadir a favoritos y descargar/abrir en LiraLoud (oculta #lira-bienvenida)
    await page.locator('[data-testid="bib-search-downloadable"] .bib-card').first().click();
    await expect(page.locator('.bib-detail-panel')).toBeVisible();

    await page.locator('#btn-bib-detalle-fav').click();
    await page.locator('#btn-bib-descargar-leer').click();
    await expect(page.locator('#modal-biblioteca')).toBeHidden();
    await expect(page.locator('#lira-bienvenida')).toBeHidden();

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

  test('se muestra por encima de la barra Zen y controles flotantes con fondo difuminado', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    await installEelMock(page, {
      obtener_catalogo_biblioteca: CATALOGO_ONLINE,
    });

    await prepararAppEnModoZen(page);
    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    const estilos = await page.evaluate(() => {
      const modal = document.getElementById('modal-biblioteca');
      const config = document.getElementById('modalConfig');
      const input = document.getElementById('input-busqueda-biblioteca');
      if (!modal || !config || !input) return null;

      const modalStyle = window.getComputedStyle(modal);
      const configStyle = window.getComputedStyle(config);
      const rect = input.getBoundingClientRect();
      const topEl = document.elementFromPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2,
      );

      return {
        modalZIndex: Number(modalStyle.zIndex),
        configZIndex: Number(configStyle.zIndex),
        modalBackdropFilter: modalStyle.backdropFilter,
        configBackdropFilter: configStyle.backdropFilter,
        inputCubiertoPorModal: Boolean(topEl && modal.contains(topEl)),
      };
    });

    expect(estilos).not.toBeNull();
    expect(estilos!.modalZIndex).toBeGreaterThanOrEqual(estilos!.configZIndex);
    expect(estilos!.modalBackdropFilter).toBe(estilos!.configBackdropFilter);
    expect(estilos!.modalBackdropFilter).toContain('blur(8px)');
    expect(estilos!.inputCubiertoPorModal).toBe(true);

    // Verificar que los botones de icono (refrescar, cerrar, flechas de carril, favorito)
    // no colapsen sus SVGs por el padding global de button.
    const tamaniosIconos = await page.evaluate(() => {
      const selectores = [
        '#btn-bib-refrescar svg',
        '#btn-bib-cerrar svg',
        '.bib-scroll-btn svg',
        '.bib-card-fav-btn svg',
      ];
      return selectores.map((selector) => {
        const el = document.querySelector(selector);
        const rect = el?.getBoundingClientRect();
        return {
          selector,
          width: rect ? Math.round(rect.width) : 0,
          height: rect ? Math.round(rect.height) : 0,
        };
      });
    });

    for (const icono of tamaniosIconos) {
      expect(icono.width, `${icono.selector} width`).toBeGreaterThanOrEqual(14);
      expect(icono.height, `${icono.selector} height`).toBeGreaterThanOrEqual(14);
    }

    // También verificar el botón de cerrar del detalle del libro
    await page.locator('.bib-card').first().click();
    await expect(page.locator('.bib-detail-panel')).toBeVisible();
    const detalleCloseRect = await page.locator('.bib-detail-close svg').boundingBox();
    expect(detalleCloseRect?.width ?? 0).toBeGreaterThanOrEqual(14);
    expect(detalleCloseRect?.height ?? 0).toBeGreaterThanOrEqual(14);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('las portadas de tarjeta, hero y detalle usan referrerpolicy="no-referrer"', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );
    await page.route('https://uploads.mangadex.org/covers/**', (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: png1x1 }),
    );

    const libroConPortada: LibroCatalogo = {
      ...LIBRO_GUTENDEX,
      id: 'mangadex:demo-1',
      fuente: 'mangadex',
      categoria: 'manga',
      titulo: 'Manga Demo',
      portada_url: 'https://uploads.mangadex.org/covers/demo-1/cover.256.jpg',
    };

    await installEelMock(page, {
      obtener_catalogo_biblioteca: {
        ...CATALOGO_ONLINE,
        destacado: libroConPortada,
        carriles: [
          { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: [libroConPortada] },
        ],
      },
    });

    await prepararAppEnModoZen(page);
    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    await expect(page.locator('.bib-hero-cover img')).toHaveAttribute(
      'referrerpolicy',
      'no-referrer',
    );
    await expect(page.locator('.bib-card-cover img').first()).toHaveAttribute(
      'referrerpolicy',
      'no-referrer',
    );

    await page.locator('.bib-card').first().click();
    await expect(page.locator('.bib-detail-cover img')).toHaveAttribute(
      'referrerpolicy',
      'no-referrer',
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('filtra por pestañas de formato (Libros, Cómics, Manga/Manhwa), muestra géneros y abre capítulo MangaDex en PDF', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    const comicArchive: LibroCatalogo = {
      id: 'archive:comic-01',
      fuente: 'archive',
      categoria: 'comic',
      titulo: 'Golden Age Hero #1',
      autores: ['Public Domain Comics'],
      idiomas: ['en'],
      temas: ['Comics', 'Action'],
      portada_url: '',
      sinopsis: 'Cómic clásico de dominio público en PDF.',
      anio: 1945,
      descargas: 3500,
      leible_en_app: true,
      formato_descarga: 'pdf',
      url_descarga: 'archive_id:comic-01',
      url_externa: 'https://archive.org/details/comic-01',
      ruta_local: '',
      ultima_pagina: 0,
      es_favorito: false,
      en_leidos: false,
    };

    const mangaItem: LibroCatalogo = {
      id: 'mangadex:11111111-2222-3333-4444-555555555555',
      fuente: 'mangadex',
      categoria: 'manhwa',
      titulo: 'Cazador de Sombras',
      autores: ['Autor Corea'],
      idiomas: ['es'],
      temas: ['Action', 'Adventure'],
      portada_url: '',
      sinopsis: 'Manhwa de acción disponible por capítulos.',
      anio: 2022,
      descargas: 0,
      leible_en_app: true,
      formato_descarga: 'mangadex_capitulos',
      url_descarga: '',
      url_externa: 'https://mangadex.org/title/11111111-2222-3333-4444-555555555555',
      ruta_local: '',
      ultima_pagina: 0,
      es_favorito: false,
      en_leidos: false,
    };

    const catalogoFase2: CatalogoBibliotecaRespuesta = {
      ok: true,
      modo_offline: false,
      errores_api: [],
      destacado: LIBRO_GUTENDEX,
      carriles: [
        { id: 'genero_accion_aventura', titulo_key: 'bib-carril-accion-aventura', categoria: 'libro', libros: [LIBRO_GUTENDEX] },
        { id: 'comics_gratis', titulo_key: 'bib-carril-comics', categoria: 'comic', libros: [comicArchive] },
        { id: 'manga_manhwa', titulo_key: 'bib-carril-manga-manhwa', categoria: 'manga', libros: [mangaItem] },
      ],
      perfil: { temas: ['Adventure'], autores: [], idiomas: ['es'] },
      actualizado_en: '2026-12-16T23:00:00Z',
    };

    await installEelMock(page, {
      obtener_catalogo_biblioteca: catalogoFase2,
      obtener_capitulos_mangadex_biblioteca: {
        ok: true,
        manga_id: '11111111-2222-3333-4444-555555555555',
        idiomas_disponibles: ['es', 'es-la', 'en', 'pt-br'],
        capitulos: [
          {
            id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
            capitulo: '1',
            volumen: '1',
            titulo: 'El despertar',
            idioma: 'es',
            paginas: 18,
            es_externo: false,
            url_externa: '',
          },
        ],
      },
      descargar_capitulo_mangadex_biblioteca: {
        ok: true,
        ruta_local: 'C:/libros_biblioteca/mangadex_cap_1.pdf',
        formato: 'pdf',
        id: mangaItem.id,
        paginas: 18,
      },
    });

    await prepararAppEnModoZen(page, true);
    await expect(page.locator('#lira-bienvenida')).toBeVisible();

    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('[data-testid="bib-format-tabs"]')).toBeVisible();

    // Pestaña Cómics muestra solo cómics
    await page.locator('[data-tab-format="comic"]').click();
    await expect(page.locator('[data-shelf-id="comics_gratis"]')).toContainText('Golden Age Hero #1');
    await expect(page.locator('[data-shelf-id="manga_manhwa"]')).toHaveCount(0);

    // Pestaña Manga y Manhwa muestra solo manga/manhwa y abre selector de capítulos
    await page.locator('[data-tab-format="manga"]').click();
    await expect(page.locator('[data-shelf-id="manga_manhwa"]')).toContainText('Cazador de Sombras');
    await page.locator('[data-shelf-id="manga_manhwa"] .bib-card').first().click();

    await expect(page.locator('[data-testid="bib-chapters-list"]')).toBeVisible();
    const langSelect = page.locator('[data-testid="bib-chapters-lang-select"]');
    await expect(langSelect).toBeVisible();
    await expect(langSelect.locator('option')).toHaveCount(4);
    await expect(langSelect.locator('option[value="todos"]')).toHaveCount(0);
    await expect(langSelect).toHaveValue('es');

    // Cambiar idioma desde el dropdown recarga capítulos pidiendo ese idioma
    await langSelect.selectOption('pt-br');
    await expect(langSelect).toHaveValue('pt-br');
    await expect(page.locator('[data-testid="bib-chapters-list"]')).toContainText('Cap. 1');

    // Descargar capítulo compila PDF, cierra modal y oculta #lira-bienvenida
    await page.locator('[data-chapter-id="aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"] button').click();
    await expect(page.locator('#modal-biblioteca')).toBeHidden();
    await expect(page.locator('#lira-bienvenida')).toBeHidden();

    const calls = await getEelMockCalls(page);
    const capCalls = calls.filter((c) => c.method === 'obtener_capitulos_mangadex_biblioteca');
    expect(capCalls.length).toBeGreaterThanOrEqual(2);
    expect(capCalls.some((c) => c.args[2] === 'pt-br')).toBe(true);
    expect(calls.some((c) => c.method === 'descargar_capitulo_mangadex_biblioteca')).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('filtro de contenido explícito está a la izquierda de actualizar, activado por defecto y exige fecha +18 al desactivar', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    await installEelMock(page, {
      obtener_catalogo_biblioteca: { ...CATALOGO_ONLINE, filtro_explicito: true },
      establecer_filtro_explicito_biblioteca: { ok: true, filtro_explicito: false, edad: 30 },
    });

    await prepararAppEnModoZen(page);
    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    const btnFiltro = page.locator('#btn-bib-filtro-explicito');
    const btnRefrescar = page.locator('#btn-bib-refrescar');
    await expect(btnFiltro).toBeVisible();
    await expect(btnFiltro).toHaveAttribute('aria-pressed', 'true');

    // Verificar posición a la izquierda de Actualizar
    const boxFiltro = await btnFiltro.boundingBox();
    const boxRefrescar = await btnRefrescar.boundingBox();
    expect(boxFiltro).not.toBeNull();
    expect(boxRefrescar).not.toBeNull();
    expect((boxFiltro?.x ?? 0) + (boxFiltro?.width ?? 0)).toBeLessThanOrEqual((boxRefrescar?.x ?? 0) + 1);

    // Clic para desactivar -> abre modal de verificación de edad
    await btnFiltro.click();
    await expect(page.locator('#modal-bib-verificacion-edad')).toBeVisible();

    // Menor de edad -> muestra error y mantiene el filtro activado
    await page.locator('#input-bib-fecha-nacimiento').fill('2015-06-15');
    await page.locator('#btn-bib-edad-confirmar').click();
    await expect(page.locator('[data-testid="bib-age-error"]')).toBeVisible();
    await expect(btnFiltro).toHaveAttribute('aria-pressed', 'true');

    // Mayor de edad (+18) -> cierra modal y desactiva el filtro
    await page.locator('#input-bib-fecha-nacimiento').fill('1995-04-10');
    await page.locator('#btn-bib-edad-confirmar').click();
    await expect(page.locator('#modal-bib-verificacion-edad')).toHaveCount(0);
    await expect(btnFiltro).toHaveAttribute('aria-pressed', 'false');

    // Reactivar filtro -> inmediato sin volver a pedir fecha
    await btnFiltro.click();
    await expect(page.locator('#modal-bib-verificacion-edad')).toHaveCount(0);
    await expect(btnFiltro).toHaveAttribute('aria-pressed', 'true');

    const calls = await getEelMockCalls(page);
    const filtroCalls = calls.filter((c) => c.method === 'establecer_filtro_explicito_biblioteca');
    expect(filtroCalls.length).toBeGreaterThanOrEqual(2);
    expect(filtroCalls[0].args[0]).toBe(false);
    expect(filtroCalls[0].args[1]).toBe('1995-04-10');
    expect(filtroCalls[1].args[0]).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('pestaña Mis libros permite crear etiquetas, etiquetar con clic derecho y muestra carriles por etiqueta', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachListeners(page);

    await installEelMock(page, {
      obtener_catalogo_biblioteca: {
        ...CATALOGO_ONLINE,
        etiquetas_personalizadas: [],
        mis_libros: [LIBRO_LOCAL, LIBRO_OPENLIBRARY],
      },
      crear_etiqueta_biblioteca: {
        ok: true,
        nombre: 'Estudio',
        etiquetas_personalizadas: ['Estudio'],
      },
      alternar_etiqueta_libro_biblioteca: {
        ok: true,
        id: LIBRO_LOCAL.id,
        etiqueta: 'Estudio',
        asignada: true,
        etiquetas_usuario: ['Estudio'],
        etiquetas_personalizadas: ['Estudio'],
        mis_libros: [{ ...LIBRO_LOCAL, etiquetas_usuario: ['Estudio'] }, LIBRO_OPENLIBRARY],
      },
    });

    await prepararAppEnModoZen(page);
    await page.locator('#btn-zen-biblioteca').click();
    await expect(page.locator('#modal-biblioteca')).toBeVisible();

    // Abrir pestaña "Mis libros"
    await page.locator('[data-tab-format="mis_libros"]').click();
    await expect(page.locator('[data-testid="bib-mybooks-view"]')).toBeVisible();
    await expect(page.locator('[data-shelf-id="mis_libros_todos"]')).toContainText('Mi Libro Local.pdf');

    // Crear etiqueta personalizada "Estudio"
    await page.locator('#input-bib-nueva-etiqueta').fill('Estudio');
    await page.locator('#btn-bib-crear-etiqueta').click();
    await expect(page.locator('[data-testid="bib-custom-tags-list"]')).toContainText('Estudio');

    // Clic derecho sobre un libro abre el menú contextual de etiquetas
    await page
      .locator(`[data-shelf-id="mis_libros_todos"] [data-book-id="${LIBRO_LOCAL.id}"]`)
      .click({ button: 'right' });
    await expect(page.locator('[data-testid="bib-book-context-menu"]')).toBeVisible();

    // Asignar etiqueta "Estudio" crea el carril personalizado "Estudio" con ese libro
    await page.locator('[data-ctx-tag="Estudio"]').click();
    await expect(page.locator('[data-shelf-id="etiqueta_estudio"]')).toBeVisible();
    await expect(page.locator('[data-shelf-id="etiqueta_estudio"]')).toContainText('Mi Libro Local.pdf');

    const calls = await getEelMockCalls(page);
    expect(calls.some((c) => c.method === 'crear_etiqueta_biblioteca')).toBe(true);
    expect(calls.some((c) => c.method === 'alternar_etiqueta_libro_biblioteca')).toBe(true);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
