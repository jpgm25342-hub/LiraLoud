export interface PaginaOrganizadorItem {
  indice: number;
  miniatura?: string;
}

export interface PdfOrganizadorItem {
  ruta: string;
  nombre: string;
  total_paginas: number;
  miniatura?: string;
}

export function moverElementoLista<T>(
  lista: readonly T[],
  indice: number,
  delta: number
): T[] {
  const destino = indice + delta;
  if (indice < 0 || indice >= lista.length || destino < 0 || destino >= lista.length) {
    return [...lista];
  }
  const copia = [...lista];
  const [elemento] = copia.splice(indice, 1);
  copia.splice(destino, 0, elemento);
  return copia;
}

export function reordenarPorIndices<T>(
  lista: readonly T[],
  indiceOrigen: number,
  indiceDestino: number
): T[] {
  if (
    indiceOrigen === indiceDestino ||
    indiceOrigen < 0 ||
    indiceOrigen >= lista.length ||
    indiceDestino < 0 ||
    indiceDestino >= lista.length
  ) {
    return [...lista];
  }
  const copia = [...lista];
  const [elemento] = copia.splice(indiceOrigen, 1);
  copia.splice(indiceDestino, 0, elemento);
  return copia;
}

export function eliminarPaginaLista<T>(
  paginas: readonly T[],
  indiceLista: number
): T[] {
  if (paginas.length <= 1 || indiceLista < 0 || indiceLista >= paginas.length) {
    return [...paginas];
  }
  return paginas.filter((_, idx) => idx !== indiceLista);
}

export function hayCambiosEnPaginas(
  paginas: readonly PaginaOrganizadorItem[],
  totalOriginal: number
): boolean {
  if (paginas.length !== totalOriginal) {
    return true;
  }
  for (let i = 0; i < paginas.length; i += 1) {
    if (paginas[i].indice !== i) {
      return true;
    }
  }
  return false;
}

export function extraerOrdenIndices(
  paginas: readonly PaginaOrganizadorItem[]
): number[] {
  return paginas.map((pagina) => pagina.indice);
}

export function calcularSiguienteLoteMiniaturas(
  cargadas: number,
  total: number,
  tamanoLote = 24
): { inicio: number; cantidad: number; faltan: boolean } {
  if (total <= 0 || cargadas >= total) {
    return { inicio: cargadas, cantidad: 0, faltan: false };
  }
  const restantes = total - cargadas;
  return {
    inicio: cargadas,
    cantidad: Math.min(tamanoLote, restantes),
    faltan: true,
  };
}

export function normalizarListaPdfsSinDuplicados<T extends { ruta: string }>(
  actuales: readonly T[],
  nuevos: readonly T[]
): T[] {
  const existentes = new Set(actuales.map((item) => item.ruta.trim().toLowerCase()));
  const resultado = [...actuales];
  for (const item of nuevos) {
    const clave = item.ruta.trim().toLowerCase();
    if (clave && !existentes.has(clave)) {
      existentes.add(clave);
      resultado.push(item);
    }
  }
  return resultado;
}

export function calcularPaginasEliminadas(
  totalCargadas: number,
  cantidadActual: number
): number {
  return Math.max(0, totalCargadas - cantidadActual);
}

export function calcularIndiceDestinoArrastre(
  desdeIdx: number,
  sobreIdx: number,
  lado: 'antes' | 'despues',
  total: number
): number {
  if (
    desdeIdx < 0 ||
    desdeIdx >= total ||
    sobreIdx < 0 ||
    sobreIdx >= total
  ) {
    return desdeIdx;
  }
  const slot = lado === 'antes' ? sobreIdx : sobreIdx + 1;
  return desdeIdx < slot ? slot - 1 : slot;
}

export function resolverDestinoPosicionPagina(
  valorTexto: string,
  indiceActual: number,
  totalPaginas: number
): number | null {
  if (totalPaginas <= 0) return null;
  const limpio = valorTexto.trim();
  if (!limpio) return null;
  const numero = Number.parseInt(limpio, 10);
  if (!Number.isFinite(numero)) return null;
  const acotado = Math.max(1, Math.min(totalPaginas, numero));
  const destino = acotado - 1;
  return destino === indiceActual ? null : destino;
}
