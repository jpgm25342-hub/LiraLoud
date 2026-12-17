import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

test('biblioteca i18n: las 54 claves existen y no están vacías en los 10 idiomas', () => {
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
  ];
  assert.equal(claves.length, 54);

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
