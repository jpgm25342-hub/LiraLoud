import type {
  EstadoAlineacionKaraoke,
  LimitesHornoProactivo,
  PalabraKaraokeVisual,
  PartituraPalabra,
} from './types';

const REGEX_NO_ALFANUM_UNICODE = /[^\p{L}\p{N}\p{M}]+/gu;
const REGEX_CJK = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/;

export function crearEstadoAlineacionKaraoke(): EstadoAlineacionKaraoke {
  return { cursorIdx: 0, charOffset: 0, lastPIdx: -1, cachedResult: null };
}

export function normUnicodeKaraoke(t: string): string {
  return String(t || '').toLowerCase().replace(REGEX_NO_ALFANUM_UNICODE, '');
}

function construirResultadoCjk(
  bloque: PalabraKaraokeVisual,
  blockNormLen: number,
  pos: number,
  endPos: number
): PalabraKaraokeVisual {
  if (blockNormLen <= endPos - pos) return bloque;
  return {
    ...bloque,
    _cjkSlice: {
      startFrac: pos / blockNormLen,
      endFrac: Math.min(1, endPos / blockNormLen),
    },
  };
}

export function buscarPalabraKaraokeCJK(
  tokNorm: string,
  listaPalabras: PalabraKaraokeVisual[],
  st: EstadoAlineacionKaraoke
): PalabraKaraokeVisual | null {
  const startIdx = Math.max(0, Math.min(st.cursorIdx, listaPalabras.length - 1));
  const maxLook = Math.min(listaPalabras.length - 1, startIdx + 3);
  for (let i = startIdx; i <= maxLook; i++) {
    const bloque = listaPalabras[i];
    const blockNorm = normUnicodeKaraoke(bloque?.texto || '');
    if (!blockNorm) continue;
    const pos = blockNorm.indexOf(tokNorm, i === startIdx ? st.charOffset : 0);
    if (pos === -1) continue;
    const endPos = pos + tokNorm.length;
    st.cursorIdx = endPos >= blockNorm.length ? i + 1 : i;
    st.charOffset = endPos >= blockNorm.length ? 0 : endPos;
    return construirResultadoCjk(bloque, blockNorm.length, pos, endPos);
  }
  return null;
}

export function buscarPalabraKaraokeLatina(
  tokNorm: string,
  listaPalabras: PalabraKaraokeVisual[],
  st: EstadoAlineacionKaraoke
): PalabraKaraokeVisual | null {
  const startIdx = Math.max(0, Math.min(st.cursorIdx, listaPalabras.length - 1));
  const maxLook = Math.min(listaPalabras.length - 1, startIdx + 3);
  for (let i = startIdx; i <= maxLook; i++) {
    const palNorm = normUnicodeKaraoke(listaPalabras[i]?.texto || '');
    if (!palNorm) continue;
    const coincide =
      palNorm === tokNorm || palNorm.includes(tokNorm) || tokNorm.includes(palNorm);
    if (coincide) {
      st.cursorIdx = i + 1;
      st.charOffset = 0;
      return listaPalabras[i];
    }
  }
  return null;
}

function obtenerFallbackPorVIdx(
  pAudio: PartituraPalabra,
  listaPalabras: PalabraKaraokeVisual[]
): PalabraKaraokeVisual | null {
  if (typeof pAudio.vIdx !== 'number') return null;
  return listaPalabras[pAudio.vIdx] ?? null;
}

function buscarEnListaKaraoke(
  tokNorm: string,
  listaPalabras: PalabraKaraokeVisual[],
  st: EstadoAlineacionKaraoke
): PalabraKaraokeVisual | null {
  if (!tokNorm) return null;
  return REGEX_CJK.test(tokNorm)
    ? buscarPalabraKaraokeCJK(tokNorm, listaPalabras, st)
    : buscarPalabraKaraokeLatina(tokNorm, listaPalabras, st);
}

function esEntradaKaraokeValida(
  pAudio: PartituraPalabra | null | undefined,
  listaPalabras: PalabraKaraokeVisual[] | null | undefined
): listaPalabras is PalabraKaraokeVisual[] {
  return Boolean(pAudio && typeof pAudio === 'object' && Array.isArray(listaPalabras) && listaPalabras.length > 0);
}

export function resolverPalabraKaraokePure(
  pAudio: PartituraPalabra | null | undefined,
  listaPalabras: PalabraKaraokeVisual[] | null | undefined,
  pIdx: number,
  st: EstadoAlineacionKaraoke
): PalabraKaraokeVisual | null {
  if (!pAudio || !esEntradaKaraokeValida(pAudio, listaPalabras)) return null;
  if (pIdx !== -1 && pIdx === st.lastPIdx && st.cachedResult) return st.cachedResult;
  const tokNorm = normUnicodeKaraoke(pAudio.w || '');
  const resultado =
    buscarEnListaKaraoke(tokNorm, listaPalabras, st) ??
    obtenerFallbackPorVIdx(pAudio, listaPalabras);
  if (pIdx !== -1) {
    st.lastPIdx = pIdx;
    st.cachedResult = resultado;
  }
  return resultado;
}

export function calcularProgresoPalabraKaraoke(
  tiempoAudioActual: number,
  pAudio: PartituraPalabra
): number {
  const duracion = pAudio.e - pAudio.s;
  if (!Number.isFinite(duracion) || duracion <= 0) return 0;
  return Math.max(0, Math.min(1, (tiempoAudioActual - pAudio.s) / duracion));
}

export function calcularLimitesHorno(
  vozActual: string,
  traduccionActiva: boolean
): LimitesHornoProactivo {
  if (traduccionActiva) return { limitePalabras: 150, limiteOraciones: 3 };
  if (vozActual.includes('pocket') || vozActual.includes('kokoro')) {
    return { limitePalabras: 80, limiteOraciones: 2 };
  }
  const isLocal = vozActual.startsWith('Local-');
  return {
    limitePalabras: isLocal ? 1500 : 1200,
    limiteOraciones: isLocal ? 35 : 28,
  };
}

export function esVozLocalSegura(vozId: string): boolean {
  const vLower = String(vozId || '').trim().toLowerCase();
  if (!vLower) return false;
  if (vLower.includes('online') || vLower.includes('natural')) return false;
  return (
    vLower.startsWith('local-') ||
    vLower.endsWith('.onnx') ||
    vLower.includes('kokoro')
  );
}

export function sanitizarMotorTraduccionPrivacidad(
  motor: string,
  privacidadActiva: boolean
): string {
  if (privacidadActiva) return 'offline';
  return motor || 'online';
}
