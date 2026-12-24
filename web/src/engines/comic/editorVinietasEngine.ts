import { atom } from 'nanostores';
import {
  guardarLayoutEditableComicBridge,
  leerDireccionComicBridge,
  obtenerLayoutEditableComicBridge,
  restaurarLayoutEditableComicBridge,
  sincronizarDireccionComicBridge,
} from '../../core/webviewBridge';
import { cargarPaginaVisorLegacy, notificarToastVisorLegacy } from '../../core/runtime/visorRuntime';
import { dibujarCanvasLegacy, esTutorialActivoLegacy } from '../../core/runtime/uiRuntimeHelpers';
import { $leyendo, $modoLectura, $paginaActual } from '../../store';
import type { AudioSfxVinieta, LayoutEditableComicResponse, PdfBBox, PuntoNorm } from '../../types/bridge';
import { $secuenciaVinietas } from '../audio/secuenciaVinietasEngine';
import {
  actualizarPasoGlobo, actualizarSecuenciaAudioVinieta, agregarElemento, asignarAudioSfxVinieta, cursorParaZona, eliminarElemento, globosDeVinieta, hitTestEditor, intercambiarOrden,
  moverAPosicion, normalizarCaja, obtenerCaja, obtenerPoligonoVinieta, reasignarGlobosAVinietas,
  reemplazarCaja, reemplazarPoligonoVinieta, reubicarGloboTrasEdicion, transformarCaja, transformarPoligono,
  type DireccionLecturaComic, type HandleCaja, type LayoutEditorComic, type RefElementoComic, type ZonaHit,
} from './editorVinietasPure';

export type HerramientaEditorVinietas = 'seleccionar' | 'vinieta' | 'globo' | 'renumerar';

export interface EstadoEditorVinietas {
  activo: boolean;
  cargando: boolean;
  guardando: boolean;
  pagina: number;
  layout: LayoutEditorComic;
  seleccion: RefElementoComic | null;
  herramienta: HerramientaEditorVinietas;
  siguienteRenumerarVinieta: number;
  sucio: boolean;
  tieneOverride: boolean;
  error: string;
}

interface ArrastreEditor {
  modo: 'crear' | 'transformar' | 'badge';
  ref: RefElementoComic | null;
  zona: ZonaHit;
  origCaja: PdfBBox | null;
  origPuntos: PuntoNorm[] | null;
  startX: number;
  startY: number;
  actualX: number;
  actualY: number;
  destino: RefElementoComic | null;
}

const LAYOUT_VACIO: LayoutEditorComic = { vinietas: [], globos: [] };
const ESTADO_INICIAL: EstadoEditorVinietas = {
  activo: false, cargando: false, guardando: false, pagina: -1, layout: LAYOUT_VACIO, seleccion: null,
  herramienta: 'seleccionar', siguienteRenumerarVinieta: 1, sucio: false, tieneOverride: false, error: '',
};

/** Radio del badge numérico y tolerancia de handles, en píxeles de pantalla (CSS). */
export const RADIO_BADGE_CSS = 12;
export const TOL_HANDLE_CSS = 7;

export const $editorVinietas = atom<EstadoEditorVinietas>({ ...ESTADO_INICIAL });

let modoComicActivo = false;
let arrastre: ArrastreEditor | null = null;
let contadorVinietas = 0;
let contadorGlobos = new Map<string, number>();
let desuscripciones: Array<() => void> = [];
let tecladoController: AbortController | null = null;

function patch(parcial: Partial<EstadoEditorVinietas>): void {
  $editorVinietas.set({ ...$editorVinietas.get(), ...parcial });
}

function redibujar(): void {
  dibujarCanvasLegacy();
}

/** El overlay solo se muestra en modo cómic, con el editor activo y sin lectura ni secuencia en curso. */
export function overlayEditorVisible(): boolean {
  const st = $editorVinietas.get();
  const enComic = modoComicActivo || $modoLectura.get() === 'comic';
  return st.activo && enComic && !$leyendo.get() && !$secuenciaVinietas.get().activo;
}

