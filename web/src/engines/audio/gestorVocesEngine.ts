import { invocarServicioApp } from '../../core/appServices';
import { poblarSelectIdiomas } from '../../core/estadoCatalogos';
import {
  sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { notificarLimiteRamPrecarga, estaPrecargaRamHabilitada } from '../../core/bootstrap/bootstrapRamNotice';
import { getEelBridge } from '../../core/webviewBridge';
import { $ajustes, $modoPrivacidad, getRuntimeField } from '../../store';
import {
  esVozOnlineRestringida, recolectarVocesDisponiblesPure, vozCoincideConIdioma,
  type OpcionesPoblarVocesSimples, type VozDisponible, type VozPythonItem, type VozSistemaItem,
} from './vocesPure';

let selectorVozLiveVinculado = false;
let selectorVozBoundEl: HTMLSelectElement | null = null;
let componentesListenerActivo = false;
let idiomaListenerActivo = false;
function getSelectEl(id: string): HTMLSelectElement | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById(id);
  return el instanceof HTMLSelectElement ? el : null;
}
function leerListaRuntime<T>(key: string): T[] {
  const lista = getRuntimeField<T[]>(key);
  return Array.isArray(lista) ? lista : [];
}
function leerTextoRuntime(key: string): string {
  const val = getRuntimeField<string>(key);
  return typeof val === 'string' ? val : '';
}
function obtenerSpeechSynthesis(): SpeechSynthesis | undefined {
  const synth = getRuntimeField<SpeechSynthesis>('synth');
  if (synth) return synth;
  if (typeof window !== 'undefined' && window.speechSynthesis) return window.speechSynthesis;
  return typeof speechSynthesis !== 'undefined' ? speechSynthesis : undefined;
}
export function esModoPrivacidadEstrictaActivo(): boolean {
  const chk = typeof document !== 'undefined' ? document.getElementById('chk-modo-privacidad') : null;
  const modoPriv = $modoPrivacidad.get() || getRuntimeField<boolean>('modoPrivacidadEstricta') === true;
  return modoPriv || (chk instanceof HTMLInputElement && chk.checked === true);
}
export function recolectarVocesDisponibles(langFilter = 'es'): VozDisponible[] {
  return recolectarVocesDisponiblesPure(
    leerListaRuntime<VozPythonItem>('vocesPython'),
    leerListaRuntime<VozSistemaItem>('vocesSistema'),
    langFilter,
    esModoPrivacidadEstrictaActivo()
  );
}
export function clonarOpcionesSelect(origen: HTMLSelectElement, destino: HTMLSelectElement): void {
  destino.replaceChildren(...Array.from(origen.options).map((o) => o.cloneNode(true)));
}

export function poblarSelectVocesSimples(
  selVoz: HTMLSelectElement | null, todasLasVoces: readonly VozDisponible[], opts: OpcionesPoblarVocesSimples = {}
): void {
  if (!selVoz || typeof document === 'undefined') return;
  const { inputBusquedaId = null } = opts;
  selVoz.replaceChildren(...todasLasVoces.map((voz) => {
    const opt = document.createElement('option');
    opt.value = voz.id; opt.textContent = voz.nombre; opt.setAttribute('data-origen', voz.origen);
    return opt;
  }));
  if (selVoz.options.length === 0) return;
  selVoz.selectedIndex = 0;
  if (inputBusquedaId) {
    const inp = document.getElementById(inputBusquedaId);
    if (inp instanceof HTMLInputElement) inp.value = selVoz.options[0].text;
  }
}

export function cargarVocesSistema(): void {
  const synth = obtenerSpeechSynthesis();
  if (!synth) return;
  const voces = synth.getVoices();
  sincronizarEstadoEngine({ vocesSistema: voces });
  if (voces.length === 0) { setTimeout(cargarVocesSistema, 500); return; }
  const selIdioma = getSelectEl('filtro-idioma');
  if (!selIdioma) return;
  const valorPrevio = selIdioma.value;
  selIdioma.replaceChildren();
  poblarSelectIdiomas(selIdioma);
  if (valorPrevio) selIdioma.value = valorPrevio;
  const selModal = getSelectEl('modal-filtro-idioma');
  if (selModal) clonarOpcionesSelect(selIdioma, selModal);
  filtrarVocesPorIdioma();
}

