import {
  actualizarBotonLecturaIA,
  type BloqueLegibleIA,
  crearEstadoAudioIAInicial,
  envolverPalabrasKaraokeIA,
  extraerBloquesLegiblesIA,
  extraerTextoLimpioParaLectura,
  type KaraokeSpanIA,
  limpiarPalabraKaraoke,
  type LiraAIAudioState,
  type LiraAudioEngineHooks,
  type PartituraPalabraIA,
  restaurarBotonesLecturaIAClase,
  segmentarTextoEnOracionesIA,
} from './liraAIAudioText';

const state: LiraAIAudioState = crearEstadoAudioIAInicial();
let hooks: LiraAudioEngineHooks = {
  mostrarToast: () => undefined,
  mostrarAlerta: () => undefined,
  hablarTexto: () => false,
  detenerLectura: () => undefined,
  esSoloLectura: () => false,
  notificarSoloLectura: () => undefined,
  obtenerPartituraActual: () => [],
  obtenerTextoMensaje: () => null,
  onEstadoChange: () => undefined,
};
let timerPasoAudio: ReturnType<typeof setTimeout> | null = null;

function limpiarTimerPaso(): void {
  if (timerPasoAudio !== null) {
    clearTimeout(timerPasoAudio);
    timerPasoAudio = null;
  }
}

function emitirEstadoAudio(): void {
  hooks.onEstadoChange(state);
}

export function registrarHooksAudioIA(
  nuevosHooks: Partial<LiraAudioEngineHooks>
): void {
  hooks = { ...hooks, ...nuevosHooks };
  emitirEstadoAudio();
}

export function obtenerEstadoAudioIA(): LiraAIAudioState {
  return state;
}

export function obtenerHooksAudioIA(): LiraAudioEngineHooks {
  return hooks;
}

function esSesionVigente(sesionId: number): boolean {
  return state.activo && state.sesionLocal === sesionId;
}

