import {
  aplicarMascaraParentesisLegacy,
  cambiarPaginaAudioLegacy,
  dibujarAudioLegacy,
  esPrivacidadActivaAudio,
  leerContextoTeatroAudioLegacy,
  leerDatosPaginaAudioLegacy,
  leerEstadoPausaYContextoLegacy,
  leerEstadoTimersAudioLegacy,
  leerLeyendoAudioLegacy,
  leerVozActualSecuenciaLegacy,
  restaurarOracionesRecortadasAudioLegacy,
  } from '../../core/runtime/audioRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { $modoCapturaTeatro } from '../../components/teatro/teatroState';
import { $modoLectura } from '../../store';
import { resolverVozSeguraParaLectura } from './karaokeControles';
import { hablarTexto } from './karaokeHablar';
import { sanitizarMotorTraduccionPrivacidad } from './karaokePure';
import {
  mostrarSubtituloSiCorresponde,
  obtenerTraduccionOptimizada,
  programarHornoProactivo,
  reproducirModoAprendizajeDual,
  reproducirModoSoloTraduccion,
} from './karaokeTraduccion';
import type { ConfigTraduccionSecuencia, OracionKaraoke, PalabraKaraokeVisual } from './types';

export interface SecuenciaPlaybackDeps {
  detenerLectura: (resetUI?: boolean) => void;
  reproducirSecuencia: (idx: number, esAutomatico?: boolean) => Promise<void>;
}

const timersSecuencia = new Set<ReturnType<typeof setTimeout>>();

function programarTimerSecuencia(fn: () => void, ms: number): void {
  const id = setTimeout(() => {
    timersSecuencia.delete(id);
    fn();
  }, ms);
  timersSecuencia.add(id);
}

export function limpiarTimersSecuencia(): void {
  for (const id of timersSecuencia) clearTimeout(id);
  timersSecuencia.clear();
}

export function manejarFinDePaginaLectura(detenerLecturaFn: (resetUI?: boolean) => void): void {
  detenerLecturaFn(true);
  const chkAuto = typeof document !== 'undefined'
    ? (document.getElementById('chk-auto-avance') as HTMLInputElement | null)
    : null;
  const { tutorialActivo } = leerEstadoPausaYContextoLegacy();
  const datos = leerDatosPaginaAudioLegacy();
  if (tutorialActivo || !chkAuto?.checked || !datos?.oraciones?.length) return;

  const { timerAutoAvance } = leerEstadoTimersAudioLegacy();
  if (timerAutoAvance !== null) clearTimeout(timerAutoAvance);
  const nuevoTimer = setTimeout(() => cambiarPaginaAudioLegacy(1), 500);
  sincronizarEstadoEngine({ autoContinuarLectura: true, timerAutoAvance: nuevoTimer });
}

function leerConfigTraduccionSecuencia(): ConfigTraduccionSecuencia {
  const getChk = (id: string): boolean =>
    typeof document !== 'undefined'
      ? Boolean((document.getElementById(id) as HTMLInputElement | null)?.checked)
      : false;
  const getVal = (id: string, def: string): string =>
    typeof document !== 'undefined'
      ? ((document.getElementById(id) as HTMLSelectElement | null)?.value || def)
      : def;
  return {
    activa: getChk('chk-traduccion-activa'),
    origen: getVal('sel-traduccion-origen', 'auto'),
    destino: getVal('sel-traduccion-destino', 'es'),
    motor: sanitizarMotorTraduccionPrivacidad(
      getVal('sel-traduccion-motor', 'online'),
      esPrivacidadActivaAudio()
    ),
    modo: getVal('sel-traduccion-modo', 'solo_traduccion'),
  };
}

function prepararOracionActualSecuencia(idx: number, oracion: OracionKaraoke | undefined): void {
  const { oracionRecortadaIdx } = leerEstadoPausaYContextoLegacy();
  if (oracionRecortadaIdx !== -1 && oracionRecortadaIdx !== idx) {
    restaurarOracionesRecortadasAudioLegacy();
    sincronizarEstadoEngine({ _oracionRecortadaActivaIdx: -1 });
  }
  const { requestID_Karaoke } = leerEstadoTimersAudioLegacy();
  if (requestID_Karaoke !== null) cancelAnimationFrame(requestID_Karaoke);
  sincronizarEstadoEngine({
    indiceOracion: idx,
    oracionActiva: oracion ?? null,
    requestID_Karaoke: null,
    partituraActual: null,
    progresoFraccional: 0,
    palabraKaraoke: null,
  });
}

function prepararPalabrasVisualesSecuencia(oracion: OracionKaraoke): {
  textoParaAudio: string;
  textoClean: string;
  listaVisual: PalabraKaraokeVisual[];
} {
  const textoParaAudio = String(oracion.texto || '');
  const res = aplicarMascaraParentesisLegacy(oracion.palabras || []);
  for (const p of res.listaVisual) p.yaLeida = false;
  sincronizarEstadoEngine({
    listaPalabrasActuales: res.listaVisual,
    ...(res.listaVisual.length > 0 ? { palabraKaraoke: res.listaVisual[0] } : {}),
  });
  if (res.listaVisual.length > 0) dibujarAudioLegacy();
  return {
    textoParaAudio,
    textoClean: res.textoClean || textoParaAudio,
    listaVisual: res.listaVisual,
  };
}

