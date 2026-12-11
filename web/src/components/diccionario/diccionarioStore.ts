import {
  actualizarFiltrosSnapshotLegacy,
  cerrarOtrasFuncionesPrincipalesLegacy,
  confirmarAccionLegacy,
  desactivarModoEdicionDiccionarioLegacy,
  detenerLecturaLegacy,
  dibujarCanvasLegacy,
  esTutorialActivoLegacy,
  hayDatosPaginaLegacy,
  mostrarAlertaLegacy,
  recargarPaginaActualLegacy,
  sincronizarDbDiccionarioLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  abrirMenuContextualTab,
  abrirRenombrarSeccionActual,
  cambiarPestanaDiccionario,
  cerrarMenuContextualTab,
  crearSeccionDiccionario,
  eliminarSeccionDesdeMenu,
  eliminarSeccionDiccionario,
  renombrarSeccionDiccionario,
  reordenarSeccionesDiccionario,
  toggleSeccionDiccionario,
} from './diccionarioSecciones';
import {
  $busquedaTerminos,
  $dbDiccionario,
  $diccionarioAbierto,
  $menuContextualTab,
  $resaltarCajaAgregar,
  $seccionActual,
  dispararResalteCajaAgregar,
  getEelBridge,
  getInputElement,
  guardarDiccionarioSinEsteLibro,
  guardarEsteLibroFireAndForget,
  hidratarDiccionarioDesdeBackend,
  programarGuardadoOrdenTerminos,
  publicarEstadoDiccionario,
  resolverSeccionActiva,
  sincronizarDesdeLegacySiCambio,
} from './diccionarioState';
import {
  buscarSeccionConSigla,
  consolidarDiccionarioActivo,
  normalizarDiccionarioEsteLibro,
  reconstruirObjetoPorOrden,
  reordenarListaClaves,
  type DiccionarioMap,
} from './types';

export {
  $busquedaTerminos,
  $dbDiccionario,
  $diccionarioAbierto,
  $menuContextualTab,
  $resaltarCajaAgregar,
  $seccionActual,
  abrirMenuContextualTab,
  abrirRenombrarSeccionActual,
  cambiarPestanaDiccionario,
  cerrarMenuContextualTab,
  crearSeccionDiccionario,
  eliminarSeccionDesdeMenu,
  eliminarSeccionDiccionario,
  guardarDiccionarioSinEsteLibro,
  hidratarDiccionarioDesdeBackend,
  renombrarSeccionDiccionario,
  reordenarSeccionesDiccionario,
  toggleSeccionDiccionario,
};

async function cargarReglasEsteLibro(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_reglas_libro !== 'function') return;
  try {
    const reglas: unknown = await bridge.cargar_reglas_libro()();
    const esteLibro = normalizarDiccionarioEsteLibro(reglas);
    publicarEstadoDiccionario({ ...$dbDiccionario.get(), 'Este Libro': esteLibro });
  } catch {
    // Ignorar error transitorio al cargar reglas exclusivas del PDF
  }
}

export function abrirDiccionario(): void {
  detenerLecturaLegacy();
  cerrarOtrasFuncionesPrincipalesLegacy('diccionario');
  sincronizarDesdeLegacySiCambio();

  const dbActual = $dbDiccionario.get();
  const secInicial = resolverSeccionActiva(dbActual, $seccionActual.get());
  $seccionActual.set(secInicial);
  sincronizarDbDiccionarioLegacy(dbActual, secInicial);
  $diccionarioAbierto.set(true);

  void cargarReglasEsteLibro();
}

function refrescarLecturaTrasCierre(): void {
  if (esTutorialActivoLegacy()) {
    dibujarCanvasLegacy();
    return;
  }
  if (hayDatosPaginaLegacy()) {
    void actualizarFiltrosSnapshotLegacy(false);
    return;
  }
  void recargarPaginaActualLegacy();
}

export function cerrarDiccionario(): void {
  guardarEsteLibroFireAndForget($dbDiccionario.get()['Este Libro']);
  cerrarMenuContextualTab();
  $diccionarioAbierto.set(false);
  desactivarModoEdicionDiccionarioLegacy();
  refrescarLecturaTrasCierre();
}

export function obtenerDiccionarioConsolidado(): Record<string, string> {
  sincronizarDesdeLegacySiCambio();
  return consolidarDiccionarioActivo($dbDiccionario.get());
}

export function actualizarBusquedaTerminos(valor: string): void {
  $busquedaTerminos.set(valor);
}

export function filtrarTerminosDesdeDOM(): void {
  const buscador = getInputElement('buscador-terminos');
  actualizarBusquedaTerminos(buscador?.value ?? '');
}

export async function toggleTerminoIndividualDiccionario(
  sigla: string,
  estado: boolean
): Promise<void> {
  const secNombre = $seccionActual.get();
  const db = $dbDiccionario.get();
  const sec = db[secNombre];
  const termino = sec?.terms[sigla];
  if (!sec || !termino) return;

  const actualizado: DiccionarioMap = {
    ...db,
    [secNombre]: {
      ...sec,
      terms: {
        ...sec.terms,
        [sigla]: { ...termino, on: estado },
      },
    },
  };
  publicarEstadoDiccionario(actualizado);
  await guardarDiccionarioSinEsteLibro();
  await actualizarFiltrosSnapshotLegacy();
}

