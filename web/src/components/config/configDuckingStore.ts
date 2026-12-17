import { guardarAjustesParciales } from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { $estadoDucking, asegurarAjustesHidratadosConfig } from './configState';

function clampearDucking(val: number | string, def = 0): number {
  const num = Number.parseInt(String(val), 10);
  if (!Number.isFinite(num)) return def;
  return Math.max(0, Math.min(100, num));
}

function notificarDuckingBackend(active: boolean, nivel: number): void {
  if (typeof window === 'undefined') return;
  const rpc = window.eel?.set_persistent_duck;
  if (typeof rpc !== 'function') return;
  try {
    const res = rpc(active, nivel)();
    if (res && typeof res.catch === 'function') {
      void res.catch(() => {});
    }
  } catch {
    // Silencioso si el backend aún no está listo
  }
}

function sincronizarControlesNivelDOM(numVal: number): void {
  if (typeof document === 'undefined') return;
  const txt = `${numVal}%`;
  const valStr = String(numVal);

  const rngPrincipal = document.getElementById('rng-ducking-nivel');
  if (rngPrincipal instanceof HTMLInputElement && !rngPrincipal.closest('[data-v3-tab]')) {
    rngPrincipal.value = valStr;
  }
  const lblPrincipal = document.getElementById('lbl-ducking-nivel');
  if (lblPrincipal && !lblPrincipal.closest('[data-v3-tab]')) {
    lblPrincipal.textContent = txt;
  }

  const rngFlotante = document.getElementById('rng-ducking-flotante');
  if (rngFlotante instanceof HTMLInputElement) rngFlotante.value = valStr;
  const lblFlotante = document.getElementById('lbl-ducking-flotante-nivel');
  if (lblFlotante) lblFlotante.textContent = txt;
}

function leerEstadoDuckingDOM(): { isActive: boolean; numVal: number } {
  const prev = $estadoDucking.get();
  if (typeof document === 'undefined') {
    return { isActive: prev.activo, numVal: prev.nivel };
  }
  const chk = document.getElementById('chk-ducking-volumen');
  const rng = document.getElementById('rng-ducking-nivel');
  const isActive =
    chk instanceof HTMLInputElement && !chk.closest('[data-v3-tab]')
      ? chk.checked
      : prev.activo;
  const numVal =
    rng instanceof HTMLInputElement && !rng.closest('[data-v3-tab]')
      ? clampearDucking(rng.value, 20)
      : prev.nivel;
  return { isActive, numVal };
}

function aplicarVisibilidadOndasDucking(
  oBaja: HTMLElement,
  oMedia: HTMLElement,
  oAlta: HTMLElement,
  oMute: HTMLElement,
  num: number
): void {
  const enSilencio = num === 0;
  oMute.style.display = enSilencio ? 'block' : 'none';
  oBaja.style.display = !enSilencio && num > 0 ? 'block' : 'none';
  oMedia.style.display = !enSilencio && num > 33 ? 'block' : 'none';
  oAlta.style.display = !enSilencio && num > 66 ? 'block' : 'none';
}

export function actualizarIconoDuckingDinamico(val: number | string): void {
  if (typeof document === 'undefined') return;
  const oBaja = document.getElementById('ducking-onda-baja');
  const oMedia = document.getElementById('ducking-onda-media');
  const oAlta = document.getElementById('ducking-onda-alta');
  const oMute = document.getElementById('ducking-icono-mute');
  if (!oBaja || !oMedia || !oAlta || !oMute) return;

  const num = clampearDucking(val, 0);
  const contenedor = document.getElementById('contenedor-icono-ducking-flotante');
  if (contenedor instanceof HTMLElement) {
    contenedor.style.color = num === 0 ? 'var(--ui-accent-warm)' : 'var(--ui-ink-muted)';
  }
  aplicarVisibilidadOndasDucking(
    oBaja as unknown as HTMLElement,
    oMedia as unknown as HTMLElement,
    oAlta as unknown as HTMLElement,
    oMute as unknown as HTMLElement,
    num
  );
}

export function sincronizarDuckingNivel(valor: number | string): number {
  const numVal = clampearDucking(valor, 0);
  sincronizarControlesNivelDOM(numVal);
  actualizarIconoDuckingDinamico(numVal);

  const { isActive } = leerEstadoDuckingDOM();
  $estadoDucking.set({
    ...$estadoDucking.get(),
    activo: isActive,
    nivel: numVal,
  });

  notificarDuckingBackend(isActive, numVal);

  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({
      ducking_nivel: numVal,
      ducking_volumen: isActive,
    });
  })();

  return numVal;
}

export function aplicarVisibilidadDucking(): boolean {
  const { isActive, numVal } = leerEstadoDuckingDOM();

  if (typeof document !== 'undefined') {
    const panelFlotante = document.getElementById('panel-ducking-flotante');
    if (panelFlotante instanceof HTMLElement) {
      panelFlotante.style.display = isActive ? 'flex' : 'none';
    }
    if (isActive) {
      actualizarIconoDuckingDinamico(numVal);
    }
  }

  $estadoDucking.set({
    ...$estadoDucking.get(),
    activo: isActive,
    nivel: numVal,
  });

  notificarDuckingBackend(isActive, numVal);
  return isActive;
}

export function togglePausaSistema(activo: boolean): boolean {
  const flag = Boolean(activo);
  $estadoDucking.set({ ...$estadoDucking.get(), pausaSistema: flag });
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ pausa_sistema: flag });
  })();
  return flag;
}

export function toggleDuckingVolumen(activo: boolean): boolean {
  const flag = Boolean(activo);
  $estadoDucking.set({ ...$estadoDucking.get(), activo: flag });
  aplicarVisibilidadDucking();
  void (async () => {
    await asegurarAjustesHidratadosConfig();
    await guardarAjustesParciales({ ducking_volumen: flag });
  })();
  return flag;
}

export function sincronizarDuckingDesdeAjustes(ajustes: AjustesLectura): void {
  const pausaSistema = Boolean(ajustes.pausa_sistema);
  const activo = Boolean(ajustes.ducking_volumen);
  const nivel = clampearDucking(ajustes.ducking_nivel ?? 20, 20);

  if (typeof document !== 'undefined') {
    const chkPausa = document.getElementById('chk-pausa-sistema');
    if (chkPausa instanceof HTMLInputElement) chkPausa.checked = pausaSistema;
    const chkDuck = document.getElementById('chk-ducking-volumen');
    if (chkDuck instanceof HTMLInputElement) chkDuck.checked = activo;
  }

  sincronizarControlesNivelDOM(nivel);
  $estadoDucking.set({ pausaSistema, activo, nivel });
  aplicarVisibilidadDucking();
}
