import { crearVistaRuntime } from './runtimeProxy';
/**
 * Helpers de solo lectura e invocación hacia el entorno legado (`window.*` / DOM).
 * Prohibido asignar propiedades en `window.*` aquí; las asignaciones están
 * centralizadas exclusivamente en `web/src/core/runtime/uiRuntimeOps.ts`.
 */

interface LegacyEstadoIA {
  ollamaOnline?: boolean;
  modelosChat?: string[];
  modelosEmbed?: string[];
  modeloChatSeleccionado?: string;
  modeloEmbedSeleccionado?: string;
  documentoIndexado?: boolean;
  totalChunks?: number;
  enProceso?: boolean;
}

interface LegacyConfigProveedores {
  proveedorActivo?: string;
  keys?: Record<string, string>;
  modelos?: Record<string, string>;
}

export interface LegacyWindowReadView {
  cerrarOtrasFuncionesPrincipales?: (excepcion?: string) => void;
  abrirModalIA?: () => void;
  poblarSelectIdiomas?: (sel: HTMLSelectElement) => void;
  idiomaDictadoActual?: string;
  notasLista?: unknown[];
  notaSeleccionadaActual?: unknown;
  filtroNotasModo?: string;
  filtroNotasClasificacion?: string;
  paginaActual?: unknown;
  rutaPDFActual?: unknown;
  nombreArchivoActual?: unknown;
  rutaNotasPersonalizada?: unknown;
  t?: (key: string, fallback?: string) => unknown;
  mostrarToastLira?: (msg: string, tipo?: string) => void;
  liraAlert?: (msg: string, tipo?: string) => Promise<unknown> | void;
  liraConfirm?: (msg: string, tipo?: string) => Promise<boolean> | boolean;
  liraPrompt?: (
    msg: string,
    defecto?: string,
    tipo?: string
  ) => Promise<string | null> | string | null;
  estadoIA?: LegacyEstadoIA;
  configProveedores?: LegacyConfigProveedores;
  modoPrivacidadEstricta?: unknown;
  detenerLectura?: () => void;
  actualizarFiltrosSnapshot?: (resegmentar?: boolean) => Promise<unknown> | void;
  tutorialActivo?: unknown;
  dibujar?: () => void;
  datosPagina?: unknown;
  cargarPagina?: (pagina: number) => Promise<unknown> | void;
  toggleModalNotas?: () => void;
  dbDiccionario?: unknown;
  seccionActual?: unknown;
  dbTeatro?: unknown;
  obraActualTeatro?: unknown;
  velocidadLectura?: unknown;
  pitchLectura?: unknown;
  vozPredeterminada?: unknown;
  recolectarVocesDisponibles?: (langFilter?: string) => unknown;
  poblarSelectVocesSimples?: (
    selVoz: HTMLSelectElement,
    voces: Array<{ id: string; nombre: string; origen: string }>,
    opts?: Record<string, unknown>
  ) => void;
  guardarTodosAjustes?: () => void;
  guardarAjustesTeatro?: () => void;
  reproducirSecuencia?: (indice?: number) => void;
  renderizarSidebarTeatro?: () => void;
  renderizarActores?: () => void;
}

const _rt_getLegacyReadWindow = crearVistaRuntime<LegacyWindowReadView>();
function getLegacyReadWindow(): LegacyWindowReadView | null {
  return _rt_getLegacyReadWindow;
}

function quitarExtensionArchivo(nombre: string): string {
  return nombre.replace(/\.[^/.]+$/, '').trim();
}

function leerNombreLibroDesdeDOM(): string {
  if (typeof document === 'undefined') return 'General';
  const lbl =
    document.getElementById('nombre-pdf') ||
    document.getElementById('titulo-pdf');
  const txt = lbl?.innerText?.trim() ?? '';
  if (txt && txt !== 'Sin archivo' && txt !== 'LiraLoud') {
    return quitarExtensionArchivo(txt) || 'General';
  }
  return 'General';
}

function extraerNombreArchivoSinExt(ruta: string): string {
  const base = ruta.split('\\').pop()?.split('/').pop() ?? '';
  if (!base || base === 'Sin archivo') return '';
  return quitarExtensionArchivo(base);
}

function leerLibroActivoLegacy(win: LegacyWindowReadView | null): string {
  if (typeof win?.rutaPDFActual === 'string') {
    const deRuta = extraerNombreArchivoSinExt(win.rutaPDFActual);
    if (deRuta) return deRuta;
  }
  if (typeof win?.nombreArchivoActual === 'string' && win.nombreArchivoActual) {
    return quitarExtensionArchivo(win.nombreArchivoActual) || 'General';
  }
  return leerNombreLibroDesdeDOM();
}

export function leerContextoDocumentoNotasLegacy(): {
  pagina: number;
  libro: string;
} {
  const win = getLegacyReadWindow();
  const pagRaw = Number(win?.paginaActual);
  const pagina = Number.isFinite(pagRaw) && pagRaw >= 1 ? Math.trunc(pagRaw) : 1;
  return { pagina, libro: leerLibroActivoLegacy(win) };
}

