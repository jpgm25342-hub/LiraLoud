import test from 'node:test';
import assert from 'node:assert/strict';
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

const filtrosPurePromise = cargarModuloPure('web/src/engines/audio/filtrosLecturaPure.ts');
const soloPurePromise = cargarModuloPure('web/src/engines/audio/soloLecturaPure.ts');

test('aplicarMascaraParentesisPure filtra bloques anidados, URLs, superíndices, subíndices, barras y marca yaLeida', async () => {
  const { aplicarMascaraParentesisPure } = await filtrosPurePromise;

  assert.deepEqual(aplicarMascaraParentesisPure(null, {}), { listaVisual: [], textoClean: '' });
  assert.deepEqual(aplicarMascaraParentesisPure([], {}), { listaVisual: [], textoClean: '' });

  const palabras = [
    { texto: 'Hola²', yaLeida: false },
    { texto: '(nota', yaLeida: false },
    { texto: '(anidada)', yaLeida: false },
    { texto: 'oculta)', yaLeida: false },
    { texto: '[corchete]', yaLeida: false },
    { texto: '{llave}', yaLeida: false },
    { texto: 'https://liraloud.org', yaLeida: false },
    { texto: 'H₂O', yaLeida: false },
    { texto: 'a/b\\c', yaLeida: false },
    { texto: '...', yaLeida: false },
    { texto: 'punto', yaLeida: false },
  ];

  const res = aplicarMascaraParentesisPure(palabras, {
    saltarUrls: true,
    saltarParen: true,
    saltarCorch: true,
    saltarLlaves: true,
    saltarBarras: true,
    saltarSup: true,
    saltarSub: true,
  });

  assert.equal(res.textoClean, 'Hola HO a b c punto');
  assert.equal(res.listaVisual.length, 4);
  assert.equal(palabras[1].yaLeida, true);
  assert.equal(palabras[2].yaLeida, true);
  assert.equal(palabras[3].yaLeida, true);
  assert.equal(palabras[4].yaLeida, true);
  assert.equal(palabras[5].yaLeida, true);
  assert.equal(palabras[6].yaLeida, true);
  assert.equal(palabras[9].yaLeida, true);
  assert.equal(palabras[0].yaLeida, false);

  const resRef = aplicarMascaraParentesisPure(
    [{ texto: 'dato[12]', yaLeida: false }],
    { saltarCorch: false, saltarSup: true }
  );
  assert.equal(resRef.textoClean, 'dato');
});

test('normalizarVolumenPorcentaje convierte números, cadenas y fallback NaN -> 100', async () => {
  const { normalizarVolumenPorcentaje } = await filtrosPurePromise;

  assert.deepEqual(normalizarVolumenPorcentaje(65), { porcentaje: 65, ganancia: 0.65 });
  assert.deepEqual(normalizarVolumenPorcentaje('40'), { porcentaje: 40, ganancia: 0.4 });
  assert.deepEqual(normalizarVolumenPorcentaje(0), { porcentaje: 0, ganancia: 0 });
  assert.deepEqual(normalizarVolumenPorcentaje('invalido'), { porcentaje: 100, ganancia: 1 });
  assert.deepEqual(normalizarVolumenPorcentaje(Number.NaN), { porcentaje: 100, ganancia: 1 });
});

test('MODALES_CIERRE_ESC preserva el orden exacto de cierre por tecla Escape', async () => {
  const { MODALES_CIERRE_ESC } = await filtrosPurePromise;

  assert.equal(MODALES_CIERRE_ESC.length, 17);
  assert.equal(MODALES_CIERRE_ESC[0].id, 'modal-creditos');
  assert.equal(MODALES_CIERRE_ESC[6].id, 'modal-tienda-ollama');
  assert.equal(MODALES_CIERRE_ESC[6].fallbackOcultar, true);
  assert.equal(MODALES_CIERRE_ESC[7].id, 'modal-tienda-voces');
  assert.equal(MODALES_CIERRE_ESC[7].fallbackOcultar, true);
  assert.equal(MODALES_CIERRE_ESC[12].id, 'modalConfig');
  assert.equal(MODALES_CIERRE_ESC[12].modo, 'flex');
  assert.equal(MODALES_CIERRE_ESC[16].id, 'modal-notas');
});

test('hayHerramientaEdicionActiva detecta cualquiera de los 6 flags de edición', async () => {
  const { hayHerramientaEdicionActiva } = await soloPurePromise;

  assert.equal(hayHerramientaEdicionActiva({}), false);
  assert.equal(
    hayHerramientaEdicionActiva({
      modoSubrayadorActivo: false,
      modoBorradorActivo: false,
      modoEditorTextoActivo: false,
      modoCuadroTextoActivo: false,
      modoMoverElementosActivo: false,
      modoFigurasActivo: false,
    }),
    false
  );
  for (const flag of [
    'modoSubrayadorActivo',
    'modoBorradorActivo',
    'modoEditorTextoActivo',
    'modoCuadroTextoActivo',
    'modoMoverElementosActivo',
    'modoFigurasActivo',
  ]) {
    assert.equal(hayHerramientaEdicionActiva({ [flag]: true }), true);
  }
});

