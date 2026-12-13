import type {
  BandaFiltroDsp,
  ParametrosEqPersonalizado,
  PerfilDspConfig,
} from './types';

export const PERFILES_DSP_KOKORO: Record<string, PerfilDspConfig> = {
  cristalino: {
    filtros: [
      { type: 'peaking', frequency: 4800, gain: 2.2, Q: 0.8 },
      { type: 'lowpass', frequency: 11500, Q: 0.6 },
    ],
    comp: { threshold: -12, knee: 16, ratio: 2.0 },
  },
  radio: {
    filtros: [{ type: 'peaking', frequency: 180, gain: 2.8, Q: 1.0 }],
    comp: { threshold: -14, knee: 18, ratio: 2.5 },
  },
  estudio: {
    filtros: [
      { type: 'peaking', frequency: 300, gain: 1.8, Q: 0.9 },
      { type: 'peaking', frequency: 4200, gain: -1.8, Q: 1.1 },
      { type: 'lowpass', frequency: 10500, Q: 0.6 },
    ],
    comp: { threshold: -12, knee: 16, ratio: 2.2, attack: 0.01, release: 0.25 },
  },
};

export const PERFILES_DSP_PIPER: Record<string, PerfilDspConfig> = {
  anti_siseo: {
    filtros: [{ type: 'lowpass', frequency: 5000, Q: 0.9 }],
    comp: { threshold: -16, knee: 12, ratio: 3.0, attack: 0.005, release: 0.2 },
  },
  cristalino: {
    filtros: [
      { type: 'peaking', frequency: 3600, gain: 2.5, Q: 1.0 },
      { type: 'lowpass', frequency: 9200, Q: 0.6 },
    ],
    comp: { threshold: -14, knee: 14, ratio: 2.2, attack: 0.005, release: 0.2 },
  },
  radio: {
    filtros: [
      { type: 'peaking', frequency: 180, gain: 3.5, Q: 0.9 },
      { type: 'lowpass', frequency: 6500, Q: 0.8 },
    ],
    comp: { threshold: -18, knee: 10, ratio: 4.0, attack: 0.005, release: 0.25 },
  },
  estudio: {
    filtros: [
      { type: 'peaking', frequency: 250, gain: 2.0, Q: 1.0 },
      { type: 'peaking', frequency: 3800, gain: -2.5, Q: 1.2 },
      { type: 'lowpass', frequency: 7500, Q: 0.7 },
    ],
    comp: { threshold: -15, knee: 12, ratio: 2.8, attack: 0.005, release: 0.25 },
  },
};

const COMP_PIPER_PERSONALIZADO = {
  threshold: -15,
  knee: 12,
  ratio: 2.5,
  attack: 0.005,
  release: 0.25,
};

export function decodificarBase64APcmFloat32(b64Str: string): Float32Array<ArrayBuffer> {
  if (!b64Str) return new Float32Array(0);
  const binaryString = atob(b64Str);
  const byteLength = binaryString.length - (binaryString.length % 2);
  const bufferCrudo = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bufferCrudo[i] = binaryString.charCodeAt(i);
  }
  const int16Data = new Int16Array(bufferCrudo.buffer);
  const float32Data = new Float32Array(int16Data.length);
  for (let i = 0; i < int16Data.length; i++) {
    float32Data[i] = int16Data[i] / 32768.0;
  }
  return float32Data;
}

export function calcularDelayFinFrasePiper(
  currentTime: number,
  nextScheduleTime: number,
  haySiguiente: boolean
): number {
  const esValido = Number.isFinite(currentTime) && Number.isFinite(nextScheduleTime);
  const tiempoRestante = esValido && nextScheduleTime > currentTime
    ? (nextScheduleTime - currentTime) * 1000
    : 0;
  if (haySiguiente) {
    return Math.max(0, tiempoRestante - (tiempoRestante > 80 ? 280 : 0));
  }
  return tiempoRestante > 0 ? tiempoRestante + 40 : 0;
}

function crearBandaPeakingSiActiva(
  gainRaw: number | undefined,
  frequency: number,
  Q: number
): BandaFiltroDsp | null {
  const gain = Number(gainRaw ?? 0);
  if (!Number.isFinite(gain) || Math.abs(gain) <= 0.1) return null;
  return { type: 'peaking', frequency, gain, Q };
}

export function construirPerfilPiperPersonalizado(
  eq: Partial<ParametrosEqPersonalizado> = {}
): PerfilDspConfig {
  const candidatas = [
    crearBandaPeakingSiActiva(eq.graves, 200, 0.9),
    crearBandaPeakingSiActiva(eq.medios, 3000, 1.0),
    crearBandaPeakingSiActiva(eq.agudos, 6000, 1.0),
  ];
  const filtros = candidatas.filter((b): b is BandaFiltroDsp => b !== null);
  const fCorte = Number(eq.corte ?? 8000);
  if (Number.isFinite(fCorte) && fCorte < 13500) {
    filtros.push({ type: 'lowpass', frequency: fCorte, Q: 0.7 });
  }
  return { filtros, comp: { ...COMP_PIPER_PERSONALIZADO } };
}

export interface ResolverPerfilDspParams {
  vozId: string;
  perfilKokoro?: string;
  perfilPiper?: string;
  eqPersonalizado?: Partial<ParametrosEqPersonalizado>;
}

export function resolverPerfilDspActivo(
  params: ResolverPerfilDspParams
): PerfilDspConfig | null {
  if (params.vozId.includes('kokoro')) {
    const perfilKokoro = params.perfilKokoro || 'estudio';
    if (perfilKokoro === 'natural') return null;
    return PERFILES_DSP_KOKORO[perfilKokoro] ?? PERFILES_DSP_KOKORO.estudio;
  }
  const perfilPiper = params.perfilPiper || 'estudio';
  if (perfilPiper === 'natural') return null;
  if (perfilPiper === 'personalizado') {
    return construirPerfilPiperPersonalizado(params.eqPersonalizado);
  }
  return PERFILES_DSP_PIPER[perfilPiper] ?? PERFILES_DSP_PIPER.estudio;
}
