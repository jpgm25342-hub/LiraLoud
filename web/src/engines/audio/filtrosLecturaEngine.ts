import {
  dibujarAudioLegacy,
  eelLimpiarPasteleriaLegacy,
  eelReaplicarFiltrosSnapshotLegacy,
  existeFuncionWindowAudioLegacy,
  leerAudioCtxLegacy,
  leerDatosPaginaAudioLegacy,
  leerEstadoPausaYContextoLegacy,
  leerGainNodeLegacy,
  obtenerDiccionarioConsolidadoAudioLegacy,
} from '../../core/runtime/audioRuntime';
import {
  finalizarSnapshotFiltrosRuntime,
  invocarServicioPorNombre,
  prepararGuillotinaFiltrosSnapshotRuntime,
  registrarServiciosEngine,
  sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { limpiarTextoEmoji, obtenerIconoDialogoSVG } from '../../core/dialogos';
import { $leyendo } from '../../store';
import {
  aplicarMascaraParentesisPure, MODALES_CIERRE_ESC, normalizarVolumenPorcentaje,
  type FlagsMascaraParentesis, type PalabraMascaraInput, type ReglaModalEsc, type ResultadoMascaraParentesis,
} from './filtrosLecturaPure';
import { detenerLectura } from './karaokeEngine';

const MAPA_ICONOS_CONTEXTO: ReadonlyArray<readonly [string, string]> = [
  ['opcion-leer', 'audio'], ['opcion-copiar', 'portapapeles'], ['opcion-buscar', 'buscar'],
];
const SELECTORES_EMOJIS_MODALES: ReadonlyArray<string> = [
  '#panel-busqueda [data-i18n="buscador-titulo"]', '#modal-ver-captura [data-i18n="cap-btn-copiar-img"]',
  '#modal-subrayados [data-i18n="ext-tab-subrayados"]', '#modal-ocr-progreso [data-i18n="ocr-prog-tiempo-calc"]',
  '#modal-ocr-progreso [data-i18n="ocr-prog-cancelar"]', '#menu-contextual-tab [data-i18n="ctx-renombrar-seccion"]',
  '#ocr-hud-texto', '#btn-tour-audio-toggle', '#tour-card-title',
];

let inicializado = false;
let initTimer: ReturnType<typeof setTimeout> | null = null;

function leerCheckbox(id: string, fallback: boolean): boolean {
  return (document.getElementById(id) as HTMLInputElement | null)?.checked ?? fallback;
}

function leerFlagsMascaraParentesis(): FlagsMascaraParentesis {
  const chkSup = document.getElementById('chk-superindices') as HTMLInputElement | null;
  const chkRef = document.getElementById('chk-referencias') as HTMLInputElement | null;
  return {
    saltarUrls: leerCheckbox('chk-urls', false),
    saltarParen: leerCheckbox('chk-paren', false),
    saltarCorch: leerCheckbox('chk-corch', false),
    saltarLlaves: leerCheckbox('chk-llaves', false),
    saltarBarras: leerCheckbox('chk-barras', false),
    saltarSup: chkSup?.checked ?? chkRef?.checked ?? true,
    saltarSub: leerCheckbox('chk-subindices', false),
  };
}

export function aplicarMascaraParentesis(
  listaOriginalPalabras: PalabraMascaraInput[] | null | undefined
): ResultadoMascaraParentesis {
  return aplicarMascaraParentesisPure(listaOriginalPalabras, leerFlagsMascaraParentesis());
}

export function obtenerEstadosFiltros(): Record<string, boolean> {
  return {
    'chk-urls': leerCheckbox('chk-urls', false),
    'chk-paren': leerCheckbox('chk-paren', false),
    'chk-corch': leerCheckbox('chk-corch', false),
    'chk-llaves': leerCheckbox('chk-llaves', false),
    'chk-superindices': leerCheckbox('chk-superindices', true),
    'chk-subindices': leerCheckbox('chk-subindices', false),
  };
}

export function sincronizarVolumen(val: number | string): void {
  const { porcentaje, ganancia } = normalizarVolumenPorcentaje(val);
  sincronizarEstadoEngine({ volumenPorcentaje: porcentaje });
  const rng = document.getElementById('rng-volumen-master') as HTMLInputElement | null;
  const num = document.getElementById('num-volumen-master') as HTMLInputElement | null;
  if (rng) rng.value = String(porcentaje);
  if (num) num.value = String(porcentaje);
  const gainNode = leerGainNodeLegacy();
  const audioCtx = leerAudioCtxLegacy();
  if (gainNode && audioCtx) gainNode.gain.setTargetAtTime(ganancia, audioCtx.currentTime, 0.02);
}

function esModalAbiertoParaEsc(el: HTMLElement | null, modo: 'visible' | 'flex'): el is HTMLElement {
  if (!el) return false;
  if (modo === 'flex') return el.style.display === 'flex';
  return el.style.display !== 'none' && getComputedStyle(el).display !== 'none';
}

function cerrarModalSegunRegla(el: HTMLElement, regla: ReglaModalEsc): void {
  if (existeFuncionWindowAudioLegacy(regla.fn)) invocarServicioPorNombre(regla.fn);
  else if (regla.fallbackOcultar) el.style.display = 'none';
  if (regla.log) console.log(regla.log);
}

export function cerrarModalesAbiertos(): boolean {
  if (document.getElementById('lira-dialog-overlay')?.classList.contains('activo')) return true;
  for (const regla of MODALES_CIERRE_ESC) {
    const el = document.getElementById(regla.id);
    if (!esModalAbiertoParaEsc(el, regla.modo)) continue;
    cerrarModalSegunRegla(el, regla);
    return true;
  }
  return false;
}

async function reaplicarSnapshotSiAplica(resegmentar: boolean): Promise<void> {
  const { tutorialActivo } = leerEstadoPausaYContextoLegacy();
  const datos = leerDatosPaginaAudioLegacy();
  if (tutorialActivo || !datos) return;
  const dictActual = obtenerDiccionarioConsolidadoAudioLegacy();
  const nuevasOraciones = await eelReaplicarFiltrosSnapshotLegacy(dictActual, resegmentar);
  if (nuevasOraciones) {
    finalizarSnapshotFiltrosRuntime(nuevasOraciones);
    console.log('[Filtros] Snapshot actualizado. Lectura detenida para aplicar nuevos filtros.');
  }
}

export async function actualizarFiltrosSnapshot(resegmentar = false): Promise<void> {
  try {
    prepararGuillotinaFiltrosSnapshotRuntime();
    $leyendo.set(false);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.pause();
      window.speechSynthesis.cancel();
    }
    detenerLectura(false);
    await eelLimpiarPasteleriaLegacy();
    await reaplicarSnapshotSiAplica(resegmentar);
    finalizarSnapshotFiltrosRuntime();
    dibujarAudioLegacy();
  } catch (e) {
    console.error('[Filtros] Error en el Hot Swap del Snapshot:', e);
  }
}

