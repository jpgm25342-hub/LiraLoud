export type BBoxGloboTeatro = [number, number, number, number];

export interface MarcaTeatroRango {
  id: string;
  inicio: number;
  fin: number;
  personaje: string;
  tipo?: 'rango' | 'globo';
  bbox?: BBoxGloboTeatro;
}

export type MapaMarcasTeatro = Record<string, MarcaTeatroRango[]>;
export type HerramientaMarcajeTeatro = 'marcar' | 'borrar';
export type ModoCapturaEfectivoTeatro = 'dos_puntos' | 'marcaje' | 'globos';

export function esModoTeatroComic(modoLectura: string | null | undefined): boolean {
  return modoLectura === 'comic';
}

export function resolverModoCapturaEfectivoTeatro(
  modoLectura: string | null | undefined,
  modoGuardado: 'dos_puntos' | 'marcaje'
): ModoCapturaEfectivoTeatro {
  if (esModoTeatroComic(modoLectura)) return 'globos';
  return modoGuardado === 'marcaje' ? 'marcaje' : 'dos_puntos';
}

export const PALETA_COLORES_TEATRO: readonly string[] = [
  '#f59e0b', // Ámbar
  '#10b981', // Esmeralda
  '#3b82f6', // Azul
  '#ec4899', // Rosa
  '#8b5cf6', // Violeta
  '#06b6d4', // Cian
  '#ef4444', // Coral / Rojo
  '#84cc16', // Lima
  '#f97316', // Naranja
  '#14b8a6', // Turquesa
];

export function limpiarNombrePersonajeTeatro(personaje: string): string {
  return String(personaje || '').replace(/:+$/, '').trim();
}

export function asignarColorPersonajeTeatro(
  personaje: string,
  coloresUsados: Iterable<string> = []
): string {
  const usados = new Set<string>();
  for (const c of coloresUsados) {
    if (c) usados.add(c.toLowerCase());
  }
  const libre = PALETA_COLORES_TEATRO.find((c) => !usados.has(c.toLowerCase()));
  if (libre) return libre;

  const clave = limpiarNombrePersonajeTeatro(personaje).toLowerCase();
  let hash = 0;
  for (let i = 0; i < clave.length; i++) {
    hash = (hash * 31 + clave.charCodeAt(i)) >>> 0;
  }
  return PALETA_COLORES_TEATRO[hash % PALETA_COLORES_TEATRO.length];
}

export function normalizarRangoIndices(a: number, b: number): [number, number] {
  const ini = Math.max(0, Math.min(Math.trunc(a), Math.trunc(b)));
  const fin = Math.max(0, Math.max(Math.trunc(a), Math.trunc(b)));
  return [ini, fin];
}

export function detectarSolapamientoMarca(
  marcasPagina: ReadonlyArray<MarcaTeatroRango>,
  inicioRaw: number,
  finRaw: number
): MarcaTeatroRango | null {
  const [inicio, fin] = normalizarRangoIndices(inicioRaw, finRaw);
  for (const marca of marcasPagina) {
    if (inicio <= marca.fin && fin >= marca.inicio) {
      return marca;
    }
  }
  return null;
}

export type ResultadoAgregarMarca =
  | { ok: true; marcas: MarcaTeatroRango[]; agregada: MarcaTeatroRango }
  | { ok: false; conflicto: MarcaTeatroRango; mensaje: string };

export function agregarMarcaConSeguro(
  marcasPagina: ReadonlyArray<MarcaTeatroRango>,
  inicioRaw: number,
  finRaw: number,
  personajeRaw: string,
  idOpcional?: string
): ResultadoAgregarMarca {
  const [inicio, fin] = normalizarRangoIndices(inicioRaw, finRaw);
  const conflicto = detectarSolapamientoMarca(marcasPagina, inicio, fin);
  if (conflicto) {
    const nombreConflicto = limpiarNombrePersonajeTeatro(conflicto.personaje);
    return {
      ok: false,
      conflicto,
      mensaje: `No se puede asignar aquí: ese tramo ya tiene la voz de "${nombreConflicto}". Bórralo primero si quieres cambiarlo.`,
    };
  }

  const personaje = limpiarNombrePersonajeTeatro(personajeRaw);
  const agregada: MarcaTeatroRango = {
    id: idOpcional ?? `m_${Date.now()}_${inicio}_${fin}`,
    inicio,
    fin,
    personaje,
  };
  const marcas = [...marcasPagina, agregada].sort(
    (x, y) => x.inicio - y.inicio || x.fin - y.fin
  );
  return { ok: true, marcas, agregada };
}