export function tieneArrastreActivoEditorVinietas(): boolean {
  return arrastre !== null;
}

export function leerArrastreEditorVinietas(): { cajaTemp: PdfBBox | null; destino: RefElementoComic | null } {
  if (!arrastre) return { cajaTemp: null, destino: null };
  const cajaTemp = arrastre.modo === 'crear'
    ? normalizarCaja(arrastre.startX, arrastre.startY, arrastre.actualX, arrastre.actualY)
    : null;
  return { cajaTemp, destino: arrastre.modo === 'badge' ? arrastre.destino : null };
}

function obtenerDireccionActual(): DireccionLecturaComic {
  return (leerDireccionComicBridge() ?? 'ltr') === 'rtl' ? 'rtl' : 'ltr';
}

function reiniciarContadoresRenumeracion(): void {
  contadorVinietas = 0;
  contadorGlobos = new Map();
}

function aplicarRespuesta(res: LayoutEditableComicResponse, pagina: number): void {
  reiniciarContadoresRenumeracion();
  sincronizarDireccionComicBridge(res.direccion);
  patch({
    cargando: false, guardando: false, pagina, seleccion: null, sucio: false, error: '',
    siguienteRenumerarVinieta: 1,
    tieneOverride: Boolean(res.tiene_override),
    layout: { vinietas: res.vinietas ?? [], globos: res.globos ?? [] },
  });
  redibujar();
}

let layoutDemoTutorialActual: LayoutEditorComic | null = null;
let layoutDemoTutorialInicial: LayoutEditorComic | null = null;
let onCambioEditorComicTutorial: ((layout: LayoutEditorComic) => void) | null = null;

export function establecerLayoutDemoComicTutorial(
  layout: LayoutEditorComic | null,
  inicial?: LayoutEditorComic | null,
): void {
  layoutDemoTutorialActual = layout ? structuredClone(layout) : null;
  layoutDemoTutorialInicial = inicial !== undefined ? (inicial ? structuredClone(inicial) : null) : layoutDemoTutorialActual;
  if (layout && $editorVinietas.get().activo) {
    patch({
      layout: structuredClone(layout),
      seleccion: null,
      sucio: false,
      cargando: false,
      error: '',
    });
    redibujar();
  }
}

export function obtenerLayoutDemoComicTutorial(): LayoutEditorComic | null {
  return layoutDemoTutorialActual ? structuredClone(layoutDemoTutorialActual) : null;
}

export function registrarOnCambioEditorComicTutorial(
  cb: ((layout: LayoutEditorComic) => void) | null,
): void {
  onCambioEditorComicTutorial = cb;
}

async function cargarLayoutPagina(pagina: number): Promise<void> {
  patch({ cargando: true, pagina, error: '', layout: LAYOUT_VACIO, seleccion: null });
  if (esTutorialActivoLegacy() && layoutDemoTutorialActual) {
    aplicarRespuesta(
      { ok: true, tiene_override: false, vinietas: layoutDemoTutorialActual.vinietas, globos: layoutDemoTutorialActual.globos },
      pagina,
    );
    return;
  }
  const res = await obtenerLayoutEditableComicBridge(pagina);
  if ($editorVinietas.get().pagina !== pagina) return;
  if (!res?.ok) {
    patch({ cargando: false, error: res?.error || 'No se pudo detectar viñetas en esta página' });
    return;
  }
  aplicarRespuesta(res, pagina);
}

let promesaGuardadoEnCurso: Promise<boolean> | null = null;

