import type { DiccionarioTeatroData, ObraTeatro } from '../../types/bridge';

export type MotorVozTeatro = 'edge' | 'kokoro' | 'pocket' | 'piper' | 'navegador';

export interface ActorTeatroUI {
  voz: string;
  on: boolean;
  color?: string;
}

export interface ObraTeatroUI {
  active: boolean;
  actors: Record<string, ActorTeatroUI>;
}

export type TeatroMap = Record<string, ObraTeatroUI>;

export interface ParametrosVozTeatro {
  velocidad: number;
  pitch: number;
}

export interface EntradaPersonajeTeatro {
  personaje: string;
  voz: string;
  motor: MotorVozTeatro;
  on: boolean;
  parametrosVoz: ParametrosVozTeatro;
}

export interface IntervencionLibroTeatro {
  id: string;
  pagina: number;
  indiceOracion: number;
  personaje: string;
  texto: string;
  motor: MotorVozTeatro;
  voz: string;
  parametrosVoz: ParametrosVozTeatro;
}

export interface LibroTeatroEstado {
  rutaDoc: string;
  obra: string | null;
  intervenciones: IntervencionLibroTeatro[];
  personajes: Record<string, EntradaPersonajeTeatro>;
}

export interface OracionTeatroInput {
  texto?: unknown;
}

export interface VozTeatroOption {
  id: string;
  nombre: string;
  origen: string;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function normalizarActorTeatro(raw: unknown): ActorTeatroUI {
  if (typeof raw === 'string') {
    return { voz: raw, on: true };
  }
  if (!isObjectRecord(raw)) {
    return { voz: '', on: true };
  }
  const color = typeof raw.color === 'string' && raw.color.trim() ? raw.color.trim() : undefined;
  return {
    voz: typeof raw.voz === 'string' ? raw.voz : String(raw.voz ?? ''),
    on: raw.on !== false,
    ...(color ? { color } : {}),
  };
}

export function normalizarMapaActores(
  rawActors: unknown
): Record<string, ActorTeatroUI> {
  if (!isObjectRecord(rawActors)) return {};
  const actors: Record<string, ActorTeatroUI> = {};
  for (const [personaje, val] of Object.entries(rawActors)) {
    actors[personaje] = normalizarActorTeatro(val);
  }
  return actors;
}

export function normalizarObraTeatro(raw: unknown): ObraTeatroUI {
  if (!isObjectRecord(raw)) {
    return { active: true, actors: {} };
  }
  return {
    active: raw.active !== false,
    actors: normalizarMapaActores(raw.actors),
  };
}

export function normalizarDbTeatro(raw: unknown): TeatroMap {
  if (!isObjectRecord(raw)) {
    return { 'Cuento General': { active: true, actors: {} } };
  }
  const map: TeatroMap = {};
  for (const [nombre, obraRaw] of Object.entries(raw)) {
    map[nombre] = normalizarObraTeatro(obraRaw);
  }
  if (Object.keys(map).length === 0) {
    return { 'Cuento General': { active: true, actors: {} } };
  }
  return map;
}

export function normalizarObraEsteLibro(reglas: unknown): ObraTeatroUI {
  const teatroRaw = isObjectRecord(reglas) ? reglas.teatro : undefined;
  return normalizarObraTeatro(teatroRaw);
}

export function normalizarClavePersonaje(nombreRaw: string): string {
  const limpio = nombreRaw.trim();
  if (!limpio) return '';
  return limpio.endsWith(':') ? limpio : `${limpio}:`;
}

export function ordenarNombresObrasTeatro(db: TeatroMap): string[] {
  return Object.keys(db).sort((a, b) => {
    if (a === 'Este Libro') return -1;
    if (b === 'Este Libro') return 1;
    return 0;
  });
}

export function filtrarActoresPorTexto(
  actors: Record<string, ActorTeatroUI>,
  filtroRaw: string
): Array<[string, ActorTeatroUI]> {
  const filtro = filtroRaw.trim().toLowerCase();
  if (!filtro) return Object.entries(actors);
  return Object.entries(actors).filter(
    ([personaje, data]) =>
      personaje.toLowerCase().includes(filtro) ||
      data.voz.toLowerCase().includes(filtro)
  );
}

const ALIAS_FILTRO_VOZ: Record<string, string[]> = {
  es: ['-es-', '_es', 'es-', 'spanish', 'español'],
  en: ['-en-', '_en', 'english'],
};

export function coincideVozTeatroConFiltro(
  idLower: string,
  nombreLower: string,
  langRaw: string
): boolean {
  const lang = langRaw.trim().toLowerCase();
  if (!lang) return true;
  const patrones = ALIAS_FILTRO_VOZ[lang] ?? [lang];
  return patrones.some(
    (pat) => idLower.includes(pat) || nombreLower.includes(pat)
  );
}

export function reordenarListaActores(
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

export function reordenarActoresPorOrden(
  actors: Record<string, ActorTeatroUI>,
  orden: string[]
): Record<string, ActorTeatroUI> {
  const res: Record<string, ActorTeatroUI> = {};
  for (const clave of orden) {
    if (clave in actors) {
      res[clave] = actors[clave];
    }
  }
  for (const clave of Object.keys(actors)) {
    if (!(clave in res)) {
      res[clave] = actors[clave];
    }
  }
  return res;
}

function convertirObraABridge(obra: ObraTeatroUI): ObraTeatro {
  const actors: ObraTeatro['actors'] = {};
  for (const [personaje, data] of Object.entries(obra.actors)) {
    actors[personaje] = {
      voz: data.voz,
      on: data.on,
      ...(data.color ? { color: data.color } : {}),
    };
  }
  return { active: obra.active, actors };
}

export function serializarObraParaBridge(
  obra: ObraTeatroUI
): Record<string, unknown> {
  return convertirObraABridge(obra) as unknown as Record<string, unknown>;
}

export function serializarDbTeatroSinEsteLibro(
  db: TeatroMap
): DiccionarioTeatroData {
  const res: DiccionarioTeatroData = {};
  for (const [nombre, obra] of Object.entries(db)) {
    if (nombre !== 'Este Libro') {
      res[nombre] = convertirObraABridge(obra);
    }
  }
  return res;
}
