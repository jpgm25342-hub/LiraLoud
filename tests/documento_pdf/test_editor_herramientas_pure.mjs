import test from 'node:test';
import assert from 'node:assert/strict';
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

const cursoresMod = cargarModuloTS('web/src/engines/herramientas/editorCursoresPure.ts');
const cuadroMod = cargarModuloTS('web/src/engines/herramientas/cuadroTextoPure.ts');
const menuMod = cargarModuloTS('web/src/components/editorHerramientas/menuContextualElementosPure.ts');

test('editorCursoresPure: resuelve cursores, handles y detección de borde vs interior', async () => {
  const m = await cursoresMod;
  assert.equal(m.resolverCursorEditor('navegacion'), 'default');
  assert.equal(m.resolverCursorEditor('figura'), 'crosshair');
  assert.equal(m.resolverCursorEditor('mover'), 'grab');
  assert.equal(m.resolverCursorEditor('texto'), 'text');
  assert.equal(m.resolverCursorEditor('desconocido'), 'default');

  assert.equal(m.resolverCursorHandle('nw'), 'nwse-resize');
  assert.equal(m.resolverCursorHandle('ne'), 'nesw-resize');
  assert.equal(m.resolverCursorHandle('n'), 'ns-resize');
  assert.equal(m.resolverCursorHandle('e'), 'ew-resize');
  assert.equal(m.resolverCursorHandle('x'), 'default');

  const rect = { left: 100, top: 100, right: 260, bottom: 160 };
  assert.equal(m.estaEnBordeElemento(103, 130, rect, 8), true);
  assert.equal(m.estaEnBordeElemento(258, 130, rect, 8), true);
  assert.equal(m.estaEnBordeElemento(180, 130, rect, 8), false);
  assert.equal(m.estaEnBordeElemento(180, 130, null, 8), false);
  assert.equal(m.resolverCursorElementoEditable(103, 130, rect, 8), 'move');
  assert.equal(m.resolverCursorElementoEditable(180, 130, rect, 8, 'text'), 'text');
});

test('cuadroTextoPure: rgbToHex, detección negrita, config FreeText y posicionamiento toolbar', async () => {
  const m = await cuadroMod;
  assert.equal(m.rgbToHexCuadroTexto('#112233'), '#112233');
  assert.equal(m.rgbToHexCuadroTexto('rgb(255, 128, 0)'), '#FF8000');
  assert.equal(m.rgbToHexCuadroTexto('invalido'), '#000000');

  assert.equal(m.esFuenteNegrita('bold'), true);
  assert.equal(m.esFuenteNegrita('700'), true);
  assert.equal(m.esFuenteNegrita('normal'), false);
  assert.equal(m.esFuenteNegrita('500'), false);

  assert.equal(m.extraerNombreFuentePrimaria('"Times New Roman", serif'), 'Times New Roman');
  assert.equal(m.extraerNombreFuentePrimaria(''), 'Arial');

  assert.deepEqual(
    m.construirConfigFuenteFreeText({
      fontFamily: '"Georgia", serif',
      fontSize: '18px',
      color: 'rgb(10, 20, 30)',
      fontWeight: 'bold',
      fontStyle: 'italic',
      textDecoration: 'underline solid',
    }),
    {
      fuente: 'Georgia',
      tamano: 18,
      color: '#0A141E',
      negrita: true,
      cursiva: true,
      subrayado: true,
    }
  );

  // Toolbar arriba cuando hay espacio suficiente
  assert.deepEqual(
    m.calcularPosicionToolbarFormato({ top: 150, bottom: 190, left: 80 }, 300, 40, 60, 1000, 800),
    { top: 100, left: 80 }
  );
  // Toolbar debajo cuando colisiona con minTop y clamp horizontal
  assert.deepEqual(
    m.calcularPosicionToolbarFormato({ top: 50, bottom: 90, left: 900 }, 300, 40, 60, 1000, 800),
    { top: 100, left: 690 }
  );
});

test('menuContextualElementosPure: validación de tipo, clamp de menú y flip de submenús', async () => {
  const m = await menuMod;
  assert.equal(m.esTipoElementoContextualValido('imagen'), true);
  assert.equal(m.esTipoElementoContextualValido('figura'), true);
  assert.equal(m.esTipoElementoContextualValido('freetext'), true);
  assert.equal(m.esTipoElementoContextualValido('otro'), false);

  assert.equal(m.ANGULOS_ROTAR_ELEMENTO.length, 4);
  assert.equal(m.OPCIONES_CAPAS_ELEMENTO.length, 4);

  assert.deepEqual(m.calcularPosicionMenuContextual(950, 750, 200, 150, 1000, 800), {
    left: 792,
    top: 642,
  });
  assert.deepEqual(m.calcularPosicionMenuContextual(-20, -10, 200, 150, 1000, 800), {
    left: 8,
    top: 8,
  });

  assert.deepEqual(m.calcularAjusteSubmenu({ top: 100, right: 900 }, 170, 180, 1000, 800), {
    flipLeft: true,
    topPx: -4,
  });
  assert.deepEqual(m.calcularAjusteSubmenu({ top: 700, right: 200 }, 170, 180, 1000, 800), {
    flipLeft: false,
    topPx: -92,
  });
});