export async function guardarLayoutEditor(opciones?: { recargarPagina?: boolean }): Promise<boolean> {
  if (promesaGuardadoEnCurso) return promesaGuardadoEnCurso;
  const st = $editorVinietas.get();
  if (st.pagina < 0 || st.guardando) return false;
  if (esTutorialActivoLegacy()) {
    layoutDemoTutorialActual = structuredClone(st.layout);
    patch({ guardando: false, sucio: false, error: '' });
    onCambioEditorComicTutorial?.(structuredClone(st.layout));
    return true;
  }
  const recargar = opciones?.recargarPagina ?? true;
  promesaGuardadoEnCurso = (async () => {
    patch({ guardando: true, error: '' });
    const res = await guardarLayoutEditableComicBridge(st.pagina, st.layout.vinietas, st.layout.globos);
    if (!res?.ok) {
      patch({ guardando: false, error: res?.error || 'No se pudieron guardar los cambios' });
      return false;
    }
    if ($editorVinietas.get().pagina === st.pagina) aplicarRespuesta(res, st.pagina);
    notificarToastVisorLegacy('Viñetas guardadas: se releerán en el nuevo orden', 'guardar');
    if (recargar) cargarPaginaVisorLegacy(st.pagina);
    return true;
  })().finally(() => {
    promesaGuardadoEnCurso = null;
  });
  return promesaGuardadoEnCurso;
}

export async function asegurarGuardadoEditorAntesDeCambiarPagina(paginaDestino: number): Promise<boolean> {
  const st = $editorVinietas.get();
  if (!st.activo || !st.sucio || st.pagina < 0 || paginaDestino === st.pagina) return true;
  return guardarLayoutEditor({ recargarPagina: false });
}

export async function restaurarLayoutEditor(): Promise<void> {
  const st = $editorVinietas.get();
  if (st.pagina < 0) return;
  if (esTutorialActivoLegacy() && layoutDemoTutorialInicial) {
    layoutDemoTutorialActual = structuredClone(layoutDemoTutorialInicial);
    aplicarRespuesta(
      { ok: true, tiene_override: false, vinietas: layoutDemoTutorialInicial.vinietas, globos: layoutDemoTutorialInicial.globos },
      st.pagina,
    );
    onCambioEditorComicTutorial?.(structuredClone(layoutDemoTutorialInicial));
    return;
  }
  patch({ cargando: true, error: '' });
  const res = await restaurarLayoutEditableComicBridge(st.pagina);
  if (!res?.ok) {
    patch({ cargando: false, error: res?.error || 'No se pudo restaurar la detección automática' });
    return;
  }
  aplicarRespuesta(res, st.pagina);
  notificarToastVisorLegacy('Detección automática restaurada', 'borrar');
  cargarPaginaVisorLegacy(st.pagina);
}

function actualizarLayout(layout: LayoutEditorComic, seleccion?: RefElementoComic | null): void {
  patch({ layout, sucio: true, ...(seleccion !== undefined ? { seleccion } : {}) });
  if (esTutorialActivoLegacy()) {
    layoutDemoTutorialActual = structuredClone(layout);
    onCambioEditorComicTutorial?.(structuredClone(layout));
  }
  redibujar();
}

export function establecerHerramientaEditor(herramienta: HerramientaEditorVinietas): void {
  reiniciarContadoresRenumeracion();
  patch({
    herramienta,
    siguienteRenumerarVinieta: 1,
    seleccion: herramienta === 'seleccionar' ? $editorVinietas.get().seleccion : null,
  });
  redibujar();
}

export function seleccionarElementoEditorTutorial(ref: RefElementoComic | null): void {
  patch({ herramienta: 'seleccionar', seleccion: ref });
  redibujar();
}

export function eliminarSeleccionEditor(): void {
  const st = $editorVinietas.get();
  if (!st.seleccion) return;
  actualizarLayout(eliminarElemento(st.layout, st.seleccion), null);
}

export function asignarAudioSfxSeleccion(audioSfx: AudioSfxVinieta | null): void {
  const st = $editorVinietas.get();
  if (!st.seleccion || st.seleccion.tipo !== 'vinieta') return;
  actualizarLayout(asignarAudioSfxVinieta(st.layout, st.seleccion.id, audioSfx), st.seleccion);
}