export function eliminarMarcaEnIndice(
  marcasPagina: ReadonlyArray<MarcaTeatroRango>,
  wordIndex: number
): { eliminada: MarcaTeatroRango | null; marcas: MarcaTeatroRango[] } {
  const idx = marcasPagina.findIndex(
    (m) => wordIndex >= m.inicio && wordIndex <= m.fin
  );
  if (idx === -1) {
    return { eliminada: null, marcas: [...marcasPagina] };
  }
  const eliminada = marcasPagina[idx];
  const marcas = marcasPagina.filter((_, i) => i !== idx);
  return { eliminada, marcas };
}

export function coincideBboxGlobo(
  a: readonly number[] | undefined,
  b: readonly number[] | undefined
): boolean {
  if (!a || !b || a.length < 4 || b.length < 4) return false;
  const [ax0, ay0, ax1, ay1] = a;
  const [bx0, by0, bx1, by1] = b;
  const ix0 = Math.max(ax0, bx0);
  const iy0 = Math.max(ay0, by0);
  const ix1 = Math.min(ax1, bx1);
  const iy1 = Math.min(ay1, by1);
  const inter = Math.max(0, ix1 - ix0) * Math.max(0, iy1 - iy0);
  const areaA = Math.max(1e-6, (ax1 - ax0) * (ay1 - ay0));
  const areaB = Math.max(1e-6, (bx1 - bx0) * (by1 - by0));
  const iou = inter / Math.max(1e-6, areaA + areaB - inter);
  if (iou >= 0.25) return true;
  const acx = (ax0 + ax1) * 0.5;
  const acy = (ay0 + ay1) * 0.5;
  const bcx = (bx0 + bx1) * 0.5;
  const bcy = (by0 + by1) * 0.5;
  return (
    (bx0 <= acx && acx <= bx1 && by0 <= acy && acy <= by1) ||
    (ax0 <= bcx && bcx <= ax1 && ay0 <= bcy && bcy <= ay1)
  );
}

export function agregarMarcaGloboConSeguro(
  marcasPagina: ReadonlyArray<MarcaTeatroRango>,
  bboxRaw: readonly number[],
  personajeRaw: string,
  idOpcional?: string
): ResultadoAgregarMarca {
  const x0 = Math.min(bboxRaw[0], bboxRaw[2]);
  const y0 = Math.min(bboxRaw[1], bboxRaw[3]);
  const x1 = Math.max(bboxRaw[0], bboxRaw[2]);
  const y1 = Math.max(bboxRaw[1], bboxRaw[3]);
  const bbox: BBoxGloboTeatro = [
    Math.round(x0 * 100) / 100,
    Math.round(y0 * 100) / 100,
    Math.round(x1 * 100) / 100,
    Math.round(y1 * 100) / 100,
  ];

  const conflicto = marcasPagina.find(
    (m) => m.tipo === 'globo' && coincideBboxGlobo(m.bbox, bbox)
  );
  if (conflicto) {
    const nombreConflicto = limpiarNombrePersonajeTeatro(conflicto.personaje);
    return {
      ok: false,
      conflicto,
      mensaje: `No se puede asignar este globo: ya tiene la voz de "${nombreConflicto}". Bórralo primero si quieres cambiarlo.`,
    };
  }

  const personaje = limpiarNombrePersonajeTeatro(personajeRaw);
  const agregada: MarcaTeatroRango = {
    id: idOpcional ?? `g_${Date.now()}_${Math.round(x0)}_${Math.round(y0)}`,
    tipo: 'globo',
    bbox,
    inicio: 0,
    fin: 0,
    personaje,
  };
  return { ok: true, marcas: [...marcasPagina, agregada], agregada };
}

