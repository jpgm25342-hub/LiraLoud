import { atom } from 'nanostores';
import {
  cargarPaginaSiDifiereLegacy,
  confirmarAccionLegacy,
  establecerLeyendoLegacy,
  guardarTodosAjustesLegacy,
  leerContextoLecturaTeatroLegacy,
  leerDbTeatroLegacy,
  leerObraActualTeatroLegacy,
  leerPrivacidadLegacyDOM,
  mostrarAlertaLegacy,
  poblarSelectVocesSimplesLegacy,
  recolectarVocesDisponiblesLegacy,
  refrescarUiTeatroLegacy,
  reproducirSecuenciaLegacy,
  sincronizarEstadoTeatroLegacy,
} from '../../compat/tutorialBridge';
import {
  $ajustes,
  $ajustesHidratados,
  $modoPrivacidad,
  guardarAjustesParciales,
  hidratarAjustesDesdeBackend,
} from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import {
  compilarPaginaEnLibro,
  crearLibroTeatroVacio,
  filtrarIntervencionesLibro,
  sincronizarVocesEnLibro,
} from './teatroLibroEngine';
import {
  normalizarClavePersonaje,
  normalizarDbTeatro,
  normalizarObraEsteLibro,
  reordenarActoresPorOrden,
  reordenarListaActores,
  serializarDbTeatroSinEsteLibro,
  serializarObraParaBridge,
  type ActorTeatroUI,
  type IntervencionLibroTeatro,
  type LibroTeatroEstado,
  type OracionTeatroInput,
  type TeatroMap,
  type VozTeatroOption,
} from './types';

export const $teatroAbierto = atom<boolean>(false);
export const $dbTeatro = atom<TeatroMap>({
  'Cuento General': { active: true, actors: {} },
});
export const $obraActualTeatro = atom<string | null>('Cuento General');
export const $libroTeatro = atom<LibroTeatroEstado>(crearLibroTeatroVacio());
export const $teatroActivoGlobal = atom<boolean>(false);
export const $idiomaTeatroFiltro = atom<string>('es');
export const $busquedaActoresTeatro = atom<string>('');
export const $vocesTeatroDisponibles = atom<VozTeatroOption[]>([]);

function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

function leerElementoValue(id: string): string {
  if (typeof document === 'undefined') return '';
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
    return el.value;
  }
  return '';
}

function limpiarInputDOM(id: string, focus = false): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement) {
    el.value = '';
    if (focus) el.focus();
  }
}

function resolverObraActiva(db: TeatroMap, candidata: string | null): string | null {
  if (candidata && candidata in db) return candidata;
  return Object.keys(db)[0] || null;
}

function publicarEstadoTeatro(
  db: TeatroMap,
  obra: string | null = $obraActualTeatro.get(),
  libro: LibroTeatroEstado = $libroTeatro.get()
): void {
  const obraFinal = resolverObraActiva(db, obra);
  $dbTeatro.set(db);
  $obraActualTeatro.set(obraFinal);
  $libroTeatro.set(libro);
  sincronizarEstadoTeatroLegacy(db, obraFinal, libro);
}

function hayObjetoNoVacio(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && Object.keys(val).length > 0;
}

function sincronizarDesdeLegacySiCambio(): void {
  const legDb = leerDbTeatroLegacy();
  if (!hayObjetoNoVacio(legDb)) return;
  const normDb = normalizarDbTeatro(legDb);
  const legObra = leerObraActualTeatroLegacy();
  publicarEstadoTeatro(normDb, legObra ?? $obraActualTeatro.get());
}

function obtenerRepartoObraActiva(): Record<string, ActorTeatroUI> {
  const db = $dbTeatro.get();
  const obra = $obraActualTeatro.get();
  return obra && db[obra] ? db[obra].actors : {};
}

async function asegurarAjustesHidratados(): Promise<boolean> {
  if ($ajustesHidratados.get()) return true;
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_ajustes_lectura !== 'function') {
    return false;
  }
  try {
    await hidratarAjustesDesdeBackend();
    return $ajustesHidratados.get();
  } catch {
    return false;
  }
}