export function actualizarSecuenciaAudioSeleccion(
  audiosSfx: readonly AudioSfxVinieta[],
  pasoVoz?: number
): void {
  const st = $editorVinietas.get();
  if (!st.seleccion || st.seleccion.tipo !== 'vinieta') return;
  actualizarLayout(actualizarSecuenciaAudioVinieta(st.layout, st.seleccion.id, audiosSfx, pasoVoz), st.seleccion);
}

export function actualizarPasoGloboEditor(globoId: string, paso: number): void {
  const st = $editorVinietas.get();
  actualizarLayout(actualizarPasoGlobo(st.layout, globoId, paso), st.seleccion);
}

export function mostrarAvisoEditorVinietas(mensaje: string): void {
  patch({ error: mensaje });
  notificarToastVisorLegacy(mensaje, 'aviso');
}

function aplicarRenumeracion(ref: RefElementoComic): void {
  const st = $editorVinietas.get();
  if (ref.tipo === 'vinieta') {
    const total = st.layout.vinietas.length;
    if (total === 0) return;
    const pos = contadorVinietas % total;
    const siguiente = (pos + 1) % total;
    contadorVinietas = siguiente;
    patch({
      layout: moverAPosicion(st.layout, ref, pos),
      seleccion: ref,
      sucio: true,
      siguienteRenumerarVinieta: siguiente + 1,
    });
    redibujar();
    return;
  }
  const clave = st.layout.globos.find((g) => g.id === ref.id)?.vinieta_id ?? '_';
  const totalGlobos = globosDeVinieta(st.layout, clave).length;
  if (totalGlobos === 0) return;
  const pos = (contadorGlobos.get(clave) ?? 0) % totalGlobos;
  actualizarLayout(moverAPosicion(st.layout, ref, pos), ref);
  contadorGlobos.set(clave, (pos + 1) % totalGlobos);
}

interface PuntoEditor { x: number; y: number; radio: number; tol: number }

function puntoNormalizado(canvas: HTMLCanvasElement, e: MouseEvent): PuntoEditor | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: (e.clientX - rect.left) / rect.width,
    y: (e.clientY - rect.top) / rect.height,
    radio: RADIO_BADGE_CSS / rect.width,
    tol: TOL_HANDLE_CSS / rect.width,
  };
}

function iniciarArrastre(modo: ArrastreEditor['modo'], p: PuntoEditor, ref: RefElementoComic | null, zona: ZonaHit): void {
  const layout = $editorVinietas.get().layout;
  const origCaja = ref ? obtenerCaja(layout, ref) : null;
  const vinieta = ref?.tipo === 'vinieta' ? layout.vinietas.find((v) => v.id === ref.id) : null;
  const origPuntos = vinieta ? obtenerPoligonoVinieta(vinieta) : null;
  arrastre = { modo, ref, zona, origCaja, origPuntos, startX: p.x, startY: p.y, actualX: p.x, actualY: p.y, destino: null };
}

function mouseDownSobreHit(p: PuntoEditor): void {
  const st = $editorVinietas.get();
  const hit = hitTestEditor(st.layout, st.seleccion, p.x, p.y, p.radio, p.tol);
  if (st.herramienta === 'renumerar') {
    if (hit?.zona === 'badge') aplicarRenumeracion(hit);
    return;
  }
  if (!hit) { patch({ seleccion: null }); redibujar(); return; }
  const ref: RefElementoComic = { tipo: hit.tipo, id: hit.id };
  patch({ seleccion: ref });
  iniciarArrastre(hit.zona === 'badge' ? 'badge' : 'transformar', p, ref, hit.zona);
  redibujar();
}

/** Devuelve true si el editor consumió el evento (evita que el visor inicie lectura o subrayado). */
export function manejarMouseDownEditorVinietas(canvas: HTMLCanvasElement, e: MouseEvent): boolean {
  if (!overlayEditorVisible() || e.button !== 0) return false;
  const p = puntoNormalizado(canvas, e);
  if (!p) return false;
  e.preventDefault(); e.stopPropagation();
  const herramienta = $editorVinietas.get().herramienta;
  if (herramienta === 'vinieta' || herramienta === 'globo') iniciarArrastre('crear', p, null, 'se');
  else mouseDownSobreHit(p);
  return true;
}