export function leerRutaNotasPersonalizadaLegacy(): string {
  const win = getLegacyReadWindow();
  return typeof win?.rutaNotasPersonalizada === 'string'
    ? win.rutaNotasPersonalizada
    : '';
}

export function abrirCuadernoDesdeNotaRapidaLegacy(): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.toggleModalNotas === 'function') {
    win.toggleModalNotas();
  }
}

export async function solicitarTextoLegacy(
  msg: string,
  defecto: string,
  tipo: string
): Promise<string | null> {
  const win = getLegacyReadWindow();
  if (!win || typeof win.liraPrompt !== 'function') return null;
  const res = await win.liraPrompt(msg, defecto, tipo);
  const limpio = typeof res === 'string' ? res.trim() : '';
  return limpio.length > 0 ? limpio : null;
}

export function abrirModalIAConPromptLegacy(prompt: string): void {
  const win = getLegacyReadWindow();
  if (!win || typeof win.abrirModalIA !== 'function') return;
  win.abrirModalIA();
  setTimeout(() => {
    const inputChat = document.getElementById('ia-chat-input');
    if (
      inputChat instanceof HTMLTextAreaElement ||
      inputChat instanceof HTMLInputElement
    ) {
      inputChat.value = prompt;
      inputChat.focus();
    }
  }, 150);
}

export function leerIdiomaDictadoLegacy(): string {
  const win = getLegacyReadWindow();
  return typeof win?.idiomaDictadoActual === 'string' && win.idiomaDictadoActual
    ? win.idiomaDictadoActual
    : 'auto';
}

export function poblarSelectIdiomasLegacy(sel: HTMLSelectElement): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.poblarSelectIdiomas === 'function') {
    win.poblarSelectIdiomas(sel);
  }
}

export function leerProveedorIAActivoLegacy(): string {
  const win = getLegacyReadWindow();
  const prov = win?.configProveedores?.proveedorActivo;
  return typeof prov === 'string' && prov ? prov : '';
}

export async function confirmarAccionLegacy(
  msg: string,
  tipo?: string
): Promise<boolean> {
  const win = getLegacyReadWindow();
  if (win && typeof win.liraConfirm === 'function') {
    return Boolean(await win.liraConfirm(msg, tipo));
  }
  return true;
}

export function cerrarOtrasFuncionesPrincipalesLegacy(excepcion: string): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.cerrarOtrasFuncionesPrincipales === 'function') {
    win.cerrarOtrasFuncionesPrincipales(excepcion);
  }
}

export function leerPreferenciasNotasLegacy(): {
  ruta: string;
  modo: string;
  clasif: string;
} {
  const win = getLegacyReadWindow();
  return {
    ruta: typeof win?.rutaNotasPersonalizada === 'string' ? win.rutaNotasPersonalizada : '',
    modo: typeof win?.filtroNotasModo === 'string' ? win.filtroNotasModo : 'pagina_actual',
    clasif:
      typeof win?.filtroNotasClasificacion === 'string'
        ? win.filtroNotasClasificacion
        : 'TODAS',
  };
}

export async function mostrarAlertaLegacy(
  msg: string,
  tipo?: string
): Promise<void> {
  const win = getLegacyReadWindow();
  if (win && typeof win.liraAlert === 'function') {
    await win.liraAlert(msg, tipo);
  }
}

export function traducirTextoLegacy(key: string, fallback: string): string {
  const win = getLegacyReadWindow();
  if (win && typeof win.t === 'function') {
    const res = win.t(key, fallback);
    if (typeof res === 'string' && res.length > 0) {
      return res;
    }
  }
  return fallback;
}

export function mostrarToastLegacy(msg: string, tipo?: string): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.mostrarToastLira === 'function') {
    win.mostrarToastLira(msg, tipo);
  }
}

export function leerPrivacidadLegacyDOM(): boolean {
  if (typeof document !== 'undefined') {
    const chk = document.getElementById('chk-modo-privacidad') as HTMLInputElement | null;
    if (chk?.checked) {
      return true;
    }
  }
  const win = getLegacyReadWindow();
  return win?.modoPrivacidadEstricta === true;
}

export function detenerLecturaLegacy(): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.detenerLectura === 'function') {
    win.detenerLectura();
  }
}

export async function actualizarFiltrosSnapshotLegacy(
  resegmentar?: boolean
): Promise<void> {
  const win = getLegacyReadWindow();
  if (win && typeof win.actualizarFiltrosSnapshot === 'function') {
    await win.actualizarFiltrosSnapshot(resegmentar);
  }
}

export function esTutorialActivoLegacy(): boolean {
  return Boolean(getLegacyReadWindow()?.tutorialActivo);
}

export function dibujarCanvasLegacy(): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.dibujar === 'function') {
    win.dibujar();
  }
}

export function hayDatosPaginaLegacy(): boolean {
  return Boolean(getLegacyReadWindow()?.datosPagina);
}

