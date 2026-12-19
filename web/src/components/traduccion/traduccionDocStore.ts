import { map } from 'nanostores';
import {
  cargarPaginaOcrLegacy,
  eelObtenerMiniaturaPaginaLegacy,
  leerEstadoOcrLegacy,
  mostrarToastOcrLegacy,
  obtenerEelOcrLegacy,
} from '../../core/runtime/buscadorOcrRuntime';
import {
  cancelarTraduccionDocumentoRpc,
  iniciarTraduccionDocumentoBatchRpc,
  obtenerMemoriaTraduccionPdfRpc,
  traducirDocumentoPaginaRpc,
} from '../../core/runtime/traduccionDocRuntime';
import { t } from '../../i18n';
import { $rutaPDFActual } from '../../store/appStore';
import { $estadoTraduccion } from '../config/configState';
import {
  calcularPorcentajeTraduccion,
  claveCacheMemoriaTraduccion,
  combinarMemoriaPaginas,
  debeTraducirPaginaEnNavegacion,
  normalizarRangoTraduccion,
  validarParametrosTraduccionDoc,
  type CodigoErrorTraduccionDoc,
} from './traduccionDocPure';

export type ModoTraduccionDoc = 'pagina' | 'rango' | 'todas' | null;

export interface EstadoTraduccionDoc {
  paginaPorPaginaActiva: boolean;
  hudScannerVisible: boolean;
  hudScannerPagina: number;
  hudScannerTexto: string;
  modalRangoAbierto: boolean;
  modalProgresoAbierto: boolean;
  enCurso: boolean;
  modoActual: ModoTraduccionDoc;
  rangoDesde: number;
  rangoHasta: number;
  totalPaginasRango: number;
  previewDesdeSrc: string;
  previewHastaSrc: string;
  previewDesdeCargando: boolean;
  previewHastaCargando: boolean;
  progresoPorcentaje: number;
  progresoContador: string;
  progresoTiempoTexto: string;
  progresoTextoEstado: string;
  ultimaPaginaTraducida: number | null;
  ultimoError: string;
}

const ESTADO_INICIAL: EstadoTraduccionDoc = {
  paginaPorPaginaActiva: false,
  hudScannerVisible: false,
  hudScannerPagina: 1,
  hudScannerTexto: '',
  modalRangoAbierto: false,
  modalProgresoAbierto: false,
  enCurso: false,
  modoActual: null,
  rangoDesde: 1,
  rangoHasta: 1,
  totalPaginasRango: 1,
  previewDesdeSrc: '',
  previewHastaSrc: '',
  previewDesdeCargando: false,
  previewHastaCargando: false,
  progresoPorcentaje: 0,
  progresoContador: 'Página 1 de 1',
  progresoTiempoTexto: 'Calculando tiempo estimado...',
  progresoTextoEstado: 'Preparando traducción del documento...',
  ultimaPaginaTraducida: null,
  ultimoError: '',
};

export const $traduccionDocState = map<EstadoTraduccionDoc>(ESTADO_INICIAL);

const timerDebouncePreview: Record<'desde' | 'hasta', ReturnType<typeof setTimeout> | null> = {
  desde: null,
  hasta: null,
};
let callbacksRegistrados = false;
let suscripcionesStoreRegistradas = false;
let rutaPdfRegistrada = '';
let destinoRegistrado = '';
let claveMemoriaSincronizada = '';
const paginasTraducidasDoc = new Set<number>();

function patchState(parcial: Partial<EstadoTraduccionDoc>): void {
  $traduccionDocState.set({ ...$traduccionDocState.get(), ...parcial });
}

function leerPrimerSelectDom(ids: string[]): string {
  if (typeof document === 'undefined') return '';
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el instanceof HTMLSelectElement && el.value) return el.value;
  }
  return '';
}

function obtenerParamsTraduccion(): { origen: string; destino: string; motor: string } {
  const cfg = $estadoTraduccion.get();
  return {
    origen:
      cfg.origen ||
      leerPrimerSelectDom(['main-sel-traduccion-origen', 'zen-sel-traduccion-origen', 'sel-traduccion-origen']) ||
      'auto',
    destino:
      cfg.destino ||
      leerPrimerSelectDom(['main-sel-traduccion-destino', 'zen-sel-traduccion-destino', 'sel-traduccion-destino']) ||
      'es',
    motor: cfg.motor || leerPrimerSelectDom(['sel-traduccion-motor']) || 'hibrido',
  };
}

