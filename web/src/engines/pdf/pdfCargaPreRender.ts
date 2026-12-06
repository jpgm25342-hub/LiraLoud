import {
  leerEstadoPdfLegacy,
  leerModoPrivacidadPdfLegacy,
  leerVozActivaSnapshotLegacy,
} from '../../compat/pdfLegacyHelpers';
import { $ajustes, $modoPrivacidad } from '../../store';
import type { AjustesLectura, DiccionarioData } from '../../types/bridge';
import { construirLayoutsBloquePreRender } from './pdfLayoutPure';
import type { PdfEngineState } from './pdfState';
import type { DatosPaginaPdf, DiccionarioPdfActivo } from './types';

export function leerCheckDomPdf(id: string, fallback: boolean): boolean {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id);
  return el instanceof HTMLInputElement ? el.checked : fallback;
}

export function leerValorDomPdf(id: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id);
  return (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) && el.value ? el.value : fallback;
}

export function estaPrivacidadEstrictaActiva(): boolean {
  return $modoPrivacidad.get() || Boolean($ajustes.get().modo_privacidad) || leerModoPrivacidadPdfLegacy();
}

export function _obtenerConfigTraduccionPreRender(): Record<string, unknown> | null {
  const aj = $ajustes.get();
  if (!leerCheckDomPdf('chk-traduccion-activa', Boolean(aj.traduccion_activa))) return null;
  const motor = estaPrivacidadEstrictaActiva()
    ? 'offline'
    : leerValorDomPdf('sel-traduccion-motor', aj.traduccion_motor || 'online');
  return {
    activa: true,
    origen: leerValorDomPdf('sel-traduccion-origen', aj.traduccion_origen || 'auto'),
    destino: leerValorDomPdf('sel-traduccion-destino', aj.traduccion_destino || 'es'),
    motor,
    modo: leerValorDomPdf('sel-traduccion-modo', aj.traduccion_modo || 'subtitulos'),
  };
}

function resolverPaginasPreRender(num: number, totalPaginas: number, bufferExtendido: boolean): number[] {
  const paginas = [num];
  if (!bufferExtendido) return paginas;
  if (num > 0) paginas.push(num - 1);
  if (num < totalPaginas - 1) paginas.push(num + 1);
  return paginas;
}

function ejecutarPreRenderBloque(
  num: number, esTextoEscrito: boolean, usarAutoLayout: boolean,
  dictActivo: DiccionarioPdfActivo, bufferExtendido: boolean, state: PdfEngineState
): void {
  if (state.estaDestruido()) return;
  const paginas = resolverPaginasPreRender(num, state.getTotalPaginas(), bufferExtendido);
  const layouts = construirLayoutsBloquePreRender(paginas, state.getMemoriaLayout(), esTextoEscrito);
  const leg = leerEstadoPdfLegacy();
  const voz = leerVozActivaSnapshotLegacy() || leerValorDomPdf('selector-voz-live', leg.vozPredeterminada || '');
  const fnPre = typeof window !== 'undefined' ? window.eel?.pre_renderizar_bloque_paginas : undefined;
  if (typeof fnPre !== 'function') return;
  fnPre(paginas, voz, leg.velocidadLectura ?? 1.0, dictActivo as DiccionarioData | null, _obtenerConfigTraduccionPreRender(), layouts, usarAutoLayout)();
}

function leerParamsPretraduccion(aj: AjustesLectura): [string, string, string] {
  return [
    leerValorDomPdf('sel-traduccion-origen', aj.traduccion_origen ?? 'auto'),
    leerValorDomPdf('sel-traduccion-destino', aj.traduccion_destino ?? 'es'),
    leerValorDomPdf('sel-traduccion-motor', aj.traduccion_motor ?? 'online'),
  ];
}

function dispararPretraduccionSegura(num: number, aj: AjustesLectura): void {
  if (estaPrivacidadEstrictaActiva()) return;
  const pretrad = leerCheckDomPdf('chk-pretraducir-paginas', aj.pretraducir_paginas ?? true);
  const tradAct = leerCheckDomPdf('chk-traduccion-activa', Boolean(aj.traduccion_activa));
  if (!pretrad || !tradAct) return;
  const fnPretrad = typeof window !== 'undefined' ? window.eel?.pretraducir_bloque_paginas : undefined;
  if (typeof fnPretrad !== 'function') return;
  const [origen, destino, motor] = leerParamsPretraduccion(aj);
  fnPretrad(num, origen, destino, motor, true)();
}

export function programarPreRenderizadoYPreTraduccion(
  num: number, data: DatosPaginaPdf, esTextoEscrito: boolean, usarAutoLayout: boolean, dictActivo: DiccionarioPdfActivo, state: PdfEngineState
): void {
  const aj = $ajustes.get();
  if (leerCheckDomPdf('chk-alto-rendimiento', Boolean(aj.alto_rendimiento)) && data.oraciones) {
    const bufferExt = leerCheckDomPdf('chk-buffer-extendido', Boolean(aj.buffer_extendido));
    state.setTimerRendimiento(setTimeout(() => {
      ejecutarPreRenderBloque(num, esTextoEscrito, usarAutoLayout, dictActivo, bufferExt, state);
    }, 250));
  }
  dispararPretraduccionSegura(num, aj);
}
