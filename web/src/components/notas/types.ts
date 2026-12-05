export type FiltroNotasModo = 'pagina_actual' | 'todo_libro' | 'global';

export type EstadoGuardadoNota = 'idle' | 'guardando' | 'guardada';

export interface NotaRegistro {
  id: string;
  titulo: string;
  libro: string;
  pagina: number;
  clasificacion: string;
  contenido: string;
  fecha_creacion: string;
  fecha_modificacion: string;
  ruta_relativa: string;
  ruta_absoluta: string | null;
}

export interface NotaGuardarPayload {
  titulo: string;
  clasificacion: string;
  pagina: number;
  libro: string;
  contenido: string;
  fecha_creacion: string | null;
  ruta_absoluta: string | null;
  [key: string]: unknown;
}

export interface ResultadoListarNotas {
  exito: boolean;
  notas: NotaRegistro[];
  ruta_base: string;
  error: string;
}

export interface ResultadoGuardarNota {
  exito: boolean;
  ruta_absoluta: string | null;
  fecha_modificacion: string;
  error: string;
}

export interface ResultadoClasificacionesNotas {
  exito: boolean;
  clasificaciones: string[];
  libros: string[];
}

export interface ResultadoCarpetaDialogo {
  exito: boolean;
  ruta: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readStr(rec: Record<string, unknown>, key: string, fallback = ''): string {
  const val = rec[key];
  return typeof val === 'string' ? val : fallback;
}

function readStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string');
}

export function sanearPaginaNota(raw: unknown): number {
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.trunc(parsed) : 1;
}

export function normalizarNotaRegistro(raw: unknown): NotaRegistro | null {
  if (!isRecord(raw)) return null;
  const titulo = readStr(raw, 'titulo');
  const rutaAbsRaw = raw.ruta_absoluta;
  const rutaAbs = typeof rutaAbsRaw === 'string' ? rutaAbsRaw : null;

  return {
    id: readStr(raw, 'id', titulo || 'nota'),
    titulo,
    libro: readStr(raw, 'libro', 'General'),
    pagina: sanearPaginaNota(raw.pagina),
    clasificacion: readStr(raw, 'clasificacion', 'General'),
    contenido: readStr(raw, 'contenido'),
    fecha_creacion: readStr(raw, 'fecha_creacion'),
    fecha_modificacion: readStr(raw, 'fecha_modificacion'),
    ruta_relativa: readStr(raw, 'ruta_relativa'),
    ruta_absoluta: rutaAbs,
  };
}

export function normalizarResultadoListarNotas(raw: unknown): ResultadoListarNotas {
  if (!isRecord(raw)) {
    return { exito: false, notas: [], ruta_base: '', error: '' };
  }
  const listaRaw = Array.isArray(raw.notas) ? raw.notas : [];
  const notas: NotaRegistro[] = [];
  for (const item of listaRaw) {
    const nota = normalizarNotaRegistro(item);
    if (nota) notas.push(nota);
  }
  return {
    exito: Boolean(raw.exito),
    notas,
    ruta_base: readStr(raw, 'ruta_base'),
    error: readStr(raw, 'error'),
  };
}

export function normalizarResultadoGuardarNota(raw: unknown): ResultadoGuardarNota {
  if (!isRecord(raw)) {
    return { exito: false, ruta_absoluta: null, fecha_modificacion: '', error: '' };
  }
  const rutaAbs = typeof raw.ruta_absoluta === 'string' ? raw.ruta_absoluta : null;
  return {
    exito: Boolean(raw.exito),
    ruta_absoluta: rutaAbs,
    fecha_modificacion: readStr(raw, 'fecha_modificacion'),
    error: readStr(raw, 'error'),
  };
}

export function normalizarClasificacionesNotas(raw: unknown): ResultadoClasificacionesNotas {
  if (!isRecord(raw)) {
    return { exito: false, clasificaciones: ['General'], libros: [] };
  }
  const clasifs = readStringArray(raw.clasificaciones);
  if (!clasifs.includes('General')) {
    clasifs.unshift('General');
  }
  return {
    exito: Boolean(raw.exito),
    clasificaciones: clasifs,
    libros: readStringArray(raw.libros),
  };
}

export function resolverFiltrosListado(
  modo: FiltroNotasModo,
  libroActual: string,
  paginaActual: number
): { filtroLibro: string | null; filtroPag: number | null } {
  if (modo === 'pagina_actual') {
    return { filtroLibro: libroActual, filtroPag: sanearPaginaNota(paginaActual) };
  }
  if (modo === 'todo_libro') {
    return { filtroLibro: libroActual, filtroPag: null };
  }
  return { filtroLibro: null, filtroPag: null };
}

export function normalizarModoFiltro(raw: unknown): FiltroNotasModo {
  if (raw === 'todo_libro' || raw === 'global') return raw;
  return 'pagina_actual';
}

export function normalizarResultadoCarpeta(raw: unknown): ResultadoCarpetaDialogo {
  if (!isRecord(raw)) return { exito: false, ruta: '' };
  return {
    exito: Boolean(raw.exito),
    ruta: readStr(raw, 'ruta'),
  };
}

export function extraerSnippetNota(html: string): string {
  const plano = html.replace(/<[^>]*>?/gm, '').trim();
  return plano.slice(0, 80);
}

export function crearBorradorNotaNueva(
  libro: string,
  pagina: number,
  filtroClasif: string
): NotaRegistro {
  const pag = sanearPaginaNota(pagina);
  const clasif = filtroClasif && filtroClasif !== 'TODAS' ? filtroClasif : 'General';
  return {
    id: 'Nueva Nota',
    titulo: `Nota - Pág. ${pag}`,
    libro: libro || 'General',
    pagina: pag,
    clasificacion: clasif,
    contenido: '',
    fecha_creacion: '',
    fecha_modificacion: '',
    ruta_relativa: '',
    ruta_absoluta: null,
  };
}
