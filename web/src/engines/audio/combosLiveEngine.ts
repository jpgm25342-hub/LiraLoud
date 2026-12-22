import { invocarServicioApp } from '../../core/appServices';
import { getRuntimeField } from '../../store';
import { actualizarListaVocesUI } from './gestorVocesEngine';
import {
  coincideOpcionCombo,
  resolverCodigoIdiomaLive,
  type OpcionesFiltrarCombo,
  type SeleccionComboDetalle,
} from './vocesPure';

const COMBOS_CIERRE_AUTO: ReadonlyArray<{ sel: string; inp: string }> = [
  { sel: 'filtro-idioma', inp: 'busqueda-idioma-live' }, { sel: 'selector-voz-live', inp: 'busqueda-voz-live' },
  { sel: 'modal-filtro-idioma', inp: 'busqueda-idioma-mp3' }, { sel: 'modal-voz', inp: 'busqueda-voz-mp3' },
  { sel: 'select-idioma-teatro', inp: 'busqueda-idioma-teatro' }, { sel: 'select-voz-teatro', inp: 'busqueda-voz-teatro' },
];

let listenerMouseDownActivo = false;

export function guardarPreferenciaIdioma(nombre: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('idioma_preferido_lira', nombre);
  }
}

function sincronizarSelectFiltroIdioma(inputStr: string): HTMLSelectElement | null {
  const selFiltro = document.getElementById('filtro-idioma');
  if (!(selFiltro instanceof HTMLSelectElement)) return null;
  if (selFiltro.options.length > 0 && inputStr) {
    const optMatch = Array.from(selFiltro.options).find(
      (o) =>
        o.text.toLowerCase() === inputStr ||
        o.value.toLowerCase() === inputStr ||
        (o.dataset.aliases?.split(/\s+/).includes(inputStr) ?? false)
    );
    if (optMatch) selFiltro.value = optMatch.value;
  }
  return selFiltro;
}

function obtenerSpeechSynthesis(): SpeechSynthesis | undefined {
  const synth = getRuntimeField<SpeechSynthesis>('synth');
  if (synth) return synth;
  if (typeof window !== 'undefined' && window.speechSynthesis) return window.speechSynthesis;
  return typeof speechSynthesis !== 'undefined' ? speechSynthesis : undefined;
}

export async function filtrarVocesPorIdiomaLive(): Promise<void> {
  if (typeof document === 'undefined') return;
  const inp = document.getElementById('busqueda-idioma-live');
  const inputStr = inp instanceof HTMLInputElement ? inp.value.toLowerCase().trim() : '';
  const selFiltro = sincronizarSelectFiltroIdioma(inputStr);
  const codigo = resolverCodigoIdiomaLive(inputStr, selFiltro ? selFiltro.value : inputStr);
  const selVoz = document.getElementById('selector-voz-live');
  if (!(selVoz instanceof HTMLSelectElement)) return;

  const voces = obtenerSpeechSynthesis()?.getVoices() ?? [];
  const opciones: HTMLOptionElement[] = [];
  for (const v of voces) {
    if (v.lang.toLowerCase().startsWith(codigo) || v.name.toLowerCase().includes(codigo)) {
      const opt = document.createElement('option');
      opt.value = v.name;
      opt.textContent = `[Edge] ${v.name}`;
      opciones.push(opt);
    }
  }
  selVoz.replaceChildren(...opciones);
  actualizarListaVocesUI();
}

export function abrirComboSelect(selectId: string): void {
  if (typeof document === 'undefined') return;
  const sel = document.getElementById(selectId);
  if (!(sel instanceof HTMLSelectElement)) return;
  for (const opt of Array.from(sel.options)) opt.style.display = 'block';
  sel.style.display = 'block';
}

function actualizarVisibilidadOpcion(opt: HTMLOptionElement, query: string, incluirAliases: boolean): boolean {
  const coincide = !opt.disabled && coincideOpcionCombo(opt.text, opt.value, opt.dataset.aliases ?? '', query, incluirAliases);
  opt.style.display = coincide ? 'block' : 'none';
  return coincide;
}

