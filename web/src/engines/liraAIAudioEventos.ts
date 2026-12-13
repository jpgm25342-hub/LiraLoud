import {
  liraDetenerLectura,
  liraIniciarLecturaSecuencial,
  obtenerHooksAudioIA,
  saltarABloqueAudioIA,
} from './liraAIAudioEngine';

const SELECTOR_CLICK_BLOQUES =
  '.ia-bloque-texto, .ia-burbuja p, .ia-burbuja li, .ia-burbuja h1, .ia-burbuja h2, .ia-burbuja h3, .ia-burbuja h4, .ia-burbuja blockquote, #ia-resultado-cuerpo p, #ia-resultado-cuerpo li, #ia-resultado-cuerpo h1, #ia-resultado-cuerpo h2, #ia-resultado-cuerpo h3, #ia-resultado-cuerpo h4, #ia-resultado-cuerpo blockquote';

let ultimaSeleccion = { texto: '', time: 0 };
let limpiarListenersRegistrados: (() => void) | null = null;

function obtenerSeleccionActivaLecturaIA(): string | null {
  let sel = (window.getSelection?.()?.toString() || '').trim();
  if (!sel && Date.now() - ultimaSeleccion.time < 2500) {
    sel = ultimaSeleccion.texto;
  }
  return sel.length > 1 ? sel : null;
}

function copiarTextoPortapapeles(texto: string, msgExito: string): void {
  const hooks = obtenerHooksAudioIA();
  if (!navigator.clipboard?.writeText) {
    hooks.mostrarAlerta('No se pudo copiar automáticamente.', 'advertencia');
    return;
  }
  navigator.clipboard
    .writeText(texto)
    .then(() => hooks.mostrarToast(msgExito, 'portapapeles'))
    .catch(() => hooks.mostrarAlerta('No se pudo copiar automáticamente.', 'advertencia'));
}

export function liraToggleLecturaMensaje(msgId: string): void {
  const cuerpo = document
    .getElementById(msgId)
    ?.querySelector('.ia-burbuja');
  if (!(cuerpo instanceof HTMLElement)) return;
  liraIniciarLecturaSecuencial(
    cuerpo,
    null,
    `btn-escuchar-${msgId}`,
    obtenerSeleccionActivaLecturaIA()
  );
}

export function liraCopiarTextoMensaje(msgId: string): void {
  const hooks = obtenerHooksAudioIA();
  let txt = hooks.obtenerTextoMensaje(msgId);
  if (!txt) {
    const cuerpo = document
      .getElementById(msgId)
      ?.querySelector('.ia-burbuja');
    if (cuerpo instanceof HTMLElement) txt = cuerpo.innerText;
  }
  if (txt) copiarTextoPortapapeles(txt, 'Respuesta copiada al portapapeles.');
}

export function copiarResultadoIA(): void {
  const cuerpo = document.getElementById('ia-resultado-cuerpo');
  if (!cuerpo) return;
  const texto = cuerpo.getAttribute('data-texto-plano') || cuerpo.innerText;
  copiarTextoPortapapeles(texto, 'Copiado al portapapeles con éxito.');
}

export function escucharResultadoIA(): void {
  const hooks = obtenerHooksAudioIA();
  if (hooks.esSoloLectura()) {
    hooks.notificarSoloLectura();
    return;
  }
  const cuerpo = document.getElementById('ia-resultado-cuerpo');
  if (cuerpo instanceof HTMLElement) {
    liraIniciarLecturaSecuencial(
      cuerpo,
      null,
      'btn-ia-escuchar-solicitud',
      obtenerSeleccionActivaLecturaIA()
    );
  }
}

function debeIgnorarClicLecturaBloque(target: Element): boolean {
  const chk = document.getElementById('chk-ia-leer-bloque');
  if (chk instanceof HTMLInputElement && !chk.checked) return true;
  if (
    target.closest(
      'button, a, .ia-cite-badge, .ia-btn-accion-msg, .ia-fuentes-toggle, input, textarea, select, svg'
    )
  ) {
    return true;
  }
  const sel = (window.getSelection?.()?.toString() || '').trim();
  return sel.length > 2;
}

function resolverBtnIdBloque(bloque: HTMLElement): string | null {
  const msgDiv = bloque.closest('.ia-mensaje');
  if (msgDiv?.id) return `btn-escuchar-${msgDiv.id}`;
  return bloque.closest('#ia-resultado-cuerpo')
    ? 'btn-ia-escuchar-solicitud'
    : null;
}

export function inicializarEventosLecturaAudioIA(): () => void {
  if (limpiarListenersRegistrados) return limpiarListenersRegistrados;

  const onSelectionChange = (): void => {
    try {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        const txt = sel.toString().trim();
        if (txt.length > 1) ultimaSeleccion = { texto: txt, time: Date.now() };
      }
    } catch {
      // Ignorar errores de selección
    }
  };

  const onClickDocumento = (e: MouseEvent): void => {
    if (!(e.target instanceof Element) || debeIgnorarClicLecturaBloque(e.target)) {
      return;
    }
    const bloque = e.target.closest(SELECTOR_CLICK_BLOQUES);
    if (!(bloque instanceof HTMLElement)) return;
    const contenedor =
      bloque.closest('.ia-burbuja') || bloque.closest('#ia-resultado-cuerpo');
    if (!(contenedor instanceof HTMLElement)) return;

    const btnId = resolverBtnIdBloque(bloque);
    if (!saltarABloqueAudioIA(bloque, contenedor)) {
      liraIniciarLecturaSecuencial(contenedor, bloque, btnId, null);
    }
  };

  document.addEventListener('selectionchange', onSelectionChange);
  document.addEventListener('click', onClickDocumento);
  limpiarListenersRegistrados = () => {
    document.removeEventListener('selectionchange', onSelectionChange);
    document.removeEventListener('click', onClickDocumento);
    liraDetenerLectura();
    limpiarListenersRegistrados = null;
  };
  return limpiarListenersRegistrados;
}