function aplicarScrollOracion(
  idx: number,
  oracion: OracionKaraoke,
  total: number,
  factorZoom = 1
): void {
  if (typeof document === 'undefined' || idx >= total - 1 || !oracion.rects?.length) return;
  const chkSeguir = document.getElementById('chk-seguimiento') as HTMLInputElement | null;
  if (!chkSeguir?.checked) return;
  try {
    const visor = document.getElementById('visor-container');
    if (visor) {
      visor.scrollTo({
        top: oracion.rects[0][1] * factorZoom - visor.clientHeight / 3,
        behavior: 'smooth',
      });
    }
  } catch (e) {
    console.warn('Error en scroll:', e);
  }
}

async function despacharTraduccionSecuencia(
  idx: number,
  textoParaAudio: string,
  textoClean: string,
  vozActual: string,
  tradCfg: ConfigTraduccionSecuencia,
  esAutomatico: boolean,
  reproducirSecuenciaFn: (idx: number, esAutomatico?: boolean) => Promise<void>
): Promise<boolean> {
  if (!tradCfg.activa) return false;
  const deps = { hablarTexto, reproducirSecuencia: reproducirSecuenciaFn };
  if (tradCfg.modo === 'solo_traduccion') {
    return reproducirModoSoloTraduccion(idx, textoClean, vozActual, tradCfg, esAutomatico, deps);
  }
  if (tradCfg.modo === 'aprendizaje') {
    reproducirModoAprendizajeDual(idx, textoParaAudio, textoClean, vozActual, tradCfg, deps);
    return true;
  }
  sincronizarEstadoEngine({ subtituloEsAudioDirecto: false });
  obtenerTraduccionOptimizada(textoClean, tradCfg.origen, tradCfg.destino, tradCfg.motor)
    .then((res) => mostrarSubtituloSiCorresponde(res, idx, tradCfg))
    .catch((e) => console.warn('Error en subtítulo:', e));
  return false;
}

function actualizarTextoLecturaDOM(textoParaAudio: string): void {
  if (typeof document === 'undefined') return;
  const cajaTexto = document.getElementById('texto-lectura');
  if (cajaTexto) cajaTexto.innerText = textoParaAudio;
}

async function lanzarOracionEnSecuencia(
  idx: number,
  oracion: OracionKaraoke,
  totalOraciones: number,
  factorZoom: number,
  esAutomatico: boolean,
  reproducirSecuenciaFn: (idx: number, esAutomatico?: boolean) => Promise<void>
): Promise<void> {
  const { textoParaAudio, textoClean, listaVisual } = prepararPalabrasVisualesSecuencia(oracion);
  if (listaVisual.length === 0 && !textoParaAudio.trim()) {
    programarTimerSecuencia(() => { void reproducirSecuenciaFn(idx + 1); }, 10);
    return;
  }

  const { teatroActivo } = leerContextoTeatroAudioLegacy();
  const esModoMarcaje =
    teatroActivo &&
    ($modoCapturaTeatro.get() === 'marcaje' || $modoLectura.get() === 'comic');
  const tieneMarcaTeatro = Boolean(esModoMarcaje && oracion.personaje_teatro);
  const vozCandidata =
    tieneMarcaTeatro && oracion.voz_teatro
      ? oracion.voz_teatro
      : leerVozActualSecuenciaLegacy();
  const vozActual = resolverVozSeguraParaLectura(vozCandidata);
  const tradCfg = leerConfigTraduccionSecuencia();
  programarHornoProactivo(idx, vozActual, tradCfg);
  actualizarTextoLecturaDOM(textoParaAudio);
  dibujarAudioLegacy();
  aplicarScrollOracion(idx, oracion, totalOraciones, factorZoom);
  sincronizarEstadoEngine({ contadorPalabrasOracion: 0, colaEsperaPalabras: [], duracionAudioAcumulada: 0 });

  if (await despacharTraduccionSecuencia(idx, textoParaAudio, textoClean, vozActual, tradCfg, esAutomatico, reproducirSecuenciaFn)) {
    return;
  }
  sincronizarEstadoEngine({ subtituloEsAudioDirecto: false });
  void hablarTexto(
    textoParaAudio,
    () => { if (leerLeyendoAudioLegacy()) void reproducirSecuenciaFn(idx + 1, true); },
    listaVisual,
    vozActual,
    esAutomatico,
    esModoMarcaje || tieneMarcaTeatro
  );
}

export async function ejecutarPasoSecuencia(
  idx: number,
  esAutomatico: boolean,
  deps: SecuenciaPlaybackDeps
): Promise<void> {
  const datos = leerDatosPaginaAudioLegacy();
  if (!leerLeyendoAudioLegacy() || !datos?.oraciones) {
    deps.detenerLectura(true);
    return;
  }
  if (idx < 0 || idx >= datos.oraciones.length) {
    manejarFinDePaginaLectura(deps.detenerLectura);
    return;
  }

  const oracion = datos.oraciones[idx];
  prepararOracionActualSecuencia(idx, oracion);
  if (!oracion) {
    programarTimerSecuencia(() => { void deps.reproducirSecuencia(idx + 1); }, 10);
    return;
  }

  await lanzarOracionEnSecuencia(
    idx,
    oracion,
    datos.oraciones.length,
    datos.factor_zoom ?? 1,
    esAutomatico,
    deps.reproducirSecuencia
  );
}
