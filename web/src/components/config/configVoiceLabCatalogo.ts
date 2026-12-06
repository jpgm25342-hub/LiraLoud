import type { KokoroSelectOption, KokoroVozGrupo } from './types';

function grupo(id: string, label: string, items: ReadonlyArray<readonly [string, string]>): KokoroVozGrupo {
  return { id, label, voces: items.map(([vid, vlabel]) => ({ id: vid, label: vlabel })) };
}

export const KOKORO_GRUPOS_BASE: readonly KokoroVozGrupo[] = [
  grupo('es', 'Español', [
    ['ef_dora', 'Dora (Español · Femenina Clara)'],
    ['em_alex', 'Alex (Español · Masculina Estándar)'],
    ['em_santa', 'Santa (Español · Masculina Profunda)'],
  ]),
  grupo('en_us_f', 'Inglés Americano · Femeninas', [
    ['af_heart', 'Heart (Insignia · Ultra Natural)'], ['af_bella', 'Bella (Cálida · Audiolibros)'],
    ['af_nicole', 'Nicole (Suave / ASMR · Relajante)'], ['af_sarah', 'Sarah (Formal · Articulada)'],
    ['af_nova', 'Nova (Dinámica · Juvenil)'], ['af_sky', 'Sky (Fresca · Enérgica)'],
    ['af_alloy', 'Alloy (Neutra · Asistente)'], ['af_jessica', 'Jessica (Madura · Expresiva)'],
    ['af_river', 'River (Pausada · Profunda)'], ['af_aoede', 'Aoede (Melódica · Teatral)'],
    ['af_kore', 'Kore (Serena · Equilibrada)'], ['af', 'Default Female (Original)'],
  ]),
  grupo('en_us_m', 'Inglés Americano · Masculinas', [
    ['am_adam', 'Adam (Locutor de Noticias · Firme)'], ['am_michael', 'Michael (Corporativo · Serio)'],
    ['am_fenrir', 'Fenrir (Grave · Épico / Tráiler)'], ['am_echo', 'Echo (Resonante · Teatral)'],
    ['am_eric', 'Eric (Conversacional · Cercano)'], ['am_liam', 'Liam (Joven · Dinámico)'],
    ['am_onyx', 'Onyx (Muy Grave · Cinematográfico)'], ['am_puck', 'Puck (Enérgico · Jovial)'],
    ['am_santa', 'Santa (Maduro · Profundo)'],
  ]),
  grupo('en_gb_f', 'Inglés Británico · Femeninas', [
    ['bf_emma', 'Emma (Británica · Refinada / Audiolibros)'], ['bf_isabella', 'Isabella (Británica · Poética)'],
    ['bf_alice', 'Alice (Británica · Estilo BBC)'], ['bf_lily', 'Lily (Británica · Pedagógica)'],
  ]),
  grupo('en_gb_m', 'Inglés Británico · Masculinas', [
    ['bm_george', 'George (Británico · Documental Clásico)'], ['bm_fable', 'Fable (Británico · Cuentos / Narrativa)'],
    ['bm_lewis', 'Lewis (Británico · Sobrio / Académico)'], ['bm_daniel', 'Daniel (Británico · Conversacional)'],
  ]),
  grupo('pt', 'Portugués', [
    ['pf_dora', 'Dora (Portugués · Femenina)'], ['pm_alex', 'Alex (Portugués · Masculina)'], ['pm_santa', 'Santa (Portugués · Profunda)'],
  ]),
  grupo('it', 'Italiano', [['if_sara', 'Sara (Italiano · Femenina)'], ['im_nicola', 'Nicola (Italiano · Masculina)']]),
  grupo('fr', 'Francés', [['ff_siwis', 'Siwis (Francés · Femenina)']]),
  grupo('ja', 'Japonés', [
    ['jf_alpha', 'Alpha (Japonés · Femenina)'], ['jf_gongitsune', 'Gongitsune (Japonés · Cuentos)'],
    ['jf_nezumi', 'Nezumi (Japonés · Caracterizada)'], ['jf_tebukuro', 'Tebukuro (Japonés · Suave)'],
    ['jm_kumo', 'Kumo (Japonés · Masculina)'],
  ]),
  grupo('zh', 'Chino Mandarín', [
    ['zf_xiaoxiao', 'Xiaoxiao (Chino · Femenina Clásica)'], ['zf_xiaobei', 'Xiaobei (Chino · Femenina Cálida)'],
    ['zf_xiaoni', 'Xiaoni (Chino · Femenina Suave)'], ['zf_xiaoyi', 'Xiaoyi (Chino · Femenina Expresiva)'],
    ['zm_yunxi', 'Yunxi (Chino · Masculina Natural)'], ['zm_yunjian', 'Yunjian (Chino · Masculina Narrativa)'],
    ['zm_yunxia', 'Yunxia (Chino · Masculina Dinámica)'], ['zm_yunyang', 'Yunyang (Chino · Masculina Formal)'],
  ]),
  grupo('hi', 'Hindi', [
    ['hf_alpha', 'Alpha (Hindi · Femenina)'], ['hf_beta', 'Beta (Hindi · Femenina)'],
    ['hm_omega', 'Omega (Hindi · Masculina)'], ['hm_psi', 'Psi (Hindi · Masculina)'],
  ]),
];

