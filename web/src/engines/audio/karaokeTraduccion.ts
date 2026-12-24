import {
  aplicarMascaraParentesisLegacy,
  eelPrenderHornoParaSiguienteLegacy,
  eelTraducirTextoBackendLegacy,
  esPrivacidadActivaAudio,
  leerCachesTraduccionAudioLegacy,
  leerContextoTeatroAudioLegacy,
  leerDatosPaginaAudioLegacy,
  leerVozActualSecuenciaLegacy,
  leerIndiceOracionAudioLegacy,
  leerLeyendoAudioLegacy,
  leerListaPalabrasActualesAudioLegacy,
  leerPausaPuntoAudioLegacy,
  leerVelocidadLecturaAudioLegacy,
  mostrarSubtituloTraduccionAudioLegacy,
  } from '../../core/runtime/audioRuntime';
import { sincronizarEstadoEngine,
} from '../../core/runtime/engineRuntimeOps';
import { calcularLimitesHorno, sanitizarMotorTraduccionPrivacidad } from './karaokePure';
import type {
  ConfigTraduccionSecuencia,
  PalabraKaraokeVisual,
  ResultadoTraduccion,
} from './types';

export interface TraduccionSecuenciaDeps {
  hablarTexto: (
    texto: string,
    callback?: () => void,
    listaPalabrasVisuales?: PalabraKaraokeVisual[] | null,
    vozForzada?: string | null,
    esTransicionAutomatica?: boolean
  ) => Promise<void>;
  reproducirSecuencia: (idx: number, esAutomatico?: boolean) => Promise<void>;
}

const timersTraduccion = new Set<ReturnType<typeof setTimeout>>();

function registrarTimerTraduccion(fn: () => void, delayMs: number): void {
  const id = setTimeout(() => {
    timersTraduccion.delete(id);
    fn();
  }, delayMs);
  timersTraduccion.add(id);
}

export function cancelarTimersTraduccion(): void {
  for (const id of timersTraduccion) clearTimeout(id);
  timersTraduccion.clear();
}

function obtenerCachesTraduccion(): {
  cache: Map<string, ResultadoTraduccion>;
  promesas: Map<string, Promise<ResultadoTraduccion>>;
} {
  const existentes = leerCachesTraduccionAudioLegacy();
  const cache = existentes.cache ?? new Map<string, ResultadoTraduccion>();
  const promesas = existentes.promesas ?? new Map<string, Promise<ResultadoTraduccion>>();
  if (!existentes.cache || !existentes.promesas) {
    sincronizarEstadoEngine({ cacheTraduccionesJS: cache, promesasTraduccionJS: promesas });
  }
  return { cache, promesas };
}

export function obtenerTraduccionOptimizada(
  texto: string,
  origen: string,
  destino: string,
  motor: string
): Promise<ResultadoTraduccion> {
  if (!texto || typeof texto !== 'string' || !texto.trim()) {
    return Promise.resolve({ texto_traducido: '' });
  }
  const motorEfectivo = sanitizarMotorTraduccionPrivacidad(motor, esPrivacidadActivaAudio());
  const txtLimpio = texto.trim();
  const key = `${origen}-->${destino}::${motorEfectivo}::${txtLimpio}`;
  const { cache, promesas } = obtenerCachesTraduccion();

  const enCache = cache.get(key);
  if (enCache) return Promise.resolve(enCache);

  const enVuelo = promesas.get(key);
  if (enVuelo) return enVuelo;

  const llamada = eelTraducirTextoBackendLegacy(txtLimpio, origen, destino, motorEfectivo);
  if (!llamada) return Promise.resolve({ texto_traducido: texto });

  const promesa = llamada
    .then((res) => {
      promesas.delete(key);
      if (res && (res.texto_traducido || res.traducido)) {
        cache.set(key, res);
      }
      return res;
    })
    .catch((err) => {
      promesas.delete(key);
      console.warn('⚠️ Error en traducción optimizada:', err);
      return { texto_traducido: texto };
    });

  promesas.set(key, promesa);
  return promesa;
}

export function mostrarSubtituloSiCorresponde(
  res: ResultadoTraduccion | null | undefined,
  idxCapturado: number,
  tradCfg: ConfigTraduccionSecuencia
): void {
  const txt = res?.texto_traducido || res?.traducido;
  if (txt && leerLeyendoAudioLegacy() && leerIndiceOracionAudioLegacy() === idxCapturado) {
    mostrarSubtituloTraduccionAudioLegacy(
      txt,
      res?.origen_detectado || tradCfg.origen,
      tradCfg.destino
    );
  }
}

export async function reproducirModoSoloTraduccion(
  idx: number,
  textoClean: string,
  vozActual: string,
  tradCfg: ConfigTraduccionSecuencia,
  esAutomatico: boolean,
  deps: TraduccionSecuenciaDeps
): Promise<boolean> {
  try {
    const res = await obtenerTraduccionOptimizada(
      textoClean,
      tradCfg.origen,
      tradCfg.destino,
      tradCfg.motor
    );
    if (!leerLeyendoAudioLegacy()) return true;
    const textoTraducido = res?.texto_traducido || res?.traducido || textoClean;
    sincronizarEstadoEngine({ subtituloEsAudioDirecto: true });
    mostrarSubtituloTraduccionAudioLegacy(
      textoTraducido,
      res?.origen_detectado || tradCfg.origen,
      tradCfg.destino
    );
    void deps.hablarTexto(
      textoTraducido,
      () => { if (leerLeyendoAudioLegacy()) void deps.reproducirSecuencia(idx + 1, true); },
      leerListaPalabrasActualesAudioLegacy(),
      vozActual,
      esAutomatico
    );
    return true;
  } catch (err) {
    console.error('🔥 Error al traducir:', err);
    return false;
  }
}