function mensajeErrorValidacion(codigo?: CodigoErrorTraduccionDoc): string {
  if (codigo === 'sin_pdf') return t('trad-doc-err-sin-pdf', 'Abre un documento PDF primero.');
  if (codigo === 'en_curso') return t('trad-doc-err-en-curso', 'Ya hay una traducción del documento en curso.');
  if (codigo === 'mismo_idioma') return t('trad-doc-err-mismo-idioma', 'El idioma de origen y destino no pueden ser iguales.');
  return t('trad-doc-err-destino', 'Selecciona un idioma de destino válido.');
}

function validarInicioTraduccion(): { origen: string; destino: string; motor: string } | null {
  const leg = leerEstadoOcrLegacy();
  const params = obtenerParamsTraduccion();
  const res = validarParametrosTraduccionDoc({
    tienePdf: Boolean(leg.rutaPDFActual),
    origen: params.origen,
    destino: params.destino,
    enCurso: $traduccionDocState.get().enCurso,
  });
  if (!res.valido) {
    const msg = mensajeErrorValidacion(res.codigoError);
    patchState({ ultimoError: msg });
    mostrarToastOcrLegacy(msg, 'error');
    return null;
  }
  return params;
}

function cargarMiniaturaDebounced(tipo: 'desde' | 'hasta', pagina1Based: number): void {
  if (timerDebouncePreview[tipo]) clearTimeout(timerDebouncePreview[tipo]);
  const keyLoad = tipo === 'desde' ? 'previewDesdeCargando' : 'previewHastaCargando';
  const keySrc = tipo === 'desde' ? 'previewDesdeSrc' : 'previewHastaSrc';
  timerDebouncePreview[tipo] = setTimeout(async () => {
    try {
      patchState({ [keyLoad]: true });
      const b64 = await eelObtenerMiniaturaPaginaLegacy(Math.max(0, pagina1Based - 1));
      if (b64) patchState({ [keySrc]: b64 });
    } catch (err) {
      console.warn(`[TraduccionDoc] Error miniatura ${tipo}:`, err);
    } finally {
      patchState({ [keyLoad]: false });
    }
  }, 120);
}

export function reiniciarModoPaginaPorPagina(): void {
  paginasTraducidasDoc.clear();
  claveMemoriaSincronizada = '';
  patchState({
    paginaPorPaginaActiva: false,
    hudScannerVisible: false,
    hudScannerTexto: '',
  });
}

async function sincronizarMemoriaTraduccion(rutaPdf: string, destino: string): Promise<void> {
  if (!rutaPdf || !destino) return;
  const clave = claveCacheMemoriaTraduccion(rutaPdf, destino);
  if (clave === claveMemoriaSincronizada) return;
  paginasTraducidasDoc.clear();
  try {
    const res = await obtenerMemoriaTraduccionPdfRpc(destino);
    if (!res.success || !Array.isArray(res.paginas)) return;
    const limpias = combinarMemoriaPaginas(new Set(), res.paginas);
    for (const p of limpias) paginasTraducidasDoc.add(p);
    claveMemoriaSincronizada = clave;
  } catch (err) {
    console.warn('[TraduccionDoc] Error sincronizando memoria:', err);
  }
}

export async function toggleTraduccionPaginaPorPagina(): Promise<void> {
  const st = $traduccionDocState.get();
  if (st.paginaPorPaginaActiva) {
    patchState({ paginaPorPaginaActiva: false });
    mostrarToastOcrLegacy(
      t('trad-doc-pag-desactivado', 'Traducción página por página desactivada.'),
      'info'
    );
    return;
  }
  const params = validarInicioTraduccion();
  if (!params) return;
  const leg = leerEstadoOcrLegacy();
  await sincronizarMemoriaTraduccion(leg.rutaPDFActual || '', params.destino);
  patchState({ paginaPorPaginaActiva: true });
  mostrarToastOcrLegacy(
    t('trad-doc-pag-activado', 'Traducción página por página activada.'),
    'success'
  );
  const pagina1Based = Math.max(1, leg.paginaActual + 1);
  if (
    debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: $traduccionDocState.get().enCurso,
      rutaPdf: leg.rutaPDFActual || '',
      pagina1Based,
      paginasYaTraducidas: paginasTraducidasDoc,
    })
  ) {
    await traducirPaginaActualDoc(false);
  }
}

