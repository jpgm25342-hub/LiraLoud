import {
  abrirBuscadorHerramientasLegacy, abrirDocumentoDesdeRutaHerramientasLegacy, detenerLecturaHerramientasLegacy,
  guardarEstadoPaginaActualHerramientasLegacy, leerRutaPDFActualLegacy, liraAlertHerramientasLegacy,
  obtenerEelHerramientasLegacy,
} from '../../compat/herramientasLegacyHelpers';
import { obtenerIconoDialogoSVG } from '../../core/dialogos';
import type { RpcStatusResponse } from '../../types/bridge';

let timerBienvenida: ReturnType<typeof setTimeout> | null = null;
let timerFocusSubmodal: ReturnType<typeof setTimeout> | null = null;
let capturaEnCurso = false;
let backdropListenerActivo = false;

export function _destruirBienvenida(): void {
  if (typeof document === 'undefined') return;
  const bienvenida = document.getElementById('lira-bienvenida');
  if (!bienvenida) return;
  if (timerBienvenida !== null) { clearTimeout(timerBienvenida); timerBienvenida = null; }
  bienvenida.style.transition = 'opacity 0.25s ease';
  bienvenida.style.opacity = '0';
  timerBienvenida = setTimeout(() => { timerBienvenida = null; bienvenida.style.display = 'none'; }, 260);
}

export function _mostrarBienvenida(): void {
  if (typeof document === 'undefined') return;
  const bienvenida = document.getElementById('lira-bienvenida');
  if (!bienvenida) return;
  if (timerBienvenida !== null) { clearTimeout(timerBienvenida); timerBienvenida = null; }
  bienvenida.style.display = 'flex';
  void bienvenida.offsetWidth;
  bienvenida.style.transition = 'opacity 0.25s ease';
  bienvenida.style.opacity = '1';
}

function cerrarConEscape(e: KeyboardEvent): void { if (e.key === 'Escape') cerrarLanzador(); }
function manejarClickBackdrop(e: MouseEvent): void {
  const overlay = document.getElementById('lira-lanzador-overlay');
  if (e.target === overlay) cerrarLanzador();
}

export function mostrarVistaGrid(): void {
  if (typeof document === 'undefined') return;
  document.getElementById('lanzador-vista-grid')?.style.setProperty('display', 'block');
  document.getElementById('lira-url-submodal')?.classList.remove('activo');
  document.getElementById('lira-texto-submodal')?.classList.remove('activo');
}

function mostrarSubmodal(id: string): void {
  document.getElementById('lanzador-vista-grid')?.style.setProperty('display', 'none');
  document.getElementById(id)?.classList.add('activo');
}

function setEstado(idEstado: string, msg: string, esError = false, icono: string | null = null): void {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(idEstado);
  if (!el) return;
  if (!msg) { el.replaceChildren(); el.classList.toggle('error', false); return; }
  if (icono) {
    const row = document.createElement('span'); row.className = 'lanzador-estado-row';
    const frag = document.createRange().createContextualFragment(obtenerIconoDialogoSVG(icono, 'lanzador-estado-svg'));
    const txt = document.createElement('span'); txt.textContent = msg;
    row.append(frag, txt); el.replaceChildren(row);
  } else { el.textContent = msg; }
  el.classList.toggle('error', esError);
}

function setBotonesBloqueados(ids: ReadonlyArray<string>, bloqueado: boolean): void {
  if (typeof document === 'undefined') return;
  for (const id of ids) {
    const btn = document.getElementById(id);
    if (btn instanceof HTMLButtonElement) btn.disabled = bloqueado;
  }
}

function mostrarSpinnerBoton(btnEl: HTMLElement | null, texto: string): void {
  if (!btnEl) return;
  const spinner = document.createElement('span');
  spinner.className = 'lanzador-spinner';
  btnEl.replaceChildren(spinner, document.createTextNode(` ${texto}`));
}

