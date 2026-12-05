/**
 * Puente de compatibilidad temporal entre los módulos migrados a Preact/TS (v3)
 * y los scripts legados / `tutorial.js` / manejadores inline en HTML.
 *
 * ÚNICO archivo autorizado en `web/src/` para asignar propiedades en `window.*`
 * (verificado por `scripts/check-v3-rules.mjs`).
 */

interface LegacyEstadoIA {
  modeloChatSeleccionado?: string;
  modeloEmbedSeleccionado?: string;
}

interface LegacyConfigProveedores {
  proveedorActivo?: string;
}

interface LegacyWindowExtensions {
  abrirTiendaOllama?: () => void | Promise<void>;
  cerrarTiendaOllama?: () => void;
  abrirTiendaVoces?: () => void | Promise<void>;
  cerrarTiendaVoces?: () => void;
  abrirPanelNotaRapida?: () => void;
  cerrarPanelNotaRapida?: () => void;
  togglePanelNotaRapida?: () => void;
  guardarNotaRapida?: () => Promise<boolean> | void;
  abrirModalNotas?: () => void;
  cerrarModalNotas?: () => void;
  toggleModalNotas?: () => void;
  seleccionarNota?: (nota: unknown) => void;
  renderizarListaNotas?: () => void;
  crearNuevaNota?: () => void;
  guardarNotaActual?: () => Promise<boolean> | void;
  eliminarNotaActual?: () => Promise<boolean> | void;
  filtrarNotasPorModo?: (modo: string) => void;
  filtrarNotasPorClasificacion?: (clasif: string) => void;
  onBuscarNotasInput?: (valor: string) => void;
  abrirCarpetaNotasExplorador?: () => Promise<void> | void;
  cambiarCarpetaNotasDialogo?: () => Promise<boolean> | void;
  cargarNotasDesdeBackend?: () => Promise<void> | void;
  aplicarFormatoNota?: (cmd: string, val?: string | null, editorId?: string) => void;
  toggleDictadoVoz?: (editorId: string, btnId: string) => void;
  toggleMenuIANota?: (tipo?: string) => void;
  ejecutarAccionIANota?: (accion: string, editorId: string, tituloId: string) => void;
  cerrarOtrasFuncionesPrincipales?: (excepcion?: string) => void;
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
  vocesPython?: unknown[];
  llenarTodosLosSelectores?: () => void;
  actualizarListaVocesUI?: () => void;
  estadoIA?: LegacyEstadoIA;
  configProveedores?: LegacyConfigProveedores;
  modoPrivacidadEstricta?: unknown;
}

function getLegacyWindow(): LegacyWindowExtensions | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window as unknown as LegacyWindowExtensions;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export interface PuenteTiendaOllamaCallbacks {
  abrir: () => void | Promise<void>;
  cerrar: () => void;
}

/**
 * Expone `window.abrirTiendaOllama` y `window.cerrarTiendaOllama` como puente
 * temporal hasta migrar `liraAI` y los botones inline de `lira-ai.html`.
 */
export function registrarPuenteTiendaOllama(
  callbacks: PuenteTiendaOllamaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTiendaOllama = callbacks.abrir;
  win.cerrarTiendaOllama = callbacks.cerrar;
}

/**
 * Expone `window.abrirTiendaVoces` y `window.cerrarTiendaVoces` como puente
 * temporal para `panel-voz.html` y `filtrosLectura.js`.
 */
export function registrarPuenteTiendaVoces(
  callbacks: PuenteTiendaOllamaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirTiendaVoces = callbacks.abrir;
  win.cerrarTiendaVoces = callbacks.cerrar;
}

export interface PuenteNotaRapidaCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  guardar: () => Promise<boolean> | void;
}

/**
 * Expone `abrirPanelNotaRapida`, `cerrarPanelNotaRapida`, `togglePanelNotaRapida`
 * y `guardarNotaRapida` como puente temporal hasta completar los Subcomponentes 2 y 3.
 */
