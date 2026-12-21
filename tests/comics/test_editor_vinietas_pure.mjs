import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarElemento,
  asignarAudioSfxVinieta,
  construirBadges,
  eliminarElemento,
  hitTestEditor,
  intercambiarOrden,
  moverAPosicion,
  obtenerPoligonoVinieta,
  ordenarVinietasEspacial,
  puntoEnPoligono,
  reasignarGlobosAVinietas,
  resolverVinietaParaCaja,
  reubicarGloboTrasEdicion,
  transformarCaja,
  transformarPoligono,
} from '../../web/src/engines/comic/editorVinietasPure.ts';

const baseLayout = () => ({
  vinietas: [
    { id: 'v1', orden: 0, bbox_norm: [0.05, 0.05, 0.45, 0.45] },
    { id: 'v2', orden: 1, bbox_norm: [0.55, 0.05, 0.95, 0.45] },
  ],
  globos: [
    { id: 'g1', orden: 0, bbox_norm: [0.1, 0.1, 0.3, 0.25], vinieta_id: 'v1', label: 'text_bubble' },
    { id: 'g2', orden: 0, bbox_norm: [0.6, 0.1, 0.85, 0.25], vinieta_id: 'v2', label: 'text_bubble' },
  ],
});

test('agregarElemento agrega viñeta y globo asignando viñeta contenedora y rechaza cajas diminutas', () => {
  const layout = baseLayout();
  const rech = agregarElemento(layout, 'vinieta', [0.1, 0.1, 0.102, 0.102]);
  assert.equal(rech.id, null);

  const conV3 = agregarElemento(layout, 'vinieta', [0.05, 0.55, 0.95, 0.95]);
  assert.equal(conV3.id, 'v3');
  assert.equal(conV3.layout.vinietas.length, 3);

  const conG3 = agregarElemento(conV3.layout, 'globo', [0.2, 0.65, 0.45, 0.8]);
  assert.equal(conG3.id, 'g3');
  const g3 = conG3.layout.globos.find((g) => g.id === 'g3');
  assert.equal(g3?.vinieta_id, 'v3');
});

test('transformarCaja mueve y redimensiona respetando limites [0..1] y tamano minimo', () => {
  const movida = transformarCaja([0.8, 0.8, 0.95, 0.95], 'move', 0.2, 0.2);
  assert.deepEqual(movida.map((n) => Number(n.toFixed(4))), [0.85, 0.85, 1, 1]);

  const redim = transformarCaja([0.2, 0.2, 0.5, 0.5], 'se', 0.1, -0.05);
  assert.deepEqual(redim.map((n) => Number(n.toFixed(4))), [0.2, 0.2, 0.6, 0.45]);
});

test('construirBadges genera etiquetas 1, 2 y 1.1, 2.1; intercambiarOrden y moverAPosicion reordenan', () => {
  const layout = baseLayout();
  const badges = construirBadges(layout, 0.02);
  assert.deepEqual(
    badges.map((b) => [b.id, b.etiqueta]),
    [['v1', '1'], ['v2', '2'], ['g1', '1.1'], ['g2', '2.1']]
  );

  const swap = intercambiarOrden(layout, { tipo: 'vinieta', id: 'v2' }, { tipo: 'vinieta', id: 'v1' });
  assert.deepEqual(
    swap.vinietas.map((v) => v.id),
    ['v2', 'v1']
  );

  const movido = moverAPosicion(swap, { tipo: 'vinieta', id: 'v1' }, 0);
  assert.deepEqual(
    movido.vinietas.map((v) => v.id),
    ['v1', 'v2']
  );
});

test('reubicarGloboTrasEdicion reasigna globo a nueva viñeta y eliminarElemento limpia y reasigna', () => {
  const layout = baseLayout();
  const movido = {
    ...layout,
    globos: layout.globos.map((g) => (g.id === 'g1' ? { ...g, bbox_norm: [0.65, 0.25, 0.85, 0.35] } : g)),
  };
  const reubicado = reubicarGloboTrasEdicion(movido, 'g1');
  assert.equal(reubicado.globos.find((g) => g.id === 'g1')?.vinieta_id, 'v2');

  const sinV2 = eliminarElemento(reubicado, { tipo: 'vinieta', id: 'v2' });
  assert.equal(sinV2.vinietas.length, 1);
  assert.equal(sinV2.globos.find((g) => g.id === 'g2')?.vinieta_id, null);
});

test('hitTestEditor prioriza badges y handles de seleccion', () => {
  const layout = baseLayout();
  const hitBadge = hitTestEditor(layout, null, 0.07, 0.07, 0.025, 0.015);
  assert.equal(hitBadge?.zona, 'badge');
  assert.equal(hitBadge?.id, 'v1');

  const hitHandle = hitTestEditor(layout, { tipo: 'vinieta', id: 'v1' }, 0.45, 0.45, 0.02, 0.02);
  assert.equal(hitHandle?.zona, 'c2');
  assert.equal(hitHandle?.id, 'v1');
});

