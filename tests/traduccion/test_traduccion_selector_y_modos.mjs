import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

function cargarModuloPure(relPath) {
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

const catalogPromise = cargarModuloPure('web/src/components/traduccion/idiomasTraduccionCatalog.ts');

test('por defecto muestra solo los 13 idiomas base y habilita Mostrar más', async () => {
  const { IDIOMAS_BASE_TRADUCCION, IDIOMAS_EXTENDIDOS_TRADUCCION, filtrarIdiomasTraduccion } = await catalogPromise;
  const res = filtrarIdiomasTraduccion({ busqueda: '', mostrarMas: false, valorActual: 'es', modoPrivacidad: false });

  assert.equal(res.opciones.length, IDIOMAS_BASE_TRADUCCION.length);
  assert.equal(res.opciones.length, 13);
  assert.equal(res.hayMasDisponibles, true);
  assert.equal(res.totalExtendidos, IDIOMAS_EXTENDIDOS_TRADUCCION.length);
  assert.equal(res.opciones.some((o) => o.value === 'pl'), false);
});

test('Mostrar más despliega catálogo completo de Google (~130 idiomas sin duplicados)', async () => {
  const { IDIOMAS_BASE_TRADUCCION, IDIOMAS_EXTENDIDOS_TRADUCCION, filtrarIdiomasTraduccion } = await catalogPromise;
  const res = filtrarIdiomasTraduccion({ busqueda: '', mostrarMas: true, valorActual: 'es', modoPrivacidad: false });

  assert.equal(IDIOMAS_BASE_TRADUCCION.length, 13);
  assert.ok(IDIOMAS_EXTENDIDOS_TRADUCCION.length >= 115, `Se esperaban >=115 extendidos, hay ${IDIOMAS_EXTENDIDOS_TRADUCCION.length}`);
  assert.equal(res.opciones.length, IDIOMAS_BASE_TRADUCCION.length + IDIOMAS_EXTENDIDOS_TRADUCCION.length);
  assert.equal(new Set(res.opciones.map((o) => o.value)).size, res.opciones.length, 'No debe haber códigos duplicados');
  assert.equal(res.opciones.some((o) => o.value === 'qu'), true);
  assert.equal(res.opciones.some((o) => o.value === 'gn'), true);
  assert.equal(res.opciones.some((o) => o.value === 'is'), true);
  assert.equal(res.opciones.some((o) => o.value === 'pl'), true);
});

test('buscar escribiendo encuentra idiomas extendidos por nombre, autónimo o código sin abrir Mostrar más', async () => {
  const { filtrarIdiomasTraduccion } = await catalogPromise;

  const porNombre = filtrarIdiomasTraduccion({ busqueda: 'polaco', mostrarMas: false, modoPrivacidad: false });
  assert.equal(porNombre.opciones.some((o) => o.value === 'pl'), true);
  assert.equal(porNombre.hayMasDisponibles, false);

  const porCodigo = filtrarIdiomasTraduccion({ busqueda: 'uk', mostrarMas: false, modoPrivacidad: false });
  assert.equal(porCodigo.opciones.some((o) => o.value === 'uk'), true);

  const porAutonimo = filtrarIdiomasTraduccion({ busqueda: '日本語', mostrarMas: false, modoPrivacidad: false });
  assert.equal(porAutonimo.opciones.some((o) => o.value === 'ja'), true);
});

test('idioma extendido seleccionado se conserva visible al volver a Mostrar menos', async () => {
  const { filtrarIdiomasTraduccion } = await catalogPromise;
  const res = filtrarIdiomasTraduccion({ busqueda: '', mostrarMas: false, valorActual: 'pl', modoPrivacidad: false });

  assert.equal(res.opciones[0].value, 'pl');
  assert.equal(res.opciones.length, 14);
});

test('regla de 3 niveles: Online (133), Offline con red (~46 Argos con icono de descarga) y Privacidad (solo instalados)', async () => {
  const { IDIOMAS_ARGOS_CODES, filtrarIdiomasTraduccion } = await catalogPromise;

  // Nivel 3 — Privacidad estricta: SOLO los paquetes instalados en disco, sin icono de descarga
  const privacidad = filtrarIdiomasTraduccion({
    busqueda: '',
    mostrarMas: true,
    valorActual: 'es',
    modoPrivacidad: true,
    idiomasOffline: ['es', 'en', 'ar'],
  });
  assert.deepEqual(privacidad.opciones.map((o) => o.value), ['es', 'en', 'ar']);
  assert.equal(privacidad.hayMasDisponibles, false);
  assert.equal(privacidad.soloOffline, true);
  assert.equal(privacidad.opciones.some((o) => o.necesitaDescarga), false);

  // Nivel 2 — Motor 'offline' CON red: catálogo Argos (~46 idiomas) marcando necesitaDescarga en los no instalados
  const motorOffline = filtrarIdiomasTraduccion({
    busqueda: '',
    mostrarMas: true,
    valorActual: 'es',
    modoPrivacidad: false,
    motor: 'offline',
    idiomasOffline: ['es', 'en', 'ar'],
  });
  assert.equal(motorOffline.opciones.length, IDIOMAS_ARGOS_CODES.size);
  assert.equal(motorOffline.soloOffline, true);
  assert.equal(motorOffline.hayMasDisponibles, true);
  assert.equal(motorOffline.opciones.some((o) => o.value === 'qu'), false, 'Quechua no está en Argos');
  assert.equal(motorOffline.opciones.some((o) => o.value === 'pl'), true, 'Polaco sí está en Argos');

  const esItem = motorOffline.opciones.find((o) => o.value === 'es');
  const frItem = motorOffline.opciones.find((o) => o.value === 'fr');
  const plItem = motorOffline.opciones.find((o) => o.value === 'pl');
  assert.equal(esItem?.necesitaDescarga, false);
  assert.equal(frItem?.necesitaDescarga, true);
  assert.equal(plItem?.necesitaDescarga, true);
});

test('CSS del selector de idiomas usa exclusivamente variables globales var(--ui-*) sin colores hardcodeados', () => {
  const css = fs.readFileSync(path.join(ROOT, 'web/css/02-generales/menu-zen.css'), 'utf8');
  const idx = css.indexOf('/* SELECTOR DE IDIOMAS DE TRADUCCIÓN');
  assert.ok(idx !== -1, 'menu-zen.css debe incluir la sección SELECTOR DE IDIOMAS DE TRADUCCIÓN');

  const seccion = css.slice(idx);
  assert.match(seccion, /\.trad-combo\b/);
  assert.match(seccion, /\.trad-combo-box\b/);
  assert.match(seccion, /\.trad-combo-input\b/);
  assert.match(seccion, /\.trad-combo-arrow\b/);
  assert.match(seccion, /\.trad-combo-list\b/);
  assert.match(seccion, /\.trad-combo-more\b/);
  assert.match(seccion, /\.trad-combo-dl-icon\b/);
  assert.match(seccion, /var\(--ui-input-bg\)/);
  assert.match(seccion, /var\(--ui-ink\)/);
  assert.match(seccion, /var\(--ui-divider\)/);
  assert.match(seccion, /var\(--ui-hover-bg\)/);
  assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(/i.test(seccion), false, 'La sección CSS no debe hardcodear colores');
});