export function registrarPuenteNotaRapida(
  callbacks: PuenteNotaRapidaCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirPanelNotaRapida = callbacks.abrir;
  win.cerrarPanelNotaRapida = callbacks.cerrar;
  win.togglePanelNotaRapida = callbacks.toggle;
  win.guardarNotaRapida = callbacks.guardar;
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

function leerLibroActivoLegacy(win: LegacyWindowExtensions | null): string {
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
  const win = getLegacyWindow();
  const pagRaw = Number(win?.paginaActual);
  const pagina = Number.isFinite(pagRaw) && pagRaw >= 1 ? Math.trunc(pagRaw) : 1;
  return { pagina, libro: leerLibroActivoLegacy(win) };
}

export function leerRutaNotasPersonalizadaLegacy(): string {
  const win = getLegacyWindow();
  return typeof win?.rutaNotasPersonalizada === 'string'
    ? win.rutaNotasPersonalizada
    : '';
}

export function cerrarModalNotasLegacy(): void {
  const win = getLegacyWindow();
  if (win && typeof win.cerrarModalNotas === 'function') {
    win.cerrarModalNotas();
  }
}

export function abrirCuadernoDesdeNotaRapidaLegacy(): void {
  const win = getLegacyWindow();
  if (win && typeof win.toggleModalNotas === 'function') {
    win.toggleModalNotas();
  }
}

export function recargarNotasLegacySiExiste(): void {
  const win = getLegacyWindow();
  if (win && typeof win.cargarNotasDesdeBackend === 'function') {
    void win.cargarNotasDesdeBackend();
  }
}

export function aplicarFormatoNotaLegacy(
  cmd: string,
  val: string | null,
  editorId: string
): void {
  const win = getLegacyWindow();
  if (win && typeof win.aplicarFormatoNota === 'function') {
    win.aplicarFormatoNota(cmd, val, editorId);
  }
}

export function toggleDictadoVozLegacy(editorId: string, btnId: string): void {
  const win = getLegacyWindow();
  if (win && typeof win.toggleDictadoVoz === 'function') {
    win.toggleDictadoVoz(editorId, btnId);
  }
}

export function toggleMenuIANotaLegacy(tipo: string): void {
  const win = getLegacyWindow();
  if (win && typeof win.toggleMenuIANota === 'function') {
    win.toggleMenuIANota(tipo);
  }
}

export function ejecutarAccionIANotaLegacy(
  accion: string,
  editorId: string,
  tituloId: string
): void {
  const win = getLegacyWindow();
  if (win && typeof win.ejecutarAccionIANota === 'function') {
    win.ejecutarAccionIANota(accion, editorId, tituloId);
  }
}

export interface PuenteModalNotasCallbacks {
  abrir: () => void;
  cerrar: () => void;
  toggle: () => void;
  cargar: () => Promise<void>;
  crearNueva: () => void;
  guardar: () => Promise<boolean>;
  eliminar: () => Promise<boolean>;
  filtrarModo: (modo: string) => void;
  filtrarClasif: (clasif: string) => void;
  buscar: (valor: string) => void;
  abrirCarpeta: () => Promise<void>;
  cambiarCarpeta: () => Promise<boolean>;
  aplicarFormato: (cmd: string, val?: string | null, editorId?: string) => void;
  seleccionar: (nota: unknown) => void;
  sincronizarLista: (lista: unknown[]) => void;
}

/**
 * Expone los handlers globales de `#modal-notas` como puente temporal
 * hasta completar el Subcomponente 3 y retirar `notas.js`/`notasEditor.js`.
 */
export function registrarPuenteModalNotas(
  callbacks: PuenteModalNotasCallbacks
): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.abrirModalNotas = callbacks.abrir;
  win.cerrarModalNotas = callbacks.cerrar;
  win.toggleModalNotas = callbacks.toggle;
  win.cargarNotasDesdeBackend = callbacks.cargar;
  win.crearNuevaNota = callbacks.crearNueva;
  win.guardarNotaActual = callbacks.guardar;
  win.eliminarNotaActual = callbacks.eliminar;
  win.filtrarNotasPorModo = callbacks.filtrarModo;
  win.filtrarNotasPorClasificacion = callbacks.filtrarClasif;
  win.onBuscarNotasInput = callbacks.buscar;
  win.abrirCarpetaNotasExplorador = callbacks.abrirCarpeta;
  win.cambiarCarpetaNotasDialogo = callbacks.cambiarCarpeta;
  win.aplicarFormatoNota = callbacks.aplicarFormato;
  win.seleccionarNota = callbacks.seleccionar;
  win.renderizarListaNotas = () => {
    if (Array.isArray(win.notasLista)) {
      callbacks.sincronizarLista(win.notasLista);
    }
  };
}