export function filtrarComboSelect(selectId: string, inputId: string, opts: OpcionesFiltrarCombo = {}): HTMLOptionElement[] {
  if (typeof document === 'undefined') return [];
  const { incluirAliases = false, autoseleccionarUnico = false } = opts;
  const inp = document.getElementById(inputId);
  const sel = document.getElementById(selectId);
  if (!(sel instanceof HTMLSelectElement) || !(inp instanceof HTMLInputElement)) return [];
  sel.style.display = 'block';
  const visibles = Array.from(sel.options).filter((opt) => actualizarVisibilidadOpcion(opt, inp.value, incluirAliases));
  if (autoseleccionarUnico && visibles.length === 1) sel.value = visibles[0].value;
  return visibles;
}

export function seleccionarComboSelect(
  selectId: string,
  inputId: string,
  onSeleccion?: (detalle: SeleccionComboDetalle) => void
): HTMLOptionElement | null {
  if (typeof document === 'undefined') return null;
  const sel = document.getElementById(selectId);
  const inp = document.getElementById(inputId);
  if (!(sel instanceof HTMLSelectElement) || !(inp instanceof HTMLInputElement)) return null;
  if (sel.selectedIndex === -1) return null;
  const opt = sel.options[sel.selectedIndex];
  if (!opt || opt.disabled) return null;

  const valorNuevo = opt.text;
  const yaTeniaMismoTexto = inp.value === valorNuevo;
  sel.style.display = 'none';
  inp.value = valorNuevo;
  onSeleccion?.({ sel, inp, opt, valorNuevo, yaTeniaMismoTexto });
  return opt;
}

export function abrirComboLive(tipo: string): void {
  abrirComboSelect(tipo === 'idioma' ? 'filtro-idioma' : 'selector-voz-live');
}

export function filtrarComboLive(tipo: string): void {
  const selectId = tipo === 'idioma' ? 'filtro-idioma' : 'selector-voz-live';
  filtrarComboSelect(selectId, `busqueda-${tipo}-live`, {
    incluirAliases: true,
    autoseleccionarUnico: true,
  });
  if (tipo === 'idioma') void filtrarVocesPorIdiomaLive();
}

export function seleccionarComboLive(tipo: string): void {
  const selectId = tipo === 'idioma' ? 'filtro-idioma' : 'selector-voz-live';
  seleccionarComboSelect(selectId, `busqueda-${tipo}-live`, ({ sel, opt, valorNuevo, yaTeniaMismoTexto }) => {
    if (!yaTeniaMismoTexto) {
      if (tipo === 'idioma') {
        sel.value = opt.value;
        void filtrarVocesPorIdiomaLive();
        invocarServicioApp('guardarTodosAjustes');
      } else {
        invocarServicioApp('cambiarVozLive');
      }
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('lira:combo-live-seleccionado', {
          detail: { tipo, valor: opt.value, texto: valorNuevo },
        })
      );
    }
  });
}

function cerrarComboSiClicExterno(combo: { sel: string; inp: string }, target: Element): void {
  const elSel = document.getElementById(combo.sel);
  if (!elSel || elSel.style.display !== 'block') return;
  if (!target.closest(`#${combo.sel}`) && !target.closest(`#${combo.inp}`) && !target.closest('option')) {
    elSel.style.display = 'none';
  }
}

function onDocumentMouseDown(e: MouseEvent): void {
  const target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  for (const combo of COMBOS_CIERRE_AUTO) {
    cerrarComboSiClicExterno(combo, target);
  }
}

export function inicializarCombosLive(): void {
  if (listenerMouseDownActivo || typeof document === 'undefined') return;
  listenerMouseDownActivo = true;
  document.addEventListener('mousedown', onDocumentMouseDown);
}

export function destruirCombosLive(): void {
  if (!listenerMouseDownActivo || typeof document === 'undefined') return;
  document.removeEventListener('mousedown', onDocumentMouseDown);
  listenerMouseDownActivo = false;
}
