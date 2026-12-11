import {
  actualizarFiltrosSnapshotLegacy,
  confirmarAccionLegacy,
  mostrarAlertaLegacy,
  sincronizarDbDiccionarioLegacy,
  solicitarTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $dbDiccionario,
  $menuContextualTab,
  $seccionActual,
  getInputElement,
  guardarDiccionarioSinEsteLibro,
  programarGuardadoOrdenSecciones,
  publicarEstadoDiccionario,
} from './diccionarioState';
import {
  reconstruirObjetoPorOrden,
  renombrarClaveObjeto,
  reordenarListaClaves,
  type DiccionarioMap,
} from './types';

export function cambiarPestanaDiccionario(nombreSec: string): void {
  const db = $dbDiccionario.get();
  if (!(nombreSec in db) || $seccionActual.get() === nombreSec) return;
  $seccionActual.set(nombreSec);
  sincronizarDbDiccionarioLegacy(db, nombreSec);
}

export async function toggleSeccionDiccionario(
  nombre: string,
  estado: boolean
): Promise<void> {
  const db = $dbDiccionario.get();
  const sec = db[nombre];
  if (!sec) return;
  const actualizado: DiccionarioMap = {
    ...db,
    [nombre]: { ...sec, active: estado },
  };
  publicarEstadoDiccionario(actualizado);
  await guardarDiccionarioSinEsteLibro();
}

export async function crearSeccionDiccionario(): Promise<void> {
  const input = getInputElement('input-nueva-seccion');
  const nombre = (input?.value ?? '').trim();
  const db = $dbDiccionario.get();
  if (!nombre || nombre in db) return;

  const actualizado: DiccionarioMap = {
    ...db,
    [nombre]: { active: true, terms: {} },
  };
  if (input) input.value = '';
  publicarEstadoDiccionario(actualizado, nombre);
  await guardarDiccionarioSinEsteLibro();
}

export async function renombrarSeccionDiccionario(
  nombreViejo: string,
  nombreNuevoRaw: string
): Promise<void> {
  const nombreNuevo = nombreNuevoRaw.trim();
  if (!nombreNuevo || nombreNuevo === nombreViejo) return;

  const db = $dbDiccionario.get();
  if (!(nombreViejo in db)) return;
  if (nombreNuevo in db) {
    await mostrarAlertaLegacy(
      `Ya existe un bloque con el nombre "${nombreNuevo}".`,
      'advertencia'
    );
    return;
  }

  const renombrado = renombrarClaveObjeto(db, nombreViejo, nombreNuevo);
  const nuevaSec =
    $seccionActual.get() === nombreViejo ? nombreNuevo : $seccionActual.get();
  publicarEstadoDiccionario(renombrado, nuevaSec);
  await guardarDiccionarioSinEsteLibro();
  await actualizarFiltrosSnapshotLegacy();
}

export async function eliminarSeccionDiccionario(nombre: string): Promise<void> {
  const db = $dbDiccionario.get();
  if (Object.keys(db).length <= 1) {
    await mostrarAlertaLegacy('Debes tener al menos un bloque.', 'advertencia');
    return;
  }
  const ok = await confirmarAccionLegacy(
    `¿Eliminar el bloque "${nombre}" y todos sus términos?`,
    'borrar'
  );
  if (!ok) return;

  const copia = { ...db };
  delete copia[nombre];
  const primera = Object.keys(copia)[0] || 'General';
  publicarEstadoDiccionario(copia, primera);
  await guardarDiccionarioSinEsteLibro();
  await actualizarFiltrosSnapshotLegacy();
}

export function abrirMenuContextualTab(
  nombreSec: string,
  x: number,
  y: number
): void {
  $menuContextualTab.set({
    abierto: true,
    seccion: nombreSec,
    x,
    y,
  });
}

export function cerrarMenuContextualTab(): void {
  if (!$menuContextualTab.get().abierto) return;
  $menuContextualTab.set({
    abierto: false,
    seccion: null,
    x: 0,
    y: 0,
  });
}

export async function abrirRenombrarSeccionActual(): Promise<void> {
  const sec = $menuContextualTab.get().seccion;
  cerrarMenuContextualTab();
  if (!sec) return;
  const nuevo = await solicitarTextoLegacy(
    `Cambiar nombre del bloque "${sec}":`,
    sec,
    'etiqueta'
  );
  if (nuevo && nuevo !== sec) {
    await renombrarSeccionDiccionario(sec, nuevo);
  }
}

export async function eliminarSeccionDesdeMenu(): Promise<void> {
  const sec = $menuContextualTab.get().seccion;
  cerrarMenuContextualTab();
  if (sec) {
    await eliminarSeccionDiccionario(sec);
  }
}

export function reordenarSeccionesDiccionario(
  origen: string,
  destino: string,
  insertarAntes: boolean
): void {
  const db = $dbDiccionario.get();
  const nuevoOrden = reordenarListaClaves(
    Object.keys(db),
    origen,
    destino,
    insertarAntes
  );
  publicarEstadoDiccionario(reconstruirObjetoPorOrden(db, nuevoOrden));
  programarGuardadoOrdenSecciones();
}