export function filtrarVocesPorIdioma(): void {
  const elFiltro = getSelectEl('filtro-idioma');
  const selVoz = getSelectEl('selector-voz-live');
  if (!elFiltro || !selVoz) return;
  const vocesSis = leerListaRuntime<VozSistemaItem>('vocesSistema');
  const coincidentes = vocesSis.filter((v) => (v.lang ?? '').startsWith(elFiltro.value));
  const filtradas = coincidentes.length > 0 ? coincidentes : vocesSis;
  selVoz.replaceChildren(...filtradas.map((v) => {
    const nombre = v.name ?? '';
    const opt = document.createElement('option');
    opt.value = nombre; opt.setAttribute('data-name', nombre); opt.textContent = nombre;
    return opt;
  }));
  actualizarListaVocesUI();
}

function animarBotonPulso(id: string, conTransicion = false): void {
  const btn = document.getElementById(id);
  if (!btn) return;
  if (conTransicion) btn.style.transition = 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  btn.style.transform = 'scale(1.5)';
  setTimeout(() => { btn.style.transform = 'scale(1)'; }, 200);
}

export async function togglePinVoz(): Promise<void> {
  const sel = getSelectEl('selector-voz-live');
  if (!sel || !sel.value) return;
  const favs = [...leerListaRuntime<string>('vocesFavoritas')];
  const index = favs.indexOf(sel.value);
  if (index === -1) favs.push(sel.value); else favs.splice(index, 1);
  sincronizarEstadoEngine({ vocesFavoritas: favs });
  actualizarListaVocesUI();
  animarBotonPulso('btn-pin-voz', true);
  const eel = getEelBridge();
  const chkPrecarga = typeof document !== 'undefined'
    ? (document.getElementById('chk-precarga-ram') as HTMLInputElement | null)
    : null;
  const precargaActiva = estaPrecargaRamHabilitada(
    chkPrecarga ? chkPrecarga.checked : null,
    $ajustes.get().precargaRAM
  );
  if (precargaActiva && typeof eel?.gestionar_ram_favoritos === 'function') {
    void eel.gestionar_ram_favoritos(favs)()
      .then((res) => notificarLimiteRamPrecarga(res))
      .catch(() => { /* silencioso */ });
  }
  if (typeof eel?.guardar_lista_favoritos === 'function') await eel.guardar_lista_favoritos(favs)();
}

export async function fijarVozPredeterminada(): Promise<void> {
  const sel = getSelectEl('selector-voz-live');
  if (!sel || !sel.value) return;
  const nueva = leerTextoRuntime('vozPredeterminada') === sel.value ? '' : sel.value;
  sincronizarEstadoEngine({ vozPredeterminada: nueva });
  const guardarDefault = getEelBridge()?.guardar_voz_default;
  if (typeof guardarDefault === 'function') await guardarDefault(nueva)();
  invocarServicioApp('actualizarBotonCorazon');
  animarBotonPulso('btn-default-voz');
}

