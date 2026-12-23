import { atom } from 'nanostores';
import {
  agregarMarcaConSeguro,
  agregarMarcaGloboConSeguro,
  asignarColorPersonajeTeatro,
  clonarMapaMarcasTeatro,
  eliminarMarcaEnIndice,
  eliminarMarcaGloboPorBbox,
  eliminarMarcasDePersonajeEnMapa,
  esModoTeatroComic,
  limpiarNombrePersonajeTeatro,
  normalizarMapaMarcasTeatro,
  type BBoxGloboTeatro,
  type HerramientaMarcajeTeatro,
  type MapaMarcasTeatro,
  type MarcaTeatroRango,
} from './teatroMarcajePure';
import { $modoLectura } from '../../store';
import {
  $dbTeatro,
  $modoCapturaTeatro,
  $obraActualTeatro,
  $teatroAbierto,
  $teatroActivoGlobal,
  getEelBridge,
  persistirAjustesTeatro,
  type ModoCapturaTeatro,
} from './teatroState';
import {
  dibujarAudioLegacy,
  leerDatosPaginaAudioLegacy,
} from '../../core/runtime/audioRuntime';
import { sincronizarEstadoEngine } from '../../core/runtime/engineRuntimeOps';
import {
  eelLimpiarPasteleriaUiLegacy,
  leerDictSeccionActualUiLegacy,
} from '../../core/runtime/uiControlesRuntime';
import { mostrarAlertaLegacy } from '../../core/runtime/uiRuntimeOps';
import { esTutorialActivoLegacy } from '../../core/runtime/uiRuntimeHelpers';
import type { DiccionarioData } from '../../types/bridge';

export const $modoMarcajeTeatroActivo = atom<boolean>(false);
export const $herramientaMarcajeTeatro = atom<HerramientaMarcajeTeatro>('marcar');
export const $personajeMarcajeActivo = atom<string | null>(null);
export const $colorMarcajeActivo = atom<string>('#f59e0b');
export const $inicioMarcajePendiente = atom<number | null>(null);
export const $paginaInicioMarcaje = atom<number | null>(null);
export const $marcasTeatroGuardadas = atom<MapaMarcasTeatro>({});
export const $marcasTeatroBorrador = atom<MapaMarcasTeatro>({});
export const $avisoMarcajeTeatro = atom<string | null>(null);

interface LegacyMarcajeWin {
  dibujar?: () => void;
  datosPagina?: { oraciones?: unknown[]; palabras?: unknown[] } | null;
  paginaActual?: number;
  rutaPDFActual?: string;
  diccionario_usuario?: DiccionarioData;
}

function getWinMarcaje(): LegacyMarcajeWin {
  return typeof window !== 'undefined' ? (window as unknown as LegacyMarcajeWin) : {};
}

function redibujarVisorMarcaje(): void {
  try {
    dibujarAudioLegacy();
    getWinMarcaje().dibujar?.();
  } catch {
    // Ignorar si el canvas aún no está montado
  }
}

export function resolverColorDePersonaje(personaje: string): string {
  const db = $dbTeatro.get();
  const obraKey = $obraActualTeatro.get();
  const limpio = limpiarNombrePersonajeTeatro(personaje).toLowerCase();
  const obras = obraKey && db[obraKey] ? [db[obraKey], ...Object.values(db)] : Object.values(db);
  for (const obra of obras) {
    if (!obra?.actors) continue;
    for (const [k, v] of Object.entries(obra.actors)) {
      if (limpiarNombrePersonajeTeatro(k).toLowerCase() === limpio && v?.color) {
        return v.color;
      }
    }
  }
  return asignarColorPersonajeTeatro(personaje);
}

export function obtenerMarcasActivasPagina(pagina: number): MarcaTeatroRango[] {
  const fuente = $modoMarcajeTeatroActivo.get()
    ? $marcasTeatroBorrador.get()
    : $marcasTeatroGuardadas.get();
  return fuente[String(pagina)] ?? [];
}

