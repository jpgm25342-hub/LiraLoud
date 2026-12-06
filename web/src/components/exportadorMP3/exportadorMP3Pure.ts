export type TabDescargaModal = 'mp3' | 'pdf';
export type ModoCorteMp3 = 'unico' | 'pagina' | 'seccion' | 'duracion';
export type ModoCortePdf = 'unico' | 'pagina' | 'seccion';
export type ModoTradExport = 'solo_traduccion' | 'aprendizaje';

export interface OpcionesExportPdfPayload {
  pag_ini: number; pag_fin: number; incluir_subrayados: boolean; aplanar_anotaciones: boolean;
  optimizar_peso: boolean; corte_modo: ModoCortePdf; corte_paginas: number;
}

export interface OpcionesExportMp3Payload {
  corte_modo: ModoCorteMp3; corte_minutos: number; corte_paginas: number; empaquetar_zip: boolean;
  usar_limites: boolean; libro_teatro: unknown[]; traduccion_activa: boolean; traduccion_origen: string;
  traduccion_destino: string; traduccion_motor: string; traduccion_modo: ModoTradExport;
}

export interface EstadoExportadorMP3 {
  abierto: boolean; tabActiva: TabDescargaModal; exportandoMp3: boolean; exportandoPdf: boolean;
  avisoColumnas: boolean; velocidad: string; corteModoMp3: ModoCorteMp3; traduccionActiva: boolean;
  corteModoPdf: ModoCortePdf; estadoMp3: string; estadoMp3Color: string; estadoPdf: string;
  estadoPdfColor: string; previewMp3IniSrc: string; previewMp3FinSrc: string;
  previewPdfIniSrc: string; previewPdfFinSrc: string;
}

export interface ParamsOpcionesExportPdf {
  ini: number; fin: number; incluirSubrayados?: boolean; aplanarAnotaciones?: boolean;
  optimizarPeso?: boolean; corteModo?: string; cortePaginas?: string | number;
}

export interface ParamsOpcionesExportMp3 {
  corteModo?: string; corteMinutos?: string | number; cortePaginas?: string | number;
  empaquetarZip?: boolean; usarLimites?: boolean; libroTeatro?: unknown[];
  traduccionActiva?: boolean; traduccionOrigen?: string; traduccionDestino?: string;
  traduccionMotor?: string; traduccionModo?: string;
}

export function esRangoPaginasValidoExport(ini: number, fin: number, totalPaginas?: number): boolean {
  const maxPags = typeof totalPaginas === 'number' && totalPaginas > 0 ? totalPaginas : fin;
  return Boolean(ini && fin && ini >= 1 && fin >= ini && fin <= maxPags);
}

function normalizarEnteroPositivo(val: string | number | undefined): number {
  const parsed = Number.parseInt(String(val ?? ''), 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 0;
}

function enteroConMinimo(val: string | number | undefined, defecto: number): number {
  const parsed = Number.parseInt(String(val ?? defecto), 10);
  return Math.max(1, Number.isFinite(parsed) ? parsed : defecto);
}

export function normalizarRangoPaginasExport(
  iniVal: string | number, finVal: string | number, maxPags: number, forzarTodo = false
): { ini: number; fin: number } {
  const maxP = Number.isFinite(maxPags) && maxPags > 0 ? Math.trunc(maxPags) : 1;
  const iniNum = normalizarEnteroPositivo(iniVal);
  const finNum = normalizarEnteroPositivo(finVal);
  return {
    ini: forzarTodo || iniNum < 1 ? 1 : iniNum,
    fin: forzarTodo || finNum < 1 || finNum > maxP ? maxP : finNum,
  };
}

export function normalizarModoCorteMp3(modo: string | undefined): ModoCorteMp3 {
  return modo === 'pagina' || modo === 'seccion' || modo === 'duracion' ? modo : 'unico';
}

export function normalizarModoCortePdf(modo: string | undefined): ModoCortePdf {
  return modo === 'pagina' || modo === 'seccion' ? modo : 'unico';
}

export function construirOpcionesExportPdf(params: ParamsOpcionesExportPdf): OpcionesExportPdfPayload {
  return {
    pag_ini: params.ini,
    pag_fin: params.fin,
    incluir_subrayados: params.incluirSubrayados ?? true,
    aplanar_anotaciones: params.aplanarAnotaciones ?? false,
    optimizar_peso: params.optimizarPeso ?? true,
    corte_modo: normalizarModoCortePdf(params.corteModo),
    corte_paginas: enteroConMinimo(params.cortePaginas, 1),
  };
}

function textoO(val: string | undefined, defecto: string): string {
  return val ? val : defecto;
}

export function construirOpcionesExportMp3(params: ParamsOpcionesExportMp3): OpcionesExportMp3Payload {
  return {
    corte_modo: normalizarModoCorteMp3(params.corteModo),
    corte_minutos: enteroConMinimo(params.corteMinutos, 15),
    corte_paginas: enteroConMinimo(params.cortePaginas, 1),
    empaquetar_zip: params.empaquetarZip ?? true,
    usar_limites: params.usarLimites ?? true,
    libro_teatro: Array.isArray(params.libroTeatro) ? params.libroTeatro : [],
    traduccion_activa: params.traduccionActiva ?? false,
    traduccion_origen: textoO(params.traduccionOrigen, 'auto'),
    traduccion_destino: textoO(params.traduccionDestino, 'es'),
    traduccion_motor: textoO(params.traduccionMotor, 'hibrido'),
    traduccion_modo: params.traduccionModo === 'aprendizaje' ? 'aprendizaje' : 'solo_traduccion',
  };
}

export function esMensajeErrorExportMp3(res: unknown): boolean {
  return typeof res === 'string' && res.includes('\u274C');
}
