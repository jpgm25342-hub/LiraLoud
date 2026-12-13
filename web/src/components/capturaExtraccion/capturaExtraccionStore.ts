import { atom } from 'nanostores';
import {
  confirmarAccionCapturaLegacy, invocarRenderTarjetaSubrayadoLegacy, leerCapturaWindow,
  leerEelCapturaLegacy, leerEstadoRecorteLegacy, notificarAvisoCapturaLegacy,
} from '../../core/runtime/capturaRuntime';
import type {
  CapturaExtraccionItem, SubrayadoExtraccionItem, TabExtraccionTipo,
} from '../../core/runtime/capturaTypes';
import { sincronizarEstadoCapturaLegacy } from '../../core/runtime/uiRuntimeOps';
import {
  calcularContadoresExtraccionPure, clasificarVisibilidadTarjetaPorTab, normalizarTituloCaptura,
} from './capturaExtraccionPure';
import {
  contarTarjetasEnDom, dataUrlABlob, inyectarDemosSiTutorial,
  obtenerSubrayadosYCapturasBackend, renderizarCargandoExtracciones,
  renderizarErrorExtracciones, renderizarVacioExtracciones,
} from './capturaExtraccionesDomHelpers';
import { renderizarTarjetaCaptura } from './capturaTarjetaDom';

export interface EstadoCapturaModales {
  guardarAbierto: boolean;
  guardarDataUrl: string;
  guardarPagina: number;
  guardarTitulo: string;
  guardando: boolean;
  verAbierto: boolean;
  verSrc: string;
  verTitulo: string;
  verPagina: number | null;
  copiadoLightbox: boolean;
  tabActual: TabExtraccionTipo;
}

const ESTADO_INICIAL: EstadoCapturaModales = {
  guardarAbierto: false, guardarDataUrl: '', guardarPagina: 0, guardarTitulo: '',
  guardando: false, verAbierto: false, verSrc: '', verTitulo: '', verPagina: null,
  copiadoLightbox: false, tabActual: 'todas',
};

export const $capturaModales = atom<EstadoCapturaModales>({ ...ESTADO_INICIAL });
let timerFocoGuardar: ReturnType<typeof setTimeout> | null = null;
let timerCopiadoLightbox: ReturnType<typeof setTimeout> | null = null;

function patchEstado(parcial: Partial<EstadoCapturaModales>): void {
  $capturaModales.set({ ...$capturaModales.get(), ...parcial });
}

export function abrirModalGuardarCaptura(dataUrl: string, paginaIdx: number): void {
  const legacy = leerEstadoRecorteLegacy();
  const paginaSegura = Number.isFinite(paginaIdx) ? paginaIdx : 0;
  sincronizarEstadoCapturaLegacy({
    recorteDataTemp: {
      dataUrl, pagina: paginaSegura, ruta: legacy.recorteDataTemp?.ruta ?? legacy.rutaPDFActual,
    },
  });
  patchEstado({
    guardarAbierto: true, guardarDataUrl: dataUrl, guardarPagina: paginaSegura,
    guardarTitulo: '', guardando: false,
  });
  if (timerFocoGuardar) clearTimeout(timerFocoGuardar);
  timerFocoGuardar = setTimeout(() => {
    timerFocoGuardar = null;
    const input = typeof document !== 'undefined' ? document.getElementById('input-titulo-captura') : null;
    if (input instanceof HTMLInputElement) input.focus();
  }, 100);
}

export function cerrarModalGuardarCaptura(): void {
  if (timerFocoGuardar) { clearTimeout(timerFocoGuardar); timerFocoGuardar = null; }
  patchEstado({ guardarAbierto: false, guardando: false });
  sincronizarEstadoCapturaLegacy({ recorteDataTemp: null });
}

export function actualizarTituloCaptura(titulo: string): void {
  patchEstado({ guardarTitulo: titulo });
}

