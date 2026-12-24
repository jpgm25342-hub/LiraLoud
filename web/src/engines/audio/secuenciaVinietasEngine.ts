import { atom } from 'nanostores';
import {
  obtenerEscenasVinietasPaginaBridge,
  obtenerImagenVinietaEscaladaBridge,
  sincronizarPaginaVisorBridge,
} from '../../core/webviewBridge';
import { $paginaActual, $totalPaginas } from '../../store';
import { getRuntimeField } from '../../store/runtimeState';
import { esTutorialActivoLegacy } from '../../core/runtime/uiRuntimeHelpers';
import { construirEscenasDemoComicTutorial } from '../tutorial/demosComic';
import type { EscenaVinieta, PdfBBox } from '../../types/bridge';
import { detenerLectura } from './karaokeEngine';
import { hablarTexto } from './karaokeHablar';
import {
  detenerAudioSfxActivo,
  pausarAudioSfxActivo,
  reanudarAudioSfxActivo,
  reproducirGrupoSfxYEsperar,
} from './secuenciaSfxPlayer';
import {
  eelPrenderHornoParaSiguienteLegacy,
  esPrivacidadActivaAudio,
  leerContextoTeatroAudioLegacy,
  leerVelocidadLecturaAudioLegacy,
  leerVozActualSecuenciaLegacy,
} from '../../core/runtime/audioRuntime';
import { resolverVozSeguraParaLectura } from './karaokeControles';
import { sanitizarMotorTraduccionPrivacidad } from './karaokePure';
import { obtenerTraduccionOptimizada } from './karaokeTraduccion';

export type EstadoSecuenciaVinietas =
  | 'inactivo'
  | 'cargando'
  | 'hablando'
  | 'silencio'
  | 'pausado'
  | 'fin'
  | 'error';

export interface SecuenciaVinietasState {
  activo: boolean;
  cargando: boolean;
  pausado: boolean;
  estado: EstadoSecuenciaVinietas;
  numPagina: number;
  totalPaginas: number;
  escenas: EscenaVinieta[];
  indiceEscena: number;
  imagenPagina: string;
  recorteUrl: string;
  esperandoSilencio: boolean;
  esperaSilencioMs: number;
  hablando: boolean;
  textoMostrado: string;
  mensajeEstado: string;
  error: string;
}

const ESTADO_INICIAL: SecuenciaVinietasState = {
  activo: false,
  cargando: false,
  pausado: false,
  estado: 'inactivo',
  numPagina: 0,
  totalPaginas: 0,
  escenas: [],
  indiceEscena: 0,
  imagenPagina: '',
  recorteUrl: '',
  esperandoSilencio: false,
  esperaSilencioMs: 0,
  hablando: false,
  textoMostrado: '',
  mensajeEstado: '',
  error: '',
};

export const $secuenciaVinietas = atom<SecuenciaVinietasState>({ ...ESTADO_INICIAL });

let sessionToken = 0;
let yaHabloEnSesion = false;
let silenceTimer: ReturnType<typeof setTimeout> | null = null;
const MAX_CACHE_VINIETAS = 8;
const cacheVinietasEscaladas = new Map<string, string>();
const inFlightVinietas = new Map<string, Promise<string>>();

function limpiarCacheVinietas(): void {
  cacheVinietasEscaladas.clear();
  inFlightVinietas.clear();
}

function guardarEnCacheVinietas(clave: string, url: string): void {
  if (!url) return;
  if (cacheVinietasEscaladas.has(clave)) {
    cacheVinietasEscaladas.delete(clave);
  } else if (cacheVinietasEscaladas.size >= MAX_CACHE_VINIETAS) {
    const oldest = cacheVinietasEscaladas.keys().next().value;
    if (oldest !== undefined) cacheVinietasEscaladas.delete(oldest);
  }
  cacheVinietasEscaladas.set(clave, url);
}

