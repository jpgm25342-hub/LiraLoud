import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agregarMarcaConSeguro,
  clonarMapaMarcasTeatro,
  detectarSolapamientoMarca,
  eliminarMarcaEnIndice,
  normalizarMapaMarcasTeatro,
} from '../../web/src/components/teatro/teatroMarcajePure.ts';
import { resegmentarPaginaActualTeatro } from '../../web/src/components/teatro/teatroMarcajeStore.ts';
import { $dbTeatro, $obraActualTeatro } from '../../web/src/components/teatro/teatroState.ts';
import { toggleActorIndividualTeatro } from '../../web/src/components/teatro/teatroStore.ts';
import { leerDatosPaginaAudioLegacy } from '../../web/src/core/runtime/audioRuntime.ts';
import { patchRuntimeState, resetRuntimeStateForTests } from '../../web/src/store/runtimeState.ts';

// TEST #3: Seguro anti-solapamiento con aviso
test('seguro anti-solapamiento bloquea solapamientos parciales, totales y contenidos con aviso', () => {
  const base = [{ id: 'm1', inicio: 5, fin: 10, personaje: 'Juan' }];

  // Solapamiento parcial por izquierda (3..6)
  const resIzq = agregarMarcaConSeguro(base, 3, 6, 'Maria');
  assert.equal(resIzq.ok, false);
  assert.match(resIzq.mensaje, /Juan/);

  // Solapamiento parcial por derecha (10..14)
  const resDer = agregarMarcaConSeguro(base, 10, 14, 'Maria');
  assert.equal(resDer.ok, false);
  assert.equal(resDer.conflicto.id, 'm1');

  // Contenido dentro del rango (6..8)
  const resDentro = agregarMarcaConSeguro(base, 6, 8, 'Pedro');
  assert.equal(resDentro.ok, false);

  // Rango adyacente sin solapar (11..15) -> permitido
  const resLibre = agregarMarcaConSeguro(base, 11, 15, 'Maria', 'm2');
  assert.equal(resLibre.ok, true);
  assert.equal(resLibre.marcas.length, 2);
  assert.equal(detectarSolapamientoMarca(resLibre.marcas, 0, 4), null);
});

// TEST #7: Borrador Guardar vs. Descartar (y borrado de marca)
test('borrador transaccional: descartar revierte sin tocar guardadas y guardar confirma cambios', () => {
  const guardadas = normalizarMapaMarcasTeatro({
    '2': [{ id: 'm1', inicio: 1, fin: 4, personaje: 'Juan' }],
  });

  // Abrir sesión de marcaje: clona guardadas en borrador
  let borrador = clonarMapaMarcasTeatro(guardadas);
  const resAdd = agregarMarcaConSeguro(borrador['2'], 6, 9, 'Maria', 'm2');
  assert.equal(resAdd.ok, true);
  borrador['2'] = resAdd.marcas;

  // Guardadas sigue intacto antes de confirmar
  assert.equal(guardadas['2'].length, 1);
  assert.equal(borrador['2'].length, 2);

  // Descartar: restaura desde guardadas
  const despuesDescartar = clonarMapaMarcasTeatro(guardadas);
  assert.equal(despuesDescartar['2'].length, 1);
  assert.equal(despuesDescartar['2'][0].personaje, 'Juan');

  // Guardar: confirma borrador y permite borrar un bloque existente
  const guardadasNuevas = clonarMapaMarcasTeatro(borrador);
  assert.equal(guardadasNuevas['2'].length, 2);

  const { eliminada, marcas } = eliminarMarcaEnIndice(guardadasNuevas['2'], 7);
  assert.equal(eliminada?.personaje, 'Maria');
  assert.equal(marcas.length, 1);
});

// TEST REPRODUCCIÓN BUG REAL: datosPagina vive en runtimeState (NO en window.datosPagina)
// Al pulsar ✓ Guardar en la brocha, resegmentarPaginaActualTeatro() DEBE actualizar
// las oraciones en runtimeState con los 5 cortes y 5 voces devueltos por Python.
test('resegmentarPaginaActualTeatro actualiza datosPagina.oraciones en runtimeState con los 5 cortes', async () => {
  resetRuntimeStateForTests();
  const datosIniciales = {
    oraciones: [
      { texto: 'hola mundo, como estan todos', rects: [], palabras: [] },
    ],
  };
  patchRuntimeState({ datosPagina: datosIniciales });

  const oracionesCortadasBackend = [
    { texto: 'hola', personaje_teatro: '1', voz_teatro: 'voz-1' },
    { texto: 'mundo,', personaje_teatro: '2', voz_teatro: 'voz-2' },
    { texto: 'como', personaje_teatro: '3', voz_teatro: 'voz-3' },
    { texto: 'estan', personaje_teatro: '4', voz_teatro: 'voz-4' },
    { texto: 'todos', personaje_teatro: '5', voz_teatro: 'voz-5' },
  ];

  // Simular window.eel SIN window.datosPagina (igual que en la app real)
  const prevWindow = globalThis.window;
  globalThis.window = {
    eel: {
      reaplicar_filtros_desde_snapshot: () => async () => oracionesCortadasBackend,
    },
  };

  try {
    await resegmentarPaginaActualTeatro();
    const datosDespues = leerDatosPaginaAudioLegacy();
    assert.equal(datosDespues?.oraciones?.length, 5);
    assert.deepEqual(
      datosDespues?.oraciones?.map((o) => o.voz_teatro),
      ['voz-1', 'voz-2', 'voz-3', 'voz-4', 'voz-5']
    );
  } finally {
    globalThis.window = prevWindow;
    resetRuntimeStateForTests();
  }
});

// TEST REPRODUCCIÓN BUG: al apagar/prender el switch de un actor individual,
// toggleActorIndividualTeatro DEBE resegmentar la página para quitar/aplicar su voz.
test('toggleActorIndividualTeatro resegmenta datosPagina al desactivar un actor', async () => {
  resetRuntimeStateForTests();
  $dbTeatro.set({
    General: {
      active: true,
      actors: {
        '1:': { voz: 'voz-1', on: true },
        '2:': { voz: 'voz-2', on: true },
      },
    },
  });
  $obraActualTeatro.set('General');
  patchRuntimeState({
    datosPagina: {
      oraciones: [
        { texto: 'uno', personaje_teatro: '1', voz_teatro: 'voz-1' },
        { texto: 'dos', personaje_teatro: '2', voz_teatro: 'voz-2' },
      ],
    },
  });

  let resegmentado = false;
  const prevWindow = globalThis.window;
  globalThis.window = {
    eel: {
      guardar_diccionario_teatro: () => async () => 'ok',
      reaplicar_filtros_desde_snapshot: () => async () => {
        resegmentado = true;
        return [
          { texto: 'uno', personaje_teatro: 'Narrador' },
          { texto: 'dos', personaje_teatro: '2', voz_teatro: 'voz-2' },
        ];
      },
    },
  };

  try {
    await toggleActorIndividualTeatro('1:', false);
    assert.equal(resegmentado, true);
    const datos = leerDatosPaginaAudioLegacy();
    assert.equal(datos?.oraciones?.[0]?.voz_teatro, undefined);
    assert.equal(datos?.oraciones?.[1]?.voz_teatro, 'voz-2');
  } finally {
    globalThis.window = prevWindow;
    resetRuntimeStateForTests();
  }
});
