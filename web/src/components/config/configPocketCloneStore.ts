import { liraAlertLegacy, liraConfirmLegacy } from '../../compat/configLegacyHelpers';
import type { RpcStatusResponse } from '../../types/bridge';
import { $clonesPocket, $estadoPocketClone } from './configState';
import {
  convertirBlobAudioAWav,
  crearEstadoGrabacionVoiceLab,
  formatearErrorVoiceLab,
  iniciarODetenerGrabacionGenerica,
  leerBlobABase64,
  refrescarCatalogoYSeleccionarVozLab,
  reproducirMuestraPCM,
  resolverNombreVozLab,
} from './configVoiceLabAudio';
import type { EstadoPocketCloneConfig, PocketCloneItem } from './types';

const estadoGrabacionPocket = crearEstadoGrabacionVoiceLab();

function patchEstado(parcial: Partial<EstadoPocketCloneConfig>): void {
  $estadoPocketClone.set({ ...$estadoPocketClone.get(), ...parcial });
}

function leerStr(val: unknown, def: string): string {
  return typeof val === 'string' && val ? val : def;
}

function decodificarSeguro(val: string, def: string): string {
  try { return decodeURIComponent(val); } catch { return def; }
}

function extraerClonId(res: RpcStatusResponse | null): string | null {
  const clon = res?.clon;
  if (typeof clon === 'object' && clon !== null) {
    const id = (clon as { id?: unknown }).id;
    if (typeof id === 'string' && id) return id;
  }
  return null;
}

export function actualizarNombrePocketClone(nombre: string): void {
  patchEstado({ nombre });
}

async function enviarClonPocket(nombre: string, b64: string, fileName: string): Promise<RpcStatusResponse | null> {
  const fn = typeof window !== 'undefined' ? window.eel?.clonar_voz_pocket : undefined;
  if (typeof fn !== 'function') return null;
  return fn(nombre, b64, fileName, 'spanish')();
}

export async function procesarArchivoClonPocket(inputElement: HTMLInputElement | null): Promise<boolean> {
  const file = inputElement?.files?.[0];
  if (!file) return false;
  inputElement.value = '';
  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ').trim();
  const sugerido = baseName ? `Clon ${baseName}` : 'Mi Voz Clonada';
  const nombre = await resolverNombreVozLab(
    $estadoPocketClone.get().nombre, 'txt-pocket-clone-nombre', 'Introduce un nombre para tu nueva voz clonada:', sugerido
  );
  if (!nombre) return false;
  patchEstado({ nombre, cargandoArchivo: true, textoBtnArchivo: 'Clonando voz...' });
  try {
    const res = await enviarClonPocket(nombre, await leerBlobABase64(file), file.name);
    if (res?.exito) {
      patchEstado({ nombre: '', textoBtnArchivo: '¡Voz clonada!' });
      await cargarYRenderizarClonesPocketUI();
      await refrescarCatalogoYSeleccionarVozLab(extraerClonId(res));
      setTimeout(() => patchEstado({ cargandoArchivo: false, textoBtnArchivo: 'Cargar Audio...' }), 2000);
      return true;
    }
    await liraAlertLegacy(`Error al clonar voz: ${String(res?.error ?? 'Error desconocido')}`, 'error');
  } catch (err) {
    await liraAlertLegacy(`Error al clonar voz: ${formatearErrorVoiceLab(err)}`, 'error');
  }
  patchEstado({ cargandoArchivo: false, textoBtnArchivo: 'Cargar Audio...' });
  return false;
}

function restaurarEstadoGrabacionPocket(): void {
  patchEstado({ grabando: false, procesandoGrabacion: false, textoBtnGrabar: 'Grabar Voz', tiempoGrabacion: '00:00' });
}

async function procesarGrabacionClonPocket(audioBlob: Blob): Promise<void> {
  const sugerido = `Mi Voz Clonada ${Math.floor(Math.random() * 900 + 100)}`;
  const nombre = await resolverNombreVozLab(
    $estadoPocketClone.get().nombre, 'txt-pocket-clone-nombre', 'Introduce un nombre para tu nueva voz clonada:', sugerido
  );
  if (!nombre) { restaurarEstadoGrabacionPocket(); return; }
  patchEstado({ textoBtnGrabar: 'Clonando voz...' });
  try {
    const wavBlob = await convertirBlobAudioAWav(audioBlob);
    const res = await enviarClonPocket(nombre, await leerBlobABase64(wavBlob), 'grabacion.wav');
    if (res?.exito) {
      patchEstado({ nombre: '', textoBtnGrabar: '¡Voz clonada!' });
      await cargarYRenderizarClonesPocketUI();
      await refrescarCatalogoYSeleccionarVozLab(extraerClonId(res));
      setTimeout(restaurarEstadoGrabacionPocket, 2000);
      return;
    }
    await liraAlertLegacy(`Error al procesar la grabación: ${String(res?.error ?? 'Error desconocido')}`, 'error');
  } catch (err) {
    await liraAlertLegacy(`Error al clonar voz grabada: ${formatearErrorVoiceLab(err)}`, 'error');
  }
  restaurarEstadoGrabacionPocket();
}