function calcularDimensionesObjetivo(): { maxAncho: number; maxAlto: number } {
  if (typeof window === 'undefined') {
    return { maxAncho: 1600, maxAlto: 1080 };
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const maxAncho = Math.max(480, Math.min(1920, Math.round(window.innerWidth * 0.96 * dpr)));
  const maxAlto = Math.max(360, Math.min(1200, Math.round(window.innerHeight * 0.84 * dpr)));
  return { maxAncho, maxAlto };
}

function patchEstado(parcial: Partial<SecuenciaVinietasState>): void {
  $secuenciaVinietas.set({ ...$secuenciaVinietas.get(), ...parcial });
}

function limpiarTemporizadorSilencio(): void {
  if (silenceTimer !== null) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }
}

function actualizarBotonToolbar(activo: boolean): void {
  if (typeof document === 'undefined') return;
  const btn = document.getElementById('btn-reproducir-secuencia');
  if (btn) btn.classList.toggle('activo', activo);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function recortarVinietaCanvas(
  imagenDataUrl: string,
  bboxNorm: PdfBBox,
  maxAncho: number,
  maxAlto: number,
  puntosNorm?: Array<[number, number]> | null
): Promise<string> {
  if (!imagenDataUrl || typeof document === 'undefined') {
    return Promise.resolve(imagenDataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const nx1 = clamp01(bboxNorm[0] - 0.01);
        const ny1 = clamp01(bboxNorm[1] - 0.01);
        const nx2 = clamp01(bboxNorm[2] + 0.01);
        const ny2 = clamp01(bboxNorm[3] + 0.01);
        const sx = Math.floor(nx1 * img.naturalWidth);
        const sy = Math.floor(ny1 * img.naturalHeight);
        const sw = Math.max(1, Math.ceil((nx2 - nx1) * img.naturalWidth));
        const sh = Math.max(1, Math.ceil((ny2 - ny1) * img.naturalHeight));
        const factor = Math.min(maxAncho / sw, maxAlto / sh);
        const outW = Math.max(1, Math.round(sw * factor));
        const outH = Math.max(1, Math.round(sh * factor));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imagenDataUrl);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        if (Array.isArray(puntosNorm) && puntosNorm.length >= 3 && sw > 0 && sh > 0) {
          ctx.beginPath();
          puntosNorm.forEach(([px, py], idx) => {
            const lx = ((px * img.naturalWidth - sx) / sw) * outW;
            const ly = ((py * img.naturalHeight - sy) / sh) * outH;
            if (idx === 0) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
          });
          ctx.closePath();
          ctx.clip();
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(imagenDataUrl);
      }
    };
    img.onerror = () => resolve(imagenDataUrl);
    img.src = imagenDataUrl;
  });
}

async function resolverImagenEscenaEscalada(
  numPagina: number,
  escena: EscenaVinieta,
  imagenPagina: string,
  maxAncho: number,
  maxAlto: number
): Promise<string> {
  if (esTutorialActivoLegacy()) {
    return recortarVinietaCanvas(imagenPagina, escena.bbox_norm, maxAncho, maxAlto, escena.puntos_norm ?? null);
  }
  const res = await obtenerImagenVinietaEscaladaBridge(
    numPagina,
    escena.bbox_norm,
    maxAncho,
    maxAlto,
    escena.puntos_norm ?? null
  );
  if (res?.ok && res.imagen) return res.imagen;
  return recortarVinietaCanvas(imagenPagina, escena.bbox_norm, maxAncho, maxAlto, escena.puntos_norm ?? null);
}

function obtenerImagenEscenaEscalada(
  numPagina: number,
  escena: EscenaVinieta,
  imagenPagina: string
): Promise<string> {
  const { maxAncho, maxAlto } = calcularDimensionesObjetivo();
  const clave = `${numPagina}:${escena.indice}:${maxAncho}x${maxAlto}`;
  const cached = cacheVinietasEscaladas.get(clave);
  if (cached) return Promise.resolve(cached);
  const enCurso = inFlightVinietas.get(clave);
  if (enCurso) return enCurso;

  const promesa = resolverImagenEscenaEscalada(
    numPagina,
    escena,
    imagenPagina,
    maxAncho,
    maxAlto
  )
    .then((url) => {
      guardarEnCacheVinietas(clave, url);
      return url;
    })
    .finally(() => {
      inFlightVinietas.delete(clave);
    });
  inFlightVinietas.set(clave, promesa);
  return promesa;
}

