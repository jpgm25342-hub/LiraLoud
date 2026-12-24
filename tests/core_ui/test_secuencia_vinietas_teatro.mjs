import assert from 'node:assert/strict';
import test from 'node:test';
import * as secEngine from '../../web/src/engines/audio/secuenciaVinietasEngine.ts';
import { patchRuntimeState, resetRuntimeStateForTests } from '../../web/src/store/runtimeState.ts';

// TEST RED #1 (Frontend Modo Secuencia): extrae vozTeatro/personajeTeatro por globo y prehornea los próximos globos con su voz
test('modo secuencia extrae voces por globo y prehornea globos futuros con su voz asignada', async () => {
  resetRuntimeStateForTests();
  assert.equal(
    typeof secEngine.construirEntradasTextoSecuencia,
    'function',
    'Debe exportar construirEntradasTextoSecuencia'
  );
  assert.equal(
    typeof secEngine.prehornearProximosGlobosSecuencia,
    'function',
    'Debe exportar prehornearProximosGlobosSecuencia'
  );

  const escena = {
    indice: 0,
    bbox: [0, 0, 500, 300],
    bbox_norm: [0, 0, 1, 0.5],
    textos: ['Globo Ford', 'Globo Dipper', 'Globo Mabel'],
    voces_textos: ['voz-ford', 'voz-dipper', 'voz-mabel'],
    personajes_textos: ['Ford', 'Dipper', 'Mabel'],
    pasos_textos: [1, 2, 3],
    texto: 'Globo Ford Globo Dipper Globo Mabel',
    tiene_texto: true,
    espera_silencio_ms: 0,
  };

  const entradas = secEngine.construirEntradasTextoSecuencia(escena);
  assert.equal(entradas.length, 3);
  assert.deepEqual(
    entradas.map((e) => e.vozTeatro),
    ['voz-ford', 'voz-dipper', 'voz-mabel']
  );

  // Verificar que prehornearProximosGlobosSecuencia envía al horno los globos siguientes con sus voces exactas
  const horneados = [];
  const eelMock = {
    prender_horno_para_siguiente: (txt, voz) => {
      horneados.push({ txt, voz });
      return () => undefined;
    },
  };
  patchRuntimeState({ eel: eelMock });
  const prevWindow = globalThis.window;
  globalThis.window = { eel: eelMock };
  try {
    await secEngine.prehornearProximosGlobosSecuencia(
      [
        { texto: 'Globo Dipper', vozTeatro: 'voz-dipper' },
        { texto: 'Globo Mabel', vozTeatro: 'voz-mabel' },
      ],
      'voz-default',
      true
    );
    assert.deepEqual(horneados, [
      { txt: 'Globo Dipper', voz: 'voz-dipper' },
      { txt: 'Globo Mabel', voz: 'voz-mabel' },
    ]);
  } finally {
    globalThis.window = prevWindow;
    resetRuntimeStateForTests();
  }
});