function continuarTrasDual(
  idx: number,
  textoTraducido: string,
  vozActual: string,
  deps: TraduccionSecuenciaDeps
): void {
  const pausa = leerPausaPuntoAudioLegacy();
  registrarTimerTraduccion(() => {
    if (!leerLeyendoAudioLegacy()) return;
    void deps.hablarTexto(
      textoTraducido,
      () => {
        if (!leerLeyendoAudioLegacy()) return;
        registrarTimerTraduccion(
          () => { void deps.reproducirSecuencia(idx + 1); },
          textoTraducido.length < 3 ? 50 : pausa
        );
      },
      null,
      vozActual
    );
  }, Math.max(300, pausa / 2));
}

export function reproducirModoAprendizajeDual(
  idx: number,
  textoParaAudio: string,
  textoClean: string,
  vozActual: string,
  tradCfg: ConfigTraduccionSecuencia,
  deps: TraduccionSecuenciaDeps
): void {
  const promesaTraduccion = obtenerTraduccionOptimizada(
    textoClean,
    tradCfg.origen,
    tradCfg.destino,
    tradCfg.motor
  );
  sincronizarEstadoEngine({ subtituloEsAudioDirecto: false });

  void deps.hablarTexto(
    textoParaAudio,
    async () => {
      if (!leerLeyendoAudioLegacy()) return;
      try {
        const res = await promesaTraduccion;
        const textoTraducido = res?.texto_traducido || res?.traducido || '';
        if (textoTraducido && leerLeyendoAudioLegacy()) {
          sincronizarEstadoEngine({ subtituloEsAudioDirecto: true });
          mostrarSubtituloTraduccionAudioLegacy(
            textoTraducido,
            res?.origen_detectado || tradCfg.origen,
            tradCfg.destino
          );
          continuarTrasDual(idx, textoTraducido, vozActual, deps);
          return;
        }
      } catch (e) {
        console.warn('Error en aprendizaje dual:', e);
      }
      if (leerLeyendoAudioLegacy()) {
        registrarTimerTraduccion(
          () => { void deps.reproducirSecuencia(idx + 1); },
          leerPausaPuntoAudioLegacy()
        );
      }
    },
    leerListaPalabrasActualesAudioLegacy(),
    vozActual
  );

  promesaTraduccion.then((res) => mostrarSubtituloSiCorresponde(res, idx, tradCfg)).catch(() => {});
}

export function alimentarHornoOracionFutura(
  textoFuturo: string,
  vozActual: string,
  tradCfg: ConfigTraduccionSecuencia
): void {
  const { idiomaFiltro } = leerContextoTeatroAudioLegacy();
  const velocidad = leerVelocidadLecturaAudioLegacy();
  const motorEfectivo = sanitizarMotorTraduccionPrivacidad(tradCfg.motor, esPrivacidadActivaAudio());

  if (!tradCfg.activa) {
    eelPrenderHornoParaSiguienteLegacy(textoFuturo, vozActual, velocidad, idiomaFiltro);
    return;
  }
  obtenerTraduccionOptimizada(textoFuturo, tradCfg.origen, tradCfg.destino, motorEfectivo)
    .then((res) => {
      if (!leerLeyendoAudioLegacy()) return;
      const txtTrad = res?.texto_traducido || res?.traducido || textoFuturo;
      const objetivo = tradCfg.modo === 'solo_traduccion' ? txtTrad : textoFuturo;
      eelPrenderHornoParaSiguienteLegacy(objetivo, vozActual, velocidad, idiomaFiltro);
    })
    .catch(() => {
      eelPrenderHornoParaSiguienteLegacy(textoFuturo, vozActual, velocidad, idiomaFiltro);
    });
}

export function programarHornoProactivo(
  idx: number,
  vozActual: string,
  tradCfg: ConfigTraduccionSecuencia
): void {
  if (!vozActual) return;
  const { limitePalabras, limiteOraciones } = calcularLimitesHorno(vozActual, tradCfg.activa);
  registrarTimerTraduccion(() => {
    const oraciones = leerDatosPaginaAudioLegacy()?.oraciones;
    if (!oraciones) return;
    let palabrasEnHorno = 0;
    for (let i = 1; i < limiteOraciones; i++) {
      const oracionFutura = oraciones[idx + i];
      if (!oracionFutura) break;
      let textoFuturo = String(oracionFutura.texto || '');
      if (oracionFutura.palabras?.length) {
        const resF = aplicarMascaraParentesisLegacy(oracionFutura.palabras);
        if (resF.textoClean) textoFuturo = resF.textoClean;
      }
      if (!textoFuturo.trim()) continue;
      if (palabrasEnHorno >= limitePalabras) break;
      const { teatroActivo } = leerContextoTeatroAudioLegacy();
      const vozFutura =
        teatroActivo && oracionFutura.personaje_teatro
          ? (oracionFutura.voz_teatro || leerVozActualSecuenciaLegacy() || vozActual)
          : vozActual;
      alimentarHornoOracionFutura(textoFuturo, vozFutura, tradCfg);
      palabrasEnHorno += textoFuturo.split(' ').length;
    }
  }, 30);
}