function prefetchearSiguienteVinieta(
  numPagina: number,
  escenas: EscenaVinieta[],
  idx: number,
  imagenPagina: string
): void {
  const siguiente = escenas[idx + 1];
  if (!siguiente) return;
  void obtenerImagenEscenaEscalada(numPagina, siguiente, imagenPagina).catch(() => undefined);
}

function calcularEsperaSilencio(ms: number | undefined): number {
  const base = typeof ms === 'number' && Number.isFinite(ms) ? ms : 3500;
  return Math.max(3000, Math.min(5000, base));
}

interface ConfigTraduccionVinietas {
  activa: boolean;
  origen: string;
  destino: string;
  motor: string;
}

function leerSelectValor(id: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const el = document.getElementById(id) as HTMLSelectElement | null;
  return el?.value || fallback;
}

function leerConfigTraduccionSecuenciaVinietas(): ConfigTraduccionVinietas {
  const activa =
    typeof document !== 'undefined' &&
    Boolean((document.getElementById('chk-traduccion-activa') as HTMLInputElement | null)?.checked);
  const destino = leerSelectValor(
    'sel-traduccion-destino',
    leerSelectValor('main-sel-traduccion-destino', 'es')
  );
  const motor = sanitizarMotorTraduccionPrivacidad(
    leerSelectValor('sel-traduccion-motor', 'online'),
    esPrivacidadActivaAudio()
  );
  return {
    activa,
    origen: leerSelectValor('sel-traduccion-origen', 'auto'),
    destino,
    motor,
  };
}

async function traducirSegmentoSecuencia(
  texto: string,
  cfg: ConfigTraduccionVinietas
): Promise<string> {
  if (!cfg.activa) return texto;
  try {
    const res = await obtenerTraduccionOptimizada(texto, cfg.origen, cfg.destino, cfg.motor);
    const traducido = (res?.texto_traducido || res?.traducido || '').trim();
    return traducido || texto;
  } catch {
    return texto;
  }
}

export interface EntradaTextoSecuencia {
  texto: string;
  paso: number;
  vozTeatro: string | null;
  personajeTeatro: string | null;
}

export function construirEntradasTextoSecuencia(escena: EscenaVinieta): EntradaTextoSecuencia[] {
  if (!escena.tiene_texto || !escena.textos.length) return [];
  return escena.textos.map((texto, i) => ({
    texto,
    paso: normalizarPasoNumero(escena.pasos_textos?.[i] ?? i + 1),
    vozTeatro: escena.voces_textos?.[i] ?? null,
    personajeTeatro: escena.personajes_textos?.[i] ?? null,
  }));
}

export async function prehornearProximosGlobosSecuencia(
  proximos: ReadonlyArray<{ texto: string; vozTeatro?: string | null }>,
  vozDefault: string,
  teatroActivo: boolean
): Promise<void> {
  if (!proximos.length) return;
  const cfg = leerConfigTraduccionSecuenciaVinietas();
  const vel = leerVelocidadLecturaAudioLegacy();
  const { idiomaFiltro } = leerContextoTeatroAudioLegacy();
  const limite = Math.min(3, proximos.length);
  for (let i = 0; i < limite; i++) {
    const item = proximos[i];
    const original = item?.texto?.trim() ?? '';
    if (!original) continue;
    const textoListo = await traducirSegmentoSecuencia(original, cfg);
    if (!textoListo) continue;
    const vozFutura = resolverVozSeguraParaLectura(
      teatroActivo && item.vozTeatro ? item.vozTeatro : vozDefault
    );
    if (!vozFutura) continue;
    eelPrenderHornoParaSiguienteLegacy(textoListo, vozFutura, vel, idiomaFiltro);
  }
}

function recolectarProximosGlobosDesdeEscena(
  escenas: readonly EscenaVinieta[],
  indiceEscena: number,
  restantesEscenaActual: ReadonlyArray<EntradaTextoSecuencia>
): Array<{ texto: string; vozTeatro: string | null }> {
  const cola: Array<{ texto: string; vozTeatro: string | null }> = restantesEscenaActual.map((e) => ({
    texto: e.texto,
    vozTeatro: e.vozTeatro,
  }));
  const sigEscena = escenas[indiceEscena + 1];
  if (sigEscena) {
    for (const e of construirEntradasTextoSecuencia(sigEscena)) {
      cola.push({ texto: e.texto, vozTeatro: e.vozTeatro });
    }
  }
  return cola;
}