export async function toggleGrabacionClonPocket(): Promise<void> {
  await iniciarODetenerGrabacionGenerica(estadoGrabacionPocket, {
    msgCorta: 'La grabación fue demasiado corta. Habla o susurra de 4 a 10 segundos para clonar la voz.',
    msgPermisoDenegado: 'Acceso al micrófono denegado. Puedes usar el botón "Cargar Audio..." para subir una grabación.',
    onInicioGrabacion: (t) => patchEstado({ grabando: true, procesandoGrabacion: false, textoBtnGrabar: 'Detener', tiempoGrabacion: t }),
    onTiempo: (t) => patchEstado({ tiempoGrabacion: t }),
    onProcesando: () => patchEstado({ grabando: false, procesandoGrabacion: true, textoBtnGrabar: 'Procesando...' }),
    onRestaurar: restaurarEstadoGrabacionPocket,
    onAudioListo: procesarGrabacionClonPocket,
  });
}

function normalizarClonPocketItem(raw: Record<string, unknown>): PocketCloneItem {
  const nombre = leerStr(raw.nombre, '');
  const nombreSimple = leerStr(raw.nombre_simple, nombre).replace('Clon: ', '').replace(' (Pocket AI)', '');
  return { id: leerStr(raw.id, ''), nombre, nombreSimple };
}

export async function cargarYRenderizarClonesPocketUI(): Promise<PocketCloneItem[]> {
  const fn = typeof window !== 'undefined' ? window.eel?.listar_clones_pocket : undefined;
  if (typeof fn !== 'function') return $clonesPocket.get();
  patchEstado({ cargandoLista: true });
  try {
    const raw = await fn()();
    const lista = Array.isArray(raw)
      ? raw.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null).map(normalizarClonPocketItem)
      : [];
    $clonesPocket.set(lista);
    return lista;
  } catch (err) {
    console.error('Error al renderizar clones Pocket:', err);
    return $clonesPocket.get();
  } finally {
    patchEstado({ cargandoLista: false });
  }
}

export async function probarMuestraClonPocket(idEncoded: string, nombreEncoded: string): Promise<boolean> {
  const voiceId = decodificarSeguro(idEncoded, idEncoded);
  const nombre = decodificarSeguro(nombreEncoded, '');
  const fn = typeof window !== 'undefined' ? window.eel?.probar_muestra_clon_pocket : undefined;
  if (typeof fn !== 'function') return false;
  try {
    const res = await fn(voiceId, `Hola, estás escuchando la voz clonada de ${nombre} mediante Pocket AI en LiraLoud.`)();
    if (res?.exito && typeof res.pcm_b64 === 'string') {
      reproducirMuestraPCM(res.pcm_b64, typeof res.sr === 'number' ? res.sr : 24000, 'estudio');
      return true;
    }
    await liraAlertLegacy(`No se pudo generar la muestra: ${String(res?.error ?? 'Error')}`, 'error');
    return false;
  } catch (err) {
    console.error('Error al probar muestra de clon Pocket:', err);
    return false;
  }
}

export async function eliminarClonPocketLive(voiceId: string): Promise<boolean> {
  if (!await liraConfirmLegacy('¿Deseas eliminar esta voz clonada?', 'borrar')) return false;
  const fn = typeof window !== 'undefined' ? window.eel?.eliminar_clon_pocket : undefined;
  if (typeof fn !== 'function') return false;
  try {
    const res = await fn(voiceId)();
    const ok = typeof res === 'boolean' ? res : Boolean(res && res.exito !== false && res.ok !== false);
    if (!ok) return false;
    await cargarYRenderizarClonesPocketUI();
    await refrescarCatalogoYSeleccionarVozLab();
    return true;
  } catch (err) {
    console.error('Error al eliminar clon Pocket:', err);
    return false;
  }
}