test('transformarPoligono mueve esquina c0..c3 independientemente y actualiza bbox_norm envolvente', () => {
  const orig = obtenerPoligonoVinieta({ id: 'v1', orden: 0, bbox_norm: [0.1, 0.1, 0.5, 0.5] });
  assert.deepEqual(orig, [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.1, 0.5]]);

  // Arrastrar esquina c1 (TR) hacia la derecha y abajo -> cuadrilátero diagonal
  const diag = transformarPoligono(orig, 'c1', 0.15, 0.08);
  assert.deepEqual(diag.puntos.map((p) => p.map((n) => Number(n.toFixed(4)))), [
    [0.1, 0.1],
    [0.65, 0.18],
    [0.5, 0.5],
    [0.1, 0.5],
  ]);
  assert.deepEqual(diag.bbox.map((n) => Number(n.toFixed(4))), [0.1, 0.1, 0.65, 0.5]);
});

test('transformarPoligono move traslada las 4 esquinas preservando la forma diagonal', () => {
  const orig = [[0.1, 0.1], [0.5, 0.15], [0.4, 0.5], [0.1, 0.5]];
  const movido = transformarPoligono(orig, 'move', 0.1, 0.2);
  assert.deepEqual(movido.puntos.map((p) => p.map((n) => Number(n.toFixed(4)))), [
    [0.2, 0.3],
    [0.6, 0.35],
    [0.5, 0.7],
    [0.2, 0.7],
  ]);
  assert.deepEqual(movido.bbox.map((n) => Number(n.toFixed(4))), [0.2, 0.3, 0.6, 0.7]);
});

test('puntoEnPoligono y resolverVinietaParaCaja asignan globo entre viñetas diagonales con bboxes solapados', () => {
  // Dos viñetas separadas por la diagonal (0.6,0.1)-(0.4,0.9), con bboxes rectangulares solapados [0.1..0.6] y [0.4..0.9]
  const vIzq = {
    id: 'v1',
    orden: 0,
    bbox_norm: [0.1, 0.1, 0.6, 0.9],
    puntos_norm: [[0.1, 0.1], [0.6, 0.1], [0.4, 0.9], [0.1, 0.9]],
  };
  const vDer = {
    id: 'v2',
    orden: 1,
    bbox_norm: [0.4, 0.1, 0.9, 0.9],
    puntos_norm: [[0.6, 0.1], [0.9, 0.1], [0.9, 0.9], [0.4, 0.9]],
  };
  assert.equal(puntoEnPoligono(0.59, 0.2, vIzq.puntos_norm), false);
  assert.equal(puntoEnPoligono(0.59, 0.2, vDer.puntos_norm), true);

  // Globo en (0.59, 0.2) está dentro de ambos bboxes rectangulares, pero solo dentro del polígono v2
  const asignado = resolverVinietaParaCaja([vIzq, vDer], [0.57, 0.16, 0.61, 0.24]);
  assert.equal(asignado, 'v2');
});

test('agregarElemento viñeta refresca globos cubiertos y los reordena espacialmente (LTR y RTL)', () => {
  // Layout con v1 (arriba izq), v2 (arriba der), v3 (abajo) y dos globos huérfanos en la fila media
  const layout = {
    vinietas: [
      { id: 'v1', orden: 0, bbox_norm: [0.05, 0.02, 0.48, 0.30] },
      { id: 'v2', orden: 1, bbox_norm: [0.52, 0.02, 0.95, 0.30] },
      { id: 'v3', orden: 2, bbox_norm: [0.05, 0.70, 0.95, 0.98] },
    ],
    globos: [
      { id: 'g_izq', orden: 0, bbox_norm: [0.10, 0.40, 0.35, 0.55], vinieta_id: null, label: 'text_bubble' },
      { id: 'g_der', orden: 1, bbox_norm: [0.60, 0.40, 0.85, 0.55], vinieta_id: null, label: 'text_bubble' },
    ],
  };

  // Dibujar nueva viñeta en la fila media: en LTR debe ocupar posición 3 (índice 2), empujando v3 a 4
  const resLtr = agregarElemento(layout, 'vinieta', [0.05, 0.34, 0.95, 0.66], 'ltr');
  assert.equal(resLtr.id, 'v4');
  assert.deepEqual(
    resLtr.layout.vinietas.map((v) => v.id),
    ['v1', 'v2', 'v4', 'v3']
  );
  // Ambos globos huérfanos deben haberse asignado automáticamente a v4 en orden LTR (g_izq -> g_der)
  const globosV4Ltr = resLtr.layout.globos.filter((g) => g.vinieta_id === 'v4');
  assert.deepEqual(
    globosV4Ltr.map((g) => [g.id, g.orden]),
    [['g_izq', 0], ['g_der', 1]]
  );

  // En RTL (manga), la fila superior se ordena v2 -> v1, luego v4 (3), luego v3 (4), y globos g_der -> g_izq
  const resRtl = agregarElemento(layout, 'vinieta', [0.05, 0.34, 0.95, 0.66], 'rtl');
  assert.deepEqual(
    resRtl.layout.vinietas.map((v) => v.id),
    ['v2', 'v1', 'v4', 'v3']
  );
  const globosV4Rtl = resRtl.layout.globos.filter((g) => g.vinieta_id === 'v4');
  assert.deepEqual(
    globosV4Rtl.map((g) => [g.id, g.orden]),
    [['g_der', 0], ['g_izq', 1]]
  );
});

