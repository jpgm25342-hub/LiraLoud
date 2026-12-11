import { atom } from 'nanostores';
import {
  leerContextoDocumentoNotasLegacy,
  leerPreferenciasNotasLegacy,
  leerRutaNotasPersonalizadaLegacy,
  sincronizarNotaSeleccionadaLegacy,
  sincronizarPreferenciasNotasLegacy,
} from '../../core/runtime/uiRuntimeOps';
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
  normalizarResultadoListarNotas,
  resolverFiltrosListado,
  sanearPaginaNota,
  type EstadoGuardadoNota,
  type FiltroNotasModo,
  type NotaRegistro,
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
const hooksCierrePanelRapida = new Set<() => void>();

export function registrarHookCierreNotaRapida(hook: () => void): void {
  hooksCierrePanelRapida.add(hook);
}

function limpiarTimer(timer: ReturnType<typeof setTimeout> | null): null {
  if (timer !== null) {
    clearTimeout(timer);
  }
  return null;
}

export function reiniciarTimerFeedbackNotaRapida(): void {
  timerFeedbackNotaRapida = limpiarTimer(timerFeedbackNotaRapida);
}

export function programarTimerFeedbackNotaRapida(cb: () => void, ms: number): void {
  timerFeedbackNotaRapida = limpiarTimer(timerFeedbackNotaRapida);
  timerFeedbackNotaRapida = setTimeout(cb, ms);
}

export function reiniciarTimerFeedbackEditor(): void {
  timerFeedbackEditor = limpiarTimer(timerFeedbackEditor);
}

export function programarTimerFeedbackEditor(cb: () => void, ms: number): void {
  timerFeedbackEditor = limpiarTimer(timerFeedbackEditor);
  timerFeedbackEditor = setTimeout(cb, ms);
}

export function reiniciarTimerBusquedaNotas(): void {
  timerBusquedaNotas = limpiarTimer(timerBusquedaNotas);
}

export function programarTimerBusquedaNotas(cb: () => void, ms: number): void {
  timerBusquedaNotas = limpiarTimer(timerBusquedaNotas);
  timerBusquedaNotas = setTimeout(cb, ms);
}

export function getEelBridge() {
  return typeof window !== 'undefined' ? window.eel : undefined;
}

export function obtenerRutaNotasActiva(): string {
  return $rutaNotasPersonalizada.get() || leerRutaNotasPersonalizadaLegacy();
}

export function hidratarPreferenciasNotasSiAplica(): void {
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

export async function persistirPreferenciasNotas(): Promise<void> {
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

export function cerrarPanelNotaRapida(): void {
  reiniciarTimerFeedbackNotaRapida();
  for (const hook of hooksCierrePanelRapida) {
    hook();
  }
  $notaRapidaEstadoGuardado.set('idle');
  $notaRapidaAbierta.set(false);
}

export function aplicarNotaEnEditor(nota: NotaRegistro): void {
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

export function crearNuevaNota(): void {
  const ctx = leerContextoDocumentoNotasLegacy();
  const borrador = crearBorradorNotaNueva(
    ctx.libro,
    ctx.pagina,
    $filtroNotasClasificacion.get()
  );
  aplicarNotaEnEditor(borrador);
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