function crearOpcionVoz(voz: VozDisponible, favorita: boolean): HTMLOptionElement {
  const opt = document.createElement('option');
  opt.value = voz.id; opt.setAttribute('data-origen', voz.origen);
  opt.textContent = favorita ? `⭐ ${voz.nombre.replace(/^⭐\s*/, '')}` : voz.nombre;
  if (favorita) opt.setAttribute('data-favorita', 'true');
  return opt;
}
function renderizarOpcionesVocesConFavoritos(sel: HTMLSelectElement, todas: readonly VozDisponible[], favs: readonly string[]): void {
  const opciones: HTMLOptionElement[] = [];
  for (const favId of favs) { const voz = todas.find((v) => v.id === favId); if (voz) opciones.push(crearOpcionVoz(voz, true)); }
  if (favs.length > 0 && todas.length > favs.length) {
    const sep = document.createElement('option'); sep.disabled = true; sep.textContent = '──────────'; opciones.push(sep);
  }
  for (const voz of todas) if (!favs.includes(voz.id)) opciones.push(crearOpcionVoz(voz, false));
  sel.replaceChildren(...opciones);
}
function aplicarVozActivaYBuscador(vozId: string, textoOpt: string): void {
  sincronizarEstadoEngine({ vozIntencionUsuario: vozId, vozPredeterminada: vozId });
  const inp = document.getElementById('busqueda-voz-live');
  if (inp instanceof HTMLInputElement && textoOpt) inp.value = textoOpt.replace(/^⭐\s*/, '').trim();
}
function sincronizarSelectModalConLive(sel: HTMLSelectElement, valorActual: string, existe: boolean): void {
  const selModal = getSelectEl('modal-voz');
  if (!selModal) return;
  const valorModal = selModal.value;
  clonarOpcionesSelect(sel, selModal);
  const existeModal = Array.from(selModal.options).some((o) => o.value === valorModal);
  if (existeModal) selModal.value = valorModal;
  else if (existe) selModal.value = valorActual;
  else if (selModal.options.length > 0 && !selModal.options[0].disabled) selModal.selectedIndex = 0;
}

export function actualizarBotonEstrella(): void {
  const sel = getSelectEl('selector-voz-live');
  const btn = typeof document !== 'undefined' ? document.getElementById('btn-pin-voz') : null;
  if (!sel || !btn || sel.selectedIndex === -1) return;
  const esFav = leerListaRuntime<string>('vocesFavoritas').includes(sel.value);
  btn.textContent = esFav ? '★' : '☆'; btn.style.color = esFav ? 'var(--ui-star)' : 'var(--ui-border-strong)';
}

function aplicarSeleccionListaVoces(sel: HTMLSelectElement, valorActual: string): boolean {
  const bloqueada = esModoPrivacidadEstrictaActivo() && esVozOnlineRestringida(valorActual);
  const existe = Array.from(sel.options).some((o) => o.value === valorActual) && !bloqueada;
  if (existe) { sel.value = valorActual; sincronizarEstadoEngine({ vozIntencionUsuario: valorActual }); }
  else if (sel.options.length > 0 && !sel.options[0].disabled) { sel.selectedIndex = 0; aplicarVozActivaYBuscador(sel.options[0].value, sel.options[0].text); }
  return existe;
}

export function actualizarListaVocesUI(): void {
  const sel = getSelectEl('selector-voz-live');
  if (!sel) return;
  const valorActual = sel.value || leerTextoRuntime('vozPredeterminada');
  const langFilter = getSelectEl('filtro-idioma')?.value || 'es';
  renderizarOpcionesVocesConFavoritos(sel, recolectarVocesDisponibles(langFilter), leerListaRuntime<string>('vocesFavoritas'));
  const existe = aplicarSeleccionListaVoces(sel, valorActual);
  sincronizarSelectModalConLive(sel, valorActual, existe);
  actualizarBotonEstrella();
}

function sincronizarFiltroIdiomaUI(langRaw: string): void {
  const elFiltro = getSelectEl('filtro-idioma');
  if (!elFiltro) return;
  const optFiltro = Array.from(elFiltro.options).find((o) => o.value.toLowerCase().slice(0, 2) === langRaw);
  const targetVal = optFiltro ? optFiltro.value : '';
  if (elFiltro.value !== targetVal) elFiltro.value = targetVal;
  const elModalFiltro = getSelectEl('modal-filtro-idioma');
  if (elModalFiltro) elModalFiltro.value = targetVal;
  const inp = document.getElementById('busqueda-idioma-live');
  if (inp instanceof HTMLInputElement) inp.value = optFiltro ? optFiltro.text.trim() : '';
  actualizarListaVocesUI();
}