export async function cargarMarcasTeatroDesdeBackend(nombreLibro?: string): Promise<MapaMarcasTeatro> {
  const bridge = getEelBridge();
  if (typeof bridge?.cargar_marcas_teatro !== 'function') {
    return $marcasTeatroGuardadas.get();
  }
  try {
    const raw: unknown = await bridge.cargar_marcas_teatro(nombreLibro ?? '')();
    const norm = normalizarMapaMarcasTeatro(raw);
    $marcasTeatroGuardadas.set(norm);
    if (!$modoMarcajeTeatroActivo.get()) {
      $marcasTeatroBorrador.set(clonarMapaMarcasTeatro(norm));
    }
    redibujarVisorMarcaje();
    return norm;
  } catch {
    return $marcasTeatroGuardadas.get();
  }
}

export async function iniciarModoMarcajeTeatro(personaje: string): Promise<void> {
  if (!esTutorialActivoLegacy()) {
    await cargarMarcasTeatroDesdeBackend();
  }
  const nombreLimpio = limpiarNombrePersonajeTeatro(personaje);
  $personajeMarcajeActivo.set(nombreLimpio);
  $colorMarcajeActivo.set(resolverColorDePersonaje(personaje));
  $herramientaMarcajeTeatro.set('marcar');
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  $marcasTeatroBorrador.set(clonarMapaMarcasTeatro($marcasTeatroGuardadas.get()));
  $teatroAbierto.set(false);
  $modoMarcajeTeatroActivo.set(true);
  redibujarVisorMarcaje();
}

export function seleccionarHerramientaMarcaje(herramienta: HerramientaMarcajeTeatro): void {
  $herramientaMarcajeTeatro.set(herramienta);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  redibujarVisorMarcaje();
}

export function manejarClickPalabraMarcaje(
  pagina: number,
  wordIndex: number
): { ok: boolean; accion: 'inicio' | 'fin' | 'borrado' | 'conflicto' | 'noop'; mensaje?: string } {
  if (!$modoMarcajeTeatroActivo.get() || wordIndex < 0) {
    return { ok: false, accion: 'noop' };
  }

  const pagKey = String(pagina);
  const borrador = $marcasTeatroBorrador.get();
  const marcasPag = borrador[pagKey] ?? [];
  const herramienta = $herramientaMarcajeTeatro.get();

  if (herramienta === 'borrar') {
    const { eliminada, marcas } = eliminarMarcaEnIndice(marcasPag, wordIndex);
    if (!eliminada) return { ok: false, accion: 'noop' };
    const nuevoMapa = { ...borrador };
    if (marcas.length > 0) nuevoMapa[pagKey] = marcas;
    else delete nuevoMapa[pagKey];
    $marcasTeatroBorrador.set(nuevoMapa);
    $avisoMarcajeTeatro.set(null);
    redibujarVisorMarcaje();
    return { ok: true, accion: 'borrado' };
  }

  const inicioPendiente = $inicioMarcajePendiente.get();
  const pagPendiente = $paginaInicioMarcaje.get();

  // Primer clic (o cambió de página antes de cerrar el bloque): fija "Inicio"
  if (inicioPendiente === null || pagPendiente !== pagina) {
    const conflictoPunto = agregarMarcaConSeguro(
      marcasPag,
      wordIndex,
      wordIndex,
      $personajeMarcajeActivo.get() ?? 'Personaje'
    );
    if (!conflictoPunto.ok) {
      $avisoMarcajeTeatro.set(conflictoPunto.mensaje);
      void mostrarAlertaLegacy(conflictoPunto.mensaje, 'advertencia');
      return { ok: false, accion: 'conflicto', mensaje: conflictoPunto.mensaje };
    }
    $inicioMarcajePendiente.set(wordIndex);
    $paginaInicioMarcaje.set(pagina);
    $avisoMarcajeTeatro.set(null);
    redibujarVisorMarcaje();
    return { ok: true, accion: 'inicio' };
  }

  // Segundo clic: cierra rango [inicioPendiente, wordIndex] con seguro anti-solapamiento
  const personaje = $personajeMarcajeActivo.get() ?? 'Personaje';
  const res = agregarMarcaConSeguro(marcasPag, inicioPendiente, wordIndex, personaje);
  if (!res.ok) {
    $inicioMarcajePendiente.set(null);
    $paginaInicioMarcaje.set(null);
    $avisoMarcajeTeatro.set(res.mensaje);
    void mostrarAlertaLegacy(res.mensaje, 'advertencia');
    redibujarVisorMarcaje();
    return { ok: false, accion: 'conflicto', mensaje: res.mensaje };
  }

  $marcasTeatroBorrador.set({ ...borrador, [pagKey]: res.marcas });
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  redibujarVisorMarcaje();
  return { ok: true, accion: 'fin' };
}

