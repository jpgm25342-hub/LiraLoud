import {
  actualizarListaVocesUILegacy,
  cambiarVozLiveLegacy,
  dispararPretraduccionEntornoLegacy,
  guardarTodosAjustesLegacy,
  leerVocesConmutacionPrivacidadLegacy,
  liraAlertLegacy,
  mostrarToastLiraLegacy,
} from '../../core/runtime/configRuntime';
import {
  sincronizarPrivacidadLegacy,
  sincronizarVozPrivacidadLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { $ajustes, $modoPrivacidad, guardarAjustesParciales } from '../../store';
import { cambiarProveedorIA } from '../liraAI';
import {
  $estadoRendimiento,
  $estadoTraduccion,
  asegurarAjustesHidratadosConfig,
  estaPrivacidadActivaConfig,
  normalizarTraduccionMotor,
} from './configState';

function sincronizarCheckPrivacidadDOM(valor: boolean): void {
  if (typeof document === 'undefined') return;
  const chk = document.getElementById('chk-modo-privacidad');
  if (chk instanceof HTMLInputElement && !chk.closest('[data-v3-tab]')) {
    chk.checked = valor;
  }
}

function forzarSelectOfflineLegacy(id: string): void {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLSelectElement) || el.closest('[data-v3-tab]')) return;
  if (el.value === 'online' || el.value === 'hibrido') el.value = 'offline';
}

function desmarcarPretraducirLegacy(id: string): void {
  const el = document.getElementById(id);
  if (el instanceof HTMLInputElement && !el.closest('[data-v3-tab]') && el.checked) {
    el.checked = false;
  }
}

function aplicarRestriccionesOfflineDOM(): void {
  if (typeof document === 'undefined') return;
  forzarSelectOfflineLegacy('sel-traduccion-motor');
  desmarcarPretraducirLegacy('chk-pretraducir-paginas');
  const selIa = document.getElementById('sel-ia-proveedor');
  if (selIa instanceof HTMLSelectElement && selIa.value !== 'ollama') {
    selIa.value = 'ollama';
  }
}

function aplicarRestriccionesOfflineUI(): void {
  $estadoTraduccion.set({ ...$estadoTraduccion.get(), motor: 'offline' });
  $estadoRendimiento.set({ ...$estadoRendimiento.get(), pretraducirPaginas: false });
  $ajustes.setKey('traduccion_motor', 'offline');
  $ajustes.setKey('pretraducir_paginas', false);
  aplicarRestriccionesOfflineDOM();
  actualizarVisibilidadPrecargaHojas();
  cambiarProveedorIA('ollama', false);
}

function conmutarVozLiveALocalSegura(): void {
  const res = leerVocesConmutacionPrivacidadLegacy();
  if (!res) return;

  res.sel.value = res.optLocal.value;
  if (typeof document !== 'undefined') {
    const inp = document.getElementById('busqueda-voz-live');
    if (inp instanceof HTMLInputElement) {
      const txt = res.optLocal.text;
      inp.value = txt ? txt.replace(/^⭐\s*/, '') : res.optLocal.value;
    }
  }
  sincronizarVozPrivacidadLegacy(res.optLocal.value);
  cambiarVozLiveLegacy();
}

function notificarPrivacidadBackend(valor: boolean): void {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.establecer_modo_privacidad;
  if (typeof rpc !== 'function') return;
  try {
    const promesa = rpc(valor)();
    if (promesa && typeof promesa.catch === 'function') {
      void promesa.catch(() => {});
    }
  } catch {
    // Silencioso si el backend aún no está listo
  }
}

export function actualizarVisibilidadPrecargaHojas(): void {
  if (typeof document === 'undefined') return;
  const chk = document.getElementById('chk-pretraducir-paginas');
  const activo =
    chk instanceof HTMLInputElement && !chk.closest('[data-v3-tab]')
      ? chk.checked
      : $estadoRendimiento.get().pretraducirPaginas;
  const prev = $estadoRendimiento.get();
  if (prev.pretraducirPaginas !== activo) {
    $estadoRendimiento.set({ ...prev, pretraducirPaginas: activo });
  }

  const panel = document.getElementById('panel-precarga-hojas');
  if (panel && !panel.closest('[data-v3-tab]')) {
    panel.style.display = activo ? 'block' : 'none';
  }
}

export function toggleModoPrivacidad(activo: boolean): boolean {
  const valor = Boolean(activo);
  $modoPrivacidad.set(valor);
  $ajustes.setKey('modo_privacidad', valor);
  sincronizarPrivacidadLegacy(valor);
  sincronizarCheckPrivacidadDOM(valor);

  if (valor) {
    aplicarRestriccionesOfflineUI();
  }

  notificarPrivacidadBackend(valor);
  actualizarListaVocesUILegacy();

  if (valor) {
    conmutarVozLiveALocalSegura();
  }

  return valor;
}

export function actualizarModoPrivacidadConfig(activo: boolean): boolean {
  const valor = toggleModoPrivacidad(activo);
  const patch: Record<string, unknown> = { modo_privacidad: valor };
  if (valor) {
    patch.traduccion_motor = 'offline';
    patch.pretraducir_paginas = false;
  }
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales(patch);
  })();
  return valor;
}

export function notificarBloqueoPrivacidad(accion: string): void {
  const textoMsg = `Actualmente te encuentras usando el modo privacidad. Desactiva el modo en Ajustes > Avanzado para utilizar funciones en línea (${accion}).`;
  if (!mostrarToastLiraLegacy(textoMsg, 'advertencia')) {
    void liraAlertLegacy(textoMsg, 'advertencia');
  }
}

export function validarCambioMotorTraduccion(selectEl: HTMLSelectElement): boolean {
  if (
    estaPrivacidadActivaConfig() &&
    (selectEl.value === 'online' || selectEl.value === 'hibrido')
  ) {
    selectEl.value = 'offline';
    $estadoTraduccion.set({ ...$estadoTraduccion.get(), motor: 'offline' });
    notificarBloqueoPrivacidad('traducción en línea');
    return false;
  }
  const motor = normalizarTraduccionMotor(selectEl.value);
  $estadoTraduccion.set({ ...$estadoTraduccion.get(), motor });
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ traduccion_motor: motor });
  })();
  guardarTodosAjustesLegacy(false);
  return true;
}

export function validarPretraduccionRed(checkboxEl: HTMLInputElement): boolean {
  if (estaPrivacidadActivaConfig() && checkboxEl.checked) {
    checkboxEl.checked = false;
    $estadoRendimiento.set({ ...$estadoRendimiento.get(), pretraducirPaginas: false });
    actualizarVisibilidadPrecargaHojas();
    notificarBloqueoPrivacidad('pre-traducción en segundo plano');
    return false;
  }
  const activo = Boolean(checkboxEl.checked);
  $estadoRendimiento.set({ ...$estadoRendimiento.get(), pretraducirPaginas: activo });
  actualizarVisibilidadPrecargaHojas();
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ pretraducir_paginas: activo });
  })();
  dispararPretraduccionEntornoLegacy();
  return true;
}
