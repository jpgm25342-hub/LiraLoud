import {
  actualizarFiltrosSnapshotLegacy,
  dibujarLegacy,
  liraConfirmLegacy,
  sincronizarInputsAudioToolbarLegacy,
  sincronizarVolumenLegacy,
  toggleOpcionesSegmentacionLegacy,
} from '../../core/runtime/configRuntime';
import {
  establecerIdiomaDictadoLegacy,
  establecerPerfilEqPiperLegacy,
} from '../../core/runtime/uiRuntimeOps';
import { guardarAjustesParciales } from '../../store';
import type { AjustesLectura } from '../../types/bridge';
import { $estadoAudio, asegurarAjustesHidratadosConfig } from './configState';
import type { EstadoAudioTabConfig } from './types';

type BandaEqCampo = 'eqGraves' | 'eqMedios' | 'eqAgudos' | 'eqCorte';

interface MetaBandaEq {
  clave: keyof AjustesLectura;
  min: number;
  max: number;
  def: number;
}

const METAS_BANDA_EQ: Readonly<Record<BandaEqCampo, MetaBandaEq>> = {
  eqGraves: { clave: 'eq_piper_graves', min: -12, max: 12, def: 0 },
  eqMedios: { clave: 'eq_piper_medios', min: -12, max: 12, def: 0 },
  eqAgudos: { clave: 'eq_piper_agudos', min: -12, max: 12, def: 0 },
  eqCorte: { clave: 'eq_piper_corte', min: 3000, max: 14000, def: 8000 },
};

function clampearNum(val: unknown, min: number, max: number, def: number): number {
  const num = Number(val);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : def;
}

function clampearEntero(val: unknown, min: number, max: number, def: number): number {
  return Math.round(clampearNum(val, min, max, def));
}

function leerTextoNoVacio(val: unknown, def: string): string {
  return typeof val === 'string' && val.trim() ? val : def;
}

function leerBool(val: unknown, def: boolean): boolean {
  return typeof val === 'boolean' ? val : def;
}

async function persistirParcialAudio(patch: Partial<AjustesLectura>): Promise<void> {
  await asegurarAjustesHidratadosConfig();
  await guardarAjustesParciales(patch);
}

function sincronizarEspejosSegmentacionMain(estado: EstadoAudioTabConfig): void {
  if (typeof document === 'undefined') return;
  const rngMain = document.getElementById('rng-sensibilidad-salto-main');
  if (rngMain instanceof HTMLInputElement) rngMain.value = String(estado.sensibilidadSalto);
  const lblMain = document.getElementById('lbl-sensibilidad-main');
  if (lblMain && !lblMain.closest('[data-v3-tab]')) {
    lblMain.textContent = String(estado.sensibilidadSalto);
  }
  const chkMain = document.getElementById('chk-detectar-sangria-main');
  if (chkMain instanceof HTMLInputElement) chkMain.checked = estado.detectarSangria;
}

export function actualizarVisibilidadEqPiperPersonalizado(): void {
  if (typeof document === 'undefined') return;
  const panel = document.getElementById('panel-eq-piper-personalizado');
  if (!panel || panel.closest('[data-v3-tab]')) return;
  const sel = document.getElementById('sel-eq-piper-perfil');
  const perfil = sel instanceof HTMLSelectElement ? sel.value : $estadoAudio.get().eqPiperPerfil;
  panel.style.display = perfil === 'personalizado' ? 'block' : 'none';
}

export function sincronizarAudioTabDesdeAjustes(ajustes: AjustesLectura): void {
  const siguiente: EstadoAudioTabConfig = {
    volumen: clampearEntero(ajustes.volumen, 0, 100, 100),
    eqPiperPerfil: leerTextoNoVacio(ajustes.perfil_eq_piper, 'estudio'),
    eqGraves: clampearNum(ajustes.eq_piper_graves, -12, 12, 0),
    eqMedios: clampearNum(ajustes.eq_piper_medios, -12, 12, 0),
    eqAgudos: clampearNum(ajustes.eq_piper_agudos, -12, 12, 0),
    eqCorte: clampearNum(ajustes.eq_piper_corte, 3000, 14000, 8000),
    idiomaDictado: leerTextoNoVacio(ajustes.idioma_dictado, 'auto'),
    usarBloques: leerBool(ajustes.usarBloquesNativos, true),
    sensibilidadSalto: clampearNum(ajustes.sensibilidadSalto, 0.1, 3.0, 0.5),
    detectarSangria: leerBool(ajustes.detectarSangria, true),
  };
  $estadoAudio.set(siguiente);
  establecerPerfilEqPiperLegacy(siguiente.eqPiperPerfil);
  establecerIdiomaDictadoLegacy(siguiente.idiomaDictado);
  sincronizarEspejosSegmentacionMain(siguiente);
}