test('calcularGeometriaPalabraSoloLectura aplica escala y mínimos de caja', async () => {
  const { calcularGeometriaPalabraSoloLectura } = await soloPurePromise;

  const normal = calcularGeometriaPalabraSoloLectura([10, 20, 50, 40], 2);
  assert.deepEqual(normal, {
    left: 20,
    top: 40,
    width: 80,
    height: 40,
    fontSize: 34,
  });

  const minima = calcularGeometriaPalabraSoloLectura([5, 5, 6, 7], 1);
  assert.deepEqual(minima, {
    left: 5,
    top: 5,
    width: 4,
    height: 8,
    fontSize: 8 * 0.85,
  });
});

test('normalizarPalabrasRapidas y construirDatosPaginaSoloLectura construyen payload coherente', async () => {
  const { normalizarPalabrasRapidas, construirDatosPaginaSoloLectura } = await soloPurePromise;

  assert.deepEqual(normalizarPalabrasRapidas(null), []);
  const palabras = normalizarPalabrasRapidas([
    [10, 20, 60, 40, 'Hola'],
    [70, 20, 120, 40, 'mundo'],
    [1, 2],
  ]);
  assert.deepEqual(palabras, [
    { texto: 'Hola', bbox: [10, 20, 60, 40] },
    { texto: 'mundo', bbox: [70, 20, 120, 40] },
  ]);

  const datos = construirDatosPaginaSoloLectura(
    { imagen: 'data:image/png;base64,AA', ancho_img: 900, alto_img: 1200, ancho_pagina_pdf: 600 },
    { width: 300, height: 400 },
    palabras,
    5
  );
  assert.equal(datos._esSoloLectura, true);
  assert.equal(datos.factor_zoom, 1.5);
  assert.equal(datos.ancho_img, 900);
  assert.equal(datos.alto_img, 1200);
  assert.equal(datos.alto_pagina_pdf, 800);
  assert.equal(datos.total_paginas, 5);
  assert.equal(datos.palabras?.length, 2);
  assert.deepEqual(datos.oraciones, []);
});

test('aplicarMascaraParentesisPure: matriz individual ON vs OFF para cada filtro', async () => {
  const { aplicarMascaraParentesisPure } = await filtrosPurePromise;
  const allOff = {
    saltarUrls: false,
    saltarParen: false,
    saltarCorch: false,
    saltarLlaves: false,
    saltarBarras: false,
    saltarSup: false,
    saltarSub: false,
  };

  const casos = [
    { flag: 'saltarParen', palabras: ['Hola', '(safdsf)', 'mundo'], token: 'safdsf', esperadoOff: 'Hola (safdsf) mundo' },
    { flag: 'saltarCorch', palabras: ['Hola', '[safdsf]', 'mundo'], token: 'safdsf', esperadoOff: 'Hola [safdsf] mundo' },
    { flag: 'saltarLlaves', palabras: ['Hola', '{safdsf}', 'mundo'], token: 'safdsf', esperadoOff: 'Hola {safdsf} mundo' },
    { flag: 'saltarUrls', palabras: ['Ver', 'https://ejemplo.org', 'hoy'], token: 'ejemplo', esperadoOff: 'Ver https://ejemplo.org hoy' },
    { flag: 'saltarSup', palabras: ['Dato¹²', 'fin'], token: '¹', esperadoOff: 'Dato¹² fin' },
    { flag: 'saltarSub', palabras: ['H₂O', 'puro'], token: '₂', esperadoOff: 'H₂O puro' },
    { flag: 'saltarBarras', palabras: ['uno/dos'], token: '/', esperadoOff: 'uno/dos' },
  ];

  for (const c of casos) {
    const resOn = aplicarMascaraParentesisPure(
      c.palabras.map((texto) => ({ texto, yaLeida: false })),
      { ...allOff, [c.flag]: true }
    );
    assert.equal(resOn.textoClean.includes(c.token), false, `${c.flag}=true debe filtrar "${c.token}"`);

    const resOff = aplicarMascaraParentesisPure(
      c.palabras.map((texto) => ({ texto, yaLeida: false })),
      { ...allOff }
    );
    assert.equal(resOff.textoClean, c.esperadoOff, `${c.flag}=false debe conservar "${c.token}"`);
  }
});
