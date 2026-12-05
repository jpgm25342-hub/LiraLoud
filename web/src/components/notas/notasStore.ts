import { atom } from 'nanostores';
import {
  cerrarOtrasFuncionesPrincipalesLegacy,
  confirmarAccionLegacy,
  leerContextoDocumentoNotasLegacy,
  leerPreferenciasNotasLegacy,
  leerRutaNotasPersonalizadaLegacy,
  mostrarAlertaLegacy,
  sincronizarNotaSeleccionadaLegacy,
  sincronizarPreferenciasNotasLegacy,
} from '../../compat/tutorialBridge';
import {
  $ajustes,
  $ajustesHidratados,
  guardarAjustesParciales,
} from '../../store';
import {
  crearBorradorNotaNueva,
  normalizarClasificacionesNotas,
  normalizarModoFiltro,
  normalizarNotaRegistro,
  normalizarResultadoCarpeta,
  normalizarResultadoGuardarNota,
  normalizarResultadoListarNotas,
  resolverFiltrosListado,
  sanearPaginaNota,
  type EstadoGuardadoNota,
  type FiltroNotasModo,
  type NotaGuardarPayload,
  type NotaRegistro,
  type ResultadoGuardarNota,
} from './types';

export const $notaRapidaAbierta = atom<boolean>(false);
export const $notaRapidaTitulo = atom<string>('');
export const $notaRapidaClasificacion = atom<string>('General');
export const $notaRapidaPagina = atom<number>(1);
export const $notaRapidaPaginaInput = atom<string>('1');
export const $notaRapidaEstadoGuardado = atom<EstadoGuardadoNota>('idle');
export const $notaRapidaResetSeq = atom<number>(0);

export const $modalNotasAbierto = atom<boolean>(false);
export const $modalLibroActivo = atom<string>('General');
export const $editorTitulo = atom<string>('');
export const $editorClasificacion = atom<string>('General');
export const $editorPagina = atom<number>(1);
export const $editorPaginaInput = atom<string>('1');
export const $editorLibro = atom<string>('General');
export const $editorContenidoSyncSeq = atom<number>(0);
export const $editorEstadoGuardado = atom<EstadoGuardadoNota>('idle');
export const $rutaNotasPersonalizada = atom<string>('');

export const $notasLista = atom<NotaRegistro[]>([]);
export const $notaSeleccionada = atom<NotaRegistro | null>(null);
export const $filtroNotasModo = atom<FiltroNotasModo>('pagina_actual');
export const $filtroNotasClasificacion = atom<string>('TODAS');
export const $filtroNotasBusqueda = atom<string>('');
export const $rutaNotasBaseActual = atom<string>('');
export const $clasificacionesNotas = atom<string[]>(['General']);
export const $librosNotas = atom<string[]>([]);

let timerFeedbackNotaRapida: ReturnType<typeof setTimeout> | null = null;
let timerFeedbackEditor: ReturnType<typeof setTimeout> | null = null;
let timerBusquedaNotas: ReturnType<typeof setTimeout> | null = null;
let preferenciasHidratadas = false;

function limpiarTimer(timer: ReturnType<typeof setTimeout> | null): null {
  if (timer !== null) {
    clearTimeout(timer);
  }
  return null;
}

function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

function obtenerRutaNotasActiva(): string {
  return $rutaNotasPersonalizada.get() || leerRutaNotasPersonalizadaLegacy();
}

function hidratarPreferenciasNotasSiAplica(): void {
  if (preferenciasHidratadas) return;
  preferenciasHidratadas = true;

  const leg = leerPreferenciasNotasLegacy();
  const aj = $ajustesHidratados.get() ? $ajustes.get() : {};
  const ruta = typeof aj.ruta_carpeta_notas === 'string' ? aj.ruta_carpeta_notas : leg.ruta;
  const modoRaw = aj.notas_filtro_modo ?? leg.modo;
  const clasif = typeof aj.notas_filtro_clasif === 'string' ? aj.notas_filtro_clasif : leg.clasif;

  $rutaNotasPersonalizada.set(ruta);
  $filtroNotasModo.set(normalizarModoFiltro(modoRaw));
  $filtroNotasClasificacion.set(clasif || 'TODAS');
}

async function persistirPreferenciasNotas(): Promise<void> {
  const ruta = $rutaNotasPersonalizada.get();
  const modo = $filtroNotasModo.get();
  const clasif = $filtroNotasClasificacion.get();
  sincronizarPreferenciasNotasLegacy({ ruta, modo, clasif });
  try {
    await guardarAjustesParciales({
      ruta_carpeta_notas: ruta,
      notas_filtro_modo: modo,
      notas_filtro_clasif: clasif,
    });
  } catch {
    // Continuar si el bridge no responde durante tests aislados
  }
}