export function actualizarVolumenConfig(valor: number | string, persistir = false): number {
  const num = clampearEntero(valor, 0, 100, 100);
  $estadoAudio.set({ ...$estadoAudio.get(), volumen: num });
  sincronizarVolumenLegacy(num);
  if (persistir) {
    void persistirParcialAudio({ volumen: num }).then(() => dibujarLegacy());
  }
  return num;
}

export function actualizarEqPiperPerfil(perfil: string): void {
  const limpio = perfil || 'estudio';
  $estadoAudio.set({ ...$estadoAudio.get(), eqPiperPerfil: limpio });
  establecerPerfilEqPiperLegacy(limpio);
  actualizarVisibilidadEqPiperPersonalizado();
  void persistirParcialAudio({ perfil_eq_piper: limpio });
}

export function actualizarEqPiperBanda(
  campo: BandaEqCampo,
  valor: number,
  persistir: boolean
): void {
  const meta = METAS_BANDA_EQ[campo];
  const clamped = clampearNum(valor, meta.min, meta.max, meta.def);
  $estadoAudio.set({ ...$estadoAudio.get(), [campo]: clamped });
  if (persistir) {
    void persistirParcialAudio({ [meta.clave]: clamped } as Partial<AjustesLectura>);
  }
}

export function actualizarIdiomaDictadoConfig(idioma: string): void {
  const limpio = idioma || 'auto';
  $estadoAudio.set({ ...$estadoAudio.get(), idiomaDictado: limpio });
  establecerIdiomaDictadoLegacy(limpio);
  void persistirParcialAudio({ idioma_dictado: limpio });
}

export function actualizarSegmentacionConfig(
  parcial: Partial<Pick<EstadoAudioTabConfig, 'usarBloques' | 'sensibilidadSalto' | 'detectarSangria'>>,
  persistir = true
): void {
  const prev = $estadoAudio.get();
  const siguiente: EstadoAudioTabConfig = {
    ...prev,
    usarBloques: parcial.usarBloques ?? prev.usarBloques,
    sensibilidadSalto: clampearNum(parcial.sensibilidadSalto ?? prev.sensibilidadSalto, 0.1, 3.0, 0.5),
    detectarSangria: parcial.detectarSangria ?? prev.detectarSangria,
  };
  $estadoAudio.set(siguiente);
  sincronizarEspejosSegmentacionMain(siguiente);

  if (parcial.usarBloques !== undefined) {
    toggleOpcionesSegmentacionLegacy();
  }
  if (!persistir) return;

  void (async () => {
    await persistirParcialAudio({
      usarBloquesNativos: siguiente.usarBloques,
      sensibilidadSalto: siguiente.sensibilidadSalto,
      detectarSangria: siguiente.detectarSangria,
    });
    await actualizarFiltrosSnapshotLegacy(true);
  })();
}

export async function restablecerAudioBase(): Promise<boolean> {
  const confirmado = await liraConfirmLegacy(
    '¿Restablecer solo Velocidad, Tono y Pausas?',
    'audio'
  );
  if (!confirmado) return false;

  await persistirParcialAudio({
    velocidad: 1.0,
    tono: 1.0,
    pausa: 300,
    volumen: 100,
  });

  $estadoAudio.set({ ...$estadoAudio.get(), volumen: 100 });
  sincronizarVolumenLegacy(100);
  sincronizarInputsAudioToolbarLegacy(1.0, 1.0, 300);
  return true;
}
