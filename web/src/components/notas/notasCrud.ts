import {
  confirmarAccionLegacy,
  leerContextoDocumentoNotasLegacy,
  mostrarAlertaLegacy,
  sincronizarNotaSeleccionadaLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $editorClasificacion,
  $editorEstadoGuardado,
  $editorPaginaInput,
  $editorTitulo,
  $notaRapidaClasificacion,
  $notaRapidaEstadoGuardado,
  $notaRapidaPaginaInput,
  $notaRapidaTitulo,
  $notaSeleccionada,
  $rutaNotasPersonalizada,
  cargarClasificacionesNotas,
  cargarNotasDesdeBackend,
  cerrarPanelNotaRapida,
  crearNuevaNota,
  getEelBridge,
  obtenerRutaNotasActiva,
  persistirPreferenciasNotas,
  programarTimerFeedbackEditor,
  programarTimerFeedbackNotaRapida,
  reiniciarTimerFeedbackEditor,
  reiniciarTimerFeedbackNotaRapida,
} from './notasCoreState';
import {
  normalizarResultadoCarpeta,
  normalizarResultadoGuardarNota,
  sanearPaginaNota,
  type NotaGuardarPayload,
  type NotaRegistro,
  type ResultadoGuardarNota,
} from './types';

async function enviarNotaAGuardarEel(
  payload: NotaGuardarPayload
): Promise<ResultadoGuardarNota | null> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_guardar !== 'function') return null;
  const raw: unknown = await bridge.notas_guardar(payload, obtenerRutaNotasActiva())();
  return normalizarResultadoGuardarNota(raw);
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

export async function guardarNotaRapida(contenidoHtml: string): Promise<boolean> {
  const payload = construirPayloadNotaRapida(contenidoHtml.trim());
  if (!payload) {
    await mostrarAlertaLegacy('Escribe contenido o un título para tu nota.', 'archivo');
    return false;
  }

  reiniciarTimerFeedbackNotaRapida();
  $notaRapidaEstadoGuardado.set('guardando');
  try {
    const res = await enviarNotaAGuardarEel(payload);
    if (res?.exito) {
      $notaRapidaEstadoGuardado.set('guardada');
      void cargarNotasDesdeBackend();
      programarTimerFeedbackNotaRapida(() => cerrarPanelNotaRapida(), 700);
      return true;
    }
    $notaRapidaEstadoGuardado.set('idle');
    await mostrarAlertaLegacy(
      `Error al guardar nota: ${res?.error || 'Error desconocido'}`,
      'advertencia'
    );
    return false;
  } catch {
    $notaRapidaEstadoGuardado.set('idle');
    return false;
  }
}

function construirPayloadNotaEditor(contenidoHtml: string): NotaGuardarPayload {
  const pag = sanearPaginaNota($editorPaginaInput.get());
  const actual = $notaSeleccionada.get();
  const titulo = $editorTitulo.get().trim() || `Nota Pág ${pag}`;
  const clasif = $editorClasificacion.get().trim() || 'General';
  const libro = actual?.libro || leerContextoDocumentoNotasLegacy().libro;

  return {
    titulo,
    clasificacion: clasif,
    pagina: pag,
    libro,
    contenido: contenidoHtml.trim(),
    fecha_creacion: actual?.fecha_creacion || null,
    ruta_absoluta: actual?.ruta_absoluta || null,
  };
}

function actualizarSeleccionTrasGuardadoEditor(
  payload: NotaGuardarPayload,
  res: ResultadoGuardarNota
): void {
  const prev = $notaSeleccionada.get();
  const actualizada: NotaRegistro = {
    id: prev?.id || payload.titulo,
    titulo: payload.titulo,
    libro: payload.libro,
    pagina: payload.pagina,
    clasificacion: payload.clasificacion,
    contenido: payload.contenido,
    fecha_creacion: payload.fecha_creacion ?? '',
    fecha_modificacion: res.fecha_modificacion,
    ruta_relativa: prev?.ruta_relativa ?? '',
    ruta_absoluta: res.ruta_absoluta,
  };
  $notaSeleccionada.set(actualizada);
  sincronizarNotaSeleccionadaLegacy(actualizada);
}

export async function guardarNotaActual(contenidoHtml: string): Promise<boolean> {
  const payload = construirPayloadNotaEditor(contenidoHtml);
  reiniciarTimerFeedbackEditor();
  $editorEstadoGuardado.set('guardando');

  try {
    const res = await enviarNotaAGuardarEel(payload);
    if (res?.exito) {
      actualizarSeleccionTrasGuardadoEditor(payload, res);
      $editorEstadoGuardado.set('guardada');
      programarTimerFeedbackEditor(() => $editorEstadoGuardado.set('idle'), 900);
      await Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
      return true;
    }
    $editorEstadoGuardado.set('idle');
    await mostrarAlertaLegacy(
      `Error al guardar nota: ${res?.error || 'Error desconocido'}`,
      'advertencia'
    );
    return false;
  } catch {
    $editorEstadoGuardado.set('idle');
    return false;
  }
}

export async function eliminarNotaPorRuta(rutaArchivo: string): Promise<boolean> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_eliminar !== 'function') return false;

  try {
    const raw: unknown = await bridge.notas_eliminar(
      rutaArchivo,
      obtenerRutaNotasActiva()
    )();
    const res = normalizarResultadoGuardarNota(raw);
    if (res.exito) {
      await Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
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

export async function eliminarNotaActual(): Promise<boolean> {
  const actual = $notaSeleccionada.get();
  if (!actual?.ruta_absoluta) {
    crearNuevaNota();
    return false;
  }

  const confirmado = await confirmarAccionLegacy(
    `¿Deseas eliminar permanentemente la nota "${actual.titulo}"?`,
    'borrar'
  );
  if (!confirmado) return false;

  $notaSeleccionada.set(null);
  return eliminarNotaPorRuta(actual.ruta_absoluta);
}

export async function cambiarCarpetaNotasDialogo(): Promise<boolean> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_seleccionar_carpeta_dialogo !== 'function') return false;

  try {
    const raw: unknown = await bridge.notas_seleccionar_carpeta_dialogo(
      obtenerRutaNotasActiva()
    )();
    const res = normalizarResultadoCarpeta(raw);
    if (!res.exito || !res.ruta) return false;

    $rutaNotasPersonalizada.set(res.ruta);
    await persistirPreferenciasNotas();
    await Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
    return true;
  } catch {
    return false;
  }
}

export async function abrirCarpetaNotasExplorador(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_abrir_carpeta_explorador !== 'function') return;

  try {
    await bridge.notas_abrir_carpeta_explorador(obtenerRutaNotasActiva())();
  } catch {
    // Ignorar error de apertura en explorador
  }
}