function moverArrastreTransformar(a: ArrastreEditor): void {
  if (!a.ref) return;
  const dx = a.actualX - a.startX;
  const dy = a.actualY - a.startY;
  if (a.ref.tipo === 'vinieta' && a.origPuntos) {
    const { puntos } = transformarPoligono(a.origPuntos, a.zona as HandleCaja, dx, dy);
    patch({ layout: reemplazarPoligonoVinieta($editorVinietas.get().layout, a.ref.id, puntos), sucio: true });
    return;
  }
  if (!a.origCaja) return;
  const caja = transformarCaja(a.origCaja, a.zona as HandleCaja, dx, dy);
  patch({ layout: reemplazarCaja($editorVinietas.get().layout, a.ref, caja), sucio: true });
}

function moverArrastreBadge(a: ArrastreEditor, p: PuntoEditor): void {
  const st = $editorVinietas.get();
  const hit = hitTestEditor(st.layout, null, p.x, p.y, p.radio, p.tol);
  const valido = hit?.zona === 'badge' && hit.tipo === a.ref?.tipo && hit.id !== a.ref?.id;
  a.destino = valido && hit ? { tipo: hit.tipo, id: hit.id } : null;
}

export function manejarMouseMoveEditorVinietas(canvas: HTMLCanvasElement, e: MouseEvent): boolean {
  if (!overlayEditorVisible()) return false;
  const p = puntoNormalizado(canvas, e);
  if (!p) return false;
  if (!arrastre) {
    const st = $editorVinietas.get();
    const crear = st.herramienta === 'vinieta' || st.herramienta === 'globo';
    const hit = crear ? null : hitTestEditor(st.layout, st.seleccion, p.x, p.y, p.radio, p.tol);
    canvas.style.cursor = crear ? 'crosshair' : cursorParaZona(hit?.zona ?? null);
    return true;
  }
  arrastre.actualX = Math.max(0, Math.min(1, p.x));
  arrastre.actualY = Math.max(0, Math.min(1, p.y));
  if (arrastre.modo === 'transformar') moverArrastreTransformar(arrastre);
  else if (arrastre.modo === 'badge') moverArrastreBadge(arrastre, p);
  redibujar();
  return true;
}

function finalizarCrear(a: ArrastreEditor): void {
  const st = $editorVinietas.get();
  const tipo = st.herramienta === 'vinieta' ? 'vinieta' : 'globo';
  const res = agregarElemento(
    st.layout,
    tipo,
    normalizarCaja(a.startX, a.startY, a.actualX, a.actualY),
    obtenerDireccionActual()
  );
  if (res.id) actualizarLayout(res.layout, { tipo, id: res.id });
}

function finalizarArrastre(a: ArrastreEditor): void {
  const st = $editorVinietas.get();
  if (a.modo === 'crear') { finalizarCrear(a); return; }
  if (a.modo === 'badge' && a.ref && a.destino) { actualizarLayout(intercambiarOrden(st.layout, a.ref, a.destino)); return; }
  if (a.modo === 'transformar' && a.ref?.tipo === 'globo') {
    actualizarLayout(reubicarGloboTrasEdicion(st.layout, a.ref.id));
    return;
  }
  if (a.modo === 'transformar' && a.ref?.tipo === 'vinieta') {
    actualizarLayout(reasignarGlobosAVinietas(st.layout, obtenerDireccionActual(), false));
  }
}

export function manejarMouseUpEditorVinietas(): boolean {
  if (!arrastre) return false;
  const a = arrastre;
  arrastre = null;
  finalizarArrastre(a);
  redibujar();
  return true;
}