function restaurarBotonLanzador(idBtn: string, texto: string): void {
  const btnEl = document.getElementById(idBtn);
  if (btnEl) btnEl.textContent = texto;
  setBotonesBloqueados([idBtn], false);
}

function limpiarValorInput(id: string): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.value = '';
}

function leerValorInputTrim(id: string): string {
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value.trim() : '';
}

export function abrirLanzador(): void {
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('lira-lanzador-overlay');
  if (!overlay) return;
  mostrarVistaGrid();
  overlay.classList.add('activo');
  document.addEventListener('keydown', cerrarConEscape, { once: true });
}

export function cerrarLanzador(): void {
  if (typeof document === 'undefined') return;
  document.getElementById('lira-lanzador-overlay')?.classList.remove('activo');
  document.removeEventListener('keydown', cerrarConEscape);
  limpiarValorInput('lira-url-input'); limpiarValorInput('lira-texto-input');
  setEstado('lira-url-estado', ''); setEstado('lira-texto-estado', '');
  if (!leerRutaPDFActualLegacy()) _mostrarBienvenida();
}

export async function lanzarAbrirPDF(): Promise<void> {
  detenerLecturaHerramientasLegacy();
  if (leerRutaPDFActualLegacy()) guardarEstadoPaginaActualHerramientasLegacy();
  if (await abrirBuscadorHerramientasLegacy()) { _destruirBienvenida(); cerrarLanzador(); }
}

function abrirSubmodalLanzador(submodalId: string, focusInputId: string): void {
  if (typeof document === 'undefined') return;
  const overlay = document.getElementById('lira-lanzador-overlay');
  if (overlay && !overlay.classList.contains('activo')) {
    overlay.classList.add('activo');
    document.addEventListener('keydown', cerrarConEscape, { once: true });
  }
  mostrarSubmodal(submodalId);
  if (timerFocusSubmodal !== null) clearTimeout(timerFocusSubmodal);
  timerFocusSubmodal = setTimeout(() => {
    timerFocusSubmodal = null;
    const input = document.getElementById(focusInputId);
    if (input instanceof HTMLElement) input.focus();
  }, 80);
}

export function lanzarAbrirURL(): void { abrirSubmodalLanzador('lira-url-submodal', 'lira-url-input'); }
export function lanzarAbrirTexto(): void { abrirSubmodalLanzador('lira-texto-submodal', 'lira-texto-input'); }

async function abrirDocumentoImportado(ruta: string, tipoDocumento: string): Promise<void> {
  _destruirBienvenida();
  cerrarLanzador();
  detenerLecturaHerramientasLegacy();
  if (leerRutaPDFActualLegacy()) guardarEstadoPaginaActualHerramientasLegacy();
  await abrirDocumentoDesdeRutaHerramientasLegacy(ruta, true, false, { tipoDocumento });
}

export async function ejecutarImportarURL(): Promise<void> {
  if (typeof document === 'undefined') return;
  const url = leerValorInputTrim('lira-url-input');
  if (!url) { setEstado('lira-url-estado', 'Escribe o pega una URL primero.', true); return; }
  const eel = obtenerEelHerramientasLegacy(); if (!eel) return;
  mostrarSpinnerBoton(document.getElementById('btn-ejecutar-url'), 'Extrayendo...');
  setBotonesBloqueados(['btn-ejecutar-url'], true);
  setEstado('lira-url-estado', 'Conectando con el sitio web...');
  try {
    const resultado = await eel.importar_url_como_pdf(url)();
    restaurarBotonLanzador('btn-ejecutar-url', 'Leer página');
    if (resultado?.ok && resultado.ruta) {
      setEstado('lira-url-estado', 'PDF generado. Cargando...', false, 'exito');
      await abrirDocumentoImportado(resultado.ruta, 'web');
    } else setEstado('lira-url-estado', resultado?.error || 'Error desconocido al procesar la URL.', true, 'error');
  } catch (e) {
    setEstado('lira-url-estado', `Error de comunicacion: ${String(e)}`, true, 'error');
    restaurarBotonLanzador('btn-ejecutar-url', 'Leer página');
  }
}

