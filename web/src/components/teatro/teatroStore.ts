import {
  cargarPaginaSiDifiereLegacy,
  cerrarOtrasFuncionesPrincipalesLegacy,
  confirmarAccionLegacy,
  detenerLecturaLegacy,
  establecerLeyendoLegacy,
  guardarAjustesTeatroLegacy,
  mostrarAlertaLegacy,
  poblarSelectIdiomasLegacy,
  poblarSelectVocesSimplesLegacy,
  recolectarVocesDisponiblesLegacy,
  refrescarUiTeatroLegacy,
  reproducirSecuenciaLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  compilarPaginaEnLibro,
  crearLibroTeatroVacio,
  filtrarIntervencionesLibro,
  sincronizarVocesEnLibro,
} from './teatroLibroEngine';
import {
  $avisoTeatroZen,
  $busquedaActoresTeatro,
  $dbTeatro,
  $idiomaTeatroFiltro,
  $libroTeatro,
  $obraActualTeatro,
  $teatroAbierto,
  $teatroActivoGlobal,
  $vocesTeatroDisponibles,
  cargarReglasLibroTeatro,
  esVozLocalOffline,
  estaPrivacidadActivaTeatro,
  guardarEsteLibroTeatroFireAndForget,
  guardarTeatroPersistente,
  hidratarTeatroDesdeBackend,
  leerContextoLecturaActual,
  leerElementoValue,
  limpiarInputDOM,
  obtenerRepartoObraActiva,
  persistirAjustesTeatro,
  publicarEstadoTeatro,
  sincronizarDesdeLegacySiCambio,
} from './teatroState';
import { asignarColorPersonajeTeatro } from './teatroMarcajePure';
import {
  eliminarMarcasDePersonajeTeatro,
  limpiarMarcasTeatroLibroActual,
  resegmentarPaginaActualTeatro,
} from './teatroMarcajeStore';
import {
  normalizarClavePersonaje,
  reordenarActoresPorOrden,
  reordenarListaActores,
  type IntervencionLibroTeatro,
  type LibroTeatroEstado,
  type OracionTeatroInput,
  type TeatroMap,
  type VozTeatroOption,
} from './types';

export {
  $avisoTeatroZen,
  $busquedaActoresTeatro,
  $dbTeatro,
  $idiomaTeatroFiltro,
  $libroTeatro,
  $obraActualTeatro,
  $teatroAbierto,
  $teatroActivoGlobal,
  $vocesTeatroDisponibles,
  cargarReglasLibroTeatro,
  guardarTeatroPersistente,
  hidratarTeatroDesdeBackend,
};

let listenersTeatroZenRegistrados = false;

export function reiniciarLibroTeatro(rutaDoc?: string): void {
  const ctx = leerContextoLecturaActual();
  const libro = crearLibroTeatroVacio(
    rutaDoc || ctx.rutaDoc,
    $obraActualTeatro.get()
  );
  publicarEstadoTeatro($dbTeatro.get(), $obraActualTeatro.get(), libro);
}

export function sincronizarVocesLibroTeatro(): void {
  sincronizarDesdeLegacySiCambio();
  const ctx = leerContextoLecturaActual();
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
  const ctx = leerContextoLecturaActual();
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
  const ctx = leerContextoLecturaActual();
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
  void persistirAjustesTeatro({ obra_actual: nombre }).then(() =>
    resegmentarPaginaActualTeatro()
  );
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

  const obraAntes = $obraActualTeatro.get();
  const copia = { ...db };
  delete copia[nombre];
  const primera = Object.keys(copia)[0] || null;
  publicarEstadoTeatro(copia, primera);
  await guardarTeatroPersistente();
  if (nombre === obraAntes || nombre === 'Este Libro') {
    await limpiarMarcasTeatroLibroActual();
  }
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

  const actoresActuales = db[obra].actors;
  const colorExistente = actoresActuales[clave]?.color;
  const color =
    colorExistente ??
    asignarColorPersonajeTeatro(
      clave,
      Object.values(actoresActuales).map((a) => a.color ?? '')
    );

  const actualizado: TeatroMap = {
    ...db,
    [obra]: {
      ...db[obra],
      actors: { ...actoresActuales, [clave]: { voz, on: true, color } },
    },
  };
  publicarEstadoTeatro(actualizado);
  await guardarTeatroPersistente();
  sincronizarVocesLibroTeatro();
  await resegmentarPaginaActualTeatro();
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
  await resegmentarPaginaActualTeatro();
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
  await eliminarMarcasDePersonajeTeatro(personaje);
  refrescarUiTeatroLegacy();
}

function sincronizarInputBusquedaVoz(
  selVoz: HTMLSelectElement,
  vozId: string
): void {
  const inpVozTeatro = document.getElementById('busqueda-voz-teatro');
  if (!(inpVozTeatro instanceof HTMLInputElement)) return;
  const opt = Array.from(selVoz.options).find((o) => o.value === vozId);
  if (opt) inpVozTeatro.value = opt.text;
}