test('reasignarGlobosAVinietas refresca pertenencia tras mover/redimensionar una viñeta', () => {
  const layout = {
    vinietas: [
      { id: 'v1', orden: 0, bbox_norm: [0.05, 0.05, 0.95, 0.50] },
    ],
    globos: [
      { id: 'g1', orden: 0, bbox_norm: [0.20, 0.15, 0.45, 0.30], vinieta_id: null, label: 'text_bubble' },
    ],
  };
  const actualizado = reasignarGlobosAVinietas(layout, 'ltr', false);
  assert.equal(actualizado.globos[0].vinieta_id, 'v1');
  assert.equal(ordenarVinietasEspacial(actualizado.vinietas, 'ltr')[0].orden, 0);
});

test('asignarAudioSfxVinieta adjunta y quita efecto de sonido sin mutar el layout original', () => {
  const layout = baseLayout();
  const conAudio = asignarAudioSfxVinieta(layout, 'v1', { archivo: 'boom.mp3', nombre: 'Boom', volumen: 0.8 });
  assert.equal(conAudio.vinietas.find((v) => v.id === 'v1')?.audio_sfx?.archivo, 'boom.mp3');
  assert.equal(layout.vinietas.find((v) => v.id === 'v1')?.audio_sfx, undefined);

  const sinAudio = asignarAudioSfxVinieta(conAudio, 'v1', null);
  assert.equal(sinAudio.vinietas.find((v) => v.id === 'v1')?.audio_sfx, undefined);
});

test('sincronia de direccion: secuencia pasa null al backend y bridge no fuerza ltr por defecto', async () => {
  const { readFileSync } = await import('node:fs');
  const bridgeSrc = readFileSync(new URL('../../web/src/core/webviewBridge.ts', import.meta.url), 'utf8');
  const seqSrc = readFileSync(new URL('../../web/src/engines/audio/secuenciaVinietasEngine.ts', import.meta.url), 'utf8');

  // leerDireccionComicBridge nunca debe devolver 'ltr' por defecto cuando no hay dirección sincronizada
  assert.match(bridgeSrc, /export function leerDireccionComicBridge\(\): string \| null/);
  assert.match(bridgeSrc, /export function sincronizarDireccionComicBridge\(/);
  assert.match(bridgeSrc, /return norm === 'ltr' \|\| norm === 'rtl' \? norm : null/);

  // cargarPaginaSecuencia debe delegar la dirección al backend (null) para respetar estado_app.direccion_comic (RTL en manga)
  assert.match(seqSrc, /obtenerEscenasVinietasPaginaBridge\(\s*numPagina,\s*null,\s*false\s*\)/);
});

test('resolverVinietaParaCaja anexa globo suelto a globo vecino pegado o viñeta cercana y deja aislado fuera', () => {
  const layout = baseLayout();
  // Globo pegado a g1 (g1 x2=0.3 -> pegado en x1=0.31, pero pongámoslo fuera de v1 en x1=0.46 pegado a un g_borde)
  const gBorde = { id: 'gb', orden: 1, bbox_norm: [0.38, 0.12, 0.44, 0.25], vinieta_id: 'v1', label: 'text_bubble' };
  // Suelto pegado a gb (dx = 0.02 <= 0.035) -> hereda v1
  assert.equal(resolverVinietaParaCaja(layout.vinietas, [0.46, 0.12, 0.52, 0.25], [gBorde]), 'v1');
  // Suelto sin globo vecino, cerca del borde inferior de v2 (dy = 0.03 <= 0.075) -> v2
  assert.equal(resolverVinietaParaCaja(layout.vinietas, [0.65, 0.48, 0.85, 0.56], []), 'v2');
  // Lejos de todo (dy = 0.30) -> null
  assert.equal(resolverVinietaParaCaja(layout.vinietas, [0.10, 0.75, 0.30, 0.90], []), null);
});