function aplicarResultadoPaginaTraducida(
  res: Awaited<ReturnType<typeof traducirDocumentoPaginaRpc>>,
  pagina0Based: number,
  pagina1Based: number,
  destinoUsado: string,
  forzar: boolean
): void {
  if (!res.success) {
    const errMsg = res.error || 'No se pudo traducir la página actual.';
    patchState({ ultimoError: errMsg });
    mostrarToastOcrLegacy(errMsg, 'error');
    return;
  }
  const destinoActual = ($estadoTraduccion.get().destino || '').trim().toLowerCase();
  if (destinoUsado.trim().toLowerCase() === destinoActual) {
    paginasTraducidasDoc.add(pagina1Based);
  }
  patchState({ ultimaPaginaTraducida: pagina1Based });
  if (res.omitida_por_memoria) {
    if (!forzar && !$traduccionDocState.get().paginaPorPaginaActiva) {
      mostrarToastOcrLegacy(
        t('trad-doc-ya-traducida', `La página ${pagina1Based} ya estaba traducida.`, { pagina: pagina1Based }),
        'info'
      );
    }
    return;
  }
  if (leerEstadoOcrLegacy().paginaActual === pagina0Based) {
    cargarPaginaOcrLegacy(pagina0Based);
  }
  mostrarToastOcrLegacy(
    t('trad-doc-ok-pagina', `Página ${pagina1Based} traducida correctamente.`, { pagina: pagina1Based }),
    'success'
  );
}

export async function traducirPaginaActualDoc(forzar = false): Promise<void> {
  const params = validarInicioTraduccion();
  if (!params) return;
  const { paginaActual: pagina0Based } = leerEstadoOcrLegacy();
  const pagina1Based = Math.max(1, pagina0Based + 1);
  patchState({
    enCurso: true,
    modoActual: 'pagina',
    ultimoError: '',
    hudScannerVisible: true,
    hudScannerPagina: pagina1Based,
    hudScannerTexto: t('trad-doc-hud-texto', 'Traduciendo párrafos y ajustando tipografía...'),
  });
  try {
    const res = await traducirDocumentoPaginaRpc(
      pagina1Based,
      params.origen,
      params.destino,
      params.motor,
      forzar
    );
    aplicarResultadoPaginaTraducida(res, pagina0Based, pagina1Based, params.destino, forzar);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error al traducir la página.';
    patchState({ ultimoError: msg });
    mostrarToastOcrLegacy(msg, 'error');
  } finally {
    patchState({ enCurso: false, modoActual: null, hudScannerVisible: false });
    verificarPendienteTrasTraduccion(pagina0Based);
  }
}

function verificarPendienteTrasTraduccion(paginaAnterior0Based: number): void {
  const st = $traduccionDocState.get();
  if (!st.paginaPorPaginaActiva || st.enCurso) return;
  const legPost = leerEstadoOcrLegacy();
  if (legPost.paginaActual === paginaAnterior0Based) return;
  const pagina1Based = Math.max(1, legPost.paginaActual + 1);
  if (
    debeTraducirPaginaEnNavegacion({
      activa: true,
      enCurso: false,
      rutaPdf: legPost.rutaPDFActual || '',
      pagina1Based,
      paginasYaTraducidas: paginasTraducidasDoc,
    })
  ) {
    void traducirPaginaActualDoc(false);
  }
}

export async function forzarTraduccionPaginaActualDoc(): Promise<void> {
  await traducirPaginaActualDoc(true);
}

