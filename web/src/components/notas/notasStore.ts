import { atom } from 'nanostores';
import {
  cerrarModalNotasLegacy,
  leerContextoDocumentoNotasLegacy,
  leerRutaNotasPersonalizadaLegacy,
  mostrarAlertaLegacy,
  recargarNotasLegacySiExiste,
} from '../../compat/tutorialBridge';
import {
  normalizarClasificacionesNotas,
  normalizarResultadoGuardarNota,
  normalizarResultadoListarNotas,
  resolverFiltrosListado,
  sanearPaginaNota,
  type EstadoGuardadoNota,
  type FiltroNotasModo,
  type NotaGuardarPayload,
  type NotaRegistro,
} from './types';

export const $notaRapidaAbierta = atom<boolean>(false);
export const $notaRapidaTitulo = atom<string>('');
export const $notaRapidaClasificacion = atom<string>('General');
export const $notaRapidaPagina = atom<number>(1);
export const $notaRapidaPaginaInput = atom<string>('1');
export const $notaRapidaEstadoGuardado = atom<EstadoGuardadoNota>('idle');
export const $notaRapidaResetSeq = atom<number>(0);

export const $notasLista = atom<NotaRegistro[]>([]);
export const $notaSeleccionada = atom<NotaRegistro | null>(null);
export const $filtroNotasModo = atom<FiltroNotasModo>('pagina_actual');
export const $filtroNotasClasificacion = atom<string>('TODAS');
export const $filtroNotasBusqueda = atom<string>('');
export const $rutaNotasBaseActual = atom<string>('');
export const $clasificacionesNotas = atom<string[]>(['General']);
export const $librosNotas = atom<string[]>([]);

let timerFeedbackNotaRapida: ReturnType<typeof setTimeout> | null = null;

function limpiarTimerFeedback(): void {
  if (timerFeedbackNotaRapida !== null) {
    clearTimeout(timerFeedbackNotaRapida);
    timerFeedbackNotaRapida = null;
  }
}

function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

export function abrirPanelNotaRapida(): void {
  cerrarModalNotasLegacy();
  limpiarTimerFeedback();

  const ctx = leerContextoDocumentoNotasLegacy();
  const pagina = sanearPaginaNota(ctx.pagina);

  $notaRapidaPagina.set(pagina);
  $notaRapidaPaginaInput.set(String(pagina));
  $notaRapidaTitulo.set(`Nota - Pág. ${pagina}`);
  $notaRapidaClasificacion.set('General');
  $notaRapidaEstadoGuardado.set('idle');
  $notaRapidaResetSeq.set($notaRapidaResetSeq.get() + 1);
  $notaRapidaAbierta.set(true);

  void cargarClasificacionesNotas();
}

export function cerrarPanelNotaRapida(): void {
  limpiarTimerFeedback();
  $notaRapidaEstadoGuardado.set('idle');
  $notaRapidaAbierta.set(false);
}

export function togglePanelNotaRapida(): void {
  if ($notaRapidaAbierta.get()) {
    cerrarPanelNotaRapida();
  } else {
    abrirPanelNotaRapida();
  }
}

export function actualizarTituloNotaRapida(val: string): void {
  $notaRapidaTitulo.set(val);
}

export function actualizarClasifNotaRapida(val: string): void {
  $notaRapidaClasificacion.set(val);
}

export function actualizarPaginaNotaRapida(val: string | number): void {
  const texto = String(val);
  $notaRapidaPaginaInput.set(texto);
  const parsed = Number.parseInt(texto.trim(), 10);
  if (Number.isFinite(parsed) && parsed >= 1) {
    $notaRapidaPagina.set(Math.trunc(parsed));
  }
}

export function confirmarPaginaNotaRapida(): void {
  const saneada = sanearPaginaNota($notaRapidaPaginaInput.get());
  $notaRapidaPagina.set(saneada);
  $notaRapidaPaginaInput.set(String(saneada));
}

export function seleccionarNotaActiva(nota: NotaRegistro | null): void {
  $notaSeleccionada.set(nota);
}

export function establecerFiltroNotasModo(modo: FiltroNotasModo): void {
  $filtroNotasModo.set(modo);
  void cargarNotasDesdeBackend();
}

export function establecerFiltroNotasClasificacion(clasif: string): void {
  $filtroNotasClasificacion.set(clasif);
  void cargarNotasDesdeBackend();
}