async function persistirAjustesTeatro(
  patch: Partial<Pick<AjustesLectura, 'obra_actual' | 'teatro_activo'>>
): Promise<void> {
  const hidratado = await asegurarAjustesHidratados();
  if (!hidratado) {
    guardarTodosAjustesLegacy();
    return;
  }
  await guardarAjustesParciales(patch);
}

export async function hidratarTeatroDesdeBackend(): Promise<void> {
  await asegurarAjustesHidratados();
  const obraAj = $ajustes.get().obra_actual;
  const legDb = leerDbTeatroLegacy();
  if (hayObjetoNoVacio(legDb)) {
    const norm = normalizarDbTeatro(legDb);
    const candidata = typeof obraAj === 'string' && obraAj in norm ? obraAj : null;
    publicarEstadoTeatro(norm, leerObraActualTeatroLegacy() ?? candidata);
    return;
  }
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_diccionario_teatro !== 'function') return;
  try {
    const raw: unknown = await bridge.cargar_diccionario_teatro()();
    const norm = normalizarDbTeatro(raw);
    const candidata = typeof obraAj === 'string' && obraAj in norm ? obraAj : null;
    publicarEstadoTeatro(norm, candidata);
  } catch {
    // Conservar reparto por defecto si Python aún no responde
  }
}

export async function cargarReglasLibroTeatro(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_reglas_libro !== 'function') return;
  try {
    const reglas: unknown = await bridge.cargar_reglas_libro()();
    const esteLibro = normalizarObraEsteLibro(reglas);
    publicarEstadoTeatro({ ...$dbTeatro.get(), 'Este Libro': esteLibro });
  } catch {
    // Ignorar fallo transitorio de reglas exclusivas
  }
}

export async function guardarTeatroPersistente(): Promise<void> {
  const db = $dbTeatro.get();
  const bridge = getEelBridge();
  const esteLibro = db['Este Libro'];
  if (esteLibro && typeof bridge?.guardar_reglas_libro === 'function') {
    await bridge.guardar_reglas_libro(
      '',
      'teatro',
      serializarObraParaBridge(esteLibro)
    )();
  }
  if (typeof bridge?.guardar_diccionario_teatro === 'function') {
    await bridge.guardar_diccionario_teatro(serializarDbTeatroSinEsteLibro(db))();
  }
}

export function reiniciarLibroTeatro(rutaDoc?: string): void {
  const ctx = leerContextoLecturaTeatroLegacy();
  const libro = crearLibroTeatroVacio(
    rutaDoc || ctx.rutaDoc,
    $obraActualTeatro.get()
  );
  publicarEstadoTeatro($dbTeatro.get(), $obraActualTeatro.get(), libro);
}

export function sincronizarVocesLibroTeatro(): void {
  sincronizarDesdeLegacySiCambio();
  const ctx = leerContextoLecturaTeatroLegacy();
  const actualizado = sincronizarVocesEnLibro(
    $libroTeatro.get(),
    $obraActualTeatro.get(),
    obtenerRepartoObraActiva(),
    { velocidad: ctx.velocidad, pitch: ctx.pitch }
  );
  publicarEstadoTeatro($dbTeatro.get(), $obraActualTeatro.get(), actualizado);
}

export function compilarLibroTeatroPagina(
  numPagina: number,
  oracionesPag: OracionTeatroInput[] | null = null
): LibroTeatroEstado {
  sincronizarDesdeLegacySiCambio();
  const ctx = leerContextoLecturaTeatroLegacy();
  const actual = $libroTeatro.get();
  const base =
    actual.rutaDoc === ctx.rutaDoc
      ? actual
      : crearLibroTeatroVacio(ctx.rutaDoc, $obraActualTeatro.get());
  const oraciones = Array.isArray(oracionesPag)
    ? oracionesPag
    : (ctx.oraciones as OracionTeatroInput[]);
  const compilado = compilarPaginaEnLibro(
    base,
    numPagina,
    oraciones,
    obtenerRepartoObraActiva(),
    ctx.vozDefault,
    $obraActualTeatro.get(),
    { velocidad: ctx.velocidad, pitch: ctx.pitch }
  );
  publicarEstadoTeatro($dbTeatro.get(), $obraActualTeatro.get(), compilado);
  return compilado;
}