function reproducirListaTextosPromise(
  entradas: readonly EntradaTextoSecuencia[],
  textoCompleto: string,
  token: number,
  colaSiguientes: ReadonlyArray<{ texto: string; vozTeatro: string | null }> = []
): Promise<void> {
  if (entradas.length === 0) return Promise.resolve();
  patchEstado({
    estado: 'hablando',
    hablando: true,
    textoMostrado: textoCompleto,
    esperandoSilencio: false,
    esperaSilencioMs: 0,
    mensajeEstado: '',
  });
  return new Promise<void>((resolve) => {
    const pasoTexto = async (idx: number, acumulados: string[]): Promise<void> => {
      if (!sesionActivaYEnCurso(token) || idx >= entradas.length) {
        resolve();
        return;
      }
      const entrada = entradas[idx];
      const original = entrada?.texto?.trim() ?? '';
      if (!original) {
        await pasoTexto(idx + 1, acumulados);
        return;
      }
      const cfg = leerConfigTraduccionSecuenciaVinietas();
      const { teatroActivo } = leerContextoTeatroAudioLegacy();
      const vozBase = leerVozActualSecuenciaLegacy();
      const vozEfectiva = resolverVozSeguraParaLectura(
        teatroActivo && entrada.vozTeatro ? entrada.vozTeatro : vozBase
      );

      // Pre-hornear próximos globos (misma viñeta + siguiente viñeta) en paralelo para transición instantánea
      const proximos = [
        ...entradas.slice(idx + 1).map((e) => ({ texto: e.texto, vozTeatro: e.vozTeatro })),
        ...colaSiguientes,
      ];
      void prehornearProximosGlobosSecuencia(proximos, vozBase, teatroActivo);

      const textoFinal = await traducirSegmentoSecuencia(original, cfg);
      if (token !== sessionToken) { resolve(); return; }
      const nuevosAcumulados = [...acumulados, textoFinal];
      if (cfg.activa) patchEstado({ textoMostrado: nuevosAcumulados.join(' ') });

      const esTransicionAuto = yaHabloEnSesion;
      yaHabloEnSesion = true;
      void hablarTexto(
        textoFinal,
        () => {
          if (token !== sessionToken) { resolve(); return; }
          void pasoTexto(idx + 1, nuevosAcumulados);
        },
        null,
        vozEfectiva || null,
        esTransicionAuto,
        teatroActivo
      );
    };
    void pasoTexto(0, []);
  });
}

function obtenerAudiosEscena(escena: EscenaVinieta) {
  if (Array.isArray(escena.audios_sfx) && escena.audios_sfx.length > 0) return escena.audios_sfx;
  return escena.audio_sfx?.archivo ? [escena.audio_sfx] : [];
}

function sesionActivaYEnCurso(token: number): boolean {
  const st = $secuenciaVinietas.get();
  return token === sessionToken && st.activo && !st.pausado;
}

function normalizarPasoNumero(paso: number | undefined): number {
  return Math.max(1, Math.round(paso ?? 1));
}

async function ejecutarPasosEscena(escena: EscenaVinieta, token: number): Promise<void> {
  const audios = obtenerAudiosEscena(escena);
  const entradasTexto = construirEntradasTextoSecuencia(escena);
  const setPasos = new Set<number>([
    ...audios.map((a) => normalizarPasoNumero(a.paso)),
    ...entradasTexto.map((e) => e.paso),
  ]);
  const pasosOrdenados = [...setPasos].sort((a, b) => a - b);
  const st = $secuenciaVinietas.get();

  for (let pIdx = 0; pIdx < pasosOrdenados.length; pIdx++) {
    const paso = pasosOrdenados[pIdx];
    if (!sesionActivaYEnCurso(token)) return;
    const sfxDelPaso = audios.filter((a) => normalizarPasoNumero(a.paso) === paso);
    const textosDelPaso = entradasTexto.filter((e) => e.paso === paso);
    const restantesEscena = entradasTexto.filter((e) => e.paso > paso);
    const colaSiguientes = recolectarProximosGlobosDesdeEscena(
      st.escenas,
      st.indiceEscena,
      restantesEscena
    );
    const tareas: Array<Promise<void>> = [];
    if (sfxDelPaso.length > 0) tareas.push(reproducirGrupoSfxYEsperar(sfxDelPaso));
    if (textosDelPaso.length > 0) {
      tareas.push(
        reproducirListaTextosPromise(
          textosDelPaso,
          escena.texto || textosDelPaso.map((e) => e.texto).join(' '),
          token,
          colaSiguientes
        )
      );
    }
    await Promise.all(tareas);
  }
  if (sesionActivaYEnCurso(token)) void avanzarSiguienteEscenaOPagina(token);
}

