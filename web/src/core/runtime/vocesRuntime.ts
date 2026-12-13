import { crearVistaRuntime } from './runtimeProxy';
import type { OpcionesPoblarSelectIdiomas } from '../../core/types';
import type { VozPythonItem, VozSistemaItem } from '../../engines/audio/vocesPure';
import { $modoPrivacidad } from '../../store';
import type { EelBridge } from '../../types/bridge';

interface VocesLegacyWindowView {
  vocesPython?: VozPythonItem[];
  vocesSistema?: VozSistemaItem[];
  vocesFavoritas?: string[];
  vozPredeterminada?: string;
  vozIntencionUsuario?: string;
  modoPrivacidadEstricta?: boolean;
  currentLanguage?: string;
  synth?: SpeechSynthesis;
  speechSynthesis?: SpeechSynthesis;
  eel?: Partial<EelBridge>;
  poblarSelectIdiomas?: (sel: HTMLSelectElement, opts?: OpcionesPoblarSelectIdiomas) => void;
  cambiarVozLive?: () => void;
  actualizarBotonCorazon?: () => void;
  guardarTodosAjustes?: () => void;
}

const runtimeView = crearVistaRuntime<VocesLegacyWindowView>();
function getWin(): VocesLegacyWindowView | null {
  return runtimeView;
}

export function leerVocesPythonLegacy(): VozPythonItem[] {
  const lista = getWin()?.vocesPython;
  return Array.isArray(lista) ? lista : [];
}

export function leerVocesSistemaLegacy(): VozSistemaItem[] {
  const lista = getWin()?.vocesSistema;
  return Array.isArray(lista) ? lista : [];
}

export function leerVocesFavoritasLegacy(): string[] {
  const lista = getWin()?.vocesFavoritas;
  return Array.isArray(lista) ? lista : [];
}

export function leerVozPredeterminadaLegacy(): string {
  const val = getWin()?.vozPredeterminada;
  return typeof val === 'string' ? val : '';
}

export function leerVozIntencionUsuarioLegacy(): string {
  const val = getWin()?.vozIntencionUsuario;
  return typeof val === 'string' ? val : '';
}

export function leerModoPrivacidadEstrictaLegacy(): boolean {
  return $modoPrivacidad.get() || getWin()?.modoPrivacidadEstricta === true;
}

export function leerCurrentLanguageLegacy(): string {
  const lang = getWin()?.currentLanguage;
  return typeof lang === 'string' ? lang : '';
}

export function leerSynthLegacy(): SpeechSynthesis | undefined {
  const w = getWin();
  if (w?.synth) return w.synth;
  if (w?.speechSynthesis) return w.speechSynthesis;
  return typeof speechSynthesis !== 'undefined' ? speechSynthesis : undefined;
}

export function poblarSelectIdiomasLegacyVoces(
  sel: HTMLSelectElement,
  opts?: OpcionesPoblarSelectIdiomas
): void {
  const fn = getWin()?.poblarSelectIdiomas;
  if (typeof fn === 'function') fn(sel, opts);
}

export function invocarCambiarVozLiveLegacy(): void {
  const fn = getWin()?.cambiarVozLive;
  if (typeof fn === 'function') fn();
}

export function invocarActualizarBotonCorazonLegacy(): void {
  const fn = getWin()?.actualizarBotonCorazon;
  if (typeof fn === 'function') fn();
}

export function invocarGuardarTodosAjustesLegacy(): void {
  const fn = getWin()?.guardarTodosAjustes;
  if (typeof fn === 'function') fn();
}

export async function invocarEelVocesFavoritasLegacy(favs: string[]): Promise<void> {
  const eel = getWin()?.eel;
  if (!eel) return;
  if (typeof eel.gestionar_ram_favoritos === 'function') {
    void eel.gestionar_ram_favoritos(favs)();
  }
  if (typeof eel.guardar_lista_favoritos === 'function') {
    await eel.guardar_lista_favoritos(favs)();
  }
}

export async function invocarEelGuardarVozDefaultLegacy(vozId: string): Promise<void> {
  const fn = getWin()?.eel?.guardar_voz_default;
  if (typeof fn === 'function') {
    await fn(vozId)();
  }
}