function buscarMejorVozParaIdioma(sel: HTMLSelectElement, langRaw: string, modoPriv: boolean): HTMLOptionElement | null {
  const opciones = Array.from(sel.options).filter((o) => !o.disabled && vozCoincideConIdioma(o.value, langRaw));
  if (!modoPriv) {
    const matchEdge = opciones.find((o) => !o.value.toLowerCase().startsWith('local-') && !o.value.toLowerCase().endsWith('.onnx'));
    if (matchEdge) return matchEdge;
  }
  return opciones[0] ?? null;
}

function aplicarCambioVozPorIdioma(sel: HTMLSelectElement, langRaw: string, modoPriv: boolean): boolean {
  const matchOpt = buscarMejorVozParaIdioma(sel, langRaw, modoPriv);
  if (!matchOpt) return false;
  sel.value = matchOpt.value; aplicarVozActivaYBuscador(matchOpt.value, matchOpt.text);
  const selModal = getSelectEl('modal-voz');
  if (selModal && Array.from(selModal.options).some((o) => o.value === matchOpt.value)) selModal.value = matchOpt.value;
  invocarServicioApp('cambiarVozLive');
  return true;
}

function requiereActualizarVozPorIdioma(selValue: string, langRaw: string, modoPriv: boolean): boolean {
  const forzarZh = langRaw === 'zh' && selValue.toLowerCase().startsWith('local-') && !modoPriv;
  return !vozCoincideConIdioma(selValue, langRaw) || forzarZh;
}

export function sincronizarVozConIdiomaUI(langOverride: string | null = null): boolean {
  const langRaw = (langOverride || leerTextoRuntime('currentLanguage') || 'es').toLowerCase().trim().slice(0, 2);
  if (!langRaw) return false;
  sincronizarFiltroIdiomaUI(langRaw);
  const sel = getSelectEl('selector-voz-live');
  if (!sel) return false;
  const modoPriv = esModoPrivacidadEstrictaActivo();
  if (requiereActualizarVozPorIdioma(sel.value, langRaw, modoPriv) && !aplicarCambioVozPorIdioma(sel, langRaw, modoPriv)) return false;
  const optSel = sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex] : null;
  if (optSel) aplicarVozActivaYBuscador(sel.value, optSel.text);
  return true;
}

const onSelectorVozChange = (): void => { invocarServicioApp('cambiarVozLive'); };
const onComponentesCargados = (): void => { componentesListenerActivo = false; vincularSelectorVozLive(); };
const onIdiomaCambiado = (ev: Event): void => { const l = (ev as CustomEvent<{ idioma?: string }>).detail?.idioma; if (l) sincronizarVozConIdiomaUI(l); };
function vincularSelectorVozLive(): void {
  if (selectorVozLiveVinculado) return;
  const sel = getSelectEl('selector-voz-live');
  if (!sel) return;
  selectorVozLiveVinculado = true; selectorVozBoundEl = sel;
  sel.addEventListener('change', onSelectorVozChange);
}
export function inicializarGestorVoces(): void {
  vincularSelectorVozLive();
  if (typeof window === 'undefined') return;
  if (!selectorVozLiveVinculado && !componentesListenerActivo) { componentesListenerActivo = true; window.addEventListener('lira:componentes-cargados', onComponentesCargados, { once: true }); }
  if (!idiomaListenerActivo) { idiomaListenerActivo = true; window.addEventListener('lira:idioma-cambiado', onIdiomaCambiado); }
}
export function destruirGestorVoces(): void {
  if (selectorVozBoundEl) { selectorVozBoundEl.removeEventListener('change', onSelectorVozChange); selectorVozBoundEl = null; }
  selectorVozLiveVinculado = false;
  if (typeof window === 'undefined') return;
  if (componentesListenerActivo) { window.removeEventListener('lira:componentes-cargados', onComponentesCargados); componentesListenerActivo = false; }
  if (idiomaListenerActivo) { window.removeEventListener('lira:idioma-cambiado', onIdiomaCambiado); idiomaListenerActivo = false; }
}
