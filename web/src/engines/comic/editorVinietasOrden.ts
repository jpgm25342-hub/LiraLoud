import type { GloboEditable, PdfBBox, VinietaEditable } from '../../types/bridge';

export type DireccionLecturaComic = 'ltr' | 'rtl';

interface ConBBox {
  bbox_norm: PdfBBox;
}

function esCorteValido<T extends ConBBox>(
  grupo: readonly T[],
  cut: number,
  k1: number,
  k2: number,
  esPrimero: boolean,
  overlapTol: number
): boolean {
  return grupo.every((c) => {
    const size = Math.max(1e-4, c.bbox_norm[k2] - c.bbox_norm[k1]);
    const exceso = esPrimero ? c.bbox_norm[k2] - cut : cut - c.bbox_norm[k1];
    return exceso <= size * overlapTol;
  });
}

function buscarCorteCajas<T extends ConBBox>(
  cajas: readonly T[],
  axis: 0 | 1,
  overlapTol = 0.14
): [T[], T[]] {
  if (cajas.length < 2) return [[], []];
  const k1 = axis === 0 ? 1 : 0;
  const k2 = axis === 0 ? 3 : 2;
  const ordenadas = [...cajas].sort(
    (a, b) => (a.bbox_norm[k1] + a.bbox_norm[k2]) * 0.5 - (b.bbox_norm[k1] + b.bbox_norm[k2]) * 0.5
  );
  let mejorCorte = -1;
  let mejorMargen = -Infinity;
  for (let idx = 1; idx < ordenadas.length; idx += 1) {
    const g1 = ordenadas.slice(0, idx);
    const g2 = ordenadas.slice(idx);
    const maxG1 = Math.max(...g1.map((c) => c.bbox_norm[k2]));
    const minG2 = Math.min(...g2.map((c) => c.bbox_norm[k1]));
    const cut = (maxG1 + minG2) * 0.5;
    const gap = minG2 - maxG1;
    if (
      gap > mejorMargen &&
      esCorteValido(g1, cut, k1, k2, true, overlapTol) &&
      esCorteValido(g2, cut, k1, k2, false, overlapTol)
    ) {
      mejorMargen = gap;
      mejorCorte = idx;
    }
  }
  return mejorCorte > 0 ? [ordenadas.slice(0, mejorCorte), ordenadas.slice(mejorCorte)] : [[], []];
}

function agruparEnBandas<T extends ConBBox>(cajas: readonly T[]): T[][] {
  const porY = [...cajas].sort((a, b) => a.bbox_norm[1] - b.bbox_norm[1] || a.bbox_norm[0] - b.bbox_norm[0]);
  const bandas: T[][] = [];
  for (const g of porY) {
    const gh = Math.max(1e-4, g.bbox_norm[3] - g.bbox_norm[1]);
    const destino = bandas.find((banda) => {
      const bY1 = Math.min(...banda.map((x) => x.bbox_norm[1]));
      const bY2 = Math.max(...banda.map((x) => x.bbox_norm[3]));
      const interY = Math.min(g.bbox_norm[3], bY2) - Math.max(g.bbox_norm[1], bY1);
      return interY >= 0.25 * Math.min(gh, Math.max(1e-4, bY2 - bY1));
    });
    if (destino) destino.push(g);
    else bandas.push([g]);
  }
  return bandas;
}

function ordenarBandaPorPilas<T extends ConBBox>(banda: readonly T[], direccion: DireccionLecturaComic): T[] {
  const ordenY = [...banda].sort((a, b) => a.bbox_norm[1] - b.bbox_norm[1] || a.bbox_norm[0] - b.bbox_norm[0]);
  const pilas: T[][] = [];
  for (const g of ordenY) {
    const gw = Math.max(1e-4, g.bbox_norm[2] - g.bbox_norm[0]);
    const destino = pilas.find((pila) => {
      const pX1 = Math.min(...pila.map((x) => x.bbox_norm[0]));
      const pX2 = Math.max(...pila.map((x) => x.bbox_norm[2]));
      const interX = Math.min(g.bbox_norm[2], pX2) - Math.max(g.bbox_norm[0], pX1);
      return interX >= 0.35 * Math.min(gw, Math.max(1e-4, pX2 - pX1));
    });
    if (destino) destino.push(g);
    else pilas.push([g]);
  }
  const cxPila = (p: T[]) => p.reduce((acc, x) => acc + (x.bbox_norm[0] + x.bbox_norm[2]) * 0.5, 0) / p.length;
  pilas.sort((a, b) => (direccion === 'rtl' ? cxPila(b) - cxPila(a) : cxPila(a) - cxPila(b)));
  return pilas.flatMap((p) =>
    p.sort((a, b) =>
      a.bbox_norm[1] - b.bbox_norm[1] ||
      (direccion === 'rtl' ? b.bbox_norm[0] - a.bbox_norm[0] : a.bbox_norm[0] - b.bbox_norm[0])
    )
  );
}

function ordenarCajasBandasYPilas<T extends ConBBox>(cajas: readonly T[], direccion: DireccionLecturaComic): T[] {
  if (cajas.length <= 1) return [...cajas];
  return agruparEnBandas(cajas).flatMap((banda) => ordenarBandaPorPilas(banda, direccion));
}

/** Ordena viñetas en árbol espacial (XY-Cut) según dirección de lectura (LTR o RTL). */
export function ordenarVinietasEspacial(
  vinietas: readonly VinietaEditable[],
  direccion: DireccionLecturaComic = 'ltr'
): VinietaEditable[] {
  const ordenar = (items: readonly VinietaEditable[]): VinietaEditable[] => {
    if (items.length <= 1) return [...items];
    const [arriba, abajo] = buscarCorteCajas(items, 0);
    if (arriba.length && abajo.length) return [...ordenar(arriba), ...ordenar(abajo)];
    const [izq, der] = buscarCorteCajas(items, 1);
    if (izq.length && der.length) {
      const ordIzq = ordenar(izq);
      const ordDer = ordenar(der);
      return direccion === 'rtl' ? [...ordDer, ...ordIzq] : [...ordIzq, ...ordDer];
    }
    return ordenarCajasBandasYPilas(items, direccion);
  };
  return ordenar(vinietas).map((v, i) => ({ ...v, orden: i }));
}

/** Ordena globos espacialmente según dirección de lectura (LTR o RTL). */
export function ordenarGlobosEspacial(
  globos: readonly GloboEditable[],
  direccion: DireccionLecturaComic = 'ltr'
): GloboEditable[] {
  return ordenarCajasBandasYPilas(globos, direccion).map((g, i) => ({ ...g, orden: i }));
}