export async function ejecutarImportarTexto(): Promise<void> {
  if (typeof document === 'undefined') return;
  const texto = leerValorInputTrim('lira-texto-input');
  if (!texto) { setEstado('lira-texto-estado', 'El campo de texto esta vacio.', true); return; }
  const eel = obtenerEelHerramientasLegacy(); if (!eel) return;
  mostrarSpinnerBoton(document.getElementById('btn-ejecutar-texto'), 'Generando PDF...');
  setBotonesBloqueados(['btn-ejecutar-texto'], true);
  setEstado('lira-texto-estado', 'Convirtiendo texto a PDF...');
  try {
    const resultado = await eel.importar_texto_como_pdf(texto)();
    if (resultado?.ok && resultado.ruta) {
      setEstado('lira-texto-estado', 'Listo. Cargando...', false, 'exito');
      await abrirDocumentoImportado(resultado.ruta, 'texto_escrito');
    } else setEstado('lira-texto-estado', resultado?.error || 'Error generando PDF.', true, 'error');
  } catch (e) { setEstado('lira-texto-estado', `Error: ${String(e)}`, true, 'error'); }
  finally { restaurarBotonLanzador('btn-ejecutar-texto', 'Leer texto'); }
}

function restaurarVistaSiSinDocumento(estabaBienvenidaVisible: boolean): void {
  if (leerRutaPDFActualLegacy()) return;
  if (estabaBienvenidaVisible) _mostrarBienvenida(); else abrirLanzador();
}

async function procesarResultadoCaptura(resultado: RpcStatusResponse | undefined, estabaBienvenidaVisible: boolean): Promise<void> {
  const ruta = typeof resultado?.ruta === 'string' ? resultado.ruta : '';
  if (!resultado?.ok || !ruta) { restaurarVistaSiSinDocumento(estabaBienvenidaVisible); return; }
  _destruirBienvenida();
  if (leerRutaPDFActualLegacy()) guardarEstadoPaginaActualHerramientasLegacy();
  await abrirDocumentoDesdeRutaHerramientasLegacy(ruta, true, true);
  if (leerRutaPDFActualLegacy() !== ruta) restaurarVistaSiSinDocumento(estabaBienvenidaVisible);
}

export async function lanzarCaptura(): Promise<void> {
  if (capturaEnCurso || typeof document === 'undefined') return;
  const eel = obtenerEelHerramientasLegacy();
  if (!eel) return;
  capturaEnCurso = true;
  const estabaBienvenidaVisible = document.getElementById('lira-bienvenida')?.style.display !== 'none';
  cerrarLanzador();
  try {
    const resultado = await eel.iniciar_captura_pantalla()();
    await procesarResultadoCaptura(resultado, estabaBienvenidaVisible);
  } catch {
    if (!leerRutaPDFActualLegacy()) _mostrarBienvenida();
    liraAlertHerramientasLegacy('Error al iniciar la herramienta de captura.', 'error');
  } finally {
    capturaEnCurso = false;
  }
}

export function inicializarWebReader(): void {
  if (typeof document === 'undefined' || backdropListenerActivo) return;
  document.addEventListener('click', manejarClickBackdrop);
  backdropListenerActivo = true;
}

export function destruirWebReader(): void {
  if (typeof document !== 'undefined') {
    if (backdropListenerActivo) { document.removeEventListener('click', manejarClickBackdrop); backdropListenerActivo = false; }
    document.removeEventListener('keydown', cerrarConEscape);
  }
  if (timerBienvenida !== null) { clearTimeout(timerBienvenida); timerBienvenida = null; }
  if (timerFocusSubmodal !== null) { clearTimeout(timerFocusSubmodal); timerFocusSubmodal = null; }
  capturaEnCurso = false;
}