const ORDEN_GRUPOS_ROL: Readonly<Record<'A' | 'B' | 'C', readonly string[]>> = {
  A: ['es', 'en_us_f', 'en_us_m', 'en_gb_f', 'en_gb_m', 'pt', 'it', 'fr', 'ja', 'zh', 'hi'],
  B: ['en_us_f', 'en_us_m', 'es', 'en_gb_f', 'en_gb_m', 'pt', 'it', 'fr', 'ja', 'zh', 'hi'],
  C: ['en_us_m', 'en_us_f', 'es', 'en_gb_f', 'en_gb_m', 'pt', 'it', 'fr', 'ja', 'zh', 'hi'],
};

export function obtenerGruposVocesKokoroOrdenados(rol: 'A' | 'B' | 'C'): readonly KokoroVozGrupo[] {
  const mapa = new Map<string, KokoroVozGrupo>(KOKORO_GRUPOS_BASE.map((g) => [g.id, g]));
  return ORDEN_GRUPOS_ROL[rol].map((id) => mapa.get(id)).filter((g): g is KokoroVozGrupo => Boolean(g));
}

export const KOKORO_ACENTOS: readonly KokoroSelectOption[] = [
  { value: 'es-419', label: 'Español Latino (es-419)' }, { value: 'es', label: 'Español España (es)' },
  { value: 'en-us', label: 'Inglés USA (en-us)' }, { value: 'en-gb', label: 'Inglés Británico (en-gb)' },
  { value: 'pt-br', label: 'Portugués Brasil (pt-br)' }, { value: 'it', label: 'Italiano (it)' },
  { value: 'fr-fr', label: 'Francés (fr-fr)' }, { value: 'ja', label: 'Japonés (ja)' },
  { value: 'cmn', label: 'Chino Mandarín (cmn)' }, { value: 'hi', label: 'Hindi (hi)' },
];

export const KOKORO_PERFILES_EQ: readonly KokoroSelectOption[] = [
  { value: 'estudio', label: 'Locutor de Estudio (Cálido y Humano)', i18nKey: 'opt-kokoro-eq-estudio' },
  { value: 'cristalino', label: 'Cristalino (Alta Definición y Brillo)', i18nKey: 'opt-kokoro-eq-cristalino' },
  { value: 'radio', label: 'Radiodifusión (Graves con Autoridad)', i18nKey: 'opt-kokoro-eq-radio' },
  { value: 'natural', label: 'Plano / Natural (Sin filtros DSP)', i18nKey: 'opt-eq-natural' },
];

export const KOKORO_EXPRESIVIDADES: readonly KokoroSelectOption[] = [
  { value: '0.8', label: 'Sobrio / Académico (0.8x)', i18nKey: 'opt-exp-sobrio' },
  { value: '1.0', label: 'Equilibrado / Natural (1.0x)', i18nKey: 'opt-exp-equilibrado' },
  { value: '1.2', label: 'Teatral / Expresivo (1.2x)', i18nKey: 'opt-exp-teatral' },
];

export const KOKORO_CADENCIAS: readonly KokoroSelectOption[] = [
  { value: '0.9', label: 'Pausada / Audiolibro (0.9x)', i18nKey: 'opt-cad-pausada' },
  { value: '1.0', label: 'Normal (1.0x)', i18nKey: 'opt-cad-normal' },
  { value: '1.1', label: 'Ágil / Noticias (1.1x)', i18nKey: 'opt-cad-agil' },
];

export interface EqFiltroMuestraCfg { frequency: number; gain: number; Q?: number; }

export const EQ_MUESTRA_KOKORO: Readonly<Record<string, readonly EqFiltroMuestraCfg[]>> = {
  estudio: [{ frequency: 300, gain: 1.8, Q: 0.9 }, { frequency: 4200, gain: -1.8 }],
  cristalino: [{ frequency: 4800, gain: 2.2, Q: 0.8 }],
  radio: [{ frequency: 180, gain: 2.8, Q: 1.0 }],
};

const PREFIJOS_IDIOMA_ACENTO: ReadonlyArray<readonly [string, string]> = [
  ['en', 'en'], ['fr', 'fr'], ['it', 'it'], ['pt', 'pt'], ['ja', 'ja'], ['cmn', 'zh'], ['zh', 'zh'], ['hi', 'hi'],
];

export function resolverIdiomaDesdeAcento(acento: string): string {
  const a = String(acento || '');
  const match = PREFIJOS_IDIOMA_ACENTO.find(([prefijo]) => a.startsWith(prefijo));
  return match ? match[1] : 'es';
}

export function calcularPesosBlendKokoro(ratioAB: number, vozC: string, pesoCRaw: number): {
  pesoA: number; pesoB: number; pesoC: number; pA: number; pB: number; pC: number;
  etiquetaRatio: string; etiquetaPesoC: string;
} {
  const ratio = Number.isFinite(ratioAB) ? Math.max(0, Math.min(100, Math.round(ratioAB))) : 70;
  const tieneC = vozC !== 'ninguna';
  const pesoC = tieneC && Number.isFinite(pesoCRaw) ? Math.max(0, Math.min(40, Math.round(pesoCRaw))) : 0;
  const restante = 100 - pesoC;
  const pesoA = Math.round((ratio / 100) * restante);
  const pesoB = Math.max(0, restante - pesoA);
  const pA = Number((((ratio / 100) * restante) / 100).toFixed(2));
  const pB = Number((pesoB / 100).toFixed(2));
  const pC = Number((pesoC / 100).toFixed(2));
  const etiquetaRatio = tieneC && pesoC > 0 ? `${pesoA}% A / ${pesoB}% B / ${pesoC}% C` : `${ratio}% A / ${100 - ratio}% B`;
  return { pesoA, pesoB, pesoC, pA, pB, pC, etiquetaRatio, etiquetaPesoC: `${pesoC}%` };
}