export function obtenerIntervencionesLibroTeatro(
  pagIni: number | null = null,
  pagFin: number | null = null
): IntervencionLibroTeatro[] {
  return filtrarIntervencionesLibro($libroTeatro.get(), pagIni, pagFin);
}

export async function reproducirDesdeLibroTeatro(
  numPagina: number,
  indiceOrac = 0
): Promise<void> {
  await cargarPaginaSiDifiereLegacy(numPagina);
  const ctx = leerContextoLecturaTeatroLegacy();
  if (ctx.oraciones.length > 0) {
    compilarLibroTeatroPagina(numPagina, ctx.oraciones as OracionTeatroInput[]);
  }
  establecerLeyendoLegacy(true);
  reproducirSecuenciaLegacy(indiceOrac);
}

export function seleccionarObraTeatro(nombre: string): void {
  sincronizarDesdeLegacySiCambio();
  const db = $dbTeatro.get();
  if (!(nombre in db)) return;
  publicarEstadoTeatro(db, nombre);
  sincronizarVocesLibroTeatro();
  refrescarUiTeatroLegacy();
  void persistirAjustesTeatro({ obra_actual: nombre });
}

export async function crearObraTeatro(nombreOpcional?: string): Promise<void> {
  sincronizarDesdeLegacySiCambio();
  const nombre = (nombreOpcional ?? leerElementoValue('input-nueva-obra')).trim();
  const db = $dbTeatro.get();
  if (!nombre || nombre in db) return;

  const actualizado: TeatroMap = {
    ...db,
    [nombre]: { active: true, actors: {} },
  };
  publicarEstadoTeatro(actualizado, nombre);
  await guardarTeatroPersistente();
  if (nombreOpcional === undefined) {
    limpiarInputDOM('input-nueva-obra');
  }
  seleccionarObraTeatro(nombre);
}

export async function eliminarObraTeatro(nombre: string): Promise<void> {
  sincronizarDesdeLegacySiCambio();
  const db = $dbTeatro.get();
  if (!(nombre in db)) return;
  const ok = await confirmarAccionLegacy(`¿Eliminar la obra "${nombre}"?`, 'borrar');
  if (!ok) return;

  const copia = { ...db };
  delete copia[nombre];
  const primera = Object.keys(copia)[0] || null;
  publicarEstadoTeatro(copia, primera);
  await guardarTeatroPersistente();
  refrescarUiTeatroLegacy();
}

export async function agregarActorTeatro(
  personajeOpcional?: string,
  vozOpcional?: string
): Promise<void> {
  sincronizarDesdeLegacySiCambio();
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  if (!obra || !(obra in db)) {
    await mostrarAlertaLegacy('Selecciona o crea una obra primero.', 'advertencia');
    return;
  }

  const clave = normalizarClavePersonaje(
    personajeOpcional ?? leerElementoValue('input-personaje')
  );
  if (!clave) return;
  const voz = vozOpcional ?? leerElementoValue('select-voz-teatro');

  const actualizado: TeatroMap = {
    ...db,
    [obra]: {
      ...db[obra],
      actors: { ...db[obra].actors, [clave]: { voz, on: true } },
    },
  };
  publicarEstadoTeatro(actualizado);
  await guardarTeatroPersistente();
  sincronizarVocesLibroTeatro();
  if (personajeOpcional === undefined) {
    limpiarInputDOM('input-personaje', true);
  }
  refrescarUiTeatroLegacy();
}

