import {
  aplicarAtajosAlNavegadorLegacy,
  leerMisAtajosLegacy,
  liraConfirmLegacy,
} from '../../core/runtime/configRuntime';
import {
  registrarCancelarCapturaAtajoLegacy,
  sincronizarMisAtajosLegacy,
  traducirTextoLegacy,
} from '../../core/runtime/uiRuntimeOps';
import type { AtajosMapa } from '../../types/bridge';
import {
  ATAJOS_DEFAULTS,
  ICONOS_ATAJOS_SVG,
  NOMBRES_ACCIONES_ATAJOS,
} from './configAtajosCatalogo';
import {
  $atajoEscuchando,
  $atajoPreviewTeclas,
  $atajos,
} from './configState';
import type { AccionAtajo } from './types';

let cancelarCapturaActiva: (() => void) | null = null;

function resolverEtiquetaTecla(key: string, fallback: string): string {
  const trad = traducirTextoLegacy(key, fallback);
  return trad && trad !== key ? trad : fallback;
}

export function formatearTecla(combo: string): string {
  if (!combo) return resolverEtiquetaTecla('key-unassigned', 'SIN ASIGNAR');
  return combo
    .toUpperCase()
    .replace('CONTROL', 'CTRL')
    .replace(' ', resolverEtiquetaTecla('key-space', 'ESPACIO'))
    .replace('ARROWUP', resolverEtiquetaTecla('key-up', 'ARRIBA'))
    .replace('ARROWDOWN', resolverEtiquetaTecla('key-down', 'ABAJO'))
    .replace('ARROWLEFT', resolverEtiquetaTecla('key-left', 'IZQ'))
    .replace('ARROWRIGHT', resolverEtiquetaTecla('key-right', 'DER'));
}

function obtenerNombreAccionAtajo(accion: string): string {
  const key = `atajo-${accion}`;
  const trad = traducirTextoLegacy(key, key);
  return trad !== key ? trad : NOMBRES_ACCIONES_ATAJOS[accion] || accion;
}

function obtenerMapaAtajosConsolidado(): AtajosMapa {
  return {
    ...ATAJOS_DEFAULTS,
    ...$atajos.get(),
    ...leerMisAtajosLegacy(),
  };
}

function crearFilaAtajoDOM(accion: string, combo: string): HTMLDivElement {
  const div = document.createElement('div');
  div.className = 'atajo-row';

  const izq = document.createElement('span');
  izq.style.cssText = 'display:flex; align-items:center; gap:8px;';
  const iconSvg = ICONOS_ATAJOS_SVG[accion];
  if (iconSvg) izq.innerHTML = iconSvg;

  const texto = document.createElement('span');
  texto.style.lineHeight = '1.2';
  texto.textContent = obtenerNombreAccionAtajo(accion);
  izq.appendChild(texto);

  const btn = document.createElement('button');
  btn.className = 'btn-binder';
  btn.dataset.accion = accion;
  btn.textContent = formatearTecla(combo);
  btn.addEventListener('click', () => activarEscucha(btn, accion));

  div.append(izq, btn);
  return div;
}

export function renderizarAtajos(): void {
  const mapa = obtenerMapaAtajosConsolidado();
  $atajos.set(mapa);
  sincronizarMisAtajosLegacy(mapa);

  if (typeof document === 'undefined') return;
  const lista = document.getElementById('listaAtajos');
  if (!lista || lista.dataset.v3Atajos === 'true') return;

  lista.replaceChildren();
  for (const [accion, combo] of Object.entries(mapa)) {
    lista.appendChild(crearFilaAtajoDOM(accion, combo));
  }
}

export function cancelarCapturaAtajo(): void {
  if (cancelarCapturaActiva) {
    cancelarCapturaActiva();
  }
}

function extraerModificadoresEvento(e: KeyboardEvent): string[] {
  const teclas: string[] = [];
  if (e.ctrlKey) teclas.push('control');
  if (e.altKey) teclas.push('alt');
  if (e.shiftKey) teclas.push('shift');
  return teclas;
}

function esTeclaModificadora(key: string): boolean {
  return key === 'Control' || key === 'Alt' || key === 'Shift' || key === 'Meta';
}

