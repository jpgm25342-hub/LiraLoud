import { liraAlertLegacy, liraConfirmLegacy } from '../../compat/configLegacyHelpers';
import { guardarAjustesParciales } from '../../store';
import type { AjustesLectura, RpcStatusResponse } from '../../types/bridge';
import { $blendsKokoro, $estadoVoiceLab, asegurarAjustesHidratadosConfig } from './configState';
import {
  convertirBlobAudioAWav, crearEstadoGrabacionVoiceLab, formatearErrorVoiceLab,
  iniciarODetenerGrabacionGenerica, leerBlobABase64, refrescarCatalogoYSeleccionarVozLab,
  reproducirMuestraPCM, resolverNombreVozLab,
} from './configVoiceLabAudio';
import { calcularPesosBlendKokoro, resolverIdiomaDesdeAcento } from './configVoiceLabCatalogo';
import type { EstadoVoiceLabConfig, KokoroBlendItem } from './types';

const estadoGrabacionKokoro = crearEstadoGrabacionVoiceLab();
const CAMPO_A_AJUSTE: ReadonlyArray<readonly [keyof EstadoVoiceLabConfig, keyof AjustesLectura]> = [
  ['vozA', 'kokoro_blend_voza'], ['vozB', 'kokoro_blend_vozb'], ['vozC', 'kokoro_blend_vozc'],
  ['ratioAB', 'kokoro_blend_ratio'], ['pesoC', 'kokoro_blend_pesoc'], ['acento', 'kokoro_blend_acento'],
  ['perfilEq', 'kokoro_blend_eq'], ['expresividad', 'kokoro_blend_expresividad'], ['cadencia', 'kokoro_blend_cadencia'],
];

function patchEstado(parcial: Partial<EstadoVoiceLabConfig>): void { $estadoVoiceLab.set({ ...$estadoVoiceLab.get(), ...parcial }); }
function leerStr(val: unknown, def: string): string { return typeof val === 'string' && val ? val : def; }
function leerNum(val: unknown, def: number): number { const n = Number(val); return Number.isFinite(n) ? n : def; }
function decodificarSeguro(val: string | undefined, def: string): string {
  if (!val) return def; try { return decodeURIComponent(val); } catch { return val; }
}
function extraerBlendId(res: RpcStatusResponse | null): string | null {
  const blend = res?.blend;
  return typeof blend === 'object' && blend !== null && typeof (blend as { id?: unknown }).id === 'string' ? (blend as { id: string }).id : null;
}

function construirVoiceKey(s: EstadoVoiceLabConfig): string {
  const p = calcularPesosBlendKokoro(s.ratioAB, s.vozC, s.pesoC);
  const base = `${s.vozA}:${p.pA.toFixed(2)}+${s.vozB}:${p.pB.toFixed(2)}`;
  return s.vozC !== 'ninguna' && p.pesoC > 0 ? `${base}+${s.vozC}:${p.pC.toFixed(2)}` : base;
}

export function actualizarCampoVoiceLab(parcial: Partial<EstadoVoiceLabConfig>, persistir = true): void {
  patchEstado(parcial);
  if (!persistir) return;
  const patch: Partial<AjustesLectura> = {};
  for (const [campo, claveAjuste] of CAMPO_A_AJUSTE) {
    if (Object.prototype.hasOwnProperty.call(parcial, campo)) patch[claveAjuste] = parcial[campo] as AjustesLectura[keyof AjustesLectura];
  }
  if (Object.keys(patch).length === 0) return;
  void (async () => { await asegurarAjustesHidratadosConfig(); await guardarAjustesParciales(patch); })();
}

function leerSelectOMantener(id: string, actual: string): string {
  const el = document.getElementById(id);
  return el instanceof HTMLSelectElement && el.value ? el.value : actual;
}
function leerRangeOMantener(id: string, actual: number): number {
  const el = document.getElementById(id);
  if (!(el instanceof HTMLInputElement)) return actual;
  const n = Number.parseInt(el.value, 10);
  return Number.isFinite(n) ? n : actual;
}
export function actualizarEtiquetasBlendKokoro(): void {
  if (typeof document === 'undefined') return;
  const s = $estadoVoiceLab.get();
  const vozC = leerSelectOMantener('sel-kokoro-blend-vozc', s.vozC);
  const pesoC = leerRangeOMantener('rng-kokoro-blend-pesoc', s.pesoC);
  const ratioAB = leerRangeOMantener('rng-kokoro-blend-ratio', s.ratioAB);
  if (vozC !== s.vozC || pesoC !== s.pesoC || ratioAB !== s.ratioAB) patchEstado({ vozC, pesoC, ratioAB });
}