export async function recargarPaginaActualLegacy(): Promise<void> {
  const win = getLegacyReadWindow();
  const pag = Number(win?.paginaActual);
  if (
    win &&
    typeof win.cargarPagina === 'function' &&
    Number.isFinite(pag) &&
    pag >= 1
  ) {
    await win.cargarPagina(pag);
  }
}

export function leerDbDiccionarioLegacy(): unknown {
  return getLegacyReadWindow()?.dbDiccionario;
}

export function leerSeccionActualDiccionarioLegacy(): string | null {
  const sec = getLegacyReadWindow()?.seccionActual;
  return typeof sec === 'string' && sec.trim() ? sec : null;
}

export function leerDbTeatroLegacy(): unknown {
  return getLegacyReadWindow()?.dbTeatro;
}

export function leerObraActualTeatroLegacy(): string | null {
  const obra = getLegacyReadWindow()?.obraActualTeatro;
  return typeof obra === 'string' && obra.trim() ? obra : null;
}

function leerVozLiveDOMLegacy(): string {
  if (typeof document === 'undefined') return '';
  const el = document.getElementById('selector-voz-live');
  return el instanceof HTMLSelectElement ? el.value : '';
}

function leerOracionesDatosPaginaLegacy(): Array<Record<string, unknown>> {
  const datos = getLegacyReadWindow()?.datosPagina;
  if (typeof datos !== 'object' || datos === null) return [];
  const oracs = (datos as Record<string, unknown>).oraciones;
  return Array.isArray(oracs) ? (oracs as Array<Record<string, unknown>>) : [];
}

export function leerContextoLecturaTeatroLegacy(): {
  rutaDoc: string;
  oraciones: Array<Record<string, unknown>>;
  velocidad: number;
  pitch: number;
  vozDefault: string;
} {
  const win = getLegacyReadWindow();
  const rutaDoc = typeof win?.rutaPDFActual === 'string' ? win.rutaPDFActual : '';
  const velNum = Number(win?.velocidadLectura);
  const pitchNum = Number(win?.pitchLectura);
  const vozWin = typeof win?.vozPredeterminada === 'string' ? win.vozPredeterminada : '';
  return {
    rutaDoc,
    oraciones: leerOracionesDatosPaginaLegacy(),
    velocidad: Number.isFinite(velNum) && velNum > 0 ? velNum : 1.0,
    pitch: Number.isFinite(pitchNum) && pitchNum > 0 ? pitchNum : 1.0,
    vozDefault: vozWin || leerVozLiveDOMLegacy(),
  };
}

export interface VozTeatroLegacyItem {
  id: string;
  nombre: string;
  origen: string;
}

export function recolectarVocesDisponiblesLegacy(
  langFilter = 'es'
): VozTeatroLegacyItem[] {
  const win = getLegacyReadWindow();
  if (!win || typeof win.recolectarVocesDisponibles !== 'function') {
    return [];
  }
  const raw = win.recolectarVocesDisponibles(langFilter);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => typeof v === 'object' && v !== null)
    .map((v) => ({
      id: typeof v.id === 'string' ? v.id : '',
      nombre: typeof v.nombre === 'string' ? v.nombre : '',
      origen: typeof v.origen === 'string' ? v.origen : '',
    }))
    .filter((v) => v.id.length > 0);
}

export function guardarTodosAjustesLegacy(): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.guardarTodosAjustes === 'function') {
    win.guardarTodosAjustes();
  }
}

export function reproducirSecuenciaLegacy(indiceOrac = 0): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.reproducirSecuencia === 'function') {
    win.reproducirSecuencia(indiceOrac);
  }
}

export function refrescarUiTeatroLegacy(): void {
  const win = getLegacyReadWindow();
  if (!win) return;
  if (typeof win.renderizarSidebarTeatro === 'function') {
    win.renderizarSidebarTeatro();
  }
  if (typeof win.renderizarActores === 'function') {
    win.renderizarActores();
  }
}

export async function cargarPaginaSiDifiereLegacy(
  numPagina: number
): Promise<void> {
  const win = getLegacyReadWindow();
  if (!win || typeof win.cargarPagina !== 'function') return;
  const actual = Number(win.paginaActual);
  if (Number.isFinite(actual) && actual !== numPagina) {
    await win.cargarPagina(numPagina);
  }
}

export function poblarSelectVocesSimplesLegacy(
  selVoz: HTMLSelectElement,
  voces: VozTeatroLegacyItem[]
): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.poblarSelectVocesSimples === 'function') {
    win.poblarSelectVocesSimples(selVoz, voces, {
      piperColor: '#2980b9',
      piperWeight: '500',
      inputBusquedaId: 'busqueda-voz-teatro',
    });
    return;
  }
  selVoz.innerHTML = '';
  for (const voz of voces) {
    const opt = document.createElement('option');
    opt.value = voz.id;
    opt.textContent = voz.nombre || voz.id;
    selVoz.appendChild(opt);
  }
}

export function guardarAjustesTeatroLegacy(): void {
  const win = getLegacyReadWindow();
  if (win && typeof win.guardarAjustesTeatro === 'function') {
    win.guardarAjustesTeatro();
  }
}
