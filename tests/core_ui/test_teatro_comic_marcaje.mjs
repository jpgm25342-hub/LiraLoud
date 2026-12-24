import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agregarMarcaGloboConSeguro,
  esModoTeatroComic,
  resolverModoCapturaEfectivoTeatro,
} from '../../web/src/components/teatro/teatroMarcajePure.ts';
import {
  $marcasTeatroBorrador,
  $marcasTeatroGuardadas,
  $modoMarcajeTeatroActivo,
  $personajeMarcajeActivo,
  establecerModoCapturaTeatro,
  manejarClickGloboMarcaje,
} from '../../web/src/components/teatro/teatroMarcajeStore.ts';
import {
  $dbTeatro,
  $modoCapturaTeatro,
  $obraActualTeatro,
} from '../../web/src/components/teatro/teatroState.ts';
import { borrarActorTeatro } from '../../web/src/components/teatro/teatroStore.ts';
import { $modoLectura } from '../../web/src/store/appStore.ts';
import { patchRuntimeState, resetRuntimeStateForTests } from '../../web/src/store/runtimeState.ts';

// UI TEST #1: Estando en modo cómic NO pasa al modo 'Nombre:' ni al modo 'Marcaje'
test('en modo comic el modo efectivo es globos y bloquea cambiar a dos_puntos o marcaje', async () => {
  $modoLectura.set('comic');
  $modoCapturaTeatro.set('dos_puntos');

  assert.equal(esModoTeatroComic($modoLectura.get()), true);
  assert.equal(
    resolverModoCapturaEfectivoTeatro($modoLectura.get(), $modoCapturaTeatro.get()),
    'globos'
  );

  // Intentar cambiar a 'marcaje' o 'dos_puntos' mientras estamos en cómic no altera el modo efectivo
  await establecerModoCapturaTeatro('marcaje');
  assert.equal(
    resolverModoCapturaEfectivoTeatro($modoLectura.get(), $modoCapturaTeatro.get()),
    'globos'
  );
  assert.equal($modoCapturaTeatro.get(), 'dos_puntos');

  await establecerModoCapturaTeatro('dos_puntos');
  assert.equal(
    resolverModoCapturaEfectivoTeatro($modoLectura.get(), $modoCapturaTeatro.get()),
    'globos'
  );
});

// UI TEST #2: Fuera del modo cómic NO muestra ni permite entrar al modo globos de cómic
test('fuera del modo comic nunca ofrece modo globos (solo dos_puntos o marcaje)', () => {
  for (const modo of ['libro', 'sin_lectura']) {
    $modoLectura.set(modo);
    assert.equal(esModoTeatroComic($modoLectura.get()), false);
    assert.equal(resolverModoCapturaEfectivoTeatro(modo, 'dos_puntos'), 'dos_puntos');
    assert.equal(resolverModoCapturaEfectivoTeatro(modo, 'marcaje'), 'marcaje');
    assert.notEqual(resolverModoCapturaEfectivoTeatro(modo, 'dos_puntos'), 'globos');
    assert.notEqual(resolverModoCapturaEfectivoTeatro(modo, 'marcaje'), 'globos');
  }
});

// COMIC 1-CLICK + ANTI-SOLAPAMIENTO + ESCENARIO #4 (al borrar personaje se borran sus marcas y del JSON)
test('modo comic 1-clic asigna globo, bloquea solapamiento y borrar actor elimina sus marcas de memoria y JSON', async () => {
  resetRuntimeStateForTests();
  $modoLectura.set('comic');
  $dbTeatro.set({
    'Este Libro': {
      active: true,
      actors: {
        'Dipper:': { voz: 'voz-dipper', on: true, color: '#3b82f6' },
        'Mabel:': { voz: 'voz-mabel', on: true, color: '#ec4899' },
      },
    },
  });
  $obraActualTeatro.set('Este Libro');
  $marcasTeatroGuardadas.set({});
  $marcasTeatroBorrador.set({});
  $modoMarcajeTeatroActivo.set(true);
  $personajeMarcajeActivo.set('Dipper');

  const bboxGlobo1 = [40, 60, 200, 120];
  const bboxGlobo2 = [250, 60, 410, 130];

  // 1 clic asigna globo 1 a Dipper
  const r1 = manejarClickGloboMarcaje(0, bboxGlobo1);
  assert.equal(r1.ok, true);
  assert.equal(r1.accion, 'asignado');

  // Intentar asignar el mismo globo a Mabel -> bloqueado con aviso
  $personajeMarcajeActivo.set('Mabel');
  const rConflicto = manejarClickGloboMarcaje(0, bboxGlobo1);
  assert.equal(rConflicto.ok, false);
  assert.equal(rConflicto.accion, 'conflicto');
  assert.match(rConflicto.mensaje ?? '', /Dipper/);

  // Asignar globo 2 a Mabel
  const r2 = manejarClickGloboMarcaje(0, bboxGlobo2);
  assert.equal(r2.ok, true);
  assert.equal($marcasTeatroBorrador.get()['0'].length, 2);

  // Persistir ambas marcas en guardadas y simular borrado del actor "Dipper:"
  $marcasTeatroGuardadas.set($marcasTeatroBorrador.get());
  $modoMarcajeTeatroActivo.set(false);
  patchRuntimeState({ datosPagina: { oraciones: [] } });

  let ultimoJsonGuardado = null;
  const prevWindow = globalThis.window;
  globalThis.window = {
    confirm: () => true,
    eel: {
      guardar_reglas_libro: () => async () => ({ exito: true }),
      guardar_diccionario_teatro: () => async () => 'ok',
      guardar_marcas_teatro: (_libro, marcas) => async () => {
        ultimoJsonGuardado = marcas;
        return { exito: true };
      },
      reaplicar_filtros_desde_snapshot: () => async () => [],
    },
  };

  try {
    // Escenario #4: borrar a Dipper elimina sus marcas de memoria y del JSON
    await borrarActorTeatro('Dipper:');
    assert.equal($marcasTeatroGuardadas.get()['0'].length, 1);
    assert.equal($marcasTeatroGuardadas.get()['0'][0].personaje, 'Mabel');
    assert.equal($marcasTeatroBorrador.get()['0'].length, 1);
    assert.equal(ultimoJsonGuardado?.['0']?.length, 1);
    assert.equal(ultimoJsonGuardado?.['0']?.[0]?.personaje, 'Mabel');

    // Borrar también a Mabel -> mapa queda vacío en memoria y en JSON
    await borrarActorTeatro('Mabel:');
    assert.deepEqual($marcasTeatroGuardadas.get(), {});
    assert.deepEqual($marcasTeatroBorrador.get(), {});
    assert.deepEqual(ultimoJsonGuardado, {});
  } finally {
    globalThis.window = prevWindow;
    $modoLectura.set('libro');
    resetRuntimeStateForTests();
  }
});

// Verificación pura de helper de globo
test('agregarMarcaGloboConSeguro tolera ligero desplazamiento de bbox', () => {
  const r1 = agregarMarcaGloboConSeguro([], [100, 100, 220, 160], 'Ford', 'g1');
  assert.equal(r1.ok, true);
  // Mismo globo con 4px de jitter -> detecta conflicto
  const r2 = agregarMarcaGloboConSeguro(r1.marcas, [104, 102, 218, 158], 'Stan', 'g2');
  assert.equal(r2.ok, false);
});