export function abrirPanelNotaRapida(): void {
  if ($modalNotasAbierto.get()) {
    cerrarModalNotas();
  }
  timerFeedbackNotaRapida = limpiarTimer(timerFeedbackNotaRapida);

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
  timerFeedbackNotaRapida = limpiarTimer(timerFeedbackNotaRapida);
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

export function abrirModalNotas(): void {
  cerrarPanelNotaRapida();
  cerrarOtrasFuncionesPrincipalesLegacy('notas');
  hidratarPreferenciasNotasSiAplica();
  timerFeedbackEditor = limpiarTimer(timerFeedbackEditor);

  const ctx = leerContextoDocumentoNotasLegacy();
  $modalLibroActivo.set(ctx.libro || 'General');
  $editorEstadoGuardado.set('idle');
  $modalNotasAbierto.set(true);

  void Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
}

export function cerrarModalNotas(): void {
  timerFeedbackEditor = limpiarTimer(timerFeedbackEditor);
  timerBusquedaNotas = limpiarTimer(timerBusquedaNotas);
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

function aplicarNotaEnEditor(nota: NotaRegistro): void {
  const pag = sanearPaginaNota(nota.pagina);
  $notaSeleccionada.set(nota);
  $editorTitulo.set(nota.titulo);
  $editorClasificacion.set(nota.clasificacion || 'General');
  $editorPagina.set(pag);
  $editorPaginaInput.set(String(pag));
  $editorLibro.set(nota.libro || leerContextoDocumentoNotasLegacy().libro);
  $editorContenidoSyncSeq.set($editorContenidoSyncSeq.get() + 1);
  sincronizarNotaSeleccionadaLegacy(nota);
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

export function crearNuevaNota(): void {
  const ctx = leerContextoDocumentoNotasLegacy();
  const borrador = crearBorradorNotaNueva(
    ctx.libro,
    ctx.pagina,
    $filtroNotasClasificacion.get()
  );
  aplicarNotaEnEditor(borrador);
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
  timerBusquedaNotas = limpiarTimer(timerBusquedaNotas);
  timerBusquedaNotas = setTimeout(() => {
    establecerFiltroNotasBusqueda(valor);
  }, 250);
}

export async function cargarClasificacionesNotas(): Promise<void> {
  const bridge = getEelBridge();
  if (typeof bridge?.notas_obtener_clasificaciones_y_libros !== 'function') return;

  try {
    const raw: unknown = await bridge.notas_obtener_clasificaciones_y_libros(
      obtenerRutaNotasActiva()
    )();
    const res = normalizarClasificacionesNotas(raw);
    $clasificacionesNotas.set(res.clasificaciones);
    $librosNotas.set(res.libros);
  } catch {
    // Conservar clasificaciones actuales si el bridge no responde
  }
}

function seleccionarNotaTrasCarga(notas: NotaRegistro[]): void {
  if (notas.length === 0) {
    crearNuevaNota();
    return;
  }
  const rutaAct = $notaSeleccionada.get()?.ruta_absoluta;
  const existente = rutaAct ? notas.find((n) => n.ruta_absoluta === rutaAct) : null;
  aplicarNotaEnEditor(existente ?? notas[0]);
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
      obtenerRutaNotasActiva(),
      filtroLibro,
      filtroPag,
      $filtroNotasClasificacion.get(),
      $filtroNotasBusqueda.get()
    )();
    const res = normalizarResultadoListarNotas(raw);
    if (!res.exito) return;
    $notasLista.set(res.notas);
    $rutaNotasBaseActual.set(res.ruta_base);
    if ($modalNotasAbierto.get()) {
      seleccionarNotaTrasCarga(res.notas);
    }
  } catch {
    // Ignorar error transitorio de listado
  }
}

export function sincronizarListaDesdeTutorial(listaRaw: unknown[]): void {
  const notas: NotaRegistro[] = [];
  for (const item of listaRaw) {
    const n = normalizarNotaRegistro(item);
    if (n) notas.push(n);
  }
  $notasLista.set(notas);
}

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

  timerFeedbackNotaRapida = limpiarTimer(timerFeedbackNotaRapida);
  $notaRapidaEstadoGuardado.set('guardando');
  try {
    const res = await enviarNotaAGuardarEel(payload);
    if (res?.exito) {
      $notaRapidaEstadoGuardado.set('guardada');
      void cargarNotasDesdeBackend();
      timerFeedbackNotaRapida = setTimeout(() => cerrarPanelNotaRapida(), 700);
      return true;
    }
    $notaRapidaEstadoGuardado.set('idle');
    await mostrarAlertaLegacy(`Error al guardar nota: ${res?.error || 'Error desconocido'}`, 'advertencia');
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
  timerFeedbackEditor = limpiarTimer(timerFeedbackEditor);
  $editorEstadoGuardado.set('guardando');

  try {
    const res = await enviarNotaAGuardarEel(payload);
    if (res?.exito) {
      actualizarSeleccionTrasGuardadoEditor(payload, res);
      $editorEstadoGuardado.set('guardada');
      timerFeedbackEditor = setTimeout(() => $editorEstadoGuardado.set('idle'), 900);
      await Promise.all([cargarClasificacionesNotas(), cargarNotasDesdeBackend()]);
      return true;
    }
    $editorEstadoGuardado.set('idle');
    await mostrarAlertaLegacy(`Error al guardar nota: ${res?.error || 'Error desconocido'}`, 'advertencia');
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