async function manejarRespuestaGuardar(res: { success?: boolean; ok?: boolean; error?: string } | null): Promise<void> {
  if (res && (res.success || res.ok)) {
    await notificarAvisoCapturaLegacy('toast', '¡Captura guardada en el Gestor de Extracción!', 'exito');
    const modalExt = typeof document !== 'undefined'
      ? (document.getElementById('modal-subrayados') || document.getElementById('modal-extracciones'))
      : null;
    if (modalExt && modalExt.style.display !== 'none') await cargarExtraccionesCompletas();
    return;
  }
  await notificarAvisoCapturaLegacy('alerta', `No se pudo guardar la captura: ${res?.error || 'Error desconocido'}`, 'error');
}

export async function confirmarGuardarCaptura(): Promise<void> {
  const est = $capturaModales.get();
  const legacy = leerEstadoRecorteLegacy();
  const temp = legacy.recorteDataTemp;
  if (!temp && !est.guardarAbierto) { cerrarModalGuardarCaptura(); return; }

  const pagina = temp?.pagina ?? est.guardarPagina;
  const dataUrl = temp?.dataUrl || est.guardarDataUrl;
  const ruta = temp?.ruta ?? legacy.rutaPDFActual;
  const titulo = normalizarTituloCaptura(est.guardarTitulo, `Captura Pág. ${pagina + 1}`);
  const eelGuardar = leerEelCapturaLegacy()?.guardar_captura_extraccion;

  if (typeof eelGuardar !== 'function') {
    cerrarModalGuardarCaptura();
    await notificarAvisoCapturaLegacy('alerta', 'Para guardar capturas en el disco, por favor reinicia la aplicación una vez para que Python cargue el nuevo módulo de extracciones.', 'advertencia');
    return;
  }
  patchEstado({ guardando: true });
  try {
    const res = await eelGuardar(ruta, pagina, titulo, dataUrl)();
    cerrarModalGuardarCaptura();
    await manejarRespuestaGuardar(res);
  } catch (e) {
    cerrarModalGuardarCaptura();
    await notificarAvisoCapturaLegacy('alerta', `Error de conexión al guardar: ${e instanceof Error ? e.message : String(e)}`, 'error');
  } finally {
    patchEstado({ guardando: false });
  }
}

export function abrirModalVerCaptura(imgSrc: string, titulo?: string, pagina?: number): void {
  patchEstado({
    verAbierto: true, verSrc: imgSrc || '', verTitulo: titulo || '',
    verPagina: typeof pagina === 'number' && Number.isFinite(pagina) ? pagina : null,
    copiadoLightbox: false,
  });
}

export function cerrarModalVerCaptura(): void {
  if (timerCopiadoLightbox) { clearTimeout(timerCopiadoLightbox); timerCopiadoLightbox = null; }
  patchEstado({ verAbierto: false, copiadoLightbox: false });
}

function marcarCopiadoLightbox(): void {
  patchEstado({ copiadoLightbox: true });
  if (timerCopiadoLightbox) clearTimeout(timerCopiadoLightbox);
  timerCopiadoLightbox = setTimeout(() => { timerCopiadoLightbox = null; patchEstado({ copiadoLightbox: false }); }, 2000);
}

function puedeUsarClipboardItem(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.clipboard) && typeof ClipboardItem !== 'undefined';
}

export async function copiarImagenPortapapeles(dataUrl: string, desdeLightbox = false): Promise<void> {
  if (!dataUrl) return;
  try {
    const blob = dataUrlABlob(dataUrl);
    if (blob && puedeUsarClipboardItem()) {
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      await notificarAvisoCapturaLegacy('toast', '¡Imagen copiada al portapapeles!', 'portapapeles');
      if (desdeLightbox) marcarCopiadoLightbox();
      return;
    }
    if (typeof window !== 'undefined' && typeof window.open === 'function') window.open(dataUrl, '_blank');
  } catch {
    await notificarAvisoCapturaLegacy('toast', 'No se pudo copiar al portapapeles automáticamente.', 'advertencia');
  }
}