export async function confirmarAccionLegacy(
  msg: string,
  tipo?: string
): Promise<boolean> {
  const win = getLegacyWindow();
  if (win && typeof win.liraConfirm === 'function') {
    return Boolean(await win.liraConfirm(msg, tipo));
  }
  return true;
}

export function cerrarOtrasFuncionesPrincipalesLegacy(excepcion: string): void {
  const win = getLegacyWindow();
  if (win && typeof win.cerrarOtrasFuncionesPrincipales === 'function') {
    win.cerrarOtrasFuncionesPrincipales(excepcion);
  }
}

export function leerPreferenciasNotasLegacy(): {
  ruta: string;
  modo: string;
  clasif: string;
} {
  const win = getLegacyWindow();
  return {
    ruta: typeof win?.rutaNotasPersonalizada === 'string' ? win.rutaNotasPersonalizada : '',
    modo: typeof win?.filtroNotasModo === 'string' ? win.filtroNotasModo : 'pagina_actual',
    clasif: typeof win?.filtroNotasClasificacion === 'string' ? win.filtroNotasClasificacion : 'TODAS',
  };
}

export function sincronizarPreferenciasNotasLegacy(prefs: {
  ruta: string;
  modo: string;
  clasif: string;
}): void {
  const win = getLegacyWindow();
  if (!win) return;
  win.rutaNotasPersonalizada = prefs.ruta;
  win.filtroNotasModo = prefs.modo;
  win.filtroNotasClasificacion = prefs.clasif;
}

export function sincronizarNotaSeleccionadaLegacy(nota: unknown): void {
  const win = getLegacyWindow();
  if (win) {
    win.notaSeleccionadaActual = nota;
  }
}

export async function mostrarAlertaLegacy(
  msg: string,
  tipo?: string
): Promise<void> {
  const win = getLegacyWindow();
  if (win && typeof win.liraAlert === 'function') {
    await win.liraAlert(msg, tipo);
  }
}

export async function recargarCatalogoVocesLegacy(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof window.eel?.obtener_voces_disponibles !== 'function') return;
  try {
    const nuevasVoces = await window.eel.obtener_voces_disponibles()();
    if (!Array.isArray(nuevasVoces)) return;
    const win = getLegacyWindow();
    if (win) {
      win.vocesPython = nuevasVoces;
      if (typeof win.llenarTodosLosSelectores === 'function') {
        win.llenarTodosLosSelectores();
      }
      if (typeof win.actualizarListaVocesUI === 'function') {
        win.actualizarListaVocesUI();
      }
    }
  } catch {
    // Ignorar error al refrescar selectores legados
  }
}

export function traducirTextoLegacy(key: string, fallback: string): string {
  const win = getLegacyWindow();
  if (win && typeof win.t === 'function') {
    const res = win.t(key, fallback);
    if (typeof res === 'string' && res.length > 0) {
      return res;
    }
  }
  return fallback;
}

export function mostrarToastLegacy(msg: string, tipo?: string): void {
  const win = getLegacyWindow();
  if (win && typeof win.mostrarToastLira === 'function') {
    win.mostrarToastLira(msg, tipo);
  }
}

export function sincronizarEstadoIALegacy(
  nombre: string,
  tipo: 'chat' | 'embed'
): void {
  const win = getLegacyWindow();
  if (win) {
    if (isObjectRecord(win.estadoIA)) {
      if (tipo === 'embed') {
        win.estadoIA.modeloEmbedSeleccionado = nombre;
      } else {
        win.estadoIA.modeloChatSeleccionado = nombre;
      }
    }
    if (isObjectRecord(win.configProveedores)) {
      win.configProveedores.proveedorActivo = 'ollama';
    }
  }

  if (typeof document !== 'undefined' && tipo === 'chat') {
    const selectEl = document.getElementById('ia-select-modelo-chat');
    if (selectEl instanceof HTMLSelectElement) {
      const hasOption = Array.from(selectEl.options).some(
        (opt) => opt.value === nombre
      );
      if (hasOption) {
        selectEl.value = nombre;
      }
    }
  }
}

export function leerPrivacidadLegacyDOM(): boolean {
  if (typeof document !== 'undefined') {
    const chk = document.getElementById('chk-modo-privacidad') as HTMLInputElement | null;
    if (chk?.checked) {
      return true;
    }
  }
  const win = getLegacyWindow();
  return win?.modoPrivacidadEstricta === true;
}