async function invocarProbarMezcla(voiceKey: string, acento: string, frase: string, exp: number, cad: number): Promise<RpcStatusResponse | null> {
  const fn = typeof window !== 'undefined' ? window.eel?.probar_muestra_kokoro_blend : undefined;
  if (typeof fn !== 'function') return null;
  try { return await fn(voiceKey, acento, frase, exp, cad)(); } catch { return await fn(voiceKey, acento, frase)(); }
}
export async function probarMezclaKokoroLive(): Promise<boolean> {
  const s = $estadoVoiceLab.get();
  const nombreVoz = s.nombre.trim();
  const frase = nombreVoz ? `Hola, esta es una prueba de mi nueva voz ${nombreVoz} con Kokoro.` : 'Hola, esta es una prueba de mezcla personalizada con el motor neuronal Kokoro.';
  patchEstado({ probando: true });
  try {
    const res = await invocarProbarMezcla(construirVoiceKey(s), s.acento, frase, s.expresividad, s.cadencia);
    if (res?.exito && typeof res.pcm_b64 === 'string') {
      reproducirMuestraPCM(res.pcm_b64, typeof res.sr === 'number' ? res.sr : 24000, s.perfilEq);
      return true;
    }
    await liraAlertLegacy(`No se pudo generar la muestra: ${String(res?.error ?? 'Error desconocido')}`, 'error');
    return false;
  } catch (err) {
    await liraAlertLegacy(`Error al generar muestra: ${formatearErrorVoiceLab(err)}`, 'error');
    return false;
  } finally { patchEstado({ probando: false }); }
}
async function invocarGuardarMezcla(nombre: string, s: EstadoVoiceLabConfig): Promise<RpcStatusResponse | null> {
  const fn = typeof window !== 'undefined' ? window.eel?.guardar_nueva_mezcla_kokoro : undefined;
  if (typeof fn !== 'function') return null;
  const p = calcularPesosBlendKokoro(s.ratioAB, s.vozC, s.pesoC);
  const lang = resolverIdiomaDesdeAcento(s.acento);
  try { return await fn(nombre, s.vozA, p.pA, s.vozB, p.pB, s.acento, lang, s.vozC, p.pC, s.perfilEq, s.expresividad, s.cadencia)(); }
  catch { return await fn(nombre, s.vozA, p.pA, s.vozB, p.pB, s.acento, lang)(); }
}

export async function guardarMezclaKokoroLive(): Promise<boolean> {
  const sugerido = `Voz Personalizada ${Math.floor(Math.random() * 900 + 100)}`;
  const nombre = await resolverNombreVozLab($estadoVoiceLab.get().nombre, 'txt-kokoro-blend-nombre', 'Introduce un nombre para tu voz personalizada:', sugerido);
  if (!nombre) return false;
  patchEstado({ nombre, guardando: true });
  try {
    const res = await invocarGuardarMezcla(nombre, $estadoVoiceLab.get());
    if (res?.exito) {
      await cargarYRenderizarMezclasKokoroUI();
      await refrescarCatalogoYSeleccionarVozLab(extraerBlendId(res));
      patchEstado({ nombre: '', guardando: false, guardadoReciente: true });
      setTimeout(() => patchEstado({ guardadoReciente: false }), 1600);
      return true;
    }
    await liraAlertLegacy(`Error al guardar mezcla: ${String(res?.error ?? 'Error desconocido')}`, 'error');
  } catch (err) {
    await liraAlertLegacy(`Error al guardar: ${formatearErrorVoiceLab(err)}`, 'error');
  }
  patchEstado({ guardando: false });
  return false;
}

