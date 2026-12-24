export interface ParamsConfirmacionCambioPdf {
  pendiente: boolean;
  rutaActual: string;
  rutaDestino?: string;
}

function normalizarRutaComparacion(ruta: string): string {
  return ruta.trim().replace(/\\/g, '/').toLowerCase();
}

export function debePedirConfirmacionCambioPdf(params: ParamsConfirmacionCambioPdf): boolean {
  if (!params.pendiente || !params.rutaActual.trim()) {
    return false;
  }
  if (params.rutaDestino && params.rutaDestino.trim()) {
    const actual = normalizarRutaComparacion(params.rutaActual);
    const destino = normalizarRutaComparacion(params.rutaDestino);
    if (actual === destino) {
      return false;
    }
  }
  return true;
}

const MAPA_TIPOS_CAMBIO_PDF: Record<string, { key: string; fallback: string }> = {
  texto: { key: 'pdf-guard-tipo-texto', fallback: 'Edición de texto del PDF' },
  figura: { key: 'pdf-guard-tipo-figura', fallback: 'Figuras añadidas' },
  elemento: { key: 'pdf-guard-tipo-elemento', fallback: 'Elementos modificados o eliminados' },
  traduccion: { key: 'pdf-guard-tipo-traduccion', fallback: 'Traducción in-place del documento' },
  organizar: { key: 'pdf-guard-tipo-organizar', fallback: 'Páginas reordenadas o eliminadas' },
  fusion: { key: 'pdf-guard-tipo-fusion', fallback: 'Fusión de documentos PDF' },
};

export function mapearClaveI18nTipoCambioPdf(tipo: string): { key: string; fallback: string } {
  return MAPA_TIPOS_CAMBIO_PDF[tipo] ?? {
    key: 'pdf-guard-tipo-elemento',
    fallback: 'Cambios en el documento',
  };
}