/** Clic derecho sobre una caja: la elimina. Clic izquierdo: se consume para no iniciar lectura. */
export function manejarClickEditorVinietas(canvas: HTMLCanvasElement, e: MouseEvent, esContextual: boolean): boolean {
  if (!overlayEditorVisible()) return false;
  e.preventDefault(); e.stopPropagation();
  if (!esContextual) return true;
  const p = puntoNormalizado(canvas, e);
  const st = $editorVinietas.get();
  const hit = p ? hitTestEditor(st.layout, st.seleccion, p.x, p.y, p.radio, p.tol) : null;
  if (hit) actualizarLayout(eliminarElemento(st.layout, hit), null);
  return true;
}

function esCampoEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function manejarTeclaEditor(e: KeyboardEvent): void {
  if (!overlayEditorVisible() || esCampoEditable(e.target)) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); eliminarSeleccionEditor(); }
  else if (e.key === 'Escape') { e.preventDefault(); establecerHerramientaEditor('seleccionar'); patch({ seleccion: null }); redibujar(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void guardarLayoutEditor(); }
}

async function manejarCambioPagina(pagina: number): Promise<void> {
  const st = $editorVinietas.get();
  if (!st.activo || pagina === st.pagina) return;
  if (st.sucio) await guardarLayoutEditor({ recargarPagina: false });
  await cargarLayoutPagina(pagina);
}

function suscribirEstado(): void {
  desuscripciones.forEach((fn) => fn());
  desuscripciones = [
    $leyendo.listen(() => redibujar()),
    $secuenciaVinietas.listen(() => redibujar()),
    $paginaActual.listen((p) => { void manejarCambioPagina(p); }),
    $modoLectura.listen((modo) => { notificarModoLecturaEditor(modo); }),
  ];
  tecladoController?.abort();
  tecladoController = new AbortController();
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', manejarTeclaEditor, { signal: tecladoController.signal });
  }
}

function liberarSuscripciones(): void {
  desuscripciones.forEach((fn) => fn());
  desuscripciones = [];
  tecladoController?.abort();
  tecladoController = null;
}

function actualizarBotonToolbar(activo: boolean): void {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-editar-vinietas');
  if (!btn) return;
  btn.classList.toggle('activo', activo);
  btn.setAttribute('aria-pressed', String(activo));
}

export async function abrirEditorVinietas(): Promise<void> {
  const enComic = modoComicActivo || $modoLectura.get() === 'comic';
  if (!enComic) return;
  if ($editorVinietas.get().activo) {
    if (esTutorialActivoLegacy() && layoutDemoTutorialActual) {
      await cargarLayoutPagina($paginaActual.get());
    }
    return;
  }
  modoComicActivo = true;
  patch({ ...ESTADO_INICIAL, activo: true });
  actualizarBotonToolbar(true);
  suscribirEstado();
  await cargarLayoutPagina($paginaActual.get());
}

export async function recargarLayoutEditorSiSinOverride(): Promise<void> {
  const st = $editorVinietas.get();
  if (!st.activo || st.tieneOverride || st.sucio) return;
  await cargarLayoutPagina(st.pagina >= 0 ? st.pagina : $paginaActual.get());
}

export async function cerrarEditorVinietas(): Promise<void> {
  const st = $editorVinietas.get();
  if (!st.activo) return;
  if (st.sucio) await guardarLayoutEditor();
  arrastre = null;
  liberarSuscripciones();
  patch({ ...ESTADO_INICIAL });
  actualizarBotonToolbar(false);
  redibujar();
}

export function alternarEditorVinietas(): void {
  void ($editorVinietas.get().activo ? cerrarEditorVinietas() : abrirEditorVinietas());
}

/** Lo invoca el control de modo de lectura: el editor solo existe en modo cómic/manga. */
export function notificarModoLecturaEditor(modo: string): void {
  modoComicActivo = modo === 'comic';
  if (!modoComicActivo && $editorVinietas.get().activo) void cerrarEditorVinietas();
}
