import {
  cargarYRenderizarClonesPocketUILegacy,
  cargarYRenderizarMezclasKokoroUILegacy,
  guardarTodosAjustesLegacy,
  guardarTodosAjustesRamLegacy,
  leerMisAtajosLegacy,
  obtenerIdiomaActualLegacy,
  toggleIdiomaDropLegacy,
} from '../../core/runtime/configRuntime';
import {
  sincronizarMisAtajosLegacy,
  sincronizarPrecargaHojasLegacy,
  sincronizarPrivacidadLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { $ajustes, $modoPrivacidad, guardarAjustesParciales } from '../../store';
import type { AjustesLectura, AtajosMapa } from '../../types/bridge';
import { ATAJOS_DEFAULTS } from './configAtajosCatalogo';
import { cancelarCapturaAtajo, renderizarAtajos } from './configAtajosStore';
import { actualizarVisibilidadPrecargaHojas } from './configPrivacidadStore';
import {
  $atajos,
  $configAbierto,
  $estadoRendimiento,
  $idiomaUI,
  $tabConfigActivo,
  asegurarAjustesHidratadosConfig,
  normalizarIdiomaUICodigo,
  normalizarTabConfig,
} from './configState';
import type { TabConfigId } from './types';

let listenerIdiomaRegistrado = false;

function resolverBotonTabDOM(event: Event | null, tab: TabConfigId): HTMLElement | null {
  if (event?.currentTarget instanceof HTMLElement) {
    return event.currentTarget;
  }
  if (typeof document === 'undefined') return null;
  if (tab === 'tab-idioma') {
    const btnIdioma = document.getElementById('tab-idioma-btn');
    if (btnIdioma) return btnIdioma;
  }
  return document.querySelector(
    `#modalConfig .tab-btn[data-tab-target="${tab}"], #modalConfig .tab-btn[onclick*="'${tab}'"]`
  );
}

function clampearPrecargaHojas(valor: number | string): number {
  const num =
    typeof valor === 'number' ? valor : Number.parseInt(String(valor), 10);
  return Number.isFinite(num) ? Math.max(0, Math.min(5, Math.trunc(num))) : 2;
}

export function abrirConfiguracion(): void {
  renderizarAtajos();
  actualizarVisibilidadPrecargaHojas();
  if (typeof document !== 'undefined') {
    document.body.classList.add('modal-config-abierto');
    const modal = document.getElementById('modalConfig');
    if (modal) modal.style.display = 'flex';
  }
  $configAbierto.set(true);
}

export function cerrarConfiguracion(): void {
  cancelarCapturaAtajo();
  if (typeof document !== 'undefined') {
    document.body.classList.remove('modal-config-abierto');
    const modal = document.getElementById('modalConfig');
    if (modal) modal.style.display = 'none';
  }
  $configAbierto.set(false);
  guardarTodosAjustesLegacy(false);
}

function aplicarTabConfigLegacyDOM(event: Event | null, tab: TabConfigId): void {
  document.querySelectorAll('#modalConfig .tab-content').forEach((el) => {
    if (el instanceof HTMLElement) el.style.display = 'none';
  });
  document.querySelectorAll('#modalConfig .tab-btn').forEach((el) => {
    el.classList.remove('active');
  });

  const panel = document.getElementById(tab);
  if (panel) panel.style.display = 'block';
  const btn = resolverBotonTabDOM(event, tab);
  if (btn) btn.classList.add('active');
}

export function cambiarTabConfig(event: Event | null, tabId: string): void {
  const tab = normalizarTabConfig(tabId);
  $tabConfigActivo.set(tab);

  if (typeof document !== 'undefined') {
    const modal = document.getElementById('modalConfig');
    if (modal && modal.dataset.v3Modal !== 'true') {
      aplicarTabConfigLegacyDOM(event, tab);
    }
  }

  if (tab === 'tab-karaoke') {
    cargarYRenderizarMezclasKokoroUILegacy();
    cargarYRenderizarClonesPocketUILegacy();
  }
}

export function abrirConfiguracionEnTab(tabId: string): void {
  abrirConfiguracion();
  cambiarTabConfig(null, tabId);
}

export function establecerPrecargaHojas(valor: number | string): number {
  const parsed =
    typeof valor === 'number' ? valor : Number.parseInt(String(valor), 10);
  const clamped = Number.isFinite(parsed)
    ? Math.max(0, Math.min(5, Math.trunc(parsed)))
    : 0;

  $estadoRendimiento.set({
    ...$estadoRendimiento.get(),
    precargaHojas: clamped,
  });
  sincronizarPrecargaHojasLegacy(clamped);

  if (typeof document !== 'undefined') {
    const input = document.getElementById('num-precarga-hojas');
    if (input instanceof HTMLInputElement && !input.closest('[data-v3-tab]')) {
      input.value = String(clamped);
    }
  }

  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ precarga_hojas: clamped });
  })();

  return clamped;
}

