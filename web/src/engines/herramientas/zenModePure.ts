export interface ReglaCierreZen {
  claves: readonly string[];
  details?: readonly string[];
  modales?: ReadonlyArray<readonly [string, string | null]>;
}

export const REGLAS_CIERRE_ZEN: readonly ReglaCierreZen[] = [
  { claves: ['mp3'], modales: [['modal-descarga', null]] },
  { claves: ['biblioteca'], modales: [['modal-biblioteca', null]] },
  { claves: ['teatro'], modales: [['modal-teatro', 'cerrarTeatro']] },
  { claves: ['diccionario'], modales: [['modal-diccionario', 'cerrarDiccionario']] },
  { claves: ['ocr'], details: ['zen-details-ocr'] },
  {
    claves: ['traduccion'],
    details: ['zen-details-traduccion'],
    modales: [['modal-traduccion', 'cerrarModalTraduccion']],
  },
  { claves: ['ia'], modales: [['modal-ia', 'cerrarModalIA']] },
  { claves: ['filtros'], details: ['zen-details-filtros'] },
  { claves: ['limites'], details: ['zen-details-limites'] },
  {
    claves: ['notas', 'nota_rapida'],
    modales: [
      ['modal-notas', 'cerrarModalNotas'],
      ['panel-nota-rapida', 'cerrarPanelNotaRapida'],
    ],
  },
  { claves: ['organizar_pdf'], modales: [['modal-organizar-pdf', 'cerrarModalOrganizarPdf']] },
];

const MAPA_SELECT_TRADUCCION_ZEN: Readonly<Record<string, string>> = {
  origen: 'sel-traduccion-origen',
  destino: 'sel-traduccion-destino',
  modo: 'sel-traduccion-modo',
};

export function resolverIdSelectTraduccionZen(tipo: string): string | null {
  return MAPA_SELECT_TRADUCCION_ZEN[tipo] ?? null;
}

export function obtenerReglasCierreParaExcepto(
  excepto = ''
): readonly ReglaCierreZen[] {
  return REGLAS_CIERRE_ZEN.filter((regla) => !regla.claves.includes(excepto));
}

export function calcularNuevoZoomZen(nivelActual: unknown, deltaPct: number): number {
  const base =
    typeof nivelActual === 'number' && Number.isFinite(nivelActual) ? nivelActual : 1;
  const calculado = Math.round(base * 100 + deltaPct);
  return Math.max(50, Math.min(250, calculado));
}
