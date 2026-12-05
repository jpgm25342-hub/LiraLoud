import type { DiccionarioData, SeccionDiccionario } from '../../types/bridge';

export interface TerminoDiccionarioUI {
  val: string;
  on: boolean;
  auto?: boolean;
}

export interface SeccionDiccionarioUI {
  active: boolean;
  terms: Record<string, TerminoDiccionarioUI>;
}

export type DiccionarioMap = Record<string, SeccionDiccionarioUI>;

export interface MenuContextualTabState {
  abierto: boolean;
  seccion: string | null;
  x: number;
  y: number;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function normalizarTermino(raw: unknown): TerminoDiccionarioUI {
  if (typeof raw === 'string') {
    return { val: raw, on: true };
  }
  if (!isObjectRecord(raw)) {
    return { val: '', on: true };
  }
  const val = typeof raw.val === 'string' ? raw.val : String(raw.val ?? '');
  const on = raw.on !== false;
  if (raw.auto === true) {
    return { val, on, auto: true };
  }
  return { val, on };
}

export function normalizarMapaTerminos(
  rawTerms: unknown
): Record<string, TerminoDiccionarioUI> {
  if (!isObjectRecord(rawTerms)) return {};
  const terms: Record<string, TerminoDiccionarioUI> = {};
  for (const [sigla, val] of Object.entries(rawTerms)) {
    terms[sigla] = normalizarTermino(val);
  }
  return terms;
}

export function normalizarSeccion(raw: unknown): SeccionDiccionarioUI {
  if (!isObjectRecord(raw)) {
    return { active: true, terms: {} };
  }
  return {
    active: raw.active !== false,
    terms: normalizarMapaTerminos(raw.terms),
  };
}

export function normalizarDiccionario(raw: unknown): DiccionarioMap {
  if (!isObjectRecord(raw)) {
    return { General: { active: true, terms: {} } };
  }
  const map: DiccionarioMap = {};
  for (const [nombre, secRaw] of Object.entries(raw)) {
    map[nombre] = normalizarSeccion(secRaw);
  }
  if (Object.keys(map).length === 0) {
    return { General: { active: true, terms: {} } };
  }
  return map;
}

export function normalizarDiccionarioEsteLibro(reglas: unknown): SeccionDiccionarioUI {
  const dicLibro = isObjectRecord(reglas) ? reglas.diccionario : undefined;
  if (isObjectRecord(dicLibro) && isObjectRecord(dicLibro.terms)) {
    return normalizarSeccion(dicLibro);
  }
  return {
    active: true,
    terms: normalizarMapaTerminos(dicLibro),
  };
}

export function ordenarNombresSecciones(db: DiccionarioMap): string[] {
  return Object.keys(db).sort((a, b) => {
    if (a === 'Este Libro') return -1;
    if (b === 'Este Libro') return 1;
    return 0;
  });
}

function agregarTerminosSeccionConsolidados(
  destino: Record<string, string>,
  terms: Record<string, TerminoDiccionarioUI>
): void {
  for (const [sigla, data] of Object.entries(terms)) {
    if (data.on) {
      destino[sigla] = data.val;
    }
  }
}

export function consolidarDiccionarioActivo(db: DiccionarioMap): Record<string, string> {
  const consolidado: Record<string, string> = {};
  for (const sec of Object.values(db)) {
    if (sec.active) {
      agregarTerminosSeccionConsolidados(consolidado, sec.terms);
    }
  }
  return consolidado;
}

export function buscarSeccionConSigla(
  db: DiccionarioMap,
  seccionExcluida: string,
  sigla: string
): string | null {
  for (const [nombre, sec] of Object.entries(db)) {
    if (nombre !== seccionExcluida && sigla in sec.terms) {
      return nombre;
    }
  }
  return null;
}

export function filtrarEntradasTerminos(
  terms: Record<string, TerminoDiccionarioUI>,
  filtroRaw: string
): Array<[string, TerminoDiccionarioUI]> {
  const filtro = filtroRaw.trim().toLowerCase();
  return Object.entries(terms).filter(([sigla, data]) => {
    if (data.auto) return false;
    if (!filtro) return true;
    return (
      sigla.toLowerCase().includes(filtro) ||
      data.val.toLowerCase().includes(filtro)
    );
  });
}

export function reordenarListaClaves(
  claves: string[],
  origen: string,
  destino: string,
  insertarAntes: boolean
): string[] {
  const idxOrigen = claves.indexOf(origen);
  const idxDestino = claves.indexOf(destino);
  if (idxOrigen === -1 || idxDestino === -1 || origen === destino) {
    return claves;
  }
  const sinOrigen = claves.filter((c) => c !== origen);
  const nuevoDestino = sinOrigen.indexOf(destino);
  const pos = insertarAntes ? nuevoDestino : nuevoDestino + 1;
  sinOrigen.splice(pos, 0, origen);
  return sinOrigen;
}

export function reconstruirObjetoPorOrden<T>(
  origenObj: Record<string, T>,
  orden: string[]
): Record<string, T> {
  const res: Record<string, T> = {};
  for (const clave of orden) {
    if (clave in origenObj) {
      res[clave] = origenObj[clave];
    }
  }
  for (const clave of Object.keys(origenObj)) {
    if (!(clave in res)) {
      res[clave] = origenObj[clave];
    }
  }
  return res;
}

export function renombrarClaveObjeto<T>(
  obj: Record<string, T>,
  nombreViejo: string,
  nombreNuevo: string
): Record<string, T> {
  const res: Record<string, T> = {};
  for (const [clave, val] of Object.entries(obj)) {
    const claveFinal = clave === nombreViejo ? nombreNuevo : clave;
    res[claveFinal] = val;
  }
  return res;
}

function convertirSeccionABridge(sec: SeccionDiccionarioUI): SeccionDiccionario {
  const terms: SeccionDiccionario['terms'] = {};
  for (const [sigla, t] of Object.entries(sec.terms)) {
    if (t.auto) continue;
    terms[sigla] = { val: t.val, on: t.on };
  }
  return { active: sec.active, terms };
}

export function serializarDiccionarioSinEsteLibro(
  db: DiccionarioMap
): DiccionarioData {
  const res: DiccionarioData = {};
  for (const [nombre, sec] of Object.entries(db)) {
    if (nombre !== 'Este Libro') {
      res[nombre] = convertirSeccionABridge(sec);
    }
  }
  return res;
}

export function serializarEsteLibroParaBridge(
  sec: SeccionDiccionarioUI
): Record<string, unknown> {
  return convertirSeccionABridge(sec) as unknown as Record<string, unknown>;
}