async function ejecutarCrearVozMuestra(
  nombre: string, blob: Blob, fileName: string, prefijoErr: string, onExito: () => void, onFin: () => void
): Promise<boolean> {
  const fn = typeof window !== 'undefined' ? window.eel?.crear_voz_desde_muestra : undefined;
  if (typeof fn !== 'function') { onFin(); return false; }
  const s = $estadoVoiceLab.get();
  try {
    const b64 = await leerBlobABase64(blob);
    const res = await fn(nombre, b64, fileName, s.acento, resolverIdiomaDesdeAcento(s.acento), s.perfilEq)();
    if (res?.exito) {
      onExito();
      await cargarYRenderizarMezclasKokoroUI();
      await refrescarCatalogoYSeleccionarVozLab(extraerBlendId(res));
      setTimeout(onFin, 2000);
      return true;
    }
    await liraAlertLegacy(`${prefijoErr}: ${String(res?.error ?? 'Error desconocido')}`, 'error');
  } catch (err) {
    await liraAlertLegacy(`${prefijoErr}: ${formatearErrorVoiceLab(err)}`, 'error');
  }
  onFin();
  return false;
}

export async function procesarArchivoMuestraAudio(inputElement: HTMLInputElement | null): Promise<boolean> {
  const file = inputElement?.files?.[0];
  if (!file) return false;
  inputElement.value = '';
  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ').trim();
  const sugerido = baseName ? `Voz ${baseName}` : 'Mi Voz Muestra';
  const nombre = await resolverNombreVozLab($estadoVoiceLab.get().nombre, 'txt-kokoro-blend-nombre', 'Introduce un nombre para tu nueva voz:', sugerido);
  if (!nombre) return false;
  patchEstado({ nombre, cargandoArchivo: true, textoBtnArchivo: 'Afinando voz...' });
  return ejecutarCrearVozMuestra(
    nombre, file, file.name, 'Error al procesar la muestra',
    () => patchEstado({ nombre: '', textoBtnArchivo: '¡Voz creada!' }),
    () => patchEstado({ cargandoArchivo: false, textoBtnArchivo: 'Cargar Audio...' })
  );
}

function restaurarEstadoGrabacionKokoro(): void {
  patchEstado({ grabando: false, procesandoGrabacion: false, textoBtnGrabar: 'Grabar Voz', tiempoGrabacion: '00:00' });
}

async function procesarGrabacionKokoro(audioBlob: Blob): Promise<void> {
  const sugerido = `Mi Voz Grabada ${Math.floor(Math.random() * 900 + 100)}`;
  const nombre = await resolverNombreVozLab($estadoVoiceLab.get().nombre, 'txt-kokoro-blend-nombre', 'Introduce un nombre para tu nueva voz grabada:', sugerido);
  if (!nombre) { restaurarEstadoGrabacionKokoro(); return; }
  patchEstado({ textoBtnGrabar: 'Afinando voz...' });
  try {
    const wavBlob = await convertirBlobAudioAWav(audioBlob);
    await ejecutarCrearVozMuestra(
      nombre, wavBlob, 'grabacion.wav', 'Error al afinar la voz grabada',
      () => patchEstado({ textoBtnGrabar: '¡Voz creada!' }),
      restaurarEstadoGrabacionKokoro
    );
  } catch (err) {
    await liraAlertLegacy(`Error al afinar la voz grabada: ${formatearErrorVoiceLab(err)}`, 'error');
    restaurarEstadoGrabacionKokoro();
  }
}

export async function toggleGrabacionMuestraAudio(): Promise<void> {
  await iniciarODetenerGrabacionGenerica(estadoGrabacionKokoro, {
    msgCorta: 'La grabación fue demasiado corta. Habla al menos de 4 a 10 segundos para afinar la voz.',
    msgPermisoDenegado: 'Acceso al micrófono denegado. Puedes usar el botón "Cargar Audio..." para subir una grabación.',
    onInicioGrabacion: (t) => patchEstado({ grabando: true, procesandoGrabacion: false, textoBtnGrabar: 'Detener', tiempoGrabacion: t }),
    onTiempo: (t) => patchEstado({ tiempoGrabacion: t }),
    onProcesando: () => patchEstado({ grabando: false, procesandoGrabacion: true, textoBtnGrabar: 'Procesando...' }),
    onRestaurar: restaurarEstadoGrabacionKokoro,
    onAudioListo: procesarGrabacionKokoro,
  });
}

