import {
  cerrarOtrasFuncionesPrincipalesLegacy,
  leerContextoDocumentoNotasLegacy,
  sincronizarPreferenciasNotasLegacy,
} from '../../core/runtime/uiRuntimeOps';
import {
  $clasificacionesNotas,
  $editorClasificacion,
  $editorContenidoSyncSeq,
  $editorEstadoGuardado,
  $editorLibro,
  $editorPagina,
  $editorPaginaInput,
  $editorTitulo,
  $filtroNotasBusqueda,
  $filtroNotasClasificacion,
  $filtroNotasModo,
  $librosNotas,
  $modalLibroActivo,
  $modalNotasAbierto,
  $notaRapidaAbierta,
  $notaRapidaClasificacion,
  $notaRapidaEstadoGuardado,
  $notaRapidaPagina,
  $notaRapidaPaginaInput,
  $notaRapidaResetSeq,
  $notaRapidaTitulo,
  $notaSeleccionada,
  $notasLista,
  $rutaNotasBaseActual,
  $rutaNotasPersonalizada,
  aplicarNotaEnEditor,
  cargarClasificacionesNotas,
  cargarNotasDesdeBackend,
  cerrarPanelNotaRapida,
  crearNuevaNota,
  hidratarPreferenciasNotasSiAplica,
  obtenerRutaNotasActiva,
  persistirPreferenciasNotas,
  programarTimerBusquedaNotas,
  reiniciarTimerBusquedaNotas,
  reiniciarTimerFeedbackEditor,
  reiniciarTimerFeedbackNotaRapida,
  sincronizarListaDesdeTutorial,
} from './notasCoreState';
import {
  abrirCarpetaNotasExplorador,
  cambiarCarpetaNotasDialogo,
  eliminarNotaActual,
  eliminarNotaPorRuta,
  guardarNotaActual,
  guardarNotaRapida,
} from './notasCrud';
import { detenerDictadoVoz } from './notasDictado';
import { cerrarMenuIANota } from './notasIA';
import {
  normalizarModoFiltro,
  sanearPaginaNota,
  type FiltroNotasModo,
  type NotaRegistro,
} from './types';

export {
  $clasificacionesNotas,
  $editorClasificacion,
  $editorContenidoSyncSeq,
  $editorEstadoGuardado,
  $editorLibro,
  $editorPagina,
  $editorPaginaInput,
  $editorTitulo,
  $filtroNotasBusqueda,
  $filtroNotasClasificacion,
  $filtroNotasModo,
  $librosNotas,
  $modalLibroActivo,
  $modalNotasAbierto,
  $notaRapidaAbierta,
  $notaRapidaClasificacion,
  $notaRapidaEstadoGuardado,
  $notaRapidaPagina,
  $notaRapidaPaginaInput,
  $notaRapidaResetSeq,
  $notaRapidaTitulo,
  $notaSeleccionada,
  $notasLista,
  $rutaNotasBaseActual,
  $rutaNotasPersonalizada,
  abrirCarpetaNotasExplorador,
  cambiarCarpetaNotasDialogo,
  cargarClasificacionesNotas,
  cargarNotasDesdeBackend,
  cerrarPanelNotaRapida,
  crearNuevaNota,
  eliminarNotaActual,
  eliminarNotaPorRuta,
  guardarNotaActual,
  guardarNotaRapida,
  sincronizarListaDesdeTutorial,
};

export function abrirPanelNotaRapida(): void {
  if ($modalNotasAbierto.get()) {
    cerrarModalNotas();
  }
  reiniciarTimerFeedbackNotaRapida();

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

export function togglePanelNotaRapida(): void {
  if ($notaRapidaAbierta.get()) {
    cerrarPanelNotaRapida();
  } else {
    abrirPanelNotaRapida();
  }
}

export function abrirModalNotas(): void {
  cerrarPanelNotaRapida();
  cerrarOtrasFuncionesPrincipalesLegacy('notas');
  hidratarPreferenciasNotasSiAplica();
  reiniciarTimerFeedbackEditor();

  const ctx = leerContextoDocumentoNotasLegacy();
  $modalLibroActivo.set(ctx.libro || 'General');
  $editorEstadoGuardado.set('idle');
  $modalNotasAbierto.set(true);

  void Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
}

export function cerrarModalNotas(): void {
  reiniciarTimerFeedbackEditor();
  reiniciarTimerBusquedaNotas();
  detenerDictadoVoz();
  cerrarMenuIANota();
  $editorEstadoGuardado.set('idle');
  $modalNotasAbierto.set(false);
  void persistirPreferenciasNotas();
}

export function toggleModalNotas(): void {
  if ($modalNotasAbierto.get()) {
    cerrarModalNotas();
  } else {
    abrirModalNotas();
  }
}

export function seleccionarNota(nota: NotaRegistro): void {
  aplicarNotaEnEditor(nota);
}

export function seleccionarNotaActiva(nota: NotaRegistro | null): void {
  if (!nota) {
    $notaSeleccionada.set(null);
    return;
  }
  aplicarNotaEnEditor(nota);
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

export function actualizarEditorTitulo(val: string): void {
  $editorTitulo.set(val);
  const actual = $notaSeleccionada.get();
  if (actual) {
    $notaSeleccionada.set({ ...actual, titulo: val });
  }
}

export function actualizarEditorClasificacion(val: string): void {
  $editorClasificacion.set(val);
}

export function actualizarEditorPagina(val: string | number): void {
  const texto = String(val);
  $editorPaginaInput.set(texto);
  const parsed = Number.parseInt(texto.trim(), 10);
  if (Number.isFinite(parsed) && parsed >= 1) {
    $editorPagina.set(Math.trunc(parsed));
  }
}

export function confirmarEditorPagina(): void {
  const saneada = sanearPaginaNota($editorPaginaInput.get());
  $editorPagina.set(saneada);
  $editorPaginaInput.set(String(saneada));
}

export function establecerFiltroNotasModo(modo: FiltroNotasModo): void {
  $filtroNotasModo.set(normalizarModoFiltro(modo));
  sincronizarPreferenciasNotasLegacy({
    ruta: obtenerRutaNotasActiva(),
    modo: $filtroNotasModo.get(),
    clasif: $filtroNotasClasificacion.get(),
  });
  void cargarNotasDesdeBackend();
}

export function establecerFiltroNotasClasificacion(clasif: string): void {
  $filtroNotasClasificacion.set(clasif || 'TODAS');
  sincronizarPreferenciasNotasLegacy({
    ruta: obtenerRutaNotasActiva(),
    modo: $filtroNotasModo.get(),
    clasif: $filtroNotasClasificacion.get(),
  });
  void cargarNotasDesdeBackend();
}

export function establecerFiltroNotasBusqueda(busqueda: string): void {
  $filtroNotasBusqueda.set(busqueda);
  void cargarNotasDesdeBackend();
}

export function actualizarBusquedaNotasDebounced(valor: string): void {
  programarTimerBusquedaNotas(() => {
    establecerFiltroNotasBusqueda(valor);
  }, 250);
}