export function abrirModalRangoTraduccion(): void {
  const leg = leerEstadoOcrLegacy();
  if (!leg.rutaPDFActual) {
    mostrarToastOcrLegacy(t('trad-doc-err-sin-pdf', 'Abre un documento PDF primero.'), 'error');
    return;
  }
  const maxPags = Math.max(1, leg.totalPaginas || 1);
  patchState({
    modalRangoAbierto: true,
    totalPaginasRango: maxPags,
    rangoDesde: 1,
    rangoHasta: maxPags,
    ultimoError: '',
  });
  cargarMiniaturaDebounced('desde', 1);
  cargarMiniaturaDebounced('hasta', maxPags);
}

export function cerrarModalRangoTraduccion(): void {
  patchState({ modalRangoAbierto: false });
}

export function actualizarPreviewRangoTraduccion(tipo: 'desde' | 'hasta', valor: number): void {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  const st = $traduccionDocState.get();
  const desdeRaw = tipo === 'desde' ? valor : st.rangoDesde;
  const hastaRaw = tipo === 'hasta' ? valor : st.rangoHasta;
  const norm = normalizarRangoTraduccion(desdeRaw, hastaRaw, maxPags);
  patchState({ rangoDesde: norm.desde, rangoHasta: norm.hasta, totalPaginasRango: maxPags });
  cargarMiniaturaDebounced(tipo, tipo === 'desde' ? norm.desde : norm.hasta);
}

export function cambiarPasoRangoTraduccion(tipo: 'desde' | 'hasta', delta: number): void {
  const st = $traduccionDocState.get();
  const actual = tipo === 'desde' ? st.rangoDesde : st.rangoHasta;
  actualizarPreviewRangoTraduccion(tipo, actual + delta);
}

async function ejecutarBatchTraduccion(
  modo: 'rango' | 'todas',
  desde?: number,
  hasta?: number
): Promise<void> {
  const params = validarInicioTraduccion();
  if (!params) return;
  const totalEstimado =
    modo === 'rango' && desde && hasta
      ? Math.max(1, hasta - desde + 1)
      : Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  patchState({
    modalRangoAbierto: false,
    modalProgresoAbierto: true,
    enCurso: true,
    modoActual: modo,
    progresoPorcentaje: 0,
    progresoContador: `Página 1 de ${totalEstimado}`,
    progresoTiempoTexto: 'Calculando tiempo estimado...',
    progresoTextoEstado: 'Iniciando traducción del documento...',
    ultimoError: '',
  });
  const res = await iniciarTraduccionDocumentoBatchRpc(
    modo,
    params.origen,
    params.destino,
    params.motor,
    desde,
    hasta
  );
  if (!res.success) {
    const errMsg = res.error || 'No se pudo iniciar la traducción por lotes.';
    patchState({ enCurso: false, modoActual: null, modalProgresoAbierto: false, ultimoError: errMsg });
    mostrarToastOcrLegacy(errMsg, 'error');
  }
}

export async function confirmarRangoTraduccion(): Promise<void> {
  const maxPags = Math.max(1, leerEstadoOcrLegacy().totalPaginas || 1);
  const st = $traduccionDocState.get();
  const norm = normalizarRangoTraduccion(st.rangoDesde, st.rangoHasta, maxPags);
  await ejecutarBatchTraduccion('rango', norm.desde, norm.hasta);
}

export async function iniciarTodasPaginasTraduccion(): Promise<void> {
  await ejecutarBatchTraduccion('todas');
}

export async function cancelarTraduccionDoc(): Promise<void> {
  await cancelarTraduccionDocumentoRpc();
  patchState({
    enCurso: false,
    modoActual: null,
    modalProgresoAbierto: false,
    progresoTextoEstado: t('trad-doc-cancelada', 'Traducción cancelada.'),
  });
  cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual);
}

export function actualizar_progreso_traduccion_doc(
  actual: number,
  total: number,
  porcentaje: number,
  tiempoEstimado = '',
  paginaActual?: number
): void {
  const pct = Number.isFinite(porcentaje)
    ? Math.max(0, Math.min(100, Math.round(porcentaje)))
    : calcularPorcentajeTraduccion(actual, total);
  const patch: Partial<EstadoTraduccionDoc> = {
    progresoPorcentaje: pct,
    progresoContador: `Página ${actual} de ${total}`,
    progresoTextoEstado: `Traduciendo página ${actual} de ${total}...`,
  };
  if (tiempoEstimado) patch.progresoTiempoTexto = `Tiempo estimado: ${tiempoEstimado}`;
  if (typeof paginaActual === 'number' && Number.isFinite(paginaActual)) {
    patch.ultimaPaginaTraducida = paginaActual;
  }
  patchState(patch);
}