export function eliminarMarcaGloboPorBbox(
  marcasPagina: ReadonlyArray<MarcaTeatroRango>,
  bbox: readonly number[]
): { eliminada: MarcaTeatroRango | null; marcas: MarcaTeatroRango[] } {
  const idx = marcasPagina.findIndex(
    (m) => m.tipo === 'globo' && coincideBboxGlobo(m.bbox, bbox)
  );
  if (idx === -1) return { eliminada: null, marcas: [...marcasPagina] };
  return {
    eliminada: marcasPagina[idx],
    marcas: marcasPagina.filter((_, i) => i !== idx),
  };
}

export function eliminarMarcasDePersonajeEnMapa(
  mapa: MapaMarcasTeatro,
  personajeRaw: string
): MapaMarcasTeatro {
  const objetivo = limpiarNombrePersonajeTeatro(personajeRaw).toLowerCase();
  if (!objetivo) return clonarMapaMarcasTeatro(mapa);
  const out: MapaMarcasTeatro = {};
  for (const [pag, lista] of Object.entries(mapa)) {
    const restantes = lista
      .filter((m) => limpiarNombrePersonajeTeatro(m.personaje).toLowerCase() !== objetivo)
      .map((m) => ({ ...m, ...(m.bbox ? { bbox: [...m.bbox] as BBoxGloboTeatro } : {}) }));
    if (restantes.length > 0) out[pag] = restantes;
  }
  return out;
}

export function clonarMapaMarcasTeatro(mapa: MapaMarcasTeatro): MapaMarcasTeatro {
  const copia: MapaMarcasTeatro = {};
  for (const [pag, lista] of Object.entries(mapa)) {
    if (Array.isArray(lista) && lista.length > 0) {
      copia[pag] = lista.map((m) => ({
        ...m,
        ...(m.bbox ? { bbox: [...m.bbox] as BBoxGloboTeatro } : {}),
      }));
    }
  }
  return copia;
}

function normalizarMarcaGlobo(
  pagKey: string,
  rec: Record<string, unknown>,
  personaje: string
): MarcaTeatroRango | null {
  if (!Array.isArray(rec.bbox) || rec.bbox.length < 4) return null;
  const nums = rec.bbox.slice(0, 4).map(Number);
  if (!nums.every(Number.isFinite)) return null;
  const bbox: BBoxGloboTeatro = [
    Math.min(nums[0], nums[2]),
    Math.min(nums[1], nums[3]),
    Math.max(nums[0], nums[2]),
    Math.max(nums[1], nums[3]),
  ];
  const id =
    typeof rec.id === 'string' && rec.id
      ? rec.id
      : `g_${pagKey}_${Math.round(bbox[0])}_${Math.round(bbox[1])}`;
  return { id, tipo: 'globo', bbox, inicio: 0, fin: 0, personaje };
}

function normalizarItemMarcaTeatro(
  pagKey: string,
  item: unknown
): MarcaTeatroRango | null {
  if (typeof item !== 'object' || item === null) return null;
  const rec = item as Record<string, unknown>;
  const personaje = limpiarNombrePersonajeTeatro(String(rec.personaje ?? ''));
  if (!personaje) return null;
  if (rec.tipo === 'globo') return normalizarMarcaGlobo(pagKey, rec, personaje);

  const ini = Number(rec.inicio);
  const fin = Number(rec.fin);
  if (!Number.isFinite(ini) || !Number.isFinite(fin)) return null;
  const [a, b] = normalizarRangoIndices(ini, fin);
  const id = typeof rec.id === 'string' && rec.id ? rec.id : `m_${pagKey}_${a}_${b}`;
  return { id, inicio: a, fin: b, personaje };
}

export function normalizarMapaMarcasTeatro(raw: unknown): MapaMarcasTeatro {
  if (typeof raw !== 'object' || raw === null) return {};
  const out: MapaMarcasTeatro = {};
  for (const [pagKey, lista] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(lista)) continue;
    const validas = lista
      .map((item) => normalizarItemMarcaTeatro(pagKey, item))
      .filter((m): m is MarcaTeatroRango => m !== null);
    if (validas.length > 0) {
      out[String(pagKey)] = validas;
    }
  }
  return out;
}