function programarEsperaSilencio(escena: EscenaVinieta, token: number): void {
  const espera = calcularEsperaSilencio(escena.espera_silencio_ms);
  patchEstado({
    estado: 'silencio',
    hablando: false,
    textoMostrado: '',
    esperandoSilencio: true,
    esperaSilencioMs: espera,
    mensajeEstado: '',
  });
  limpiarTemporizadorSilencio();
  silenceTimer = setTimeout(() => {
    silenceTimer = null;
    if (token !== sessionToken) return;
    void avanzarSiguienteEscenaOPagina(token);
  }, espera);
}

async function reproducirEscenaActual(token: number): Promise<void> {
  if (token !== sessionToken) return;
  const state = $secuenciaVinietas.get();
  if (!state.activo || state.pausado) return;

  const escena = state.escenas[state.indiceEscena];
  if (!escena) {
    await avanzarSiguienteEscenaOPagina(token);
    return;
  }

  const recorte = await obtenerImagenEscenaEscalada(
    state.numPagina,
    escena,
    state.imagenPagina
  );
  if (token !== sessionToken) return;
  patchEstado({ recorteUrl: recorte, cargando: false });
  prefetchearSiguienteVinieta(
    state.numPagina,
    state.escenas,
    state.indiceEscena,
    state.imagenPagina
  );

  const tieneAudios = obtenerAudiosEscena(escena).length > 0;
  if ((escena.tiene_texto && escena.textos.length > 0) || tieneAudios) {
    void ejecutarPasosEscena(escena, token);
    return;
  }
  programarEsperaSilencio(escena, token);
}

function resolverIndiceInicial(indiceInicial: number, totalEscenas: number): number {
  return indiceInicial < 0 ? Math.max(0, totalEscenas - 1) : indiceInicial;
}

async function aplicarRespuestaPagina(
  resp: NonNullable<Awaited<ReturnType<typeof obtenerEscenasVinietasPaginaBridge>>>,
  numPagina: number,
  indiceInicial: number,
  token: number
): Promise<void> {
  const escenas = Array.isArray(resp.escenas) ? resp.escenas : [];
  patchEstado({
    numPagina: resp.num_pagina ?? numPagina,
    totalPaginas: resp.total_paginas ?? $totalPaginas.get(),
    escenas,
    indiceEscena: resolverIndiceInicial(indiceInicial, escenas.length),
    imagenPagina: resp.imagen ?? '',
    cargando: false,
  });

  if (escenas.length === 0) {
    await avanzarSiguienteEscenaOPagina(token);
    return;
  }
  await reproducirEscenaActual(token);
}

async function cargarPaginaSecuencia(
  numPagina: number,
  indiceInicial: number,
  token: number
): Promise<void> {
  limpiarCacheVinietas();
  patchEstado({ cargando: true, estado: 'cargando', error: '' });
  if (esTutorialActivoLegacy()) {
    const escenasDemo = construirEscenasDemoComicTutorial();
    const datosDemo = getRuntimeField('datosPagina') as { imagen?: string } | null | undefined;
    const lienzo = document.getElementById('lienzo-pdf') as HTMLCanvasElement | null;
    const imagenDemo =
      datosDemo?.imagen || (lienzo && lienzo.width > 0 ? lienzo.toDataURL('image/png') : '');
    if (escenasDemo.length > 0 && imagenDemo) {
      await aplicarRespuestaPagina(
        { ok: true, num_pagina: 0, total_paginas: 1, escenas: escenasDemo, imagen: imagenDemo },
        numPagina,
        indiceInicial,
        token,
      );
      return;
    }
  }
  const resp = await obtenerEscenasVinietasPaginaBridge(
    numPagina,
    null,
    false
  );
  if (token !== sessionToken) return;

  if (!resp || !resp.ok) {
    patchEstado({
      cargando: false,
      estado: 'error',
      error: resp?.error || 'No se pudieron extraer las viñetas de la página.',
    });
    return;
  }

  await aplicarRespuestaPagina(resp, numPagina, indiceInicial, token);
}