function resaltarBloqueActivo(bloqueActual: BloqueLegibleIA): void {
  document
    .querySelectorAll('.ia-bloque-reproduciendo')
    .forEach((el) => el.classList.remove('ia-bloque-reproduciendo'));
  if (bloqueActual.el && bloqueActual.el !== state.contenedorPrincipal) {
    bloqueActual.el.classList.add('ia-bloque-reproduciendo');
    try {
      bloqueActual.el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch {
      // Ignorar errores de scroll en DOM virtual
    }
  }
  state.cursorPalabraEnBloque = 0;
}

function prepararSpansFrase(
  bloqueActual: BloqueLegibleIA,
  frase: string
): void {
  if (!bloqueActual.spans || bloqueActual.spans.length === 0) {
    state.spansFraseActual = [];
    return;
  }
  const cantPalabras = frase.trim().split(/\s+/).filter(Boolean).length;
  const inicio = state.cursorPalabraEnBloque;
  const fin = Math.min(bloqueActual.spans.length, inicio + cantPalabras);
  state.spansFraseActual = bloqueActual.spans.slice(inicio, fin);
  state.cursorPalabraEnBloque = fin;
  state.ultimoIdxPalabraFrase = -1;
  state.spansFraseActual.forEach((s) => {
    if (s.el) s.el.className = 'ia-k-palabra';
  });
}

function programarSiguientePaso(sesionId: number, delayMs: number): void {
  limpiarTimerPaso();
  timerPasoAudio = setTimeout(() => {
    timerPasoAudio = null;
    if (esSesionVigente(sesionId)) {
      reproducirPasoIA(sesionId);
    }
  }, delayMs);
}

function avanzarSiguienteBloque(
  bloqueActual: BloqueLegibleIA,
  sesionId: number
): void {
  if (bloqueActual.el) {
    bloqueActual.el.classList.remove('ia-bloque-reproduciendo');
  }
  state.idxBloque += 1;
  state.idxOracion = 0;
  state.cursorPalabraEnBloque = 0;
  emitirEstadoAudio();
  programarSiguientePaso(sesionId, 130);
}

function reproducirPasoIA(sesionId: number): void {
  if (!esSesionVigente(sesionId)) return;
  if (state.idxBloque >= state.bloques.length) {
    hooks.mostrarToast('Lectura de respuesta completada.', 'exito');
    liraDetenerLectura();
    return;
  }

  const bloqueActual = state.bloques[state.idxBloque];
  if (state.idxOracion === 0) resaltarBloqueActivo(bloqueActual);
  if (state.idxOracion >= bloqueActual.oraciones.length) {
    avanzarSiguienteBloque(bloqueActual, sesionId);
    return;
  }

  const frase = bloqueActual.oraciones[state.idxOracion];
  state.idxOracion += 1;
  prepararSpansFrase(bloqueActual, frase);
  emitirEstadoAudio();

  const iniciado = hooks.hablarTexto(frase, () => {
    if (!esSesionVigente(sesionId)) return;
    state.spansFraseActual.forEach((s) => {
      if (s.el) s.el.className = 'ia-k-palabra ia-k-palabra-leida';
    });
    programarSiguientePaso(sesionId, 60);
  });

  if (!iniciado) {
    console.warn('⚠️ [LiraAI] hablarTexto no está disponible.');
    liraDetenerLectura();
  }
}

function iniciarEstadoLectura(
  contenedorPrincipal: HTMLElement,
  btnId: string | null,
  bloques: BloqueLegibleIA[],
  idxBloque: number,
  esSoloSeleccion: boolean
): number {
  const sesionId = Date.now();
  Object.assign(state, {
    sesionLocal: sesionId,
    activo: true,
    contenedorPrincipal,
    btnId,
    bloques,
    idxBloque,
    idxOracion: 0,
    cursorPalabraEnBloque: 0,
    esSoloSeleccion,
  });
  actualizarBotonLecturaIA(btnId, true);
  emitirEstadoAudio();
  return sesionId;
}

function iniciarModoSeleccion(
  contenedorPrincipal: HTMLElement,
  btnId: string | null,
  soloTextoSeleccion: string
): void {
  const textoLimpio = extraerTextoLimpioParaLectura(soloTextoSeleccion);
  const oraciones = segmentarTextoEnOracionesIA(textoLimpio);
  if (oraciones.length === 0) {
    hooks.mostrarToast('No se detectaron oraciones para leer.', 'advertencia');
    return;
  }

  const spansTotales = envolverPalabrasKaraokeIA(contenedorPrincipal);
  contenedorPrincipal.classList.add('ia-lectura-activa');
  const primera = limpiarPalabraKaraoke(textoLimpio.trim().split(/\s+/)[0] || '');
  const matchIdx = primera
    ? spansTotales.findIndex((s) => s.texto && s.texto.includes(primera))
    : -1;
  const spansAjustados =
    matchIdx !== -1 ? spansTotales.slice(matchIdx) : spansTotales;

  const sesionId = iniciarEstadoLectura(
    contenedorPrincipal,
    btnId,
    [{ el: contenedorPrincipal, textoLimpio, oraciones, spans: spansAjustados }],
    0,
    true
  );
  hooks.mostrarToast(`Leyendo selección (${oraciones.length} frases)...`, 'audio');
  reproducirPasoIA(sesionId);
}

function resolverIndiceBloqueInicial(
  listaBloques: BloqueLegibleIA[],
  bloqueInicialEl: HTMLElement | null
): number {
  if (!bloqueInicialEl) return 0;
  const idxFound = listaBloques.findIndex(
    (b) =>
      b.el === bloqueInicialEl ||
      b.el.contains(bloqueInicialEl) ||
      bloqueInicialEl.contains(b.el)
  );
  return idxFound !== -1 ? idxFound : 0;
}

function iniciarModoBloques(
  contenedorPrincipal: HTMLElement,
  bloqueInicialEl: HTMLElement | null,
  btnId: string | null
): void {
  envolverPalabrasKaraokeIA(contenedorPrincipal);
  contenedorPrincipal.classList.add('ia-lectura-activa');
  const listaBloques = extraerBloquesLegiblesIA(contenedorPrincipal);
  if (listaBloques.length === 0) {
    hooks.mostrarToast('No hay contenido legible en esta respuesta.', 'advertencia');
    liraDetenerLectura();
    return;
  }

  const idxInicial = resolverIndiceBloqueInicial(listaBloques, bloqueInicialEl);
  const sesionId = iniciarEstadoLectura(
    contenedorPrincipal,
    btnId,
    listaBloques,
    idxInicial,
    false
  );
  const restantes = listaBloques.length - idxInicial;
  hooks.mostrarToast(
    `Lectura fluida (${restantes} ${restantes === 1 ? 'bloque' : 'bloques'})...`,
    'audio'
  );
  reproducirPasoIA(sesionId);
}

export function liraIniciarLecturaSecuencial(
  contenedorPrincipal: HTMLElement | null,
  bloqueInicialEl: HTMLElement | null = null,
  btnId: string | null = null,
  soloTextoSeleccion: string | null = null
): void {
  if (!contenedorPrincipal) return;
  const esMismoContenedor =
    state.activo && state.contenedorPrincipal === contenedorPrincipal;
  if (esMismoContenedor && !bloqueInicialEl) {
    liraDetenerLectura();
    return;
  }
  if (state.activo) liraDetenerLectura();

  if (soloTextoSeleccion && soloTextoSeleccion.trim().length > 1) {
    iniciarModoSeleccion(contenedorPrincipal, btnId, soloTextoSeleccion);
    return;
  }
  iniciarModoBloques(contenedorPrincipal, bloqueInicialEl, btnId);
}

export function liraToggleLectura(
  textoBruto: string,
  btnId: string,
  esSeleccion = false,
  contenedorTarget: HTMLElement | null = null
): void {
  if (contenedorTarget) {
    liraIniciarLecturaSecuencial(
      contenedorTarget,
      null,
      btnId,
      esSeleccion ? textoBruto : null
    );
  }
}

function calcularIndiceKaraoke(
  tiempoAudioActual: number,
  pAudio: PartituraPalabraIA | null | undefined,
  pIdx: number,
  totalPalabras: number
): number {
  const partitura = hooks.obtenerPartituraActual();
  if (partitura.length > 0) {
    if (pAudio && pAudio.vIdx !== undefined) {
      return Math.min(totalPalabras - 1, Math.max(0, pAudio.vIdx));
    }
    if (pIdx !== -1) return Math.min(totalPalabras - 1, pIdx);
    const ultima = partitura[partitura.length - 1];
    const durTotal = ultima?.e && ultima.e > 0 ? ultima.e : 1.0;
    const progreso = Math.max(0, Math.min(1, tiempoAudioActual / durTotal));
    return Math.min(totalPalabras - 1, Math.floor(progreso * totalPalabras));
  }
  return pIdx !== -1 ? Math.min(totalPalabras - 1, pIdx) : -1;
}

function pintarSpanKaraoke(item: KaraokeSpanIA, clase: string, scroll: boolean): void {
  if (item.el.className === clase) return;
  item.el.className = clase;
  if (!scroll) return;
  try {
    item.el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  } catch {
    // Silencioso si no hay soporte de scrollIntoView
  }
}

export function actualizarKaraokeIA(
  tiempoAudioActual: number,
  pAudio?: PartituraPalabraIA | null,
  pIdx = -1
): void {
  if (!state.activo || state.spansFraseActual.length === 0) return;

  const totalPalabras = state.spansFraseActual.length;
  const targetIdx = calcularIndiceKaraoke(
    tiempoAudioActual,
    pAudio,
    pIdx,
    totalPalabras
  );
  if (targetIdx === state.ultimoIdxPalabraFrase) return;

  state.ultimoIdxPalabraFrase = targetIdx;
  for (let i = 0; i < totalPalabras; i++) {
    const item = state.spansFraseActual[i];
    if (!item?.el) continue;
    if (i < targetIdx) pintarSpanKaraoke(item, 'ia-k-palabra ia-k-palabra-leida', false);
    else if (i === targetIdx) pintarSpanKaraoke(item, 'ia-k-palabra ia-k-palabra-activa', true);
    else pintarSpanKaraoke(item, 'ia-k-palabra', false);
  }
  emitirEstadoAudio();
}

export function liraDetenerLectura(): void {
  limpiarTimerPaso();
  const { btnId, contenedorPrincipal } = state;

  if (contenedorPrincipal) {
    const origHtml = contenedorPrincipal.getAttribute('data-k-orig-html');
    if (origHtml) {
      contenedorPrincipal.innerHTML = origHtml;
      contenedorPrincipal.removeAttribute('data-k-orig-html');
    }
    contenedorPrincipal.classList.remove('ia-lectura-activa');
  }

  document
    .querySelectorAll('.ia-bloque-reproduciendo')
    .forEach((el) => el.classList.remove('ia-bloque-reproduciendo'));

  Object.assign(state, crearEstadoAudioIAInicial());
  actualizarBotonLecturaIA(btnId, false);
  restaurarBotonesLecturaIAClase();
  emitirEstadoAudio();
  hooks.detenerLectura(true);
}

export function saltarABloqueAudioIA(
  bloque: HTMLElement,
  contenedorPrincipal: HTMLElement
): boolean {
  if (
    !state.activo ||
    state.contenedorPrincipal !== contenedorPrincipal ||
    state.bloques.length === 0
  ) {
    return false;
  }
  const idxTarget = state.bloques.findIndex(
    (b) => b.el === bloque || b.el.contains(bloque) || bloque.contains(b.el)
  );
  if (idxTarget === state.idxBloque) {
    liraDetenerLectura();
    return true;
  }
  if (idxTarget === -1) return false;

  hooks.detenerLectura(false);
  limpiarTimerPaso();
  const sesionId = Date.now();
  state.sesionLocal = sesionId;
  state.idxBloque = idxTarget;
  state.idxOracion = 0;
  state.cursorPalabraEnBloque = 0;
  emitirEstadoAudio();
  hooks.mostrarToast(`Continuando desde bloque ${idxTarget + 1}...`, 'reproducir');
  reproducirPasoIA(sesionId);
  return true;
}
