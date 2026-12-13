/* LiraLoud
 * Copyright 2026 José Pablo González Macías
 * Licensed under the Apache License, Version 2.0
 */

import { deleteRuntimeField, getRuntimeField, patchRuntimeState } from '../../store/runtimeState';
import type { AtajosMapa } from '../../types/bridge';
import { invocarServicioApp, registrarServiciosApp } from '../appServices';
import { getEelBridge } from '../webviewBridge';
import { invocarServicioPorNombre, registrarServiciosEngine, sincronizarEstadoEngine } from './engineRuntimeOps';

export * from './uiRuntimeHelpers';
export { invocarServicioPorNombre, registrarServiciosEngine, sincronizarEstadoEngine };

export interface LegacyConfigProveedoresSync {
  proveedorActivo: string;
  keys: Record<string, string>;
  modelos: Record<string, string>;
}

export interface LegacyEstadoIASync {
  conectado?: boolean;
  instalado?: boolean;
  activo?: boolean;
  modeloChatSeleccionado: string;
  modeloEmbedSeleccionado: string;
  modelosChat: string[];
  modelosEmbed: string[];
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asegurarSubObjeto(
  padre: Record<string, unknown>,
  campo: string,
  valores: Record<string, string>
): void {
  const actual = padre[campo];
  if (isObjectRecord(actual)) Object.assign(actual, valores);
  else padre[campo] = { ...valores };
}

function sincronizarSelectChatIA(nombre: string): void {
  const el = typeof document === 'undefined' ? null : document.getElementById('ia-select-modelo-chat');
  if (el instanceof HTMLSelectElement && Array.from(el.options).some((opt) => opt.value === nombre)) {
    el.value = nombre;
  }
}

export function sincronizarIdiomaDictadoLegacy(val: string): void {
  patchRuntimeState({ idiomaDictadoActual: val });
}

export const establecerIdiomaDictadoLegacy = sincronizarIdiomaDictadoLegacy;

export function sincronizarDbDiccionarioLegacy(db: unknown, seccionActiva?: string | null): void {
  patchRuntimeState(seccionActiva !== undefined ? { dbDiccionario: db, seccionActual: seccionActiva } : { dbDiccionario: db });
}

export function desactivarModoEdicionDiccionarioLegacy(): void {
  patchRuntimeState({ modoEdicionDiccionario: false });
}

export function sincronizarPreferenciasNotasLegacy(prefs: { ruta: string; modo: string; clasif: string }): void {
  patchRuntimeState({
    rutaNotasPersonalizada: prefs.ruta,
    filtroNotasModo: prefs.modo,
    filtroNotasClasificacion: prefs.clasif,
  });
}

export function sincronizarNotaSeleccionadaLegacy(nota: unknown): void {
  patchRuntimeState({ notaSeleccionadaActual: nota });
}

export async function recargarCatalogoVocesLegacy(): Promise<void> {
  const fn = getEelBridge()?.obtener_voces_disponibles;
  if (typeof fn !== 'function') return;
  try {
    const nuevasVoces = await fn()();
    if (!Array.isArray(nuevasVoces)) return;
    patchRuntimeState({ vocesPython: nuevasVoces });
    invocarServicioApp('llenarTodosLosSelectores');
    invocarServicioApp('actualizarListaVocesUI');
  } catch { /* ignorar */ }
}

export function sincronizarEstadoIALegacy(nombre: string, tipo: 'chat' | 'embed'): void {
  const estadoIA = getRuntimeField('estadoIA');
  if (isObjectRecord(estadoIA)) {
    estadoIA[tipo === 'embed' ? 'modeloEmbedSeleccionado' : 'modeloChatSeleccionado'] = nombre;
  }
  const configProv = getRuntimeField('configProveedores');
  if (isObjectRecord(configProv)) configProv.proveedorActivo = 'ollama';
  if (tipo === 'chat') sincronizarSelectChatIA(nombre);
}

export function sincronizarEstadoTeatroLegacy(db: unknown, obra: string | null, libro: unknown): void {
  patchRuntimeState({ dbTeatro: db, obraActualTeatro: obra, libroTeatro: libro });
}

export function establecerLeyendoLegacy(activo: boolean): void {
  patchRuntimeState({ leyendo: activo });
}

export function sincronizarObjetosLiraAILegacy(
  config: LegacyConfigProveedoresSync,
  estado: LegacyEstadoIASync,
  modoSalida: string
): void {
  const actualCfg = getRuntimeField('configProveedores');
  if (!isObjectRecord(actualCfg)) {
    patchRuntimeState({
      configProveedores: { proveedorActivo: config.proveedorActivo, keys: { ...config.keys }, modelos: { ...config.modelos } },
    });
  } else {
    actualCfg.proveedorActivo = config.proveedorActivo;
    asegurarSubObjeto(actualCfg, 'keys', config.keys);
    asegurarSubObjeto(actualCfg, 'modelos', config.modelos);
  }
  const copiaEstado = { ...estado, modelosChat: [...estado.modelosChat], modelosEmbed: [...estado.modelosEmbed] };
  const actualEst = getRuntimeField('estadoIA');
  if (isObjectRecord(actualEst)) Object.assign(actualEst, copiaEstado);
  else patchRuntimeState({ estadoIA: copiaEstado });
  patchRuntimeState({ modoSalidaIA: modoSalida });
}

export function sincronizarTextoMensajeMapLegacy(msgId: string, texto: string): void {
  const actual = getRuntimeField('_liraTextosMap');
  const mapa = isObjectRecord(actual) ? actual : {};
  mapa[msgId] = texto;
  if (!isObjectRecord(actual)) patchRuntimeState({ _liraTextosMap: mapa });
}

export function sincronizarSnippetMapLegacy(texto: string): string {
  const actual = getRuntimeField('_liraSnippetsMap');
  const mapa = isObjectRecord(actual) ? actual : {};
  const seqPrev = getRuntimeField<number>('_liraSnippetSeq');
  const seq = (typeof seqPrev === 'number' ? seqPrev : 0) + 1;
  const key = `lira_snip_${seq}`;
  mapa[key] = texto;
  patchRuntimeState({ _liraSnippetsMap: mapa, _liraSnippetSeq: seq });
  return key;
}

export function aplicarResaltadoBusquedaLegacy(rects: unknown, bbox: unknown, pagObjetivoReal: number): void {
  patchRuntimeState({ resaltadoBusqueda: rects, resaltadoBBox: bbox, resaltadoPagina: pagObjetivoReal });
  invocarServicioApp('dibujar');
}

export function sincronizarEstadoAudioIALegacy(estado: unknown): void {
  patchRuntimeState({ liraAIAudioState: estado });
}

export function registrarPuenteConfigBase(cb: object): void { registrarServiciosApp(cb as Record<string, unknown>); }
export function registrarPuenteConfigEstiloDuckingTrad(cb: object): void { registrarServiciosApp(cb as Record<string, unknown>); }
export function registrarPuenteConfigVoiceLab(cb: object): void { registrarServiciosApp(cb as Record<string, unknown>); }
export function registrarPuenteConfigTabs(cb: object): void { registrarServiciosApp(cb as Record<string, unknown>); }
export function sincronizarPrivacidadLegacy(activo: boolean): void { patchRuntimeState({ modoPrivacidadEstricta: activo }); }
export function sincronizarMisAtajosLegacy(mapa: AtajosMapa): void { patchRuntimeState({ misAtajos: { ...mapa } }); }
export function sincronizarPrecargaHojasLegacy(valor: number): void { patchRuntimeState({ precargaHojas: valor }); }
export function registrarCancelarCapturaAtajoLegacy(fn: (() => void) | null): void {
  if (fn) patchRuntimeState({ _cancelarCapturaAtajo: fn });
  else deleteRuntimeField('_cancelarCapturaAtajo');
}
export function sincronizarVozPrivacidadLegacy(vozId: string): void {
  patchRuntimeState({ vozIntencionUsuario: vozId, vozPredeterminada: vozId });
}
export function sincronizarNivelZoomPDFLegacy(zoom: number): void { patchRuntimeState({ nivelZoomPDF: zoom }); }
export function sincronizarSubtituloPalabrasLegacy(palabras: HTMLSpanElement[], ultimoIdx: number): void {
  patchRuntimeState({ subtituloPalabrasActuales: palabras, ultimoIdxSubtituloKaraoke: ultimoIdx });
}
export function sincronizarUltimoIdxSubtituloLegacy(idx: number): void { patchRuntimeState({ ultimoIdxSubtituloKaraoke: idx }); }
export function establecerPerfilEqPiperLegacy(perfil: string): void { patchRuntimeState({ perfilEqPiperActivo: perfil }); }
export function sincronizarEstadoBuscadorLegacy(parcial: object): void { patchRuntimeState(parcial as Record<string, unknown>); }
export function sincronizarEstadoOcrLegacy(parcial: object): void { patchRuntimeState(parcial as Record<string, unknown>); }
export function sincronizarEstadoCapturaLegacy(parcial: object): void { patchRuntimeState(parcial as Record<string, unknown>); }
export function sincronizarEstadoMoverFigurasLegacy(parcial: object): void { patchRuntimeState(parcial as Record<string, unknown>); }
export function invocarFuncionWindowPorNombre(nombre: string): void { invocarServicioApp(nombre); }