export function prepararEdicionActorTeatro(personaje: string): void {
  if (typeof document === 'undefined') return;
  const obra = $obraActualTeatro.get();
  const db = $dbTeatro.get();
  const data = obra ? db[obra]?.actors[personaje] : undefined;
  if (!data) return;

  const inpP = document.getElementById('input-personaje');
  if (inpP instanceof HTMLInputElement) {
    inpP.value = personaje;
  }
  const selVoz = document.getElementById('select-voz-teatro');
  if (selVoz instanceof HTMLSelectElement) {
    selVoz.value = data.voz;
    sincronizarInputBusquedaVoz(selVoz, data.voz);
  }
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

export function cargarIdiomasTeatroDesdeDOM(): void {
  if (typeof document === 'undefined') return;
  const selIdioma = document.getElementById('select-idioma-teatro');
  if (!(selIdioma instanceof HTMLSelectElement)) return;

  const valorPrevio = selIdioma.value;
  selIdioma.innerHTML = '';
  poblarSelectIdiomasLegacy(selIdioma);
  selIdioma.value = valorPrevio || 'es';
  filtrarVocesTeatroDesdeDOM();
}

export function abrirTeatro(): void {
  detenerLecturaLegacy();
  cerrarOtrasFuncionesPrincipalesLegacy('teatro');
  sincronizarDesdeLegacySiCambio();
  $teatroAbierto.set(true);
  cargarIdiomasTeatroDesdeDOM();
  void cargarReglasLibroTeatro();
}

export function cerrarTeatro(): void {
  $teatroAbierto.set(false);
  guardarEsteLibroTeatroFireAndForget($dbTeatro.get()['Este Libro']);
  guardarAjustesTeatroLegacy();
}

export function establecerTeatroActivoGlobal(activo: boolean): void {
  $teatroActivoGlobal.set(activo);
  void persistirAjustesTeatro({ teatro_activo: activo }).then(() =>
    resegmentarPaginaActualTeatro()
  );
}

export function refrescarTeatroDesdeGlobal(): void {
  sincronizarDesdeLegacySiCambio();
}

function posicionarBotonAvisoZen(
  btnAviso: HTMLElement,
  btnSolo: HTMLElement | null
): void {
  if (document.body.classList.contains('zen-unir-solo-lectura')) {
    btnAviso.style.left = '';
    return;
  }
  if (btnSolo) {
    const rectSolo = btnSolo.getBoundingClientRect();
    if (rectSolo.width > 0) {
      btnAviso.style.left = `${Math.round(rectSolo.right + 8)}px`;
    }
  }
}

export function sincronizarIndicadorTeatroZen(): void {
  if (typeof document === 'undefined') return;
  const chk = document.getElementById('chk-teatro-global');
  const activo =
    chk instanceof HTMLInputElement ? chk.checked : $teatroActivoGlobal.get();
  $teatroActivoGlobal.set(activo);
  document.body.classList.toggle('teatro-activo', activo);

  const btnAviso = document.getElementById('btn-zen-teatro-aviso');
  const btnSolo = document.getElementById('btn-solo-lectura');
  if (
    btnAviso &&
    document.body.classList.contains('modo-minimalista') &&
    activo
  ) {
    posicionarBotonAvisoZen(btnAviso, btnSolo);
  }
}

export function cerrarAvisoModoTeatro(): void {
  if (!$avisoTeatroZen.get().abierto) return;
  $avisoTeatroZen.set({ ...$avisoTeatroZen.get(), abierto: false });
}

function calcularPosicionAvisoZen(): { top: number; left: number } {
  if (typeof document === 'undefined') return { top: 68, left: 25 };
  const rect = document
    .getElementById('btn-zen-teatro-aviso')
    ?.getBoundingClientRect();
  if (!rect) return { top: 68, left: 25 };
  return {
    top: rect.bottom > 0 ? Math.round(rect.bottom + 8) : 68,
    left: rect.left > 0 ? Math.max(16, Math.round(rect.left - 40)) : 25,
  };
}

export function mostrarAvisoModoTeatro(): void {
  const actual = $avisoTeatroZen.get();
  if (actual.abierto) {
    cerrarAvisoModoTeatro();
    return;
  }
  const pos = calcularPosicionAvisoZen();
  $avisoTeatroZen.set({ abierto: true, top: pos.top, left: pos.left });
}

export function apagarModoTeatroDesdeAviso(): void {
  if (typeof document !== 'undefined') {
    const chk = document.getElementById('chk-teatro-global');
    if (chk instanceof HTMLInputElement) {
      chk.checked = false;
      chk.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  $teatroActivoGlobal.set(false);
  sincronizarIndicadorTeatroZen();
  void persistirAjustesTeatro({ teatro_activo: false });
  cerrarAvisoModoTeatro();
}

export function inicializarListenersTeatroZen(): void {
  if (listenersTeatroZenRegistrados || typeof window === 'undefined') return;
  listenersTeatroZenRegistrados = true;
  document.addEventListener('change', (e) => {
    const target = e.target;
    if (target instanceof HTMLElement && target.id === 'chk-teatro-global') {
      sincronizarIndicadorTeatroZen();
    }
  });
  document.addEventListener('DOMContentLoaded', sincronizarIndicadorTeatroZen);
  window.addEventListener('resize', sincronizarIndicadorTeatroZen);
  window.addEventListener('lira:idioma-cambiado', () =>
    setTimeout(sincronizarIndicadorTeatroZen, 60)
  );
  setTimeout(sincronizarIndicadorTeatroZen, 600);
}