export async function resegmentarPaginaActualTeatro(): Promise<void> {
  if (esTutorialActivoLegacy()) return;
  const bridge = getEelBridge();
  const win = getWinMarcaje();
  if (typeof bridge?.reaplicar_filtros_desde_snapshot !== 'function') return;
  try {
    const dictActivo =
      (leerDictSeccionActualUiLegacy() as DiccionarioData | null) ??
      win.diccionario_usuario ??
      {};
    const filtrosTeatro = {
      modo_teatro: $teatroActivoGlobal.get(),
      obra_actual: $obraActualTeatro.get(),
      teatro_modo_captura: $modoCapturaTeatro.get(),
    };
    const nuevas = await bridge.reaplicar_filtros_desde_snapshot(
      dictActivo,
      filtrosTeatro,
      true
    )();
    const datos = leerDatosPaginaAudioLegacy() ?? win.datosPagina;
    if (Array.isArray(nuevas) && datos) {
      datos.oraciones = nuevas as typeof datos.oraciones;
      sincronizarEstadoEngine({
        oracionActiva: null,
        indiceOracion: -1,
        palabraKaraoke: null,
      });
      await eelLimpiarPasteleriaUiLegacy();
      redibujarVisorMarcaje();
    }
  } catch {
    // No bloquear cierre si no hay snapshot cargado
  }
}

export async function establecerModoCapturaTeatro(modo: ModoCapturaTeatro): Promise<void> {
  // En modo cómic la lógica queda bloqueada a globos de diálogo; no permite pasar a 'dos_puntos' ni 'marcaje'
  if (esModoTeatroComic($modoLectura.get())) return;
  $modoCapturaTeatro.set(modo);
  if (esTutorialActivoLegacy()) {
    redibujarVisorMarcaje();
    return;
  }
  await persistirAjustesTeatro({ teatro_modo_captura: modo });
  await resegmentarPaginaActualTeatro();
  redibujarVisorMarcaje();
}

export function manejarClickGloboMarcaje(
  pagina: number,
  bbox: BBoxGloboTeatro
): { ok: boolean; accion: 'asignado' | 'borrado' | 'conflicto' | 'noop'; mensaje?: string } {
  if (!$modoMarcajeTeatroActivo.get()) return { ok: false, accion: 'noop' };
  const pagKey = String(pagina);
  const borrador = $marcasTeatroBorrador.get();
  const marcasPag = borrador[pagKey] ?? [];
  const herramienta = $herramientaMarcajeTeatro.get();

  if (herramienta === 'borrar') {
    const { eliminada, marcas } = eliminarMarcaGloboPorBbox(marcasPag, bbox);
    if (!eliminada) return { ok: false, accion: 'noop' };
    const nuevoMapa = { ...borrador };
    if (marcas.length > 0) nuevoMapa[pagKey] = marcas;
    else delete nuevoMapa[pagKey];
    $marcasTeatroBorrador.set(nuevoMapa);
    $avisoMarcajeTeatro.set(null);
    redibujarVisorMarcaje();
    return { ok: true, accion: 'borrado' };
  }

  const personaje = $personajeMarcajeActivo.get() ?? 'Personaje';
  const res = agregarMarcaGloboConSeguro(marcasPag, bbox, personaje);
  if (!res.ok) {
    $avisoMarcajeTeatro.set(res.mensaje);
    void mostrarAlertaLegacy(res.mensaje, 'advertencia');
    redibujarVisorMarcaje();
    return { ok: false, accion: 'conflicto', mensaje: res.mensaje };
  }

  $marcasTeatroBorrador.set({ ...borrador, [pagKey]: res.marcas });
  $avisoMarcajeTeatro.set(null);
  redibujarVisorMarcaje();
  return { ok: true, accion: 'asignado' };
}