export function finalizar_traduccion_documento(
  completado: boolean,
  paginasTraducidas = 0,
  errorMsg = ''
): void {
  claveMemoriaSincronizada = '';
  patchState({
    enCurso: false,
    modoActual: null,
    modalProgresoAbierto: false,
    ultimoError: errorMsg,
  });
  cargarPaginaOcrLegacy(leerEstadoOcrLegacy().paginaActual);
  if (completado) {
    mostrarToastOcrLegacy(
      t('trad-doc-ok-lote', `Traducción completada (${paginasTraducidas} páginas).`, { paginas: paginasTraducidas }),
      'success'
    );
    return;
  }
  if (errorMsg) mostrarToastOcrLegacy(errorMsg, 'error');
}

async function manejarPaginaCargada(pagina0Based: number, ruta: string): Promise<void> {
  const st = $traduccionDocState.get();
  if (!st.paginaPorPaginaActiva || st.enCurso) return;
  const { destino } = obtenerParamsTraduccion();
  await sincronizarMemoriaTraduccion(ruta, destino);
  const pagina1Based = Math.max(1, pagina0Based + 1);
  if (
    debeTraducirPaginaEnNavegacion({
      activa: $traduccionDocState.get().paginaPorPaginaActiva,
      enCurso: $traduccionDocState.get().enCurso,
      rutaPdf: ruta,
      pagina1Based,
      paginasYaTraducidas: paginasTraducidasDoc,
    })
  ) {
    await traducirPaginaActualDoc(false);
  }
}

function registrarSuscripcionesNavegacion(): void {
  if (suscripcionesStoreRegistradas) return;
  suscripcionesStoreRegistradas = true;
  rutaPdfRegistrada = $rutaPDFActual.get() || '';
  destinoRegistrado = ($estadoTraduccion.get().destino || '').trim().toLowerCase();

  $rutaPDFActual.subscribe((nuevaRuta) => {
    const normalizada = nuevaRuta || '';
    if (normalizada !== rutaPdfRegistrada) {
      rutaPdfRegistrada = normalizada;
      reiniciarModoPaginaPorPagina();
    }
  });

  $estadoTraduccion.subscribe((nuevoTrad) => {
    const nuevoDestino = (nuevoTrad.destino || '').trim().toLowerCase();
    if (!nuevoDestino || nuevoDestino === destinoRegistrado) return;
    destinoRegistrado = nuevoDestino;
    paginasTraducidasDoc.clear();
    claveMemoriaSincronizada = '';
    const st = $traduccionDocState.get();
    if (!st.paginaPorPaginaActiva || st.enCurso) return;
    const leg = leerEstadoOcrLegacy();
    if (!leg.rutaPDFActual) return;
    void manejarPaginaCargada(leg.paginaActual, leg.rutaPDFActual);
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('lira:pagina-cargada', (ev: Event) => {
      const customEv = ev as CustomEvent<{ pagina?: number; ruta?: string }>;
      const pagina0Based =
        typeof customEv.detail?.pagina === 'number'
          ? customEv.detail.pagina
          : leerEstadoOcrLegacy().paginaActual;
      const ruta = customEv.detail?.ruta ?? ($rutaPDFActual.get() || '');
      void manejarPaginaCargada(pagina0Based, ruta);
    });
  }
}

export function registrarCallbacksTraduccionDoc(): void {
  registrarSuscripcionesNavegacion();
  if (callbacksRegistrados) return;
  const eelObj = obtenerEelOcrLegacy();
  if (typeof eelObj?.expose === 'function') {
    callbacksRegistrados = true;
    eelObj.expose(actualizar_progreso_traduccion_doc, 'actualizar_progreso_traduccion_doc');
    eelObj.expose(finalizar_traduccion_documento, 'finalizar_traduccion_documento');
    return;
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('lira:bridge-listo', registrarCallbacksTraduccionDoc, { once: true });
  }
}