export function establecerFiltroNotasBusqueda(busqueda: string): void {
  $filtroNotasBusqueda.set(busqueda);
  void cargarNotasDesdeBackend();
}

export async function cargarClasificacionesNotas(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_obtener_clasificaciones_y_libros !== 'function') return;

  try {
    const rutaPers = leerRutaNotasPersonalizadaLegacy();
    const raw: unknown = await bridge.notas_obtener_clasificaciones_y_libros(rutaPers)();
    const res = normalizarClasificacionesNotas(raw);
    $clasificacionesNotas.set(res.clasificaciones);
    $librosNotas.set(res.libros);
  } catch {
    // Conservar clasificaciones actuales si el bridge no responde
  }
}

export async function cargarNotasDesdeBackend(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_listar !== 'function') return;

  const ctx = leerContextoDocumentoNotasLegacy();
  const { filtroLibro, filtroPag } = resolverFiltrosListado(
    $filtroNotasModo.get(),
    ctx.libro,
    ctx.pagina
  );

  try {
    const raw: unknown = await bridge.notas_listar(
      leerRutaNotasPersonalizadaLegacy(),
      filtroLibro,
      filtroPag,
      $filtroNotasClasificacion.get(),
      $filtroNotasBusqueda.get()
    )();
    const res = normalizarResultadoListarNotas(raw);
    if (!res.exito) return;
    $notasLista.set(res.notas);
    $rutaNotasBaseActual.set(res.ruta_base);
  } catch {
    // Ignorar error transitorio de listado
  }
}

function construirPayloadNotaRapida(contenidoTrim: string): NotaGuardarPayload | null {
  const tituloTrim = $notaRapidaTitulo.get().trim();
  if (!contenidoTrim && !tituloTrim) {
    return null;
  }

  const pagina = sanearPaginaNota($notaRapidaPaginaInput.get());
  const ctx = leerContextoDocumentoNotasLegacy();
  const clasifTrim = $notaRapidaClasificacion.get().trim();

  return {
    titulo: tituloTrim || `Nota Pág ${pagina}`,
    clasificacion: clasifTrim || 'General',
    pagina,
    libro: ctx.libro,
    contenido: contenidoTrim,
    fecha_creacion: null,
    ruta_absoluta: null,
  };
}

async function manejarRespuestaGuardarNotaRapida(raw: unknown): Promise<boolean> {
  const res = normalizarResultadoGuardarNota(raw);
  if (res.exito) {
    $notaRapidaEstadoGuardado.set('guardada');
    void cargarNotasDesdeBackend();
    recargarNotasLegacySiExiste();
    limpiarTimerFeedback();
    timerFeedbackNotaRapida = setTimeout(() => {
      cerrarPanelNotaRapida();
    }, 700);
    return true;
  }

  $notaRapidaEstadoGuardado.set('idle');
  await mostrarAlertaLegacy(
    `Error al guardar nota: ${res.error || 'Error desconocido'}`,
    'advertencia'
  );
  return false;
}

export async function guardarNotaRapida(contenidoHtml: string): Promise<boolean> {
  const payload = construirPayloadNotaRapida(contenidoHtml.trim());
  if (!payload) {
    await mostrarAlertaLegacy('Escribe contenido o un título para tu nota.', 'archivo');
    return false;
  }

  const bridge = getEelBridge();
  if (typeof bridge?.notas_guardar !== 'function') return false;

  limpiarTimerFeedback();
  $notaRapidaEstadoGuardado.set('guardando');
  try {
    const raw: unknown = await bridge.notas_guardar(
      payload,
      leerRutaNotasPersonalizadaLegacy()
    )();
    return await manejarRespuestaGuardarNotaRapida(raw);
  } catch {
    $notaRapidaEstadoGuardado.set('idle');
    return false;
  }
}

export async function eliminarNotaPorRuta(rutaArchivo: string): Promise<boolean> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_eliminar !== 'function') return false;

  try {
    const raw: unknown = await bridge.notas_eliminar(
      rutaArchivo,
      leerRutaNotasPersonalizadaLegacy()
    )();
    const res = normalizarResultadoGuardarNota(raw);
    if (res.exito) {
      await cargarNotasDesdeBackend();
      return true;
    }
    await mostrarAlertaLegacy(
      `Error al eliminar nota: ${res.error || 'No se pudo eliminar'}`,
      'advertencia'
    );
    return false;
  } catch {
    return false;
  }
}