export async function eliminarMarcasDePersonajeTeatro(
  personaje: string,
  nombreLibro?: string
): Promise<void> {
  const nuevasGuardadas = eliminarMarcasDePersonajeEnMapa(
    $marcasTeatroGuardadas.get(),
    personaje
  );
  const nuevoBorrador = eliminarMarcasDePersonajeEnMapa(
    $marcasTeatroBorrador.get(),
    personaje
  );
  $marcasTeatroGuardadas.set(nuevasGuardadas);
  $marcasTeatroBorrador.set(nuevoBorrador);

  const bridge = getEelBridge();
  if (typeof bridge?.guardar_marcas_teatro === 'function') {
    try {
      await bridge.guardar_marcas_teatro(nombreLibro ?? '', nuevasGuardadas)();
    } catch {
      // Ignorar si backend no responde
    }
  }
  await resegmentarPaginaActualTeatro();
  redibujarVisorMarcaje();
}

export async function guardarBorradorMarcajeTeatro(nombreLibro?: string): Promise<boolean> {
  const borrador = clonarMapaMarcasTeatro($marcasTeatroBorrador.get());
  if (esTutorialActivoLegacy()) {
    $marcasTeatroGuardadas.set(borrador);
    $modoCapturaTeatro.set('marcaje');
    if (Object.keys(borrador).length > 0) $teatroActivoGlobal.set(true);
    $modoMarcajeTeatroActivo.set(false);
    $inicioMarcajePendiente.set(null);
    $paginaInicioMarcaje.set(null);
    $avisoMarcajeTeatro.set(null);
    redibujarVisorMarcaje();
    return true;
  }
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_marcas_teatro === 'function') {
    try {
      await bridge.guardar_marcas_teatro(nombreLibro ?? '', borrador)();
    } catch {
      return false;
    }
  }
  $marcasTeatroGuardadas.set(borrador);
  $modoCapturaTeatro.set('marcaje');
  const chkGlobal =
    typeof document !== 'undefined'
      ? (document.getElementById('chk-teatro-global') as HTMLInputElement | null)
      : null;
  const hayMarcas = Object.keys(borrador).length > 0;
  if (hayMarcas) {
    $teatroActivoGlobal.set(true);
    if (chkGlobal) chkGlobal.checked = true;
  }
  const obraActual = $obraActualTeatro.get();
  await persistirAjustesTeatro({
    teatro_modo_captura: 'marcaje',
    ...(obraActual ? { obra_actual: obraActual } : {}),
    ...(hayMarcas ? { teatro_activo: true } : {}),
  });
  $modoMarcajeTeatroActivo.set(false);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  await resegmentarPaginaActualTeatro();
  $teatroAbierto.set(true);
  redibujarVisorMarcaje();
  return true;
}

export function descartarBorradorMarcajeTeatro(): void {
  $marcasTeatroBorrador.set(clonarMapaMarcasTeatro($marcasTeatroGuardadas.get()));
  $modoMarcajeTeatroActivo.set(false);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  $teatroAbierto.set(true);
  redibujarVisorMarcaje();
}

export async function limpiarMarcasTeatroLibroActual(nombreLibro?: string): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.guardar_marcas_teatro === 'function') {
    try {
      await bridge.guardar_marcas_teatro(nombreLibro ?? '', {})();
    } catch {
      // Ignorar si backend no responde
    }
  }
  $marcasTeatroGuardadas.set({});
  $marcasTeatroBorrador.set({});
  $modoMarcajeTeatroActivo.set(false);
  $inicioMarcajePendiente.set(null);
  $paginaInicioMarcaje.set(null);
  $avisoMarcajeTeatro.set(null);
  await resegmentarPaginaActualTeatro();
  redibujarVisorMarcaje();
}
