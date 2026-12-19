import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarModuloTS(relPath) {
  const entry = path.join(ROOT, relPath);
  const res = buildSync({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    write: false,
    target: 'es2022',
  });
  const code = res.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

const bibPureMod = cargarModuloTS('web/src/engines/herramientas/bibliotecaPure.ts');

const LIBROS_MUESTRA = [
  {
    id: 'gutendex:1',
    fuente: 'gutendex',
    titulo: 'Don Quijote',
    autores: ['Miguel de Cervantes'],
    idiomas: ['es'],
    temas: ['Clásicos'],
    portada_url: '',
    sinopsis: 'Novela clásica',
    anio: 1605,
    descargas: 1000,
    leible_en_app: true,
    formato_descarga: 'epub',
    url_descarga: 'https://www.gutenberg.org/ebooks/2000.epub.images',
    url_externa: 'https://www.gutenberg.org/ebooks/2000',
    ruta_local: '',
    ultima_pagina: 0,
    es_favorito: true,
    en_leidos: false,
  },
  {
    id: 'openlibrary:/works/OL1W',
    fuente: 'openlibrary',
    titulo: 'Cien años de soledad',
    autores: ['Gabriel García Márquez'],
    idiomas: ['es'],
    temas: ['Ficción'],
    portada_url: '',
    sinopsis: '',
    anio: 1967,
    descargas: 0,
    leible_en_app: false,
    formato_descarga: '',
    url_descarga: '',
    url_externa: 'https://openlibrary.org/works/OL1W',
    ruta_local: '',
    ultima_pagina: 0,
    es_favorito: false,
    en_leidos: true,
  },
];

test('bibliotecaPure: filtrarLibrosBiblioteca filtra por todos, leibles y favoritos', async () => {
  const m = await bibPureMod;
  assert.equal(m.filtrarLibrosBiblioteca(LIBROS_MUESTRA, 'todos').length, 2);
  assert.deepEqual(
    m.filtrarLibrosBiblioteca(LIBROS_MUESTRA, 'leibles').map((l) => l.id),
    ['gutendex:1']
  );
  assert.deepEqual(
    m.filtrarLibrosBiblioteca(LIBROS_MUESTRA, 'favoritos').map((l) => l.id),
    ['gutendex:1']
  );
});

test('bibliotecaPure: filtrarCarrilesBiblioteca filtra libros y omite carriles vacíos', async () => {
  const m = await bibPureMod;
  const carriles = [
    { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: LIBROS_MUESTRA },
    { id: 'favoritos', titulo_key: 'bib-carril-favoritos', libros: [LIBROS_MUESTRA[1]] },
  ];
  const filtrados = m.filtrarCarrilesBiblioteca(carriles, 'leibles');
  assert.equal(filtrados.length, 1);
  assert.equal(filtrados[0].id, 'famosos');
  assert.equal(filtrados[0].libros.length, 1);
});

test('bibliotecaPure: separarLibrosDescargables y separarCarrilesBiblioteca priorizan descargables y apartan referencia', async () => {
  const m = await bibPureMod;
  const { descargables, soloReferencia } = m.separarLibrosDescargables([
    LIBROS_MUESTRA[1],
    LIBROS_MUESTRA[0],
  ]);
  assert.deepEqual(descargables.map((l) => l.id), ['gutendex:1']);
  assert.deepEqual(soloReferencia.map((l) => l.id), ['openlibrary:/works/OL1W']);

  const carriles = [
    { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: [LIBROS_MUESTRA[1], LIBROS_MUESTRA[0]] },
    { id: 'catalogo_externo', titulo_key: 'bib-carril-catalogo-externo', solo_referencia: true, libros: [LIBROS_MUESTRA[1]] },
  ];
  const { principales, externos } = m.separarCarrilesBiblioteca(carriles);
  assert.equal(principales.length, 1);
  assert.deepEqual(principales[0].libros.map((l) => l.id), ['gutendex:1']);
  assert.equal(externos.length, 1);
  assert.equal(externos[0].id, 'catalogo_externo');
  assert.deepEqual(externos[0].libros.map((l) => l.id), ['openlibrary:/works/OL1W']);
});

test('bibliotecaPure: actualizarLibroEnCatalogo actualiza sin mutar y sincroniza favoritos', async () => {
  const m = await bibPureMod;
  const catalogo = {
    ok: true,
    modo_offline: false,
    errores_api: [],
    destacado: LIBROS_MUESTRA[1],
    carriles: [
      { id: 'favoritos', titulo_key: 'bib-carril-favoritos', libros: [LIBROS_MUESTRA[0]] },
      { id: 'famosos', titulo_key: 'bib-carril-famosos', libros: LIBROS_MUESTRA },
    ],
    perfil: { temas: [], autores: [], idiomas: ['es'] },
    actualizado_en: '2026-01-01T00:00:00Z',
  };

  const actualizado = m.actualizarLibroEnCatalogo(catalogo, 'openlibrary:/works/OL1W', {
    es_favorito: true,
  });
  assert.equal(catalogo.destacado.es_favorito, false);
  assert.equal(actualizado.destacado.es_favorito, true);
  const carrilFav = actualizado.carriles.find((c) => c.id === 'favoritos');
  assert.equal(carrilFav.libros.length, 2);

  const quitado = m.actualizarLibroEnCatalogo(actualizado, 'openlibrary:/works/OL1W', {
    es_favorito: false,
  });
  const carrilFav2 = quitado.carriles.find((c) => c.id === 'favoritos');
  assert.equal(carrilFav2.libros.length, 1);
});

test('bibliotecaPure: obtenerInicialesPortada genera iniciales limpias', async () => {
  const m = await bibPureMod;
  assert.equal(m.obtenerInicialesPortada('Don Quijote'), 'DQ');
  assert.equal(m.obtenerInicialesPortada('1984'), '19');
  assert.equal(m.obtenerInicialesPortada('   '), 'LB');
});

test('bibliotecaPure: normalizarListaTexto maneja undefined y valores no array sin fallar', async () => {
  const m = await bibPureMod;
  assert.deepEqual(m.normalizarListaTexto(undefined), []);
  assert.deepEqual(m.normalizarListaTexto(null), []);
  assert.deepEqual(m.normalizarListaTexto(['Autor 1', '', null]), ['Autor 1']);
});

test('bibliotecaPure: construirFallbackOfflineLocal preserva catálogo y marca modo_offline', async () => {
  const m = await bibPureMod;
  const vacio = m.construirFallbackOfflineLocal(null, 'Sin red');
  assert.equal(vacio.ok, true);
  assert.equal(vacio.modo_offline, true);
  assert.deepEqual(vacio.errores_api, ['Sin red']);
  assert.deepEqual(vacio.carriles, []);

  const existente = {
    ok: true,
    modo_offline: false,
    errores_api: [],
    destacado: LIBROS_MUESTRA[0],
    carriles: [{ id: 'famosos', titulo_key: 'bib-carril-famosos', libros: LIBROS_MUESTRA }],
    perfil: { temas: ['Clásicos'], autores: [], idiomas: ['es'] },
    actualizado_en: '2026-01-01T00:00:00Z',
  };
  const conFallback = m.construirFallbackOfflineLocal(existente, 'Timeout');
  assert.equal(conFallback.modo_offline, true);
  assert.equal(conFallback.carriles.length, 1);
  assert.deepEqual(conFallback.errores_api, ['Timeout']);
});

test('bibliotecaPure: extraerIdiomaUiActual retorna código de idioma válido en entorno Node', async () => {
  const m = await bibPureMod;
  const lang = m.extraerIdiomaUiActual();
  assert.equal(typeof lang, 'string');
  assert.ok(lang.length >= 2);
});

const LIBROS_FORMATOS = [
  ...LIBROS_MUESTRA,
  {
    id: 'archive:comic-1',
    fuente: 'archive',
    categoria: 'comic',
    titulo: 'Classic Comic #1',
    autores: ['Artist'],
    idiomas: ['en'],
    temas: ['Comics'],
    portada_url: 'https://archive.org/services/img/comic-1',
    sinopsis: '',
    anio: 1950,
    descargas: 50,
    leible_en_app: true,
    formato_descarga: 'pdf',
    url_descarga: 'archive_id:comic-1',
    url_externa: 'https://archive.org/details/comic-1',
    ruta_local: '',
    ultima_pagina: 0,
    es_favorito: true,
    en_leidos: false,
  },
  {
    id: 'mangadex:11111111-2222-3333-4444-555555555555',
    fuente: 'mangadex',
    categoria: 'manga',
    titulo: 'Sample Manga',
    autores: ['Mangaka'],
    idiomas: ['ja', 'es'],
    temas: ['Action'],
    portada_url: '',
    sinopsis: '',
    anio: 2020,
    descargas: 0,
    leible_en_app: true,
    formato_descarga: 'mangadex_capitulos',
    url_descarga: '',
    url_externa: 'https://mangadex.org/title/11111111-2222-3333-4444-555555555555',
    ruta_local: '',
    ultima_pagina: 0,
    es_favorito: false,
    en_leidos: false,
  },
  {
    id: 'mangadex:aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    fuente: 'mangadex',
    categoria: 'manhwa',
    titulo: 'Sample Manhwa',
    autores: ['Author'],
    idiomas: ['ko', 'en'],
    temas: ['Fantasy'],
    portada_url: '',
    sinopsis: '',
    anio: 2021,
    descargas: 0,
    leible_en_app: true,
    formato_descarga: 'mangadex_capitulos',
    url_descarga: '',
    url_externa: 'https://mangadex.org/title/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    ruta_local: '',
    ultima_pagina: 0,
    es_favorito: false,
    en_leidos: false,
  },
];

test('bibliotecaPure: coincideCategoriaLibro clasifica todos, libro, comic y manga/manhwa', async () => {
  const m = await bibPureMod;
  const libroSinCat = LIBROS_FORMATOS[0];
  const comic = LIBROS_FORMATOS[2];
  const manga = LIBROS_FORMATOS[3];
  const manhwa = LIBROS_FORMATOS[4];

  assert.equal(m.coincideCategoriaLibro(libroSinCat, 'todos'), true);
  assert.equal(m.coincideCategoriaLibro(comic, 'todos'), true);
  assert.equal(m.coincideCategoriaLibro(libroSinCat, 'libro'), true);
  assert.equal(m.coincideCategoriaLibro(comic, 'libro'), false);
  assert.equal(m.coincideCategoriaLibro(comic, 'comic'), true);
  assert.equal(m.coincideCategoriaLibro(manga, 'comic'), false);
  assert.equal(m.coincideCategoriaLibro(manga, 'manga'), true);
  assert.equal(m.coincideCategoriaLibro(manhwa, 'manga'), true);
  assert.equal(m.coincideCategoriaLibro(libroSinCat, 'manga'), false);
});

test('bibliotecaPure: filtrarLibrosPorTabYFiltro combina tab de formato y filtro', async () => {
  const m = await bibPureMod;
  assert.equal(m.filtrarLibrosPorTabYFiltro(LIBROS_FORMATOS, 'todos', 'todos').length, 5);
  assert.deepEqual(
    m.filtrarLibrosPorTabYFiltro(LIBROS_FORMATOS, 'comic', 'favoritos').map((l) => l.id),
    ['archive:comic-1']
  );
  assert.deepEqual(
    m.filtrarLibrosPorTabYFiltro(LIBROS_FORMATOS, 'manga', 'todos').map((l) => l.id),
    [
      'mangadex:11111111-2222-3333-4444-555555555555',
      'mangadex:aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    ]
  );
  assert.deepEqual(
    m.filtrarLibrosPorTabYFiltro(LIBROS_FORMATOS, 'libro', 'leibles').map((l) => l.id),
    ['gutendex:1']
  );
});

test('bibliotecaPure: filtrarCarrilesPorTabYFiltro filtra carriles, mantiene orden y omite vacíos', async () => {
  const m = await bibPureMod;
  const carriles = [
    { id: 'famosos', titulo_key: 'bib-carril-famosos', categoria: 'libro', libros: [LIBROS_FORMATOS[0], LIBROS_FORMATOS[1]] },
    { id: 'comics_gratis', titulo_key: 'bib-carril-comics', categoria: 'comic', libros: [LIBROS_FORMATOS[2]] },
    { id: 'manga_manhwa', titulo_key: 'bib-carril-manga-manhwa', categoria: 'manga', libros: [LIBROS_FORMATOS[3], LIBROS_FORMATOS[4]] },
  ];

  const soloManga = m.filtrarCarrilesPorTabYFiltro(carriles, 'manga', 'todos');
  assert.equal(soloManga.length, 1);
  assert.equal(soloManga[0].id, 'manga_manhwa');
  assert.equal(soloManga[0].libros.length, 2);

  const todosLeibles = m.filtrarCarrilesPorTabYFiltro(carriles, 'todos', 'leibles');
  assert.deepEqual(todosLeibles.map((c) => c.id), ['famosos', 'comics_gratis', 'manga_manhwa']);
  assert.equal(todosLeibles[0].libros.length, 1);
});

test('bibliotecaPure: extraerMangaIdDesdeLibro extrae UUID solo para fuente mangadex', async () => {
  const m = await bibPureMod;
  assert.equal(
    m.extraerMangaIdDesdeLibro(LIBROS_FORMATOS[3]),
    '11111111-2222-3333-4444-555555555555'
  );
  assert.equal(m.extraerMangaIdDesdeLibro(LIBROS_FORMATOS[0]), null);
  assert.equal(m.extraerMangaIdDesdeLibro(LIBROS_FORMATOS[2]), null);
});

test('bibliotecaPure: validarMayoriaEdadFecha valida 18+, frontera exacta y rechaza inválidas/menores', async () => {
  const m = await bibPureMod;
  const hoy = new Date(2026, 11, 17); // 2026-12-17

  const exacto18 = m.validarMayoriaEdadFecha('2008-12-17', hoy);
  assert.equal(exacto18.valido, true);
  assert.equal(exacto18.mayorDeEdad, true);
  assert.equal(exacto18.edad, 18);

  const faltaUnDia = m.validarMayoriaEdadFecha('2008-12-18', hoy);
  assert.equal(faltaUnDia.valido, true);
  assert.equal(faltaUnDia.mayorDeEdad, false);
  assert.equal(faltaUnDia.codigoError, 'menor_de_edad');

  const futuro = m.validarMayoriaEdadFecha('2030-01-01', hoy);
  assert.equal(futuro.valido, false);
  assert.equal(futuro.codigoError, 'fecha_invalida');

  const imposible = m.validarMayoriaEdadFecha('2000-02-31', hoy);
  assert.equal(imposible.valido, false);
  assert.equal(imposible.codigoError, 'fecha_invalida');
});

test('bibliotecaPure: construirCarrilesMisLibros arma carril base y carriles por etiqueta personalizada', async () => {
  const m = await bibPureMod;
  const l1 = { ...LIBROS_FORMATOS[0], es_favorito: true, etiquetas_usuario: ['Estudio', 'Clásicos'] };
  const l2 = { ...LIBROS_FORMATOS[2], es_favorito: false, en_leidos: true, etiquetas_usuario: ['Clásicos'] };
  const carriles = m.construirCarrilesMisLibros([l1, l2], ['Estudio', 'Clásicos', 'Vacía'], 'todos');
  assert.deepEqual(
    carriles.map((c) => c.titulo_texto || c.id),
    ['mis_libros_todos', 'Estudio', 'Clásicos']
  );
  assert.equal(carriles[0].libros.length, 2);
  assert.equal(carriles[1].libros.length, 1);
  assert.equal(carriles[2].libros.length, 2);

  const soloFav = m.construirCarrilesMisLibros([l1, l2], ['Estudio', 'Clásicos'], 'favoritos');
  assert.equal(soloFav[0].libros.length, 1);
  assert.equal(soloFav[2].libros.length, 1);

  // Seguir leyendo en Mis libros incluye TODOS (libro, cómic, manga, incluso sin archivo en PC)
  const sinArchivo = {
    ...LIBROS_FORMATOS[3],
    ruta_local: '',
    archivo_disponible: false,
    en_leidos: true,
  };
  const conSeguir = m.construirCarrilesMisLibros(
    [l1, l2, sinArchivo],
    ['Estudio'],
    'todos',
    [l1, l2, sinArchivo]
  );
  assert.equal(conSeguir[0].id, 'mis_libros_seguir_leyendo');
  assert.equal(conSeguir[0].libros.length, 3);

  // En pestañas de categoría (Libros, Cómics, Manga), seguir_leyendo filtra SOLO su categoría
  const carrilSeguirMixto = [
    { id: 'seguir_leyendo', titulo_key: 'bib-carril-seguir-leyendo', categoria: 'todos', libros: [l1, l2, sinArchivo] },
  ];
  assert.deepEqual(
    m.filtrarCarrilesPorTabYFiltro(carrilSeguirMixto, 'libro', 'todos')[0].libros.map((b) => b.id),
    [l1.id]
  );
  assert.deepEqual(
    m.filtrarCarrilesPorTabYFiltro(carrilSeguirMixto, 'comic', 'todos')[0].libros.map((b) => b.id),
    [l2.id]
  );
  assert.deepEqual(
    m.filtrarCarrilesPorTabYFiltro(carrilSeguirMixto, 'manga', 'todos')[0].libros.map((b) => b.id),
    [sinArchivo.id]
  );
});

test('biblioteca i18n: las 119 claves existen y no están vacías en los 10 idiomas', () => {
  const claves = [
    'lbl-zen-biblioteca', 'ttl-zen-biblioteca', 'bib-titulo', 'bib-subtitulo',
    'bib-buscar-placeholder', 'bib-btn-buscar', 'bib-btn-limpiar', 'bib-btn-refrescar',
    'bib-btn-cerrar', 'bib-filtro-todos', 'bib-filtro-leibles', 'bib-filtro-favoritos',
    'bib-carril-seguir-leyendo', 'bib-carril-favoritos', 'bib-carril-sugerencias',
    'bib-carril-famosos', 'bib-carril-dominio-publico', 'bib-carril-catalogo-externo',
    'bib-apartado-externo-titulo', 'bib-apartado-externo-sub',
    'bib-resultados-descargables', 'bib-resultados-externos', 'bib-resultados-titulo',
    'bib-sin-resultados', 'bib-cargando', 'bib-buscando', 'bib-descargando',
    'bib-offline-aviso', 'bib-badge-local', 'bib-badge-leible', 'bib-badge-catalogo',
    'bib-badge-pagina', 'bib-btn-leer-local', 'bib-btn-descargar-leer',
    'bib-btn-ver-externo', 'bib-btn-ver-detalle', 'bib-btn-favorito-add',
    'bib-btn-favorito-rem', 'bib-btn-marcar-leido', 'bib-btn-leido',
    'bib-detalle-autores', 'bib-detalle-idiomas', 'bib-detalle-temas',
    'bib-detalle-sinopsis', 'bib-detalle-sin-sinopsis', 'bib-detalle-fuente',
    'bib-detalle-formato', 'bib-detalle-anio', 'bib-razon-actividad',
    'bib-razon-idioma', 'bib-razon-cache', 'bib-error-descarga',
    'bib-carril-anterior', 'bib-carril-siguiente',
    'bib-carril-cargar-mas', 'bib-carril-cargando-mas',
    'bib-detalle-abstract', 'bib-btn-ver-en-linea',
    'bib-tab-todos', 'bib-tab-libros', 'bib-tab-comics', 'bib-tab-manga',
    'bib-carril-accion-aventura', 'bib-carril-misterio', 'bib-carril-terror',
    'bib-carril-superacion', 'bib-carril-comics', 'bib-carril-comics-accion',
    'bib-carril-comics-misterio-terror', 'bib-carril-comics-scifi',
    'bib-carril-manga-manhwa', 'bib-carril-manga-accion',
    'bib-carril-manga-misterio-terror', 'bib-carril-manhwa',
    'bib-badge-comic', 'bib-badge-manga', 'bib-badge-manhwa',
    'bib-capitulos-titulo', 'bib-capitulos-cargando', 'bib-capitulos-vacio',
    'bib-capitulo-leer', 'bib-capitulo-descargando', 'bib-capitulo-externo',
    'bib-capitulo-paginas',
    'bib-capitulos-descargar-todos', 'bib-capitulos-descargando-todos',
    'bib-capitulos-abrir-todos', 'bib-capitulo-abrir',
    'bib-progreso-descargando', 'bib-progreso-uniendo',
    'bib-progreso-capitulo', 'bib-progreso-pagina',
    'bib-idioma-es', 'bib-idioma-es-la', 'bib-idioma-en',
    'bib-idioma-pt', 'bib-idioma-pt-br', 'bib-idioma-ja',
    'bib-idioma-ko', 'bib-idioma-zh', 'bib-idioma-zh-hk',
    'bib-idioma-fr', 'bib-idioma-de', 'bib-idioma-it',
    'bib-idioma-ru', 'bib-idioma-ar', 'bib-idioma-hi',
    'bib-idioma-bn', 'bib-idioma-id', 'bib-idioma-vi',
    'bib-idioma-th', 'bib-idioma-tr', 'bib-idioma-pl', 'bib-idioma-uk',
    'bib-filtro-explicito-on', 'bib-filtro-explicito-off',
    'bib-filtro-explicito-title-on', 'bib-filtro-explicito-title-off',
    'bib-edad-titulo', 'bib-edad-descripcion', 'bib-edad-label-fecha',
    'bib-edad-btn-confirmar', 'bib-edad-btn-cancelar',
    'bib-edad-error-invalida', 'bib-edad-error-menor',
    'bib-carril-ciencia', 'bib-carril-revistas-cientificas', 'bib-carril-filosofia', 'bib-carril-historia',
    'bib-carril-comedia', 'bib-carril-ciencia-ficcion', 'bib-carril-romance',
    'bib-carril-psicologia',
    'bib-carril-comics-superheroes', 'bib-carril-comics-comedia', 'bib-carril-comics-romance',
    'bib-carril-manga-comedia', 'bib-carril-manga-scifi', 'bib-carril-manga-fantasia',
    'bib-carril-manga-romance', 'bib-carril-manga-slice-of-life', 'bib-carril-manga-deportes',
    'bib-tab-mis-libros', 'bib-carril-mis-libros', 'bib-mis-libros-vacio',
    'bib-etiquetas-titulo', 'bib-etiquetas-placeholder', 'bib-etiquetas-crear',
    'bib-etiquetas-vacio', 'bib-etiquetas-eliminar', 'bib-ctx-etiquetas-titulo',
    'bib-ctx-nueva-etiqueta', 'bib-ctx-sin-etiquetas', 'bib-ctx-hint-clic-derecho',
  ];
  assert.equal(claves.length, 154);

  const locales = ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'pt', 'ru', 'zh'];
  for (const loc of locales) {
    const filePath = path.join(ROOT, 'web/src/i18n/locales', `${loc}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const k of claves) {
      assert.equal(typeof data[k], 'string', `Falta clave ${k} en ${loc}.json`);
      assert.ok(data[k].trim().length > 0, `Clave vacía ${k} en ${loc}.json`);
    }
  }
});

test('etiquetaIdiomaCapitulo usa traducciones i18n y Intl.DisplayNames como respaldo', async () => {
  const { etiquetaIdiomaCapitulo, obtenerCapitulosDescargables } = await bibPureMod;
  const esData = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'web/src/i18n/locales/es.json'), 'utf8')
  );
  const tEs = (key) => esData[key] || key;

  assert.equal(etiquetaIdiomaCapitulo('es', tEs, 'es'), esData['bib-idioma-es']);
  assert.equal(etiquetaIdiomaCapitulo('es-la', tEs, 'es'), esData['bib-idioma-es-la']);
  assert.equal(etiquetaIdiomaCapitulo('ja', tEs, 'es'), esData['bib-idioma-ja']);
  assert.equal(etiquetaIdiomaCapitulo('ko', tEs, 'es'), esData['bib-idioma-ko']);
  assert.equal(etiquetaIdiomaCapitulo('zh', tEs, 'es'), esData['bib-idioma-zh']);
  // Código no listado explícitamente debe resolverse con Intl.DisplayNames en vez de mostrar código crudo
  const svLabel = etiquetaIdiomaCapitulo('sv', tEs, 'es');
  assert.notEqual(svLabel, 'SV');
  assert.ok(svLabel.length > 2);

  // Filtrado de capítulos descargables
  const descargables = obtenerCapitulosDescargables([
    { id: 'c1', capitulo: '1', volumen: '1', titulo: '', idioma: 'es', paginas: 12, es_externo: false, url_externa: '' },
    { id: 'c2', capitulo: '2', volumen: '1', titulo: '', idioma: 'es', paginas: 0, es_externo: true, url_externa: 'https://x' },
    { id: 'c3', capitulo: '3', volumen: '1', titulo: '', idioma: 'es', paginas: 15, es_externo: false, url_externa: '' },
  ]);
  assert.deepEqual(descargables.map((c) => c.id), ['c1', 'c3']);
});

test('formatearMegasDescarga y normalizarProgresoDescargaBiblioteca sanitizan valores', async () => {
  const { formatearMegasDescarga, normalizarProgresoDescargaBiblioteca } = await bibPureMod;
  assert.equal(formatearMegasDescarga(0), '0.0 MB');
  assert.equal(formatearMegasDescarga(-50), '0.0 MB');
  assert.equal(formatearMegasDescarga(1024 * 1024 * 2.5), '2.5 MB');

  const norm = normalizarProgresoDescargaBiblioteca({
    activo: true,
    modo: 'lote',
    fase: 'descargando',
    porcentaje: 140,
    bytes_descargados: 1572864,
    capitulo_actual: 2,
    total_capitulos: 5,
    pagina_actual: 7,
    total_paginas: 18,
    capitulo_label: '2',
  });
  assert.ok(norm);
  assert.equal(norm.porcentaje, 100);
  assert.equal(norm.bytes_descargados, 1572864);
  assert.equal(norm.capitulo_actual, 2);
  assert.equal(norm.total_capitulos, 5);
  assert.equal(normalizarProgresoDescargaBiblioteca(null), null);
});