function inyectarIconosMenuContextual(): void {
  for (const [id, clave] of MAPA_ICONOS_CONTEXTO) {
    const el = document.getElementById(id);
    if (!el || el.querySelector('svg')) continue;
    const txt = limpiarTextoEmoji(el.textContent || '').texto;
    const frag = document.createRange().createContextualFragment(obtenerIconoDialogoSVG(clave));
    const span = document.createElement('span');
    span.textContent = txt;
    el.replaceChildren(frag, span);
  }
}

function limpiarEmojisEnElemento(el: Element): void {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE && node.textContent && node.textContent.trim()) {
      const res = limpiarTextoEmoji(node.textContent);
      if (res.clave) node.textContent = res.texto;
    }
  }
  const innerSpan = el.querySelector('span[data-i18n]');
  if (innerSpan?.textContent) {
    const res = limpiarTextoEmoji(innerSpan.textContent);
    if (res.clave) innerSpan.textContent = res.texto;
  }
}

export function sincronizarIconosYTextosModales(): void {
  if (typeof document === 'undefined') return;
  inyectarIconosMenuContextual();
  for (const sel of SELECTORES_EMOJIS_MODALES) {
    const el = document.querySelector(sel);
    if (el) limpiarEmojisEnElemento(el);
  }
}

function programarSyncInicial(): void {
  if (initTimer !== null) clearTimeout(initTimer);
  initTimer = setTimeout(() => { initTimer = null; sincronizarIconosYTextosModales(); }, 0);
}

export function inicializarFiltrosLectura(): void {
  registrarServiciosEngine({
    aplicarMascaraParentesis, obtenerEstadosFiltros, sincronizarVolumen,
    cerrarModalesAbiertos, actualizarFiltrosSnapshot,
  });
  if (inicializado) return;
  inicializado = true;
  if (typeof window !== 'undefined') {
    window.addEventListener('lira:idioma-cambiado', sincronizarIconosYTextosModales);
    window.addEventListener('load', sincronizarIconosYTextosModales);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', programarSyncInicial);
    else programarSyncInicial();
  }
}

export function destruirFiltrosLectura(): void {
  if (initTimer !== null) { clearTimeout(initTimer); initTimer = null; }
  if (typeof window !== 'undefined') {
    window.removeEventListener('lira:idioma-cambiado', sincronizarIconosYTextosModales);
    window.removeEventListener('load', sincronizarIconosYTextosModales);
  }
  if (typeof document !== 'undefined') document.removeEventListener('DOMContentLoaded', programarSyncInicial);
  inicializado = false;
}