type CampoToggleRendimiento = 'altoRendimiento' | 'bufferExtendido' | 'precargaRAM';

const CAMPO_RENDIMIENTO_A_AJUSTE: Readonly<Record<CampoToggleRendimiento, keyof AjustesLectura>> = {
  altoRendimiento: 'alto_rendimiento',
  bufferExtendido: 'buffer_extendido',
  precargaRAM: 'precargaRAM',
};

export function actualizarToggleRendimiento(
  campo: CampoToggleRendimiento,
  activo: boolean
): boolean {
  const flag = Boolean(activo);
  $estadoRendimiento.set({ ...$estadoRendimiento.get(), [campo]: flag });
  const clave = CAMPO_RENDIMIENTO_A_AJUSTE[campo];
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ [clave]: flag } as Partial<AjustesLectura>);
    if (campo === 'precargaRAM' && flag) {
      guardarTodosAjustesRamLegacy();
    }
  })();
  return flag;
}

export function cambiarIdiomaUI(codigo: string): void {
  toggleIdiomaDropLegacy(codigo);
  const actual = obtenerIdiomaActualLegacy() || codigo;
  const normalizado = normalizarIdiomaUICodigo(actual);
  $idiomaUI.set(normalizado);
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ idioma_ui: normalizado });
  })();
}

async function hidratarAtajosIniciales(): Promise<void> {
  let base: AtajosMapa = leerMisAtajosLegacy();
  if (
    Object.keys(base).length === 0 &&
    typeof window !== 'undefined' &&
    typeof window.eel?.cargar_atajos_desde_python === 'function'
  ) {
    try {
      const remotos = await window.eel.cargar_atajos_desde_python()();
      if (remotos && typeof remotos === 'object') {
        base = remotos;
      }
    } catch {
      base = {};
    }
  }

  const combinado: AtajosMapa = { ...ATAJOS_DEFAULTS, ...base };
  $atajos.set(combinado);
  sincronizarMisAtajosLegacy(combinado);
}

function registrarListenerIdiomaUnico(): void {
  if (listenerIdiomaRegistrado || typeof window === 'undefined') return;
  listenerIdiomaRegistrado = true;
  window.addEventListener('lira:idioma-cambiado', (ev: Event) => {
    const detalle = (ev as CustomEvent<{ idioma?: string }>).detail?.idioma;
    const codigo = detalle || obtenerIdiomaActualLegacy();
    $idiomaUI.set(normalizarIdiomaUICodigo(codigo));
  });
}

export function sincronizarRendimientoDesdeAjustes(ajustes: AjustesLectura): void {
  const priv = Boolean(ajustes.modo_privacidad);
  const precarga =
    typeof ajustes.precarga_hojas === 'number'
      ? clampearPrecargaHojas(ajustes.precarga_hojas)
      : 2;
  const pretraducir = priv
    ? false
    : typeof ajustes.pretraducir_paginas === 'boolean'
      ? ajustes.pretraducir_paginas
      : true;

  $estadoRendimiento.set({
    altoRendimiento: Boolean(ajustes.alto_rendimiento),
    bufferExtendido: Boolean(ajustes.buffer_extendido),
    precargaRAM: Boolean(ajustes.precargaRAM),
    pretraducirPaginas: pretraducir,
    precargaHojas: precarga,
  });
  sincronizarPrecargaHojasLegacy(precarga);
}

export async function sincronizarAjustesConfigIniciales(): Promise<void> {
  await asegurarAjustesHidratadosConfig();
  const ajustes = $ajustes.get();

  const priv = Boolean(ajustes.modo_privacidad);
  $modoPrivacidad.set(priv);
  sincronizarPrivacidadLegacy(priv);

  const idiomaRaw =
    typeof ajustes.idioma_ui === 'string' && ajustes.idioma_ui
      ? ajustes.idioma_ui
      : obtenerIdiomaActualLegacy();
  $idiomaUI.set(normalizarIdiomaUICodigo(idiomaRaw));

  sincronizarRendimientoDesdeAjustes(ajustes);
  await hidratarAtajosIniciales();
  registrarListenerIdiomaUnico();
}