function renderizarListaExtracciones(
  container: HTMLElement,
  subrayados: SubrayadoExtraccionItem[],
  capturas: CapturaExtraccionItem[]
): void {
  const acciones = { onVer: abrirModalVerCaptura, onCopiar: copiarImagenPortapapeles, onEliminar: eliminarCaptura };
  for (const c of [...capturas].reverse()) renderizarTarjetaCaptura(c, container, acciones);
  for (const s of [...subrayados].reverse()) {
    invocarRenderTarjetaSubrayadoLegacy(s.texto ?? '', s.color ?? '#FFFF00', String(s.id ?? ''), s.pagina);
  }
}

export async function cargarExtraccionesCompletas(): Promise<void> {
  const container = typeof document !== 'undefined' ? document.getElementById('extracted-texts') : null;
  if (!container) return;
  renderizarCargandoExtracciones(container);
  try {
    const raw = await obtenerSubrayadosYCapturasBackend(leerEstadoRecorteLegacy().rutaPDFActual);
    const { subrayados, capturas } = inyectarDemosSiTutorial(raw.subrayados, raw.capturas);
    actualizarContadoresExtraccion(subrayados.length, capturas.length);
    container.replaceChildren();
    if (subrayados.length === 0 && capturas.length === 0) { renderizarVacioExtracciones(container); return; }
    renderizarListaExtracciones(container, subrayados, capturas);
    filtrarPorPestanaExtraccion($capturaModales.get().tabActual);
  } catch (e) {
    renderizarErrorExtracciones(container, e);
  }
}

export async function eliminarCaptura(idCaptura: string): Promise<void> {
  const confirmado = await confirmarAccionCapturaLegacy('¿Deseas eliminar esta captura del Gestor de Extracción?', 'borrar');
  if (!confirmado) return;
  const eelDel = leerEelCapturaLegacy()?.eliminar_captura_extraccion;
  if (typeof eelDel !== 'function') return;
  try {
    const res = await eelDel(idCaptura)();
    if (!res || (!res.success && !res.ok)) return;
    document.getElementById(`card_${idCaptura}`)?.remove();
    const { textos, capturas } = contarTarjetasEnDom();
    actualizarContadoresExtraccion(textos, capturas);
    await notificarAvisoCapturaLegacy('toast', 'Captura eliminada.', 'borrar');
  } catch { /* ignorar error de red local */ }
}

export function cambiarTabExtraccion(tipoTab: TabExtraccionTipo): void {
  patchEstado({ tabActual: tipoTab });
  sincronizarEstadoCapturaLegacy({ tabExtraccionActual: tipoTab });
  if (typeof document !== 'undefined') {
    document.querySelectorAll('.tab-extraccion').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.tab === tipoTab);
    });
  }
  filtrarPorPestanaExtraccion(tipoTab);
}

export function filtrarPorPestanaExtraccion(tipoTab: TabExtraccionTipo): void {
  if (typeof document !== 'undefined') {
    document.querySelectorAll('#extracted-texts .text-card, #extracted-texts .tarjeta-extraccion').forEach((node) => {
      const card = node as HTMLElement;
      const esCap = card.classList.contains('capture-card') || card.classList.contains('tarjeta-captura') || card.dataset.tipo === 'captura';
      card.style.display = clasificarVisibilidadTarjetaPorTab(esCap, tipoTab);
    });
  }
  const fnFiltros = leerCapturaWindow()?.aplicarFiltrosSubrayados;
  if (typeof fnFiltros === 'function') fnFiltros();
}

export function actualizarContadoresExtraccion(numTextos: number, numCapturas: number): void {
  if (typeof document === 'undefined') return;
  const { todas, textos, capturas } = calcularContadoresExtraccionPure(numTextos, numCapturas);
  const elTodas = document.getElementById('count-ext-todas');
  const elTextos = document.getElementById('count-ext-textos');
  const elCaps = document.getElementById('count-ext-capturas');
  if (elTodas) elTodas.textContent = `(${todas})`;
  if (elTextos) elTextos.textContent = `(${textos})`;
  if (elCaps) elCaps.textContent = `(${capturas})`;
}