function persistirNuevoAtajo(
  accion: AccionAtajo,
  nuevoAtajo: string,
  boton: HTMLButtonElement | null,
  esV3: boolean
): void {
  const mapa = { ...obtenerMapaAtajosConsolidado(), [accion]: nuevoAtajo };
  $atajos.set(mapa);
  sincronizarMisAtajosLegacy(mapa);
  if (!esV3 && boton) {
    boton.textContent = formatearTecla(nuevoAtajo);
    boton.classList.remove('escuchando');
  }
  $atajoEscuchando.set(null);
  $atajoPreviewTeclas.set('');

  if (typeof window !== 'undefined') {
    const rpc = window.eel?.guardar_atajos_en_python;
    if (typeof rpc === 'function') {
      void rpc(mapa)();
    }
  }
  aplicarAtajosAlNavegadorLegacy();
}

function esClickEnMismoBotonAtajo(
  target: EventTarget | null,
  boton: HTMLButtonElement | null,
  accion: AccionAtajo
): boolean {
  if (boton && target === boton) return true;
  return (
    target instanceof Element &&
    Boolean(target.closest(`.btn-binder[data-accion="${accion}"]`))
  );
}

export function activarEscucha(
  boton: HTMLButtonElement | null,
  accion: AccionAtajo
): void {
  cancelarCapturaAtajo();

  const esV3 = !boton || Boolean(boton.closest('[data-v3-atajos="true"]'));
  const mapaActual = obtenerMapaAtajosConsolidado();
  const textoOriginal = formatearTecla(mapaActual[accion] ?? '');
  const txtPresiona = resolverEtiquetaTecla('key-press', 'Presiona teclas...');
  if (!esV3 && boton) {
    boton.textContent = txtPresiona;
    boton.classList.add('escuchando');
  }
  $atajoEscuchando.set(accion);
  $atajoPreviewTeclas.set(txtPresiona);

  let timerAux: ReturnType<typeof setTimeout> | null = null;

  const limpiar = (): void => {
    if (timerAux !== null) {
      clearTimeout(timerAux);
      timerAux = null;
    }
    document.removeEventListener('keydown', capturar, true);
    document.removeEventListener('mousedown', cancelarPorClick, true);
    window.removeEventListener('blur', cancelar);
    if (cancelarCapturaActiva === cancelar) cancelarCapturaActiva = null;
    registrarCancelarCapturaAtajoLegacy(null);
  };

  const cancelar = (): void => {
    limpiar();
    if (!esV3 && boton) {
      boton.textContent = textoOriginal;
      boton.classList.remove('escuchando');
    }
    $atajoEscuchando.set(null);
    $atajoPreviewTeclas.set('');
  };

  const cancelarPorClick = (ev: MouseEvent): void => {
    if (!esClickEnMismoBotonAtajo(ev.target, boton, accion)) {
      cancelar();
    }
  };

  const capturar = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      cancelar();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const teclas = extraerModificadoresEvento(e);

    if (esTeclaModificadora(e.key)) {
      const preview = teclas.length
        ? `${formatearTecla(teclas.join('+'))} + ...`
        : txtPresiona;
      $atajoPreviewTeclas.set(preview);
      if (!esV3 && boton) boton.textContent = preview;
      return;
    }

    teclas.push(e.key.toLowerCase());
    limpiar();
    persistirNuevoAtajo(accion, teclas.join('+'), boton, esV3);
  };

  cancelarCapturaActiva = cancelar;
  registrarCancelarCapturaAtajoLegacy(cancelar);
  document.addEventListener('keydown', capturar, true);
  timerAux = setTimeout(() => {
    timerAux = null;
    document.addEventListener('mousedown', cancelarPorClick, true);
    window.addEventListener('blur', cancelar);
  }, 0);
}

export function iniciarEscuchaAtajo(accion: AccionAtajo): void {
  activarEscucha(null, accion);
}

export async function restablecerAtajosBase(): Promise<boolean> {
  const confirmado = await liraConfirmLegacy(
    '¿Restablecer todos los Atajos de Teclado a los de fábrica?',
    'teclado'
  );
  if (!confirmado) return false;

  const defaults: AtajosMapa = { ...ATAJOS_DEFAULTS };
  if (typeof window !== 'undefined' && typeof window.eel?.guardar_atajos_en_python === 'function') {
    await window.eel.guardar_atajos_en_python(defaults)();
  }

  $atajos.set(defaults);
  sincronizarMisAtajosLegacy(defaults);
  aplicarAtajosAlNavegadorLegacy();
  renderizarAtajos();
  return true;
}
