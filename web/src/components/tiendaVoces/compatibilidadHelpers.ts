import type {
  CompatibilidadVozItem,
  NivelCompatibilidadTTS,
} from './types';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null;
}

function esNivelValido(val: unknown): val is NivelCompatibilidadTTS {
  return (
    val === 'optimal' ||
    val === 'cable_recommended' ||
    val === 'not_recommended'
  );
}

function extraerAvisos(rawList: unknown): string[] {
  if (!Array.isArray(rawList)) return [];
  const res: string[] = [];
  for (const item of rawList) {
    if (typeof item === 'string' && item.length > 0) {
      res.push(item);
    }
  }
  return res;
}

export function normalizarCompatibilidadVoz(
  raw: unknown
): CompatibilidadVozItem | undefined {
  if (!isRecord(raw)) return undefined;
  if (!esNivelValido(raw.nivel)) return undefined;
  if (typeof raw.hilosRecomendados !== 'number') return undefined;
  if (typeof raw.hilosMaximos !== 'number') return undefined;

  const viable = typeof raw.viable === 'boolean' ? raw.viable : true;
  const avisos = extraerAvisos(raw.avisos);
  const soportaClonacion =
    typeof raw.soportaClonacion === 'boolean'
      ? raw.soportaClonacion
      : undefined;

  return {
    nivel: raw.nivel,
    viable,
    hilosRecomendados: raw.hilosRecomendados,
    hilosMaximos: raw.hilosMaximos,
    avisos,
    soportaClonacion,
  };
}

export interface MetaBadgeCompatibilidad {
  etiqueta: string;
  claseTono: string;
  titulo: string;
}

export function obtenerMetaBadgeCompatibilidad(
  compat: CompatibilidadVozItem
): MetaBadgeCompatibilidad {
  const mapa: Record<NivelCompatibilidadTTS, { etiqueta: string; claseTono: string }> = {
    optimal: { etiqueta: 'Óptimo', claseTono: 'tts-compat-optimo' },
    cable_recommended: { etiqueta: 'Mejor con cable', claseTono: 'tts-compat-cable' },
    not_recommended: { etiqueta: 'Lento en esta PC', claseTono: 'tts-compat-lento' },
  };

  const base = mapa[compat.nivel] ?? mapa.optimal;
  const hilos = `Hilos: ${compat.hilosRecomendados}–${compat.hilosMaximos}`;
  const avisoTexto = compat.avisos.length > 0 ? ` · ${compat.avisos.join(' · ')}` : '';
  const titulo = `${base.etiqueta} (${hilos})${avisoTexto}`;

  return {
    etiqueta: base.etiqueta,
    claseTono: base.claseTono,
    titulo,
  };
}

export function resolverModeloDesdeVozId(vozId: string): string {
  if (!vozId) return 'piper-medium';

  if (vozId.startsWith('pocket:')) return 'pocket-tts';
  if (vozId.startsWith('kokoro:')) return 'kokoro-82m';
  if (vozId.startsWith('kitten-pico:')) return 'kitten-tts-2-pico';
  if (vozId.startsWith('kitten-mini:')) return 'kitten-tts-2-mini';
  if (vozId.startsWith('mms:')) return 'mms-tts';
  if (vozId.startsWith('coqui:')) return 'coqui-vits';
  if (vozId.startsWith('supertonic:')) return 'supertonic-3';
  if (vozId.startsWith('onecore:')) return 'win-onecore';
  if (vozId.includes('Neural')) return 'edge-tts';

  if (vozId.includes('-high')) return 'piper-high';
  return 'piper-medium';
}