export async function eliminarMezclaKokoroLive(blendId: string): Promise<boolean> {
  if (!await liraConfirmLegacy('¿Deseas eliminar esta mezcla de voz personalizada?', 'borrar')) return false;
  const fn = typeof window !== 'undefined' ? window.eel?.eliminar_mezcla_kokoro : undefined;
  if (typeof fn !== 'function') return false;
  try {
    const res = await fn(blendId)();
    const ok = typeof res === 'boolean' ? res : Boolean(res && res.exito !== false && res.ok !== false);
    if (!ok) return false;
    await cargarYRenderizarMezclasKokoroUI();
    await refrescarCatalogoYSeleccionarVozLab();
    return true;
  } catch (err) {
    console.error('Error al eliminar mezcla:', err);
    return false;
  }
}

function normalizarBlendItem(raw: Record<string, unknown>): KokoroBlendItem {
  const nombre = leerStr(raw.nombre, '');
  const nombreSimple = leerStr(raw.nombre_simple, nombre)
    .replace('⚡ 🧪 Kokoro: ', '').replace('Kokoro: ', '').replace(' (Mezcla)', '').replace(' (Muestra)', '');
  const tipoOrigen = leerStr(raw.tipo_origen, 'mezcla');
  const interpolacionDesc = leerStr(raw.interpolacion_desc, '');
  const voiceKey = leerStr(raw.voice_key, '');
  const formula = tipoOrigen === 'muestra_audio'
    ? (interpolacionDesc ? `Muestra: ${interpolacionDesc}` : 'Muestra afinada')
    : (voiceKey || `${leerStr(raw.voz_a, 'A')} + ${leerStr(raw.voz_b, 'B')}`);
  return {
    id: leerStr(raw.id, ''), nombre, nombreSimple, formula, voiceKey,
    acento: leerStr(raw.espeak_voice, 'es'), perfilEq: leerStr(raw.perfil_eq, 'estudio'), tipoOrigen, interpolacionDesc,
  };
}

export async function cargarYRenderizarMezclasKokoroUI(): Promise<KokoroBlendItem[]> {
  const fn = typeof window !== 'undefined' ? window.eel?.cargar_kokoro_blends : undefined;
  if (typeof fn !== 'function') return $blendsKokoro.get();
  patchEstado({ cargandoLista: true });
  try {
    const raw = await fn()();
    const lista = Array.isArray(raw)
      ? raw.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null).map(normalizarBlendItem)
      : [];
    $blendsKokoro.set(lista);
    return lista;
  } catch (err) {
    console.error('Error al renderizar mezclas Kokoro:', err);
    return $blendsKokoro.get();
  } finally {
    patchEstado({ cargandoLista: false });
  }
}

export async function reproducirMuestraRapidaBlend(
  keyEncoded: string, acentoEncoded: string, nombreEncoded: string, eqEncoded?: string
): Promise<boolean> {
  const fn = typeof window !== 'undefined' ? window.eel?.probar_muestra_kokoro_blend : undefined;
  if (typeof fn !== 'function') return false;
  try {
    const frase = `Hola, estás escuchando la voz ${decodificarSeguro(nombreEncoded, '')} generada con Kokoro.`;
    const res = await fn(decodificarSeguro(keyEncoded, ''), decodificarSeguro(acentoEncoded, 'es'), frase)();
    if (res?.exito && typeof res.pcm_b64 === 'string') {
      reproducirMuestraPCM(res.pcm_b64, typeof res.sr === 'number' ? res.sr : 24000, decodificarSeguro(eqEncoded, 'estudio'));
      return true;
    }
    return false;
  } catch (err) {
    console.error('Error en muestra rápida:', err);
    return false;
  }
}

export function sincronizarVoiceLabDesdeAjustes(ajustes: AjustesLectura): void {
  actualizarCampoVoiceLab({
    vozA: leerStr(ajustes.kokoro_blend_voza, 'ef_dora'), vozB: leerStr(ajustes.kokoro_blend_vozb, 'af_bella'),
    vozC: leerStr(ajustes.kokoro_blend_vozc, 'ninguna'), ratioAB: leerNum(ajustes.kokoro_blend_ratio, 70),
    pesoC: leerNum(ajustes.kokoro_blend_pesoc, 0), acento: leerStr(ajustes.kokoro_blend_acento, 'es-419'),
    perfilEq: leerStr(ajustes.kokoro_blend_eq, 'estudio'), expresividad: leerNum(ajustes.kokoro_blend_expresividad, 1.0),
    cadencia: leerNum(ajustes.kokoro_blend_cadencia, 1.0),
  }, false);
  actualizarEtiquetasBlendKokoro();
}
