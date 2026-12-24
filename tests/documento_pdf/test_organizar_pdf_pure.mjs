import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  moverElementoLista,
  reordenarPorIndices,
  eliminarPaginaLista,
  hayCambiosEnPaginas,
  extraerOrdenIndices,
  calcularSiguienteLoteMiniaturas,
  normalizarListaPdfsSinDuplicados,
  calcularPaginasEliminadas,
  calcularIndiceDestinoArrastre,
  resolverDestinoPosicionPagina,
} from '../../web/src/components/organizarPdf/organizarPdfPure.ts';
import { mapearClaveI18nTipoCambioPdf } from '../../web/src/components/editor/guardadoSeguroPure.ts';
import { obtenerReglasCierreParaExcepto } from '../../web/src/engines/herramientas/zenModePure.ts';

describe('organizarPdfPure', () => {
  it('mueve elementos arriba/abajo e izquierda/derecha respetando límites', () => {
    const base = ['a', 'b', 'c'];
    assert.deepEqual(moverElementoLista(base, 0, -1), ['a', 'b', 'c']);
    assert.deepEqual(moverElementoLista(base, 2, 1), ['a', 'b', 'c']);
    assert.deepEqual(moverElementoLista(base, 1, -1), ['b', 'a', 'c']);
    assert.deepEqual(moverElementoLista(base, 1, 1), ['a', 'c', 'b']);
    assert.deepEqual(moverElementoLista(base, -1, 1), ['a', 'b', 'c']);
  });

  it('reordena por índices de origen y destino (drag-and-drop)', () => {
    const base = [1, 2, 3, 4];
    assert.deepEqual(reordenarPorIndices(base, 0, 2), [2, 3, 1, 4]);
    assert.deepEqual(reordenarPorIndices(base, 3, 1), [1, 4, 2, 3]);
    assert.deepEqual(reordenarPorIndices(base, 2, 2), [1, 2, 3, 4]);
    assert.deepEqual(reordenarPorIndices(base, -1, 2), [1, 2, 3, 4]);
  });

  it('elimina página e impide eliminar la última página restante', () => {
    const paginas = [{ indice: 0 }, { indice: 1 }, { indice: 2 }];
    const trasEliminar = eliminarPaginaLista(paginas, 1);
    assert.deepEqual(trasEliminar, [{ indice: 0 }, { indice: 2 }]);

    const unaSola = [{ indice: 0 }];
    assert.deepEqual(eliminarPaginaLista(unaSola, 0), [{ indice: 0 }]);
  });

  it('detecta cambios en orden o cantidad de páginas y extrae ordenIndices', () => {
    const original = [{ indice: 0 }, { indice: 1 }, { indice: 2 }];
    assert.equal(hayCambiosEnPaginas(original, 3), false);

    const reordenadas = [{ indice: 1 }, { indice: 0 }, { indice: 2 }];
    assert.equal(hayCambiosEnPaginas(reordenadas, 3), true);
    assert.deepEqual(extraerOrdenIndices(reordenadas), [1, 0, 2]);

    const conEliminada = [{ indice: 0 }, { indice: 2 }];
    assert.equal(hayCambiosEnPaginas(conEliminada, 3), true);
    assert.deepEqual(extraerOrdenIndices(conEliminada), [0, 2]);
  });

  it('calcula lotes de precarga de miniaturas correctamente', () => {
    assert.deepEqual(calcularSiguienteLoteMiniaturas(0, 50, 24), {
      inicio: 0,
      cantidad: 24,
      faltan: true,
    });
    assert.deepEqual(calcularSiguienteLoteMiniaturas(48, 50, 24), {
      inicio: 48,
      cantidad: 2,
      faltan: true,
    });
    assert.deepEqual(calcularSiguienteLoteMiniaturas(50, 50, 24), {
      inicio: 50,
      cantidad: 0,
      faltan: false,
    });
  });

  it('normaliza lista de PDFs evitando duplicados por ruta', () => {
    const actuales = [{ ruta: 'C:/a.pdf', nombre: 'a.pdf', total_paginas: 2 }];
    const nuevos = [
      { ruta: 'C:/a.pdf', nombre: 'a.pdf', total_paginas: 2 },
      { ruta: 'C:/b.pdf', nombre: 'b.pdf', total_paginas: 5 },
    ];
    const resultado = normalizarListaPdfsSinDuplicados(actuales, nuevos);
    assert.equal(resultado.length, 2);
    assert.equal(resultado[1].ruta, 'C:/b.pdf');
  });

  it('incluye tipos organizar y fusion en guardadoSeguroPure', () => {
    assert.equal(mapearClaveI18nTipoCambioPdf('organizar').key, 'pdf-guard-tipo-organizar');
    assert.equal(mapearClaveI18nTipoCambioPdf('fusion').key, 'pdf-guard-tipo-fusion');
  });

  it('incluye regla de cierre para organizar_pdf en zenModePure', () => {
    const sinOrg = obtenerReglasCierreParaExcepto('organizar_pdf');
    assert.equal(
      sinOrg.some((r) => r.claves.includes('organizar_pdf')),
      false
    );
    const conOrg = obtenerReglasCierreParaExcepto('ia');
    assert.equal(
      conOrg.some(
        (r) =>
          r.claves.includes('organizar_pdf') &&
          r.modales?.some(([id, fn]) => id === 'modal-organizar-pdf' && fn === 'cerrarModalOrganizarPdf')
      ),
      true
    );
  });

  it('calcula páginas eliminadas usando totalCargadas y nunca negativo durante carga progresiva', () => {
    // Caso L3: 24 cargadas de 395 -> 0 eliminadas, jamás -371
    assert.equal(calcularPaginasEliminadas(24, 24), 0);
    assert.equal(calcularPaginasEliminadas(24, 23), 1);
    assert.equal(calcularPaginasEliminadas(10, 24), 0);
    assert.equal(calcularPaginasEliminadas(0, 0), 0);
    assert.equal(calcularPaginasEliminadas(395, 390), 5);
  });

  it('calcula índice destino de arrastre en todas las direcciones y no-op', () => {
    // Arrastrar hacia adelante: desde 0 sobre 2 'antes' -> slot 2 -> destino 1
    assert.equal(calcularIndiceDestinoArrastre(0, 2, 'antes', 4), 1);
    // Arrastrar hacia adelante: desde 0 sobre 2 'despues' -> slot 3 -> destino 2
    assert.equal(calcularIndiceDestinoArrastre(0, 2, 'despues', 4), 2);
    // Arrastrar hacia atrás: desde 3 sobre 1 'antes' -> slot 1 -> destino 1
    assert.equal(calcularIndiceDestinoArrastre(3, 1, 'antes', 4), 1);
    // Arrastrar hacia atrás: desde 3 sobre 1 'despues' -> slot 2 -> destino 2
    assert.equal(calcularIndiceDestinoArrastre(3, 1, 'despues', 4), 2);
    // No-op: sobre sí mismo o adyacente sin cambio
    assert.equal(calcularIndiceDestinoArrastre(1, 1, 'antes', 4), 1);
    assert.equal(calcularIndiceDestinoArrastre(1, 1, 'despues', 4), 1);
    assert.equal(calcularIndiceDestinoArrastre(1, 2, 'antes', 4), 1);
    assert.equal(calcularIndiceDestinoArrastre(1, 0, 'despues', 4), 1);
    // Fuera de rango devuelve desdeIdx
    assert.equal(calcularIndiceDestinoArrastre(-1, 2, 'antes', 4), -1);
    assert.equal(calcularIndiceDestinoArrastre(1, 5, 'antes', 4), 1);
  });

  it('resuelve destino numérico de posición de página (1-based) acotando y validando', () => {
    // Libro de 500 páginas: mover página 1 (idx 0) a posición 500 -> idx 499
    assert.equal(resolverDestinoPosicionPagina('500', 0, 500), 499);
    // Mover página 500 (idx 499) a posición 1 -> idx 0
    assert.equal(resolverDestinoPosicionPagina('1', 499, 500), 0);
    // Valor mayor que total se acota al final (idx total - 1)
    assert.equal(resolverDestinoPosicionPagina('999', 0, 500), 499);
    // Valor <= 0 se acota a la posición 1 (idx 0)
    assert.equal(resolverDestinoPosicionPagina('0', 10, 500), 0);
    assert.equal(resolverDestinoPosicionPagina('-5', 10, 500), 0);
    // Misma posición actual o texto inválido devuelve null
    assert.equal(resolverDestinoPosicionPagina('1', 0, 500), null);
    assert.equal(resolverDestinoPosicionPagina('', 0, 500), null);
    assert.equal(resolverDestinoPosicionPagina('abc', 0, 500), null);
    assert.equal(resolverDestinoPosicionPagina('5', 0, 0), null);
  });
});