export async function toggleActorIndividualTeatro(
  personaje: string,
  estado: boolean
): Promise<void> {
  sincronizarDesdeLegacySiCambio();
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  const actor = obra ? db[obra]?.actors[personaje] : undefined;
  if (!obra || !actor) return;

  const actualizado: TeatroMap = {
    ...db,
    [obra]: {
      ...db[obra],
      actors: { ...db[obra].actors, [personaje]: { ...actor, on: estado } },
    },
  };
  publicarEstadoTeatro(actualizado);
  await guardarTeatroPersistente();
  sincronizarVocesLibroTeatro();
  refrescarUiTeatroLegacy();
}

export async function borrarActorTeatro(personaje: string): Promise<void> {
  sincronizarDesdeLegacySiCambio();
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  if (!obra || !(obra in db) || !(personaje in db[obra].actors)) return;

  const ok = await confirmarAccionLegacy(
    `¿Eliminar al actor ${personaje}?`,
    'teatro'
  );
  if (!ok) return;

  const actors = { ...db[obra].actors };
  delete actors[personaje];
  publicarEstadoTeatro({ ...db, [obra]: { ...db[obra], actors } });
  await guardarTeatroPersistente();
  refrescarUiTeatroLegacy();
}

export function reordenarActoresTeatro(
  origen: string,
  destino: string,
  insertarAntes: boolean
): void {
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  if (!obra || !(obra in db)) return;

  const orden = reordenarListaActores(
    Object.keys(db[obra].actors),
    origen,
    destino,
    insertarAntes
  );
  publicarEstadoTeatro({
    ...db,
    [obra]: {
      ...db[obra],
      actors: reordenarActoresPorOrden(db[obra].actors, orden),
    },
  });
  void guardarTeatroPersistente();
}

export async function guardarOrdenActoresDesdeDOM(): Promise<void> {
  if (typeof document === 'undefined') return;
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  if (!obra || !(obra in db)) return;

  const ordenDom = Array.from(document.querySelectorAll('.fila-actor'))
    .map((el) => (el as HTMLElement).dataset.personaje ?? '')
    .filter((p) => p.length > 0);
  if (ordenDom.length === 0) return;

  publicarEstadoTeatro({
    ...db,
    [obra]: {
      ...db[obra],
      actors: reordenarActoresPorOrden(db[obra].actors, ordenDom),
    },
  });
  await guardarTeatroPersistente();
}

export function actualizarBusquedaActoresTeatro(valor: string): void {
  $busquedaActoresTeatro.set(valor);
}

function esVozLocalOffline(voz: VozTeatroOption): boolean {
  if (voz.origen === 'edge' || voz.origen === 'sistema') return false;
  return (
    voz.id.startsWith('Local-') ||
    voz.origen === 'piper' ||
    voz.origen === 'kokoro' ||
    voz.origen === 'pocket'
  );
}

function estaPrivacidadActivaTeatro(): boolean {
  return (
    $modoPrivacidad.get() ||
    Boolean($ajustes.get().modo_privacidad) ||
    leerPrivacidadLegacyDOM()
  );
}

export function cargarVocesTeatroPorIdioma(langFilter = 'es'): VozTeatroOption[] {
  $idiomaTeatroFiltro.set(langFilter);
  const recolectadas = recolectarVocesDisponiblesLegacy(langFilter);
  const filtradas = estaPrivacidadActivaTeatro()
    ? recolectadas.filter(esVozLocalOffline)
    : recolectadas;
  $vocesTeatroDisponibles.set(filtradas);
  return filtradas;
}

export function filtrarVocesTeatroDesdeDOM(): void {
  const lang = leerElementoValue('select-idioma-teatro') || 'es';
  const voces = cargarVocesTeatroPorIdioma(lang);
  if (typeof document === 'undefined') return;
  const selVoz = document.getElementById('select-voz-teatro');
  if (selVoz instanceof HTMLSelectElement) {
    poblarSelectVocesSimplesLegacy(selVoz, voces);
  }
}

export function establecerTeatroActivoGlobal(activo: boolean): void {
  $teatroActivoGlobal.set(activo);
  void persistirAjustesTeatro({ teatro_activo: activo });
}

export function refrescarTeatroDesdeGlobal(): void {
  sincronizarDesdeLegacySiCambio();
}
