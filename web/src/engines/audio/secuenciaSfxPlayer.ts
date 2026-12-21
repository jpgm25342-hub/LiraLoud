import { obtenerAudioSfxComicBridge } from '../../core/webviewBridge';
import type { AudioSfxVinieta } from '../../types/bridge';

const cacheDataUrls = new Map<string, string>();
const audiosActivos = new Set<HTMLAudioElement>();
const resolversActivos = new Set<() => void>();
let sfxToken = 0;

function clampVolumen(v: number | undefined): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return 0.7;
  return Math.max(0, Math.min(1, v));
}

export function detenerAudioSfxActivo(): void {
  sfxToken += 1;
  for (const el of audiosActivos) {
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // noop
    }
  }
  audiosActivos.clear();
  for (const resolve of resolversActivos) resolve();
  resolversActivos.clear();
}

export function pausarAudioSfxActivo(): void {
  for (const el of audiosActivos) {
    try {
      el.pause();
    } catch {
      // noop
    }
  }
}

export function reanudarAudioSfxActivo(): void {
  for (const el of audiosActivos) {
    void el.play().catch(() => undefined);
  }
}

async function resolverDataUrlSfx(archivo: string): Promise<string | null> {
  const cached = cacheDataUrls.get(archivo);
  if (cached) return cached;
  const res = await obtenerAudioSfxComicBridge(archivo);
  if (!res?.ok || !res.data_url) return null;
  cacheDataUrls.set(archivo, res.data_url);
  return res.data_url;
}

async function reproducirUnoYEsperar(sfx: AudioSfxVinieta, token: number): Promise<void> {
  if (!sfx.archivo || typeof Audio === 'undefined' || token !== sfxToken) return;
  const dataUrl = await resolverDataUrlSfx(sfx.archivo);
  if (!dataUrl || token !== sfxToken) return;

  await new Promise<void>((resolve) => {
    const el = new Audio(dataUrl);
    el.volume = clampVolumen(sfx.volumen);
    const finalizar = () => {
      audiosActivos.delete(el);
      resolversActivos.delete(finalizar);
      resolve();
    };
    el.onended = finalizar;
    el.onerror = finalizar;
    audiosActivos.add(el);
    resolversActivos.add(finalizar);
    void el.play().catch(() => finalizar());
  });
}

/** Reproduce todos los efectos de un mismo paso al mismo tiempo y espera a que terminen todos. */
export async function reproducirGrupoSfxYEsperar(audios: readonly AudioSfxVinieta[]): Promise<void> {
  if (!audios.length) return;
  const token = sfxToken;
  await Promise.all(audios.map((sfx) => reproducirUnoYEsperar(sfx, token)));
}

/** Reproduce un efecto individual de prueba (deteniendo cualquier prueba previa). */
export async function reproducirAudioSfxVinieta(sfx: AudioSfxVinieta | null | undefined): Promise<void> {
  detenerAudioSfxActivo();
  if (!sfx?.archivo) return;
  await reproducirUnoYEsperar(sfx, sfxToken);
}