async function avanzarSiguienteEscenaOPagina(token: number): Promise<void> {
  if (token !== sessionToken) return;
  const state = $secuenciaVinietas.get();
  if (!state.activo || state.pausado) return;

  if (state.indiceEscena + 1 < state.escenas.length) {
    patchEstado({ indiceEscena: state.indiceEscena + 1 });
    await reproducirEscenaActual(token);
    return;
  }

  if (state.numPagina + 1 < state.totalPaginas) {
    const siguientePagina = state.numPagina + 1;
    sincronizarPaginaVisorBridge(siguientePagina);
    await cargarPaginaSecuencia(siguientePagina, 0, token);
    return;
  }

  patchEstado({
    estado: 'fin',
    hablando: false,
    esperandoSilencio: false,
    esperaSilencioMs: 0,
  });
}

export async function iniciarSecuenciaVinietas(): Promise<void> {
  detenerLectura(true);
  detenerAudioSfxActivo();
  limpiarTemporizadorSilencio();
  yaHabloEnSesion = false;
  sessionToken += 1;
  const token = sessionToken;

  $secuenciaVinietas.set({
    ...ESTADO_INICIAL,
    activo: true,
    cargando: true,
    estado: 'cargando',
    numPagina: $paginaActual.get(),
    totalPaginas: $totalPaginas.get(),
  });
  actualizarBotonToolbar(true);
  await cargarPaginaSecuencia($paginaActual.get(), 0, token);
}

export function cerrarSecuenciaVinietas(): void {
  sessionToken += 1;
  yaHabloEnSesion = false;
  limpiarTemporizadorSilencio();
  limpiarCacheVinietas();
  detenerAudioSfxActivo();
  detenerLectura(true);
  $secuenciaVinietas.set({ ...ESTADO_INICIAL });
  actualizarBotonToolbar(false);
}

export function alternarPausaSecuencia(): void {
  const state = $secuenciaVinietas.get();
  if (!state.activo) return;
  limpiarTemporizadorSilencio();
  sessionToken += 1;
  const token = sessionToken;

  if (state.pausado) {
    patchEstado({ pausado: false });
    reanudarAudioSfxActivo();
    void reproducirEscenaActual(token);
    return;
  }

  pausarAudioSfxActivo();
  detenerLectura(false);
  patchEstado({
    pausado: true,
    estado: 'pausado',
    hablando: false,
    esperandoSilencio: false,
  });
}

export function irEscenaAnterior(): void {
  const state = $secuenciaVinietas.get();
  if (!state.activo) return;
  limpiarTemporizadorSilencio();
  detenerAudioSfxActivo();
  detenerLectura(false);
  sessionToken += 1;
  const token = sessionToken;
  patchEstado({ pausado: false });

  if (state.indiceEscena > 0) {
    patchEstado({ indiceEscena: state.indiceEscena - 1 });
    void reproducirEscenaActual(token);
    return;
  }

  if (state.numPagina > 0) {
    const paginaAnterior = state.numPagina - 1;
    sincronizarPaginaVisorBridge(paginaAnterior);
    void cargarPaginaSecuencia(paginaAnterior, -1, token);
  }
}

export function irEscenaSiguiente(): void {
  const state = $secuenciaVinietas.get();
  if (!state.activo) return;
  limpiarTemporizadorSilencio();
  detenerAudioSfxActivo();
  detenerLectura(false);
  sessionToken += 1;
  const token = sessionToken;
  patchEstado({ pausado: false });
  void avanzarSiguienteEscenaOPagina(token);
}