async function confirmarSiSiglaExisteEnOtraSeccion(
  db: DiccionarioMap,
  secNombre: string,
  sigla: string
): Promise<boolean> {
  const otra = buscarSeccionConSigla(db, secNombre, sigla);
  if (!otra) return true;
  return confirmarAccionLegacy(
    `Esta abreviatura se encuentra ya registrada en [${otra}], ¿quiere ingresarlo en este apartado?`,
    'advertencia'
  );
}

export async function agregarTerminoDiccionario(): Promise<void> {
  const secNombre = $seccionActual.get();
  const db = $dbDiccionario.get();
  if (!secNombre || !(secNombre in db)) {
    await mostrarAlertaLegacy('Selecciona una sección primero', 'advertencia');
    return;
  }

  const inSigla = getInputElement('input-sigla');
  const inSig = getInputElement('input-significado');
  const sigla = (inSigla?.value ?? '').trim();
  const sig = (inSig?.value ?? '').trim();
  if (!sigla) return;

  if (!(await confirmarSiSiglaExisteEnOtraSeccion(db, secNombre, sigla))) {
    return;
  }

  const sec = db[secNombre];
  const actualizado: DiccionarioMap = {
    ...db,
    [secNombre]: {
      ...sec,
      terms: {
        ...sec.terms,
        [sigla]: { val: sig, on: true },
      },
    },
  };
  publicarEstadoDiccionario(actualizado);
  await guardarDiccionarioSinEsteLibro();

  if (inSigla) {
    inSigla.value = '';
    inSigla.focus();
  }
  if (inSig) inSig.value = '';
  await actualizarFiltrosSnapshotLegacy();
}

export function prepararEdicionTermino(sigla: string): void {
  const db = $dbDiccionario.get();
  const sec = db[$seccionActual.get()];
  const data = sec?.terms[sigla];
  if (!data) return;

  const inSigla = getInputElement('input-sigla');
  const inSig = getInputElement('input-significado');
  if (inSigla) inSigla.value = sigla;
  if (inSig) {
    inSig.value = data.val;
    inSig.focus();
  }
  dispararResalteCajaAgregar();
}

export async function moverTerminoABloqueDiccionario(
  sigla: string,
  destino: string
): Promise<void> {
  const origen = $seccionActual.get();
  const db = $dbDiccionario.get();
  if (!destino || destino === origen || !(origen in db) || !(destino in db)) return;

  const termino = db[origen].terms[sigla];
  if (!termino) return;

  const termsOrigen = { ...db[origen].terms };
  delete termsOrigen[sigla];

  const actualizado: DiccionarioMap = {
    ...db,
    [origen]: { ...db[origen], terms: termsOrigen },
    [destino]: {
      ...db[destino],
      terms: { ...db[destino].terms, [sigla]: { ...termino } },
    },
  };
  publicarEstadoDiccionario(actualizado);
  await guardarDiccionarioSinEsteLibro();
  await actualizarFiltrosSnapshotLegacy();
}

export async function borrarTerminoDiccionario(sigla: string): Promise<void> {
  const secNombre = $seccionActual.get();
  const db = $dbDiccionario.get();
  if (!(secNombre in db) || !(sigla in db[secNombre].terms)) return;

  const ok = await confirmarAccionLegacy('¿Eliminar este término?', 'borrar');
  if (!ok) return;

  const terms = { ...db[secNombre].terms };
  delete terms[sigla];
  publicarEstadoDiccionario({
    ...db,
    [secNombre]: { ...db[secNombre], terms },
  });
  await guardarDiccionarioSinEsteLibro();
}

export function reordenarTerminosDiccionario(
  origen: string,
  destino: string,
  insertarAntes: boolean
): void {
  const secNombre = $seccionActual.get();
  const db = $dbDiccionario.get();
  const sec = db[secNombre];
  if (!sec) return;

  const orden = reordenarListaClaves(
    Object.keys(sec.terms),
    origen,
    destino,
    insertarAntes
  );
  publicarEstadoDiccionario({
    ...db,
    [secNombre]: {
      ...sec,
      terms: reconstruirObjetoPorOrden(sec.terms, orden),
    },
  });
  programarGuardadoOrdenTerminos();
}

export async function guardarOrdenTerminosDesdeDOM(): Promise<void> {
  if (typeof document === 'undefined') return;
  const secNombre = $seccionActual.get();
  const db = $dbDiccionario.get();
  const sec = db[secNombre];
  if (!sec) return;

  const siglasDom = Array.from(document.querySelectorAll('.fila-termino .col-sigla'))
    .map((el) => el.textContent?.trim() ?? '')
    .filter((s) => s.length > 0);
  if (siglasDom.length === 0) return;

  publicarEstadoDiccionario({
    ...db,
    [secNombre]: {
      ...sec,
      terms: reconstruirObjetoPorOrden(sec.terms, siglasDom),
    },
  });
  programarGuardadoOrdenTerminos();
}

export function abrirDiccionarioConPalabra(palabra: string): void {
  abrirDiccionario();
  const asignar = () => {
    const inSigla = getInputElement('input-sigla');
    const inSig = getInputElement('input-significado');
    if (inSigla) inSigla.value = palabra;
    if (inSig) inSig.focus();
  };
  asignar();
  setTimeout(asignar, 0);
}

export function refrescarDiccionarioDesdeGlobal(): void {
  sincronizarDesdeLegacySiCambio();
}
